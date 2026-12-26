package library

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image"
	"image/color"
	"image/gif"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
)

type roundTrip func(*http.Request) (*http.Response, error)

func (f roundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func fakeResponse(b []byte) *http.Response {
	return &http.Response{StatusCode: 200, ContentLength: int64(len(b)), Body: io.NopCloser(bytes.NewReader(b)), Header: make(http.Header)}
}
func fixture(t *testing.T) *Manager {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("FLOW_DATA", dir)
	m := New(filepath.Join("..", "..", ".."), dir)
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) { return nil, errors.New("unexpected network request") })
	return m
}
func marshal(t *testing.T, v any) []byte {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return b
}
func samplePNG(t *testing.T) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, 8, 4))
	for y := 0; y < 4; y++ {
		for x := 0; x < 8; x++ {
			c := color.NRGBA{R: 255, A: 255}
			if x >= 4 {
				c = color.NRGBA{B: 255, A: 255}
			}
			img.SetNRGBA(x, y, c)
		}
	}
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}
func fixtureCatalog(b []byte) object {
	sha := digest(b)
	asset := object{"path": "previews/fixture.png", "source": "vane", "bytes": len(b), "frames": 1, "size": []int{8, 4}}
	entry := func(id string, x int) object {
		return object{"name": id, "text": "description", "kind": "style", "group": "demo", "image": strings.Repeat(id, 64), "cover": object{"asset": sha, "crop": []int{x, 0, x + 4, 4}}}
	}
	return object{"version": "3.1.0", "collection": "pixflow-style-collection", "originalOnly": true, "gallerySchema": 1, "examples": object{}, "assets": object{sha: asset}, "presets": []object{entry("a", 0), entry("b", 4)}}
}

const transferKey = "bc3618f4-4485-49cf-b675-7353d0993908"

func TestGalleryIncrementalTransaction(t *testing.T) {
	m := fixture(t)
	empty, err := m.cached("catalog")
	if err != nil || obj(empty["catalog"]) != nil || empty["missing"] != 0 {
		t.Fatal(empty, err)
	}
	raw := samplePNG(t)
	doc := fixtureCatalog(raw)
	metadata := marshal(t, doc)
	source := raw
	var calls atomic.Int32
	var routes sync.Map
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.String() == remote+styleFile {
			return fakeResponse(metadata), nil
		}
		if !strings.HasSuffix(r.URL.Path, "/previews/fixture.png") || r.Header.Get("Authorization") != "" {
			return nil, errors.New("untrusted source request")
		}
		calls.Add(1)
		routes.Store(r.URL.String(), true)
		return fakeResponse(source), nil
	})
	install := func() error {
		_, e := m.update(context.Background(), "catalog", transferKey, func(object) error { return nil })
		return e
	}
	if e := install(); e != nil {
		t.Fatal(e)
	}
	initial := calls.Load()
	var unique int32
	routes.Range(func(_, _ any) bool { unique++; return true })
	if initial < 1 || initial != unique {
		t.Fatal("same source fetched twice")
	}
	cache, err := m.gallery()
	if err != nil || len(cache.Covers) != 2 {
		t.Fatal(err)
	}
	for k, d := range cache.Covers {
		imageData := m.cover("style-covers", d)
		frame, _, e := image.Decode(bytes.NewReader(imageData))
		if e != nil || frame.Bounds().Size() != image.Pt(4, 4) {
			t.Fatal(e)
		}
		red, _, blue, _ := frame.At(1, 1).RGBA()
		if (red > blue) != (k[0] == 'a') {
			t.Fatal("wrong crop")
		}
	}
	if err := install(); err != nil || calls.Load() != initial {
		t.Fatal(err, "unchanged covers redownloaded")
	}
	path := filepath.Join(m.cache, "style-covers-v1", cache.Covers[strings.Repeat("a", 64)]+".webp")
	if err = os.WriteFile(path, []byte("bad"), 0600); err != nil {
		t.Fatal(err)
	}
	damaged, err := m.cached("catalog")
	if err != nil || damaged["missing"] != 1 {
		t.Fatal(damaged, err)
	}
	source = []byte("invalid")
	if e := install(); e == nil {
		t.Fatal("accepted corrupt original")
	}
	current, e := m.gallery()
	if e != nil || !reflect.DeepEqual(current, cache) {
		t.Fatal("failed install modified gallery")
	}
	source = raw
	if e = install(); e != nil {
		t.Fatal(e)
	}
	if n := len(m.readyCovers(cache)); n != 2 {
		t.Fatal(n)
	}
	doc["version"] = "3.0.1"
	metadata = marshal(t, doc)
	if e = install(); e == nil {
		t.Fatal("accepted older catalog")
	}
	doc["version"] = "3.1.0"
	doc["presets"].([]object)[0]["text"] = "updated"
	metadata = marshal(t, doc)
	checked, e := m.check(context.Background(), "catalog")
	if e != nil || checked["update"] != "3.1.0" {
		t.Fatal(checked, e)
	}
}
func TestRestrictGalleryPathsAndBounds(t *testing.T) {
	b := samplePNG(t)
	for _, bad := range []object{{"path": "previews/../x.png"}, {"path": "previews/z%2fx.png"}, {"path": "previews/x.png?1"}, {"source": "untrusted"}, {"size": []int{50000, 2}}, {"frames": 0}, {"bytes": 0}} {
		doc := fixtureCatalog(b)
		asset := obj(obj(doc["assets"])[digest(b)])
		for k, v := range bad {
			asset[k] = v
		}
		if err := ValidateCatalog(styleFile, marshal(t, doc)); err == nil {
			t.Fatal(bad)
		}
	}
	svg := func(body string) []byte {
		return []byte(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="4">` + body + `</svg>`)
	}
	for _, unsafe := range []string{`<script/>`, `<path fill="url(https://example.org)" d="M0,0"/>`, `<image href="file:///x"/>`} {
		if _, e := rasterSVG(svg(unsafe), 8, 4); e == nil {
			t.Fatal(unsafe)
		}
	}
	if _, e := rasterSVG(svg(`<circle cx="3" cy="2" r="2" fill="#f00"/>`), 8, 4); e != nil {
		t.Fatal(e)
	}
}
func TestAnimatedCover(t *testing.T) {
	var src bytes.Buffer
	f := image.NewPaletted(image.Rect(0, 0, 8, 4), color.Palette{color.Black, color.White})
	g := image.NewPaletted(f.Bounds(), f.Palette)
	g.SetColorIndex(0, 0, 1)
	if err := gif.EncodeAll(&src, &gif.GIF{Image: []*image.Paletted{f, g}, Delay: []int{5, 10}}); err != nil {
		t.Fatal(err)
	}
	var entry object
	if err := decode([]byte(`{"size":[8,4],"frames":2,"path":"previews/cover.gif"}`), &entry); err != nil {
		t.Fatal(err)
	}
	frames, e := decodeAsset(src.Bytes(), entry)
	if e != nil {
		t.Fatal(e)
	}
	b, e := frames.render(nil)
	if e != nil || !webp(b) || bytes.Count(b, []byte("ANMF")) != 2 {
		t.Fatal(e)
	}
}
func TestWorkflowCompatibilityAndCancellation(t *testing.T) {
	m := fixture(t)
	cache, err := m.workflows()
	if err != nil || cache["bundled"] != true {
		t.Fatal(cache, err)
	}
	original := obj(cache["catalog"])
	baseline := marshal(t, original)
	if !CompatibleWorkflows(baseline, baseline) {
		t.Fatal("bundled templates invalid")
	}
	doc := object{"version": original["version"], "collection": original["collection"], "templates": []object{{"group": "Vane other", "name": "demo", "text": "sample"}}}
	if CompatibleWorkflows(baseline, marshal(t, doc)) {
		t.Fatal("accepted retired collection")
	}
	doc["templates"].([]object)[0]["group"] = "new"
	content := append(marshal(t, doc), bytes.Repeat([]byte(" "), 100000)...)
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.String() != remote+workflowFile {
			return nil, errors.New("wrong resource channel")
		}
		return fakeResponse(content), nil
	})
	_, e := m.update(context.Background(), "workflows", transferKey, func(msg object) error {
		if has(msg, "done") {
			return m.control(transferKey, "cancel")
		}
		return nil
	})
	if e == nil || m.active != nil {
		t.Fatal(e)
	}
	cache, err = m.workflows()
	if err != nil || cache["bundled"] != true {
		t.Fatal(cache, err)
	}
	if m.control(transferKey, "resume") == nil {
		t.Fatal("resumed a finished download")
	}
	update := func() string {
		req := httptest.NewRequest(http.MethodPost, "/libraries/update", strings.NewReader(`{"name":"workflows","id":"`+transferKey+`"}`))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		if !m.Handle(w, req) || w.Code != 200 || w.Header().Get("Content-Type") != "application/x-ndjson" {
			t.Fatal(w.Code)
		}
		return w.Body.String()
	}
	if res := update(); !strings.Contains(res, `"complete":true`) || !strings.Contains(res, `"started":true`) {
		t.Fatal(res)
	}
	content = []byte("{}")
	if res := update(); strings.Contains(res, `"complete"`) || !strings.Contains(res, `"error"`) {
		t.Fatal(res)
	}
	cache, err = m.workflows()
	if err != nil || cache["bundled"] != false {
		t.Fatal(cache, err)
	}
}

func TestSVGColor(t *testing.T) {
	img, err := rasterSVG([]byte(`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="7" fill="#123456"/></svg>`), 16, 16)
	if err != nil {
		t.Fatal(err)
	}
	if got := color.NRGBAModel.Convert(img.At(8, 8)); got != (color.NRGBA{R: 0x12, G: 0x34, B: 0x56, A: 255}) {
		t.Fatal(got)
	}
}
