package resolution

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/color"
	"os"
	"path/filepath"
	"time"
)

// ReplayOptions is only used by the offline tool. A nonzero Fixture creates
// deterministic neutral crops in place of external input.
type ReplayOptions struct {
	Layout, Source, Out, LegacyCanvas string
	Fixture                           int
	NoGuard, KeepPure                 bool
}

type viewport struct {
	x, y, density float64
	size          pair
}

func readViewport(path string, source pair) (viewport, error) {
	raw, err := fromFile(path, 16384)
	if err != nil {
		return viewport{}, err
	}
	var v struct {
		Map  []float64
		Size []int
	}
	if json.Unmarshal(raw, &v) != nil || len(v.Map) != 3 || len(v.Size) != 2 {
		return viewport{}, errors.New("旧成图裁窗格式无效")
	}
	x, y, d := v.Map[0], v.Map[1], v.Map[2]
	w, h := v.Size[0], v.Size[1]
	if x < 0 || y < 0 || d <= 0 || min(w, h) < 1 || max(w, h) > 12000 || w*h > 32000000 || x+float64(w-1)/d > float64(source[0]) || y+float64(h-1)/d > float64(source[1]) {
		return viewport{}, errors.New("旧成图裁窗无效")
	}
	return viewport{x, y, d, pair{w, h}}, nil
}

func neutral() *image.NRGBA {
	im := image.NewNRGBA(image.Rect(0, 0, 640, 384))
	for y := 0; y < 384; y++ {
		for x := 0; x < 640; x++ {
			v := x*x/171 + y*y/113 + x*y/211
			im.SetNRGBA(x, y, color.NRGBA{uint8(x/2 + y + v), uint8(3*y + x/3 + v/2), uint8(2*x - y/2 + v/3), 255})
		}
	}
	return im
}
func fromFile(path string, limit int) ([]byte, error) {
	dir, err := filepath.Abs(filepath.Dir(path))
	if err != nil {
		return nil, err
	}
	dir, err = filepath.EvalSymlinks(dir)
	if err != nil {
		return nil, err
	}
	r, err := rootAt(dir)
	if err != nil {
		return nil, err
	}
	defer r.Close()
	return read(r, filepath.Base(path), limit)
}
func frameOrigin(row M) (pair, error) {
	if v, ok := row["inputFrameOrigin"]; ok && len(list(v)) == 2 {
		return size(v), nil
	}
	if a := list(row["editSourceRect"]); len(a) >= 2 {
		return size(a[:2]), nil
	}
	a, b := list(row["originalPixelRectangle"]), list(row["usableCropInEditFrame"])
	if len(a) >= 2 && len(b) >= 2 {
		return pair{number(a[0]) - number(b[0]), number(a[1]) - number(b[1])}, nil
	}
	return pair{}, errors.New("缺少真实裁片起点")
}
func Replay(ctx context.Context, o ReplayOptions) (M, error) {
	var source []byte
	var src *image.NRGBA
	var input *os.Root
	var layout M
	var err error
	n := o.Fixture
	guard := !o.NoGuard
	if n != 0 {
		if !validCount(n) || o.Layout != "" || o.Source != "" {
			return nil, errors.New("中性样例请只指定有效块数")
		}
		src = neutral()
		source, err = encode(src)
		if err != nil {
			return nil, err
		}
	} else {
		raw, err := fromFile(o.Layout, 4<<20)
		if err != nil {
			return nil, err
		}
		if err = json.Unmarshal(raw, &layout); err != nil {
			return nil, err
		}
		if val, ok := layout["focusProtection"]; ok {
			b, ok := val.(bool)
			if !ok {
				return nil, errors.New("虚焦保护字段无效")
			}
			guard = guard && b
		}
		input, err = os.OpenRoot(filepath.Dir(o.Layout))
		if err != nil {
			return nil, err
		}
		defer input.Close()
		info := obj(layout["source"])
		if o.Source != "" {
			source, err = fromFile(o.Source, maxBlob)
		} else {
			source, err = read(input, str(info["file"]), maxBlob)
		}
		if err != nil {
			return nil, err
		}
		digest := str(info["sha256"])
		for _, key := range []string{"sourceSHA256", "sourceSha256"} {
			if s := str(layout[key]); s != "" {
				digest = s
			}
		}
		if sha(source) != digest {
			return nil, errors.New("原图 SHA-256 不符")
		}
		src, err = decode(source)
		if err != nil {
			return nil, err
		}
		if info["size"] != nil && size(info["size"]) != dims(src.Bounds()) {
			return nil, errors.New("原图尺寸不符")
		}
		n = len(list(layout["tiles"]))
	}
	p, err := split(dims(src.Bounds()), n)
	if err != nil {
		return nil, err
	}
	if layout != nil {
		grid := size(layout["grid"])
		if layout["grid"] == nil {
			grid = pair{number(layout["gridColumns"]), number(layout["gridRows"])}
		}
		if grid != p.Grid {
			return nil, errors.New("分块网格与原图尺寸不符")
		}
	}
	if o.Out == "" {
		return nil, errors.New("需要指定一个尚不存在的输出目录")
	}
	out, err := filepath.Abs(o.Out)
	if err != nil {
		return nil, err
	}
	if err = os.Mkdir(out, 0700); err != nil {
		return nil, err
	}
	out, err = filepath.EvalSymlinks(out)
	if err != nil {
		return nil, err
	}
	root, err := rootAt(out)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	e := New(out)
	if o.LegacyCanvas != "" {
		e.viewport, err = readViewport(o.LegacyCanvas, p.Size)
		if err != nil {
			return nil, err
		}
	}
	if o.KeepPure {
		e.savePure = func(im *image.NRGBA) error {
			b, err := encode(im)
			if err != nil {
				return err
			}
			return write(root, "pure.png", b, false)
		}
	}
	id := token()
	cfg := M{"tiles": n, "sourceSize": p.Size, "grid": p.Grid, "neighborGuide": false, "focusProtection": guard}
	job := M{"id": id, "time": time.Now().UnixMilli(), "state": "error", "folder": out, "resolution": cfg}
	if err = e.require(p.Size, n); err != nil {
		return nil, err
	}
	c, err := e.begin(id, M{"resolution": cfg}, source, p)
	if err != nil {
		return nil, err
	}
	err = func() error {
		defer c.close()
		for i, f := range p.Frames {
			if err := ctx.Err(); err != nil {
				return err
			}
			var raw []byte
			var sz pair
			if layout == nil {
				raw, err = encode(frameImage(src, f))
				if err != nil {
					return err
				}
				sz = dims(f)
			} else {
				row := obj(list(layout["tiles"])[i])
				name := str(row["rawExpected"])
				if name == "" {
					name = str(row["file"])
				}
				raw, err = read(input, filepath.FromSlash(name), maxBlob)
				if err != nil {
					return err
				}
				digest := str(row["sha256"])
				rec, err := read(input, fmt.Sprintf("records/%02d.json", i+1), maxMeta)
				if err == nil {
					var record M
					if err = json.Unmarshal(rec, &record); err != nil {
						return err
					}
					digest = str(record["rawSHA256"])
				} else if !os.IsNotExist(err) {
					return err
				}
				if digest != sha(raw) {
					return fmt.Errorf("第 %d 块 SHA-256 不符", i+1)
				}
				wh := size(row["inputFrameSize"])
				if row["editFrameSize"] != nil {
					wh = size(row["editFrameSize"])
				}
				origin, err := frameOrigin(row)
				if err != nil {
					return err
				}
				if origin != (pair{f.Min.X, f.Min.Y}) || wh != dims(f) || number(row["row"]) != i/p.Grid[0]+1 || number(row["column"]) != i%p.Grid[0]+1 {
					return fmt.Errorf("第 %d 块真实位置与网格不符", i+1)
				}
				im, err := decode(raw)
				if err != nil {
					return err
				}
				sz = dims(im.Bounds())
				if row["returnedSize"] != nil && size(row["returnedSize"]) != sz {
					return fmt.Errorf("第 %d 块回片尺寸不符", i+1)
				}
			}
			block := M{"side": p.label(i), "selectedAttempt": 1, "accepted": true, "returnedSize": sz, "placement": "grid", "attempts": []M{{"number": 1, "state": "usable", "placement": "grid", "issues": []any{}}}}
			if err = c.accept(i, raw, block); err != nil {
				return err
			}
		}
		return nil
	}()
	if err != nil {
		return nil, err
	}
	snapshot := clone(job)
	e.Snapshot(snapshot)
	req, err := e.Prepare(M{"id": id, "revision": snapshot["resolutionResumeRevision"], "remaining": 0, "maxCalls": 0}, []M{job}, true)
	if err != nil {
		return nil, err
	}
	job["state"] = "running"
	calls := 0
	result, err := e.Run(ctx, job, req, func(m M) { merge(job, m) }, func(context.Context, string, [][]byte) ([]byte, M, error) {
		calls++
		return nil, nil, errors.New("离线重放禁止生图")
	})
	if err != nil {
		return nil, err
	}
	if calls != 0 {
		return nil, errors.New("断点意外触发了生成")
	}
	job["image"] = id + ".png"
	if err = write(root, str(job["image"]), result, false); err != nil {
		return nil, err
	}
	if err = e.Finish(job, result); err != nil {
		return nil, err
	}
	if err = write(root, "full.png", result, false); err != nil {
		return nil, err
	}
	report, err := read(root, filepath.Join(rawFolder, id, "V7合成报告.json"), 8<<20)
	if err != nil {
		return nil, err
	}
	if err = write(root, "report.json", report, false); err != nil {
		return nil, err
	}
	if err = e.Remove(id); err != nil {
		return nil, err
	}
	details := obj(job["resolution"])
	receipt := M{"algorithm": Version, "fixture": layout == nil, "tiles": n, "grid": p.Grid, "outputSize": details["outputSize"], "assemblySeconds": details["assemblySeconds"], "focusProtection": guard, "generateCalls": calls, "archive": filepath.Join(rawFolder, id, indexName), "sha256": sha(result)}
	data, err := json.MarshalIndent(receipt, "", "  ")
	if err != nil {
		return nil, err
	}
	return receipt, write(root, "receipt.json", data, false)
}
