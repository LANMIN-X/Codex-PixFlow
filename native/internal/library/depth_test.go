package library

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"image"
	"image/color"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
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
	requests := 0
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		for _, part := range coreParts {
			if r.URL.String() == "https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/"+coreRevision+"/native/DepthAnythingV2SmallF16.mlpackage/"+part.name {
				requests++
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
	if err := install(); err != nil || requests != len(coreParts) {
		t.Fatal("cached model downloaded again", requests, err)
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
