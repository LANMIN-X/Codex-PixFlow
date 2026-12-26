package resolution

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func tempDir(t *testing.T) string {
	t.Helper()
	dir, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	return dir
}
func runSetup(t *testing.T, n int) (*Engine, M, M) {
	t.Helper()
	dir := tempDir(t)
	e := New(dir)
	src, err := encode(neutral())
	if err != nil {
		t.Fatal(err)
	}
	req, err := e.Prepare(M{"alpha": false, "resolution": M{"tiles": n, "neighborGuide": true}, "workflow": M{"nodeId": 1, "tabId": "tab"}, "refs": []any{"data:image/png;base64," + base64.StdEncoding.EncodeToString(src)}}, nil, false)
	if err != nil {
		t.Fatal(err)
	}
	return e, M{"state": "running", "folder": dir, "id": token(), "time": 123, "workflow": req["workflow"]}, req
}
func TestReplayAllGrids(t *testing.T) {
	original := neutral()
	for _, n := range counts {
		t.Run(fmt.Sprint(n), func(t *testing.T) {
			dir := filepath.Join(tempDir(t), "原片 重放")
			receipt, err := Replay(t.Context(), ReplayOptions{Out: dir, Fixture: n, NoGuard: n != 16, KeepPure: n == 16})
			if err != nil {
				t.Fatal(err)
			}
			if receipt["generateCalls"] != 0 || size(receipt["outputSize"]) != dims(original.Bounds()) || receipt["algorithm"] != Version {
				t.Fatal(receipt)
			}
			path := "full.png"
			if n == 16 {
				path = "pure.png"
			}
			raw, err := os.ReadFile(filepath.Join(dir, path))
			if err != nil {
				t.Fatal(err)
			}
			im, err := decode(raw)
			if err != nil {
				t.Fatal(err)
			}
			compare(t, im, original)
			if n == 2 {
				// Round-trip the permanent archive instead of staging generated fixtures again.
				replay, err := Replay(t.Context(), ReplayOptions{Out: filepath.Join(dir, "再次重放"), Layout: filepath.Join(dir, str(receipt["archive"]))})
				if err != nil {
					t.Fatal(err)
				}
				if replay["sha256"] != receipt["sha256"] || replay["generateCalls"] != 0 {
					t.Fatal(replay)
				}
			}
		})
	}
}
func compare(t *testing.T, im, source *image.NRGBA) {
	t.Helper()
	if im.Bounds() != source.Bounds() {
		t.Fatal(im.Bounds())
	}
	var largest int
	for i, x := range source.Pix {
		largest = max(largest, abs(int(x)-int(im.Pix[i])))
	}
	if largest > 1 {
		t.Fatalf("unaltered crop changed by %d levels", largest)
	}
}
func interrupt(t *testing.T, code string) (*Engine, M, M, [][]byte) {
	t.Helper()
	e, j, r := runSetup(t, 16)
	var originals [][]byte
	calls := 0
	result, err := e.Run(t.Context(), j, r, func(m M) { merge(j, m) }, func(ctx context.Context, prompt string, refs [][]byte) ([]byte, M, error) {
		calls++
		if calls == 2 {
			snapshot := clone(j)
			e.Snapshot(snapshot)
			if number(obj(snapshot["resolutionPreview"])["received"]) != 1 {
				t.Fatal("missing live preview")
			}
			w := httptest.NewRecorder()
			if !e.Handle(w, httptest.NewRequest("GET", "/resolution-preview/"+str(j["id"])+"/0.jpg", nil)) || w.Code != 200 || !bytes.HasPrefix(w.Body.Bytes(), []byte{255, 216}) {
				t.Fatal("invalid preview")
			}
		}
		if calls == 3 {
			return nil, M{"code": code, "denied": denied(code)}, errors.New("模拟中断")
		}
		originals = append(originals, refs[0])
		return refs[0], M{"model": "offline"}, nil
	})
	if result != nil || err == nil || calls != 3 {
		t.Fatalf("stop at third call: calls %d err %v", calls, err)
	}
	j["state"] = "error"
	j = clone(j)
	e = New(e.dir)
	w := httptest.NewRecorder()
	e.Handle(w, httptest.NewRequest("GET", "/resolution-preview/"+str(j["id"])+"/0.jpg", nil))
	if w.Code != 404 {
		t.Fatal("stale preview")
	}
	return e, j, r, originals
}
func resumeBody(e *Engine, j M) M {
	snapshot := clone(j)
	e.Snapshot(snapshot)
	summary := obj(snapshot["resolutionResume"])
	return M{"id": j["id"], "revision": snapshot["resolutionResumeRevision"], "remaining": summary["remaining"], "maxCalls": summary["maxCalls"]}
}
func TestNetworkRecovery(t *testing.T) {
	e, j, _, _ := interrupt(t, "network")
	payload := resumeBody(e, j)
	if payload["remaining"] != 14 || payload["maxCalls"] != 42 {
		t.Fatal(payload)
	}
	stale := clone(payload)
	stale["revision"] = "stale"
	if _, err := e.Prepare(stale, []M{j}, true); !errors.Is(err, ErrStale) {
		t.Fatal("old revision accepted", err)
	}
	req, err := e.Prepare(payload, []M{j}, true)
	if err != nil {
		t.Fatal(err)
	}
	if len(list(req["_resumeReports"])) != 2 {
		t.Fatal("missing usage history")
	}
	calls := 0
	j["state"] = "running"
	raw, err := e.Run(t.Context(), j, req, func(m M) { merge(j, m) }, func(ctx context.Context, prompt string, refs [][]byte) ([]byte, M, error) {
		calls++
		return refs[0], M{}, nil
	})
	if err != nil || calls != 14 {
		t.Fatalf("resume calls %d err %v", calls, err)
	}
	im, err := decode(raw)
	if err != nil {
		t.Fatal(err)
	}
	compare(t, im, neutral())
	if obj(j["resolution"])["assemblyMethod"] != "v7" {
		t.Fatal("V7 inactive")
	}
	name := str(j["id"]) + ".png"
	j["image"] = name
	if err = os.WriteFile(filepath.Join(e.dir, name), raw, 0600); err != nil {
		t.Fatal(err)
	}
	if err = e.Finish(j, raw); err != nil {
		t.Fatal(err)
	}
	if obj(obj(j["resolution"])["rawArchive"])["complete"] != true {
		t.Fatal("output missing")
	}
}
func TestPolicyStopAndUnmodifiedExport(t *testing.T) {
	for _, code := range []string{"moderation", "refusal"} {
		t.Run(code, func(t *testing.T) {
			e, j, r, originals := interrupt(t, code)
			snapshot := clone(j)
			e.Snapshot(snapshot)
			stop := obj(snapshot["resolutionStop"])
			if snapshot["resolutionResume"] != nil || stop["code"] != code || stop["saved"] != 2 || stop["exportable"] != true {
				t.Fatal(stop)
			}
			if _, err := e.Prepare(resumeBody(e, j), []M{j}, true); err == nil {
				t.Fatal("resumed after refusal")
			}
			if _, err := e.Prepare(r, []M{j}, false); err == nil {
				t.Fatal("same source resubmission accepted")
			}
			c, err := e.openCheckpoint(str(j["id"]), false)
			if err != nil {
				t.Fatal(err)
			}
			defer c.close()
			p, err := split(pair{640, 384}, 16)
			if err != nil {
				t.Fatal(err)
			}
			for n := 0; n < 2; n++ {
				f, err := os.CreateTemp(e.dir, "*.zip")
				if err != nil {
					t.Fatal(err)
				}
				if err = zipPartial(f, c, p); err != nil {
					t.Fatal(err)
				}
				if err = f.Close(); err != nil {
					t.Fatal(err)
				}
				z, err := zip.OpenReader(f.Name())
				if err != nil {
					t.Fatal(err)
				}
				if len(z.File) != 3 {
					t.Fatal("incomplete archive")
				}
				for i, file := range z.File {
					r, err := file.Open()
					if err != nil {
						t.Fatal(err)
					}
					data, err := io.ReadAll(r)
					r.Close()
					if err != nil {
						t.Fatal(err)
					}
					if i < 2 {
						if !bytes.Equal(data, originals[i]) {
							t.Fatal("changed original")
						}
					} else {
						var meta M
						if json.Unmarshal(data, &meta) != nil || len(list(meta["tiles"])) != 2 || size(meta["grid"]) != p.Grid {
							t.Fatal("missing coordinates")
						}
					}
				}
				z.Close()
			}
			if err = write(c.base, "tile-00", originals[1], true); err != nil {
				t.Fatal(err)
			}
			f, err := os.CreateTemp(e.dir, "*.zip")
			if err != nil {
				t.Fatal(err)
			}
			defer f.Close()
			if zipPartial(f, c, p) == nil {
				t.Fatal("exported corrupt return")
			}
		})
	}
}
func TestCheckpointAndArchiveIntegrity(t *testing.T) {
	e, j, _, _ := interrupt(t, "network")
	payload := resumeBody(e, j)
	c, err := e.openCheckpoint(str(j["id"]), false)
	if err != nil {
		t.Fatal(err)
	}
	defer c.close()
	data, err := c.checked(0)
	if err != nil {
		t.Fatal(err)
	}
	data[len(data)/2] ^= 1
	if err = write(c.base, "tile-00", data, true); err != nil {
		t.Fatal(err)
	}
	if _, err = e.Prepare(payload, []M{j}, true); err == nil {
		t.Fatal("changed tile accepted")
	}
	manifest, err := read(c.base, "manifest.json", maxMeta)
	if err != nil {
		t.Fatal(err)
	}
	if err = write(c.base, "manifest.json", bytes.Replace(manifest, []byte("tiled-edits-v7"), []byte("tiled-edits-v2"), 1), true); err != nil {
		t.Fatal(err)
	}
	if _, err = e.openCheckpoint(str(j["id"]), false); err == nil {
		t.Fatal("forged algorithm accepted")
	}
}
func TestPreflight(t *testing.T) {
	e := New(tempDir(t))
	for _, s := range []pair{{0, 42}, {12, 12}, {12001, 30}, {9000, 4000}} {
		if m, err := e.preflight(s, 2); err == nil && m["eligible"] == true {
			t.Fatal(s)
		}
	}
	p, err := split(pair{640, 384}, 4)
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range []pair{{500, 250}, {1, 1}, {9000, 9000}} {
		if p.checkReturn(0, s, "", nil) == nil {
			t.Fatal(s)
		}
	}
	w := httptest.NewRecorder()
	r := httptest.NewRequest("POST", "/resolution/preflight", bytes.NewBufferString(`{"size":[640,384],"tiles":16}`))
	r.Header.Set("Content-Type", "application/json")
	if !e.Handle(w, r) || w.Code != 200 || !bytes.Contains(w.Body.Bytes(), []byte(`"eligible":true`)) {
		t.Fatal(w.Body.String())
	}
}
func TestImmutable(t *testing.T) {
	dir := tempDir(t)
	root, err := rootAt(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	name := "第一块.png"
	first := []byte("original")
	for i := 0; i < 2; i++ {
		if err = immutable(root, name, first); err != nil {
			t.Fatal(err)
		}
	}
	if err = immutable(root, name, []byte("different")); err == nil {
		t.Fatal("overwritten")
	}
	b, err := read(root, name, 100)
	if err != nil || !bytes.Equal(b, first) {
		t.Fatal(err)
	}
	if err = os.Symlink(tempDir(t), filepath.Join(dir, rawFolder)); err != nil {
		t.Skip(err)
	}
	if _, err = archiveDir(dir, token(), true); err == nil {
		t.Fatal("followed link")
	}
}

func TestBidirectionalRegistration(t *testing.T) {
	// Known nonzero translation with a color bias and clipped borders. The
	// returned detail cannot be recovered by the pixel-identical fast path.
	a := luma(neutral().SubImage(image.Rect(20, 30, 205, 183)).(*image.NRGBA))
	b := a.empty()
	for i := range b.v {
		x, y := i%b.w, i/b.w
		b.v[i] = float32(a.get(x-4, y+3)*.96 + 3)
	}
	twice := blank(2*b.w, 2*b.h)
	for i := range twice.v {
		twice.v[i] = float32(b.at(float64(i%twice.w)*.5, float64(i/twice.w)*.5))
	}
	f, _, report, err := register(t.Context(), a, b, twice)
	if err != nil {
		t.Fatal(err)
	}
	var distances []float64
	for y := 25; y < a.h-25; y += 5 {
		for x := 25; x < a.w-25; x += 5 {
			distances = append(distances, f.get(y*a.w+x).sub(vec{4, -3}).length())
		}
	}
	if median(distances) > 1.2 {
		t.Fatalf("shift error %v: %v", median(distances), report)
	}
	t.Log("median displacement error in source pixels", median(distances), report)
}
func TestAuthenticatedLegacyBranches(t *testing.T) {
	for _, algo := range []string{"tiled-edits-v1", "tiled-edits-v2", "tiled-edits-v3", native} {
		t.Run(algo, func(t *testing.T) {
			e, j, r := runSetup(t, 2)
			pattern := neutral()
			if algo == native {
				// The historical fixed-grid mode demands strong contours on
				// both axes. Give it a broad spread of orthogonal edges.
				for y := 0; y < 384; y++ {
					for x := 0; x < 640; x++ {
						i := pattern.PixOffset(x, y)
						if (x/23+y/17)%2 == 0 {
							clear(pattern.Pix[i : i+3])
						}
					}
				}
				flat := image.NewNRGBA(pattern.Bounds())
				if verifyFixed(flat, flat, flat.Bounds()) == nil {
					t.Fatal("accepted featureless native input")
				}
				if verifyFixed(pattern, flat, pattern.Bounds()) == nil {
					t.Fatal("accepted changed native position")
				}
			}
			src, err := encode(pattern)
			if err != nil {
				t.Fatal(err)
			}
			p, err := split(pair{640, 384}, 2)
			if err != nil {
				t.Fatal(err)
			}
			c, err := e.begin(str(j["id"]), r, src, p)
			if err != nil {
				t.Fatal(err)
			}
			c.data["algorithm"] = algo
			delete(c.data, "focusProtection")
			c.data["legacy"] = algo == "tiled-edits-v1"
			for i, f := range p.Frames {
				data, err := encode(frameImage(pattern, f))
				if err != nil {
					t.Fatal(err)
				}
				block := M{"side": p.label(i), "selectedAttempt": 1, "accepted": true, "returnedSize": dims(f), "placement": "grid", "attempts": []M{{"number": 1, "state": "usable", "placement": "grid", "issues": []any{}}}}
				if algo == native {
					block["placement"] = "native"
					block["nativeRect"] = rect(p.Boxes[i])
				}
				if err = c.accept(i, data, block); err != nil {
					t.Fatal(err)
				}
			}
			c.close()
			j["state"] = "error"
			j["resolution"] = M{"tiles": 2, "sourceSize": p.Size, "grid": p.Grid, "nativePaste": algo == native}
			req, err := e.Prepare(resumeBody(e, j), []M{j}, true)
			if err != nil {
				t.Fatal(err)
			}
			j["state"] = "running"
			result, err := e.Run(t.Context(), j, req, func(m M) { merge(j, m) }, func(context.Context, string, [][]byte) ([]byte, M, error) {
				t.Fatal("legacy replay dispatched")
				return nil, nil, nil
			})
			if err != nil || len(result) == 0 {
				t.Fatal(err)
			}
			cfg := obj(j["resolution"])
			if cfg["assemblyVersion"] != algo || cfg["assemblyMethod"] == "v7" {
				t.Fatal("wrong branch", cfg["assemblyVersion"])
			}
		})
	}
}
