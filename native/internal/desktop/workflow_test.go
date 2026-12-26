package desktop

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func sandbox(t *testing.T) *Service {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("FLOW_DATA", dir)
	t.Setenv("CODEX_HOME", filepath.Join(dir, "codex"))
	t.Setenv("FLOW_CODEX", filepath.Join(dir, "never-use-live-codex"))
	s, e := New(filepath.Join("..", "..", ".."))
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(s.Close)
	return s
}
func TestRestartAndArchive(t *testing.T) {
	s := sandbox(t)
	id := strings.Repeat("a", 32)
	name := id + ".png"
	data := apiPNG(t, 5, 4, 20)
	if e := os.WriteFile(filepath.Join(s.dir, name), data, 0600); e != nil {
		t.Fatal(e)
	}
	if e := s.persist(M{"id": id, "image": name, "state": "running", "saving": true}); e != nil {
		t.Fatal(e)
	}
	if e := s.restore(); e != nil {
		t.Fatal(e)
	}
	if j := s.jobs[id]; j["state"] != "done" || has(j, "saving") {
		t.Fatal(j)
	}
	raw, e := s.archive(M{"prefix": "样图", "ids": []any{id}})
	if e != nil {
		t.Fatal(e)
	}
	zr, e := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
	if e != nil {
		t.Fatal(e)
	}
	if len(zr.File) != 1 || zr.File[0].Name != "样图-001.png" {
		t.Fatal("archive name")
	}
	f, e := zr.File[0].Open()
	if e != nil {
		t.Fatal(e)
	}
	defer f.Close()
	got, e := io.ReadAll(f)
	if e != nil || !bytes.Equal(data, got) {
		t.Fatal("archive changed original")
	}
	for _, path := range []string{"/" + name, "/../" + name, "/images-api.json", "/server.py", "/native/update.pub", "/storage.json"} {
		w := httptest.NewRecorder()
		handled := s.Handle(w, httptest.NewRequest("GET", path, nil))
		if path == "/"+name {
			if !handled || !bytes.Equal(w.Body.Bytes(), data) {
				t.Error("image unavailable")
			}
		} else if handled && w.Code == 200 {
			t.Error("unexpected file", path)
		}
	}
	if _, e = s.action("/delete", id); e != nil {
		t.Fatal(e)
	}
	if _, e = os.Stat(filepath.Join(s.dir, name)); !os.IsNotExist(e) {
		t.Fatal("file remained")
	}
}
func TestLocalPreciseAndDeduplication(t *testing.T) {
	s := sandbox(t)
	item := M{"kind": "rect", "x": 0, "y": 0, "w": 500, "h": 500, "color": "#ffcc22", "radius": 0, "text": "", "size": 0, "weight": 0, "align": "left", "ellipsis": false}
	req := clone(M{"prompt": "fixture", "requestId": "12345678-1234-1234-1234-123456789abc", "alpha": false, "refs": []any{}, "uiTask": M{"kind": "recreate", "spec": "original", "version": 2}, "uiExact": true, "uiPlan": M{"sourceSize": []int{200, 100}, "plan": M{"supported": true, "background": "#ffffff", "items": []M{item}}}})
	job, e := s.enqueue(context.Background(), req, false)
	if e != nil {
		t.Fatal(e)
	}
	again, e := s.enqueue(context.Background(), req, false)
	if e != nil || job["id"] != again["id"] {
		t.Fatal("duplicate submission", e)
	}
	timeout := time.Now().Add(3 * time.Second)
	for time.Now().Before(timeout) {
		s.mu.Lock()
		saved := clone(s.jobs[str(job["id"])])
		s.mu.Unlock()
		if !busy(saved) {
			if saved["state"] != "done" || saved["uiPrecision"] != true {
				t.Fatal(saved)
			}
			file, e := s.original(saved)
			if e != nil {
				t.Fatal(e)
			}
			defer file.Close()
			img, e := png.Decode(file)
			if e != nil || img.Bounds().Size() != image.Pt(200, 100) {
				t.Fatal(e)
			}
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("local render timed out")
}
func TestGIFAndSize(t *testing.T) {
	img := image.NewNRGBA(image.Rect(0, 0, 128, 64))
	img.SetNRGBA(0, 0, color.NRGBA{R: 255, A: 255})
	var out bytes.Buffer
	if e := png.Encode(&out, img); e != nil {
		t.Fatal(e)
	}
	j := M{"localGif": true, "gif": M{"frame_count": 2, "frame_duration_ms": 100}}
	_, ext, _, e := prepareResult(j, out.Bytes())
	if e != nil || ext != "gif" {
		t.Fatal(e)
	}
	if _, _, _, e = prepareResult(j, apiPNG(t, 128, 64, 0)[:8]); e == nil {
		t.Error("accepted truncated sheet")
	}
	_, _, info, e := prepareResult(M{"targetRatio": []int{1, 1}}, out.Bytes())
	if e != nil || !has(info, "sizeWarning") {
		t.Fatal("missing warning")
	}
}
func TestAnalysisAndFields(t *testing.T) {
	s := sandbox(t)
	if e := s.checkAnalysis("白色画布，裸色背景"); e != nil {
		t.Fatal(e)
	}
	if e := s.checkAnalysis("ＮＳＦＷ"); e == nil {
		t.Fatal("missed normalized term")
	}
	if e := s.checkAnalysis("n.u.d.e"); e == nil {
		t.Fatal("missed spaced term")
	}
	for _, v := range []M{{"provider": "invalid"}, {"alpha": 0}, {"requestId": "malformed"}, {"_resumeID": "xx"}, {"gif": M{"frame_count": 2, "frame_duration_ms": 25}}, {"outputSize": []any{12000, 12000}}, {"rebuild": "depthImage"}, {"uiPlan": M{}}} {
		if e := validate(merge(M{"prompt": "safe", "alpha": false, "refs": []any{}}, v)); e == nil {
			t.Errorf("accepted %v", v)
		}
	}
}
func TestInFlightWatchAndCancel(t *testing.T) {
	s := sandbox(t)
	id := id32()
	req := "12345678-1234-1234-1234-123456789abc"
	s.mu.Lock()
	s.jobs[id] = M{"id": id, "requestId": req, "state": "waiting"}
	s.order = []string{id}
	s.mu.Unlock()
	if _, e := s.action("/cancel", id); e != nil {
		t.Fatal(e)
	}
	for watch, n := range map[string]int{"active": 0, id: 1, req: 1} {
		w := httptest.NewRecorder()
		s.Handle(w, httptest.NewRequest("GET", "/jobs/"+watch, nil))
		var response M
		if json.Unmarshal(w.Body.Bytes(), &response) != nil || len(arr(response["items"])) != n || num(response["total"]) != 1 {
			t.Fatal(watch, w.Body.String())
		}
	}
}
