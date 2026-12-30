package resolution

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestTileContent(t *testing.T) {
	im := image.NewNRGBA(image.Rect(0, 0, 299, 299))
	fill := func(r image.Rectangle, level uint8) {
		draw.Draw(im, r, image.NewUniform(color.NRGBA{level, level, level, 255}), image.Point{}, draw.Src)
	}
	fill(im.Bounds(), 160)
	ref := measureContent(im)
	fill(im.Bounds(), 171)
	if !ref.lowDetail() || ref.check(im) != nil {
		t.Fatal("exposure drift rejected")
	}
	fill(image.Rect(80, 60, 155, 112), 55)
	if ref.check(im) == nil {
		t.Fatal("new object passed")
	}
	for y := range im.Bounds().Dy() {
		for x := range im.Bounds().Dx() {
			v := uint8(120 + 80*((x+y)%2))
			im.SetNRGBA(x, y, color.NRGBA{v, v, v, 255})
		}
	}
	if ref.check(im) == nil {
		t.Fatal("new texture passed")
	}
	busy := neutral()
	other := measureContent(busy)
	if other.lowDetail() || other.check(busy) != nil || other.check(im) == nil {
		t.Fatal("composition check")
	}
}

func TestRejectedTileResume(t *testing.T) {
	for _, bad := range []int{0, 1, 2, 3} {
		t.Run(strconv.Itoa(bad+1), func(t *testing.T) {
			e, j, r := runSetup(t, 4)
			src := neutral()
			p, err := split(dims(src.Bounds()), 4)
			if err != nil {
				t.Fatal(err)
			}
			draw.Draw(src, p.Frames[bad], image.NewUniform(color.NRGBA{160, 160, 160, 255}), image.Point{}, draw.Src)
			raw, err := encode(src)
			if err != nil {
				t.Fatal(err)
			}
			r["refs"] = []any{"data:image/png;base64," + base64.StdEncoding.EncodeToString(raw)}
			wrong, err := encode(frameImage(neutral(), p.Frames[bad]))
			if err != nil {
				t.Fatal(err)
			}
			count := 0
			update := func(m M) { merge(j, m) }
			_, err = e.Run(t.Context(), j, r, update, func(_ context.Context, prompt string, refs [][]byte) ([]byte, M, error) {
				count++
				if count == bad+1 {
					if len(refs) != 1 || strings.Contains(prompt, "图 2") || strings.Contains(prompt, "图 3") {
						t.Fatal("unexpected extra reference")
					}
					return wrong, M{}, nil
				}
				return refs[0], M{}, nil
			})
			if err == nil || count != bad+1 || !strings.Contains(err.Error(), "V7 拒收") {
				t.Fatalf("calls %d err %v", count, err)
			}
			dir := filepath.Join(e.dir, "重构原片", str(j["id"]))
			paths, _ := filepath.Glob(filepath.Join(dir, "V7拒收-*.png"))
			if len(paths) != 1 {
				t.Fatal(paths)
			}
			saved, err := os.ReadFile(paths[0])
			if err != nil || !bytes.Equal(saved, wrong) {
				t.Fatal("rejected bytes lost")
			}
			resume := func() M {
				j["state"] = "error"
				j = clone(j)
				e = New(e.dir)
				body := resumeBody(e, j)
				req, err := e.Prepare(body, []M{j}, true)
				if err != nil {
					t.Fatal(err, body)
				}
				j["state"] = "running"
				return req
			}
			req := resume()
			if number(obj(req["_resumeSummary"])["maxCalls"]) != 1 {
				t.Fatal("unexpected budget")
			}
			if bad == 0 || bad == 1 {
				code := "network"
				if bad == 1 {
					code = "moderation"
				}
				_, err = e.Run(t.Context(), j, req, update, func(_ context.Context, _ string, _ [][]byte) ([]byte, M, error) {
					return nil, M{"code": code}, errors.New(code)
				})
				if err == nil {
					t.Fatal("failure ignored")
				}
				j["state"] = "error"
				if bad == 1 {
					if resumeBody(e, j)["revision"] != nil {
						t.Fatal("moderation became retryable")
					}
					return
				}
				req = resume()
				if number(obj(req["_resumeSummary"])["maxCalls"]) != 1 {
					t.Fatal("network failure expanded budget")
				}
			}
			count = 0
			_, err = e.Run(t.Context(), j, req, update, func(_ context.Context, _ string, refs [][]byte) ([]byte, M, error) {
				count++
				if len(refs) != 1 {
					t.Fatal("extra references on retry")
				}
				return refs[0], M{}, nil
			})
			if bad == 3 {
				if err != nil || count != 1 {
					t.Fatal("final tile", err, count)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), "等待继续生成") || count != 1 {
				t.Fatalf("calls %d err %v", count, err)
			}
			req = resume()
			count = 0
			_, err = e.Run(t.Context(), j, req, update, func(_ context.Context, _ string, refs [][]byte) ([]byte, M, error) { count++; return refs[0], M{}, nil })
			if err != nil || count != 3-bad {
				t.Fatalf("remaining calls %d err %v", count, err)
			}
		})
	}
}
