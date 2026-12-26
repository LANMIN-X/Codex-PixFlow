package resolution

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/color"
	"io"
	"math"
	"os"
	"path/filepath"
	"time"

	"imageflow/internal/picture"
)

type donor struct {
	box, window, pos image.Rectangle
	frame            image.Rectangle
	density          vec
	digest           string
	guide            *image.NRGBA
	file             string
	offset           [3]float64
	warp             M
}

func clip(frame image.Rectangle, source, returned pair) donor {
	box := frame.Intersect(image.Rect(0, 0, source[0], source[1]))
	rx, ry := ratio(returned[0], frame.Dx()), ratio(returned[1], frame.Dy())
	snap := func(v int, r float64, limit int) int { return max(0, min(limit, int(math.Ceil(float64(v)*r-.5-1e-9)))) }
	local := box.Sub(frame.Min)
	win := image.Rect(snap(local.Min.X, rx, returned[0]), snap(local.Min.Y, ry, returned[1]), snap(local.Max.X, rx, returned[0]), snap(local.Max.Y, ry, returned[1]))
	return donor{box: box, window: win, frame: frame, density: vec{rx, ry}}
}
func (d donor) extent() [4]float64 {
	c := d.box.Sub(d.frame.Min)
	return [4]float64{float64(c.Min.X)*d.density.x - float64(d.window.Min.X), float64(c.Min.Y)*d.density.y - float64(d.window.Min.Y), float64(c.Max.X)*d.density.x - float64(d.window.Min.X), float64(c.Max.Y)*d.density.y - float64(d.window.Min.Y)}
}
func (d donor) placement() M {
	var trimmed any
	if d.box != d.frame {
		trimmed = d.extent()
	}
	return M{"kind": "v7", "sourceRect": rect(d.box), "outputBounds": rect(d.pos), "nativePixelWindow": rect(d.window), "trimmedSampleExtent": trimmed, "sha256": d.digest}
}
func positions(p plan, entries []any, work string, view viewport) ([]donor, float64, pair, error) {
	donors := make([]donor, len(entries))
	scale := math.Inf(1)
	for i, v := range entries {
		row := obj(v)
		sz := size(row["returnedSize"])
		if row["index"] == nil || number(row["index"]) != i || number(row["row"]) != i/p.Grid[0]+1 || number(row["column"]) != i%p.Grid[0]+1 {
			return nil, 0, pair{}, errors.New("原片行列信息不完整")
		}
		d := clip(p.Frames[i], p.Size, sz)
		d.digest = str(row["sha256"])
		d.file = filepath.Join(work, fmt.Sprintf("%02d", i))
		if d.window.Empty() {
			return nil, 0, pair{}, errors.New("编辑裁框里没有原生回片样本")
		}
		scale = min(scale, d.density.x, d.density.y)
		donors[i] = d
	}
	size := pair{int(float64(p.Size[0]) * scale), int(float64(p.Size[1]) * scale)}
	if view.density > 0 {
		size, scale = view.size, view.density
	}
	if max(size[0], size[1]) > 12000 || size[0]*size[1] > 32000000 || min(size[0], size[1]) < 1 {
		return nil, 0, pair{}, errors.New("原生输出超出安全上限，不降采样替代")
	}
	lo := func(x int, origin float64) int { return max(0, int(math.Ceil((float64(x)-origin)*scale-1e-7))) }
	hi := func(x int, origin float64) int { return int(math.Floor((float64(x)-origin)*scale + 1e-7)) }
	total := 0
	for i, d := range donors {
		b := d.box
		x, y := lo(b.Min.X, view.x), lo(b.Min.Y, view.y)
		r, s := min(size[0], hi(b.Max.X, view.x)), min(size[1], hi(b.Max.Y, view.y))
		if x >= r || y >= s {
			return nil, 0, pair{}, errors.New("回片在输出裁窗内无真实覆盖")
		}
		total += (r - x) * (s - y)
		if total > 100000000 {
			return nil, 0, pair{}, errors.New("裁窗重放超过本机原生像素预算")
		}
		donors[i].pos = image.Rect(x, y, r, s)
	}
	return donors, scale, size, nil
}
func edgeProtect(delta, q, length float64, low, high bool) float64 {
	if low && delta < 0 {
		return delta * smooth(q/(2.2*math.Abs(delta)+9))
	}
	if high && delta > 0 {
		return delta * smooth((length-q)/(2.2*math.Abs(delta)+9))
	}
	return delta
}
func ramp(x float64) float64 { return .5 - .5*math.Cos(math.Pi*clamp(x, 0, 1)) }
func enc(x float64) uint8    { return uint8(clamp(math.RoundToEven(x), 0, 255)) }
func cubic(t float64) [4]float64 {
	a := 1 - t
	return [4]float64{-.5 * t * a * a, 1 - t*t*(2.5-1.5*t), 1 - a*a*(2.5-1.5*a), -.5 * a * t * t}
}

// Coordinates are relative to the clipped real donor, never to the synthetic
// padding. An invalid sample has zero support regardless of feather strength.
func sample(raw *image.NRGBA, x, y float64) color.NRGBA {
	w, h := raw.Bounds().Dx(), raw.Bounds().Dy()
	if x < 0 || y < 0 || x >= float64(w) || y >= float64(h) {
		return color.NRGBA{}
	}
	x -= .5
	y -= .5
	u, v := int(math.Floor(x)), int(math.Floor(y))
	if x == float64(u) && y == float64(v) {
		i := v*raw.Stride + 4*u
		return color.NRGBA{raw.Pix[i], raw.Pix[i+1], raw.Pix[i+2], 255}
	}
	a, b := cubic(x-float64(u)), cubic(y-float64(v))
	r, g, blue := 0., 0., 0.
	for j, wy := range b {
		base := max(0, min(h-1, v+j-1)) * raw.Stride
		for k, wx := range a {
			i := base + 4*max(0, min(w-1, u+k-1))
			p := raw.Pix[i : i+3]
			weight := wx * wy
			r += weight * float64(p[0])
			g += weight * float64(p[1])
			blue += weight * float64(p[2])
		}
	}
	return color.NRGBA{enc(r), enc(g), enc(blue), 255}
}
func (t *task) stageTile(donors []donor, i int, scale float64) error {
	d := &donors[i]
	raw, err := t.c.checked(i)
	if err != nil {
		return err
	}
	row := obj(list(t.a.manifest["tiles"])[i])
	archived, err := read(t.a.root, str(row["file"]), maxBlob)
	if err != nil || sha(archived) != d.digest || sha(raw) != d.digest {
		return errors.New("已保存的原片与校验记录不符，停止合成")
	}
	im, err := decode(raw)
	if err != nil {
		return err
	}
	native := im.SubImage(d.window).(*image.NRGBA)
	w, h := d.box.Dx(), d.box.Dy()
	ref := luma(t.source.SubImage(d.box).(*image.NRGBA))
	guide := picture.Resize(native, w, h)
	hi := picture.Resize(native, 2*w, 2*h)
	u, confidence, report, err := register(t.ctx, ref, luma(guide), luma(hi))
	if err != nil {
		return err
	}
	d.warp = report
	if err = t.ctx.Err(); err != nil {
		return err
	}
	col, rowID := i%t.p.Grid[0], i/t.p.Grid[0]
	cols, rows := t.p.Grid[0], t.p.Grid[1]
	mapping := func(x, y float64) vec {
		disp := u.at(x-.5, y-.5)
		return vec{x + edgeProtect(disp.x, x, float64(w), col == 0, col == cols-1), y + edgeProtect(disp.y, y, float64(h), rowID == 0, rowID == rows-1)}
	}
	d.guide = image.NewNRGBA(image.Rect(0, 0, w, h))
	weights := blank(w, h)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			sx, sy := float64(x)+.5, float64(y)+.5
			target := mapping(sx, sy)
			d.guide.SetNRGBA(x, y, sample(guide, clamp(target.x, .5, float64(w)-.5), clamp(target.y, .5, float64(h)-.5)))
			ox, oy := (sx+float64(d.box.Min.X)-t.viewport.x)*scale, (sy+float64(d.box.Min.Y)-t.viewport.y)*scale
			wt := math.Exp((float64(confidence.v[y*w+x]) - .78) * 4)
			if col > 0 {
				wt *= smooth((target.x-1)/11) * ramp((ox-float64(d.pos.Min.X))/float64(max(5, donors[i-1].pos.Max.X-d.pos.Min.X)))
			}
			if col < cols-1 {
				wt *= smooth((float64(w)-1-target.x)/11) * ramp((float64(d.pos.Max.X)-ox)/float64(max(5, d.pos.Max.X-donors[i+1].pos.Min.X)))
			}
			if rowID > 0 {
				wt *= smooth((target.y-1)/11) * ramp((oy-float64(d.pos.Min.Y))/float64(max(5, donors[i-cols].pos.Max.Y-d.pos.Min.Y)))
			}
			if rowID < rows-1 {
				wt *= smooth((float64(h)-1-target.y)/11) * ramp((float64(d.pos.Max.Y)-oy)/float64(max(5, d.pos.Max.Y-donors[i+cols].pos.Min.Y)))
			}
			weights.v[y*w+x] = float32(wt)
		}
	}
	// A single bicubic sampling of each opaque native return. Fit the same
	// fourteen-pixel mesh at shared corners to avoid per-patch discontinuities.
	ext := d.extent()
	out, err := os.OpenFile(d.file, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer out.Close()
	width, height := d.pos.Dx(), d.pos.Dy()
	buf := make([]byte, width*8)
	corner := func(x, y int) vec {
		q := mapping(t.viewport.x+float64(d.pos.Min.X+x)/scale-float64(d.box.Min.X), t.viewport.y+float64(d.pos.Min.Y+y)/scale-float64(d.box.Min.Y))
		return vec{ext[0] + q.x*d.density.x, ext[1] + q.y*d.density.y}
	}
	for y := 0; y < height; y++ {
		if y%16 == 0 {
			if err = t.ctx.Err(); err != nil {
				return err
			}
		}
		y0 := y / 14 * 14
		y1 := min(height, y0+14)
		fy := (float64(y-y0) + .5) / float64(y1-y0)
		for x0 := 0; x0 < width; x0 += 14 {
			x1 := min(width, x0+14)
			l := corner(x0, y0).mul(1 - fy).add(corner(x0, y1).mul(fy))
			r := corner(x1, y0).mul(1 - fy).add(corner(x1, y1).mul(fy))
			for x := x0; x < x1; x++ {
				q := l.add(r.sub(l).mul((float64(x-x0) + .5) / float64(x1-x0)))
				rgb := sample(native, q.x, q.y)
				weight := weights.at((float64(x)+.5)*ratio(w, width)-.5, (float64(y)+.5)*ratio(h, height)-.5)
				if rgb.A == 0 {
					weight = 0
				}
				k := 8 * x
				buf[k], buf[k+1], buf[k+2], buf[k+3] = rgb.R, rgb.G, rgb.B, rgb.A
				binary.LittleEndian.PutUint32(buf[k+4:], math.Float32bits(float32(weight)))
			}
		}
		if _, err = out.Write(buf); err != nil {
			return err
		}
	}
	return out.Close()
}
func offsets(donors []donor) {
	type link struct {
		i, j   int
		delta  [3]float64
		weight float64
	}
	var links []link
	for j, b := range donors {
		for i, a := range donors[:j] {
			r := a.box.Intersect(b.box)
			if min(r.Dx(), r.Dy()) < 12 {
				continue
			}
			var diffs [3][]float64
			step := max(1, min(r.Dx(), r.Dy())/16)
			for y := r.Min.Y; y < r.Max.Y; y += step {
				for x := r.Min.X; x < r.Max.X; x += step {
					u := a.guide.NRGBAAt(x-a.box.Min.X, y-a.box.Min.Y)
					v := b.guide.NRGBAAt(x-b.box.Min.X, y-b.box.Min.Y)
					diff := [3]int{int(u.R) - int(v.R), int(u.G) - int(v.G), int(u.B) - int(v.B)}
					if max(abs(diff[0]), abs(diff[1]), abs(diff[2])) >= 36 {
						continue
					}
					for c, d := range diff {
						diffs[c] = append(diffs[c], float64(d))
					}
				}
			}
			if len(diffs[0]) <= 5 {
				continue
			}
			links = append(links, link{i, j, [3]float64{median(diffs[0]), median(diffs[1]), median(diffs[2])}, float64(min(len(diffs[0]), 144))})
		}
	}
	n := len(donors)
	for c := 0; c < 3; c++ {
		rhs, x := make([]vec, n), make([]vec, n)
		for _, l := range links {
			rhs[l.i].x -= l.weight * l.delta[c]
			rhs[l.j].x += l.weight * l.delta[c]
		}
		solve(x, rhs, func(a, b []vec) {
			for i := range a {
				b[i] = a[i].mul(2.25)
			}
			for _, l := range links {
				diff := (a[l.i].x - a[l.j].x) * l.weight
				b[l.i].x += diff
				b[l.j].x -= diff
			}
		})
		for i := range x {
			donors[i].offset[c] = clamp(x[i].x, -14, 14)
		}
	}
}
func filtered(src []byte, w, h, radius int) []byte {
	// Three fractional box passes approximate a Gaussian; all passes see
	// the actual full extent of this donor, never a stripe boundary.
	a, b := make([]byte, len(src)), make([]byte, len(src))
	copy(a, src)
	pass := func(in, out []byte, w, h int) {
		for y := 0; y < h; y++ {
			base := 3 * y * w
			var sum [3]int
			for k := -radius; k <= radius; k++ {
				i := base + 3*max(0, min(k, w-1))
				for c := 0; c < 3; c++ {
					sum[c] += int(in[i+c])
				}
			}
			for x := 0; x < w; x++ {
				left, right := base+3*max(0, x-radius), base+3*min(w-1, x+radius+1)
				j := 3 * (x*h + y)
				for c := 0; c < 3; c++ {
					out[j+c] = byte((sum[c] + radius) / (2*radius + 1))
					sum[c] += int(in[right+c]) - int(in[left+c])
				}
			}
		}
	}
	for iter := 0; iter < 3; iter++ {
		pass(a, b, w, h)
		pass(b, a, h, w)
	}
	return a
}
func bandFiles(ctx context.Context, d donor) error {
	w, h := d.pos.Dx(), d.pos.Dy()
	raw := make([]byte, w*h*3)
	file, err := os.Open(d.file)
	if err != nil {
		return err
	}
	defer file.Close()
	row := make([]byte, w*8)
	for y := 0; y < h; y++ {
		if _, err = io.ReadFull(file, row); err != nil {
			return err
		}
		for x := 0; x < w; x++ {
			for c := 0; c < 3; c++ {
				raw[(y*w+x)*3+c] = uint8(min(255, max(0, int(row[8*x+c])+round(d.offset[c]))))
			}
		}
	}
	for _, band := range []struct {
		suffix string
		radius int
	}{{".mid", 4}, {".low", 23}} {
		if err = ctx.Err(); err != nil {
			return err
		}
		buf := filtered(raw, w, h, band.radius)
		if err = os.WriteFile(d.file+band.suffix, buf, 0600); err != nil {
			return err
		}
	}
	return nil
}
func slab(path string, offset, length int) ([]byte, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	b := make([]byte, length)
	_, err = f.ReadAt(b, int64(offset))
	return b, err
}

type sums struct {
	rgb      [3][3]float64
	weight   [3]float64
	first    [3]byte
	disagree bool
}

func blend(ctx context.Context, donors []donor, sz pair) (*image.NRGBA, M, error) {
	w, h := sz[0], sz[1]
	target := image.NewNRGBA(image.Rect(0, 0, w, h))
	stripe := max(16, min(128, 400000/w))
	var colorOffsets [][3]float64
	for _, d := range donors {
		if err := bandFiles(ctx, d); err != nil {
			return nil, nil, err
		}
		colorOffsets = append(colorOffsets, d.offset)
	}
	accum := make([]sums, w*stripe)
	for top := 0; top < h; top += stripe {
		if err := ctx.Err(); err != nil {
			return nil, nil, err
		}
		end := min(h, top+stripe)
		clear(accum)
		for _, d := range donors {
			r := d.pos
			start, stop := max(top, r.Min.Y), min(end, r.Max.Y)
			if stop <= start {
				continue
			}
			offset, count := (start-r.Min.Y)*r.Dx(), (stop-start)*r.Dx()
			original, err := slab(d.file, 8*offset, 8*count)
			if err != nil {
				return nil, nil, err
			}
			mid, err := slab(d.file+".mid", 3*offset, 3*count)
			if err != nil {
				return nil, nil, err
			}
			low, err := slab(d.file+".low", 3*offset, 3*count)
			if err != nil {
				return nil, nil, err
			}
			for j := 0; j < count; j++ {
				wt := float64(math.Float32frombits(binary.LittleEndian.Uint32(original[j*8+4:])))
				if wt <= 0 || original[8*j+3] == 0 {
					continue
				}
				a := &accum[(start-top+j/r.Dx())*w+r.Min.X+j%r.Dx()]
				// At a consensus pixel, different filter footprints near the
				// edges of overlapping returns must not introduce a halo.
				var pixel [3]byte
				for c := range pixel {
					pixel[c] = uint8(min(255, max(0, int(original[8*j+c])+round(d.offset[c]))))
				}
				if a.weight[0] == 0 {
					a.first = pixel
				} else if a.first != pixel {
					a.disagree = true
				}
				u := wt * wt
				v := u * u
				weights := [3]float64{math.Pow(wt, 1.15), v * wt, v * v * v * v * wt}
				for k := range weights {
					a.weight[k] += weights[k]
				}
				for c := 0; c < 3; c++ {
					s := float64(pixel[c])
					m, l := float64(mid[3*j+c]), float64(low[3*j+c])
					a.rgb[0][c] += l * weights[0]
					a.rgb[1][c] += (m - l) * weights[1]
					a.rgb[2][c] += (s - m) * weights[2]
				}
			}
		}
		for i, a := range accum[:w*(end-top)] {
			if min(a.weight[0], a.weight[1], a.weight[2]) <= 0 {
				return nil, nil, errors.New("原生供样未完整覆盖，已拒绝空洞输出")
			}
			k := 4 * (top*w + i)
			if !a.disagree {
				copy(target.Pix[k:k+3], a.first[:])
				target.Pix[k+3] = 255
				continue
			}
			for c := 0; c < 3; c++ {
				target.Pix[k+c] = enc(a.rgb[0][c]/a.weight[0] + a.rgb[1][c]/a.weight[1] + a.rgb[2][c]/a.weight[2])
			}
			target.Pix[k+3] = 255
		}
	}
	return target, M{"offsets": colorOffsets, "stripeRows": stripe, "covered": w * h, "no_sample_pixels": 0}, nil
}
func seams(positions []image.Rectangle, grid pair) [][]int {
	bands := [][]int{}
	for i, a := range positions {
		for axis, step := range []int{1, grid[0]} {
			if i+step >= len(positions) || axis == 0 && i%grid[0] == grid[0]-1 {
				continue
			}
			r := a.Intersect(positions[i+step])
			if !r.Empty() {
				bands = append(bands, []int{axis, r.Min.X, r.Min.Y, r.Max.X, r.Max.Y})
			}
		}
	}
	return bands
}

var assemblySlot = make(chan struct{}, 1)

func (t *task) assemble() ([]byte, M, []M, error) {
	select {
	case assemblySlot <- struct{}{}:
		defer func() { <-assemblySlot }()
	case <-t.ctx.Done():
		return nil, nil, nil, t.ctx.Err()
	}
	start := time.Now()
	p := t.p
	if err := t.require(p.Size, len(p.Boxes)); err != nil {
		return nil, nil, nil, err
	}
	work, err := os.MkdirTemp(t.dir, ".pixflow-v7-")
	if err != nil {
		return nil, nil, nil, err
	}
	defer os.RemoveAll(work)
	entries := list(t.a.manifest["tiles"])
	if len(entries) != len(p.Boxes) {
		return nil, nil, nil, errors.New("全部原片收齐后才能运行 V7")
	}
	src := obj(t.a.manifest["source"])
	original, err := read(t.a.root, str(src["file"]), maxBlob)
	if err != nil || sha(original) != obj(t.c.data["source"])["sha256"] {
		return nil, nil, nil, errors.New("已归档原图已变化，停止合成")
	}
	donors, density, sz, err := positions(p, entries, work, t.viewport)
	if err != nil {
		return nil, nil, nil, err
	}
	placements := []M{}
	positions := []image.Rectangle{}
	hashes := []string{}
	limits := []M{}
	for i := range donors {
		if err = t.ctx.Err(); err != nil {
			return nil, nil, nil, err
		}
		t.progress(fmt.Sprintf("V7 正在对齐原片 · %d/%d", i+1, len(donors)))
		if err = t.stageTile(donors, i, density); err != nil {
			return nil, nil, nil, err
		}
		d := donors[i]
		placements = append(placements, d.placement())
		positions = append(positions, d.pos)
		hashes = append(hashes, d.digest)
		limits = append(limits, d.warp)
	}
	registered := time.Now()
	offsets(donors)
	t.progress("V7 正在融合接缝")
	full, render, err := blend(t.ctx, donors, sz)
	if err != nil {
		return nil, nil, nil, err
	}
	blended := time.Now()
	focus := t.cfg["focusProtection"] == true
	if t.savePure != nil {
		if err = t.savePure(full); err != nil {
			return nil, nil, nil, err
		}
	}
	guard := M{"eligible": 0, "uses_original_RGB": false, "fraction_any_source_alpha": 0., "actual_source_alpha_effective_fraction": 0.}
	masks := M{}
	if focus {
		t.progress("V7 正在核对原图虚焦区域")
		guard, masks, err = t.protect(full, donors, density)
		if err != nil {
			return nil, nil, nil, err
		}
	}
	pixels, err := encode(full)
	if err != nil {
		return nil, nil, nil, err
	}
	report := M{"algorithm": Version, "grid": p.Grid, "outputSize": sz, "map": []float64{t.viewport.x, t.viewport.y, density}, "boundedDensity": false, "coveredPixels": sz[0] * sz[1], "noSamplePixels": 0, "focusProtection": focus, "protection": guard, "masks": masks, "placements": placements, "inputs": hashes, "warpLimits": limits, "render": render, "registrationWorkers": 1}
	data, err := json.MarshalIndent(report, "", " ")
	if err != nil {
		return nil, nil, nil, err
	}
	if err = write(t.a.root, "V7合成报告.json", append(data, '\n'), true); err != nil {
		return nil, nil, nil, err
	}
	details := M{"assemblyMethod": "v7", "assemblyVersion": Version, "resourceLimited": false, "outputSize": sz, "borderTrim": []int{0, 0, 0, 0}, "seamBands": seams(positions, p.Grid), "seamPaths": []any{}, "focusProtection": focus, "focusSourceFraction": guard["fraction_any_source_alpha"], "focusSourceWeighted": guard["actual_source_alpha_effective_fraction"], "focusTriggered": number(guard["eligible"]) > 0, "assemblySeconds": time.Since(start).Seconds(), "v7Placements": placements, "assemblyPhaseSeconds": M{"register": registered.Sub(start).Seconds(), "blend": blended.Sub(registered).Seconds(), "guardAndWrite": time.Since(blended).Seconds()}, "assemblyRegistrationWorkers": 1}
	return pixels, details, placements, nil
}
