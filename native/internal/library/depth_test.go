package library

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"image"
	"image/color"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"imageflow/internal/mirror"
)

func TestToneAndPreview(t *testing.T) {
	img := image.NewNRGBA(image.Rect(0, 0, 3, 3))
	for i, v := range []uint8{0, 128, 255, 128, 255, 0, 255, 0, 128} {
		img.SetNRGBA(i%3, i/3, color.NRGBA{R: v, G: v, B: v, A: 255})
	}
	s := tone(img)
	for _, part := range []string{"平均亮度 127.7，亮度标准差 104.1", "平均饱和度（HSV）0.0%", "暗部（<32）占 33.3%，高光（≥180）占 33.3%", "0 128 255 / 128 255 0 / 255 0 128"} {
		if !strings.Contains(s, part) {
			t.Fatal(s)
		}
	}
	src := "data:image/png;base64," + base64.StdEncoding.EncodeToString(samplePNG(t))
	for _, kind := range []string{"blur", "outline"} {
		frames, err := preview(context.Background(), src, kind)
		if err != nil || len(frames) != 10 {
			t.Fatal(err)
		}
		for _, frame := range frames {
			b, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(frame, "data:image/jpeg;base64,"))
			if err != nil {
				t.Fatal(err)
			}
			cfg, format, err := image.DecodeConfig(bytes.NewReader(b))
			if err != nil || format != "jpeg" || cfg.Width != 8 || cfg.Height != 4 {
				t.Fatal(cfg, format, err)
			}
		}
	}
	if _, err := preview(context.Background(), src, "bad"); err == nil {
		t.Fatal("invalid kind accepted")
	}
}
func TestPinnedTransfers(t *testing.T) {
	m := fixture(t)
	bytesIn := []byte("model fixture")
	part := modelPart{"fixture", len(bytesIn), digest(bytesIn)}
	target := filepath.Join(t.TempDir(), "fixture.part")
	if err := os.WriteFile(target, bytesIn[:4], 0600); err != nil {
		t.Fatal(err)
	}
	tx := &transfer{ctx: context.Background()}
	received := 0
	report := func(done, total int, _ object) error { received = done; return nil }
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.Header.Get("Range") != "bytes=4-" {
			return nil, errors.New("missing range")
		}
		res := fakeResponse(bytesIn[4:])
		res.StatusCode = 206
		res.Header.Set("Content-Range", "bytes 4-12/13")
		return res, nil
	})
	if err := m.downloadPart(tx, "https://hf.co/model", target, part, 0, report, true); err != nil || received != len(bytesIn) || !part.valid(target) {
		t.Fatal(err, received)
	}
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		return fakeResponse(bytes.Repeat([]byte("x"), len(bytesIn))), nil
	})
	if err := m.downloadPart(tx, "https://hf.co/model", target+"bad", part, 0, report, false); err == nil {
		t.Fatal("invalid digest")
	}
	for _, addr := range []string{"http://hf.co/", "https://wronghf.co/", "https://hf.co.evil.invalid/", "https://user@hf.co/", "https://hf.co:8080/"} {
		u, _ := url.Parse(addr)
		if modelRedirect(&http.Request{URL: u}, nil) == nil {
			t.Fatal(addr)
		}
	}
}
func TestTransferPauseAndStop(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	tx := &transfer{id: transferKey, ctx: ctx, cancel: cancel}
	m := fixture(t)
	m.active = tx
	if m.control("unknown", "cancel") == nil || m.control(transferKey, "bad") == nil {
		t.Fatal("accepted invalid transfer control")
	}
	if err := m.control(transferKey, "pause"); err != nil || tx.paused == nil {
		t.Fatal(err)
	}
	if _, err := m.update(ctx, "workflows", transferKey, func(object) error { return nil }); err == nil {
		t.Fatal("concurrent update")
	}
	if err := m.control(transferKey, "resume"); err != nil || tx.paused != nil {
		t.Fatal(err)
	}
	if err := m.control(transferKey, "cancel"); err != nil || tx.checkpoint() == nil {
		t.Fatal(err)
	}
	if _, err := m.download(ctx, "https://example.invalid/", 1, nil); err == nil || errors.Is(err, io.EOF) {
		t.Fatal(err)
	}
}
func TestInstalledDepthOffline(t *testing.T) {
	root, dir := os.Getenv("PIXFLOW_TEST_RESOURCES"), os.Getenv("PIXFLOW_TEST_MODELS")
	if root == "" || dir == "" {
		t.Skip("requires isolated packaged resources and an offline model fixture")
	}
	m := fixture(t)
	m.root = root
	m.models = dir
	for count := 3; count <= 4; count++ {
		frames, profile, err := m.Guides(t.Context(), samplePNG(t), 5, 5, count == 4)
		if err != nil || len(frames) != count || profile == "" {
			t.Fatal(err)
		}
		for _, b := range frames {
			cfg, format, err := image.DecodeConfig(bytes.NewReader(b))
			if err != nil || format != "png" || cfg.Width != 8 || cfg.Height != 4 {
				t.Fatal(cfg, format, err)
			}
		}
	}
}

// A leftover metadata file must not prevent the setup dialog from offering a repair.
func TestIncompleteDepthCache(t *testing.T) {
	m := fixture(t)
	if err := os.MkdirAll(m.modelPath(), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(m.modelPath(), "coremldata.bin"), []byte("partial"), 0600); err != nil {
		t.Fatal(err)
	}
	info, err := m.size(t.Context(), "depth")
	if err != nil || info["cached"] != false {
		t.Fatal("incomplete depth model marked as installed", info, err)
	}
}

func TestCoreMLRepairOffline(t *testing.T) {
	root := os.Getenv("PIXFLOW_TEST_RESOURCES")
	if runtime.GOOS != "darwin" || root == "" {
		t.Skip("requires Mac PixDepth executable")
	}
	m := fixture(t)
	m.root = root
	if err := os.MkdirAll(m.modelPath(), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(m.modelPath(), "coremldata.bin"), []byte("partial"), 0600); err != nil {
		t.Fatal(err)
	}
	if !errors.Is(m.Ready(), ErrModel) {
		t.Fatal("expected missing model notification")
	}
	var requests, probes atomic.Int32
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		for _, part := range coreParts {
			if r.URL.String() == "https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/"+coreRevision+"/native/DepthAnythingV2SmallF16.mlpackage/"+part.name {
				if r.Header.Get("Range") != "" {
					probes.Add(1)
				} else {
					requests.Add(1)
				}
				f, err := os.Open(filepath.Join("..", "..", "DepthAnythingV2SmallF16.mlpackage", part.name))
				if err != nil {
					return nil, err
				}
				return &http.Response{StatusCode: http.StatusOK, ContentLength: int64(part.size), Body: f, Header: http.Header{}}, nil
			}
		}
		return nil, errors.New("unexpected model URL")
	})
	done := 0
	install := func() error {
		_, err := m.update(t.Context(), "depth", transferKey, func(msg object) error {
			if n, ok := msg["done"].(int); ok {
				if n < done || msg["total"] != depthTotal() {
					t.Fatal("invalid model progress", msg)
				}
				done = n
			}
			return nil
		})
		return err
	}
	if err := install(); err != nil {
		t.Fatal(err)
	}
	if done != depthTotal() || m.Ready() != nil {
		t.Fatal(done, m.Ready())
	}
	if err := install(); err != nil || int(requests.Load()) != len(coreParts) || probes.Load() != 2 {
		t.Fatal("unexpected full transfers or probes", requests.Load(), probes.Load(), err)
	}
	f, err := os.OpenFile(filepath.Join(m.modelPath(), "weights", "weight.bin"), os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.WriteAt([]byte("broken"), 0); err != nil {
		f.Close()
		t.Fatal(err)
	}
	if err = f.Close(); err != nil {
		t.Fatal(err)
	}
	if !errors.Is(m.Ready(), ErrModel) {
		t.Fatal("silently accepted corrupted weights")
	}
}

func TestModelPrefersFirstDeliveredSample(t *testing.T) {
	m := fixture(t)
	data := bytes.Repeat([]byte("model"), probeSize)
	part := modelPart{"fixture", len(data), digest(data)}
	dest := filepath.Join(t.TempDir(), "model.part")
	if err := os.WriteFile(dest, data[:25], 0600); err != nil {
		t.Fatal(err)
	}
	urls := []string{"https://huggingface.co/model", "https://hf-mirror.com/model"}
	slow := make(chan struct{})
	stopped := make(chan struct{})
	reader := bytes.NewReader(data)
	var full atomic.Int32
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.Header.Get("Accept-Encoding") != "identity" {
			return nil, errors.New("encoded sample")
		}
		if r.URL.String() == urls[0] {
			if r.Header.Get("Range") != "bytes=0-65535" {
				return nil, errors.New("slow origin selected")
			}
			close(slow)
			<-r.Context().Done()
			close(stopped)
			return nil, r.Context().Err()
		}
		switch r.Header.Get("Range") {
		case "bytes=0-65535":
			select {
			case <-slow:
			case <-r.Context().Done():
				return nil, r.Context().Err()
			}
			// This origin ignores bounded ranges. The probe must still read only 64 KiB.
			res := fakeResponse(data)
			res.Body = io.NopCloser(reader)
			return res, nil
		case "bytes=25-":
			full.Add(1)
			res := fakeResponse(data[25:])
			res.StatusCode = http.StatusPartialContent
			res.Header.Set("Content-Range", fmt.Sprintf("bytes 25-%d/%d", len(data)-1, len(data)))
			return res, nil
		default:
			return nil, errors.New("resume offset lost")
		}
	})
	tx := &transfer{ctx: t.Context()}
	done := 0
	report := func(n, total int, _ object) error {
		if n < done || n > part.size+9 || total != depthTotal() {
			return errors.New("invalid transfer progress")
		}
		done = n
		return nil
	}
	if err := m.downloadModel(tx, urls, dest, part, 9, report, true); err != nil {
		t.Fatal(err)
	}
	select {
	case <-stopped:
	default:
		t.Fatal("losing request not closed")
	}
	if reader.Len() != len(data)-probeSize || full.Load() != 1 || done != part.size+9 || !part.valid(dest) {
		t.Fatal("duplicate transfer or bad progress", reader.Len(), full.Load(), done)
	}
	if err := m.downloadModel(tx, urls, dest, part, 9, report, true); err != nil || full.Load() != 1 {
		t.Fatal("cached part was transferred again", err)
	}
}

func TestModelFailureChangesSource(t *testing.T) {
	for _, mode := range []string{"truncated", "corrupt", "bad-prefix", "range-unsupported"} {
		t.Run(mode, func(t *testing.T) {
			m := fixture(t)
			data := bytes.Repeat([]byte("fixture"), probeSize/2)
			part := modelPart{"model", len(data), digest(data)}
			target := filepath.Join(t.TempDir(), "model.part")
			urls := []string{"https://huggingface.co/model", "https://hf-mirror.com/model"}
			var attempts atomic.Int32
			m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
				header := r.Header.Get("Range")
				if header == "bytes=0-65535" {
					if mode == "range-unsupported" || r.URL.String() == urls[1] {
						res := fakeResponse(nil)
						res.StatusCode = 416
						return res, nil
					}
					res := fakeResponse(data[:probeSize])
					res.StatusCode = 206
					res.Header.Set("Content-Range", fmt.Sprintf("bytes 0-%d/%d", probeSize-1, len(data)))
					return res, nil
				}
				attempts.Add(1)
				if r.URL.String() == urls[0] {
					if mode == "corrupt" {
						return fakeResponse(bytes.Repeat([]byte("x"), len(data))), nil
					}
					b := data[:1024]
					if mode == "bad-prefix" {
						b = bytes.Repeat([]byte("X"), 1024)
					}
					res := fakeResponse(b)
					res.ContentLength = int64(len(data))
					return res, nil
				}
				if header == "bytes=1024-" {
					res := fakeResponse(data[1024:])
					res.StatusCode = 206
					res.Header.Set("Content-Range", fmt.Sprintf("bytes 1024-%d/%d", len(data)-1, len(data)))
					return res, nil
				}
				if header == "" && (mode == "corrupt" || mode == "bad-prefix") {
					return fakeResponse(data), nil
				}
				return nil, fmt.Errorf("unexpected fallback range %q", header)
			})
			final := 0
			report := func(n, _ int, _ object) error {
				if n == part.size {
					final++
				}
				return nil
			}
			err := m.downloadModel(&transfer{ctx: t.Context()}, urls, target, part, 0, report, true)
			want := int32(2)
			if mode == "bad-prefix" {
				want++
			}
			if err != nil || !part.valid(target) || attempts.Load() != want || final != 1 {
				t.Fatal(err, attempts.Load(), final)
			}
		})
	}
}

func TestCoreMLManifestRaceChecksDigest(t *testing.T) {
	m := fixture(t)
	data := []byte("manifest")
	part := modelPart{"Manifest.json", len(data), digest(data)}
	urls := mirror.Raw("https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/" + coreRevision + "/native/DepthAnythingV2SmallF16.mlpackage/" + part.name)
	dest := filepath.Join(t.TempDir(), part.name)
	if len(urls) != 4 {
		t.Fatal(urls)
	}
	var calls atomic.Int32
	bad := make(chan struct{})
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		if r.URL.String() == urls[0] {
			close(bad)
			return fakeResponse([]byte("corrupt!")), nil
		}
		if r.URL.String() == urls[3] {
			<-bad
			return fakeResponse(data), nil
		}
		<-r.Context().Done()
		return nil, r.Context().Err()
	})
	count := 0
	err := m.downloadModel(&transfer{ctx: t.Context()}, urls, dest, part, 0, func(n, _ int, _ object) error { count++; return nil }, false)
	if err != nil || !part.valid(dest) || count != 1 || calls.Load() > 4 {
		t.Fatal(err, calls.Load(), count)
	}
}

func TestModelRaceCancellation(t *testing.T) {
	m := fixture(t)
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	tx := &transfer{ctx: ctx, cancel: cancel}
	urls := []string{"https://huggingface.co/model", "https://hf-mirror.com/model"}
	started := make(chan bool, 2)
	var stopped atomic.Int32
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		started <- true
		<-r.Context().Done()
		stopped.Add(1)
		return nil, r.Context().Err()
	})
	dest := filepath.Join(t.TempDir(), "model.part")
	if err := tx.control("pause"); err != nil {
		t.Fatal(err)
	}
	done := make(chan error, 1)
	go func() {
		done <- m.downloadModel(tx, urls, dest, onnx, 0, func(int, int, object) error { return errors.New("unexpected progress") }, true)
	}()
	select {
	case <-started:
		t.Fatal("started while paused")
	case <-time.After(10 * time.Millisecond):
	}
	if err := tx.control("resume"); err != nil {
		t.Fatal(err)
	}
	for range urls {
		select {
		case <-started:
		case <-time.After(2 * time.Second):
			t.Fatal("probe did not start")
		}
	}
	if err := tx.control("cancel"); err != nil {
		t.Fatal(err)
	}
	select {
	case err := <-done:
		if err == nil || stopped.Load() != 2 {
			t.Fatal(err, stopped.Load())
		}
	case <-time.After(2 * time.Second):
		t.Fatal("selection ignored cancellation")
	}
	if _, err := os.Lstat(dest); !os.IsNotExist(err) {
		t.Fatal("probe created a partial file", err)
	}
}
