package resolution

import (
	"errors"
	"image"
	"image/color"
	"imageflow/internal/picture"
	"math"
)

// Legacy renderers are reachable only from the authenticated checkpoint.
// They never participate when a V7 return is refused.
type legacyPiece struct {
	pos    image.Rectangle
	pixels *image.NRGBA
	low    []byte
}

func (p legacyPiece) rgb(x, y int) color.NRGBA { return p.pixels.NRGBAAt(x-p.pos.Min.X, y-p.pos.Min.Y) }

type route struct {
	i, j, axis int
	area       image.Rectangle
	track      []int
	path       []pair
}

func (r route) owner(x, y int) int {
	across, along := x-r.area.Min.X, y-r.area.Min.Y
	length := r.area.Dy()
	if r.axis == 1 {
		across, along = along, across
		length = r.area.Dx()
	}
	if across <= r.track[min(len(r.track)-1, along*len(r.track)/length)] {
		return r.i
	}
	return r.j
}
func legacyRoute(i, j, axis int, pieces []legacyPiece) (route, bool) {
	a, b := pieces[i], pieces[j]
	area := a.pos.Intersect(b.pos)
	r := route{i: i, j: j, axis: axis, area: area}
	width, height := area.Dx(), area.Dy()
	if axis == 1 {
		width, height = height, width
	}
	if min(width, height) < 5 {
		return r, false
	}
	scale := min(1, 432./float64(max(width, height)))
	cols, rows := max(5, round(scale*float64(width))), max(5, round(scale*float64(height)))
	local := func(p legacyPiece) plane {
		return luma(picture.Resize(p.pixels.SubImage(area.Sub(p.pos.Min)), max(5, round(scale*float64(area.Dx()))), max(5, round(scale*float64(area.Dy()))))).blur(.55)
	}
	sa, sb := local(a), local(b)
	lo, hi := max(1, round(.18*float64(cols))), min(cols-1, round(.82*float64(cols)))
	gap := hi - lo
	if gap < 2 {
		return r, false
	}
	previous, current := make([]float64, gap), make([]float64, gap)
	trail := make([]int, rows*gap)
	risk := false
	for y := 0; y < rows; y++ {
		for k := 0; k < gap; k++ {
			x := lo + k
			difference := math.Abs(oriented(sa, x, y, axis == 0) - oriented(sb, x, y, axis == 0))
			edge := 0.
			for _, im := range []plane{sa, sb} {
				edge = max(edge, math.Abs(oriented(im, x-1, y, axis == 0)-oriented(im, x+1, y, axis == 0)), math.Abs(oriented(im, x, y-1, axis == 0)-oriented(im, x, y+1, axis == 0)))
			}
			cost := min(65, difference)*.8 + 22*math.Abs(float64(x)-float64(cols-1)/2)/float64(gap)
			if edge >= 22 && difference >= 15 {
				cost += 357
				risk = true
			}
			best, at := previous[k], k
			if k > 0 && previous[k-1]+2 < best {
				best, at = previous[k-1]+2, k-1
			}
			if k+1 < gap && previous[k+1]+2 < best {
				best, at = previous[k+1]+2, k+1
			}
			current[k] = best + cost
			trail[y*gap+k] = at
		}
		current, previous = previous, current
	}
	if !risk {
		return r, false
	}
	at := 0
	for k, v := range previous {
		if v < previous[at] {
			at = k
		}
	}
	r.track = make([]int, rows)
	for y := rows - 1; y >= 0; y-- {
		r.track[y] = round((float64(lo+at) + .5) * ratio(width, cols))
		at = trail[y*gap+at]
	}
	n := min(64, rows)
	for i := 0; i < n; i++ {
		x, y := r.track[round(ratio(i*(rows-1), n-1))], round(ratio(i*height, n-1))
		if axis == 1 {
			x, y = y, x
		}
		r.path = append(r.path, pair{area.Min.X + x, area.Min.Y + y})
	}
	return r, true
}
func legacyWeight(i, x, y int, boxes []image.Rectangle, cols int) float64 {
	r := boxes[i]
	u, v := 1., 1.
	if i%cols > 0 {
		u = min(u, ramp((float64(x-r.Min.X)+.5)/float64(max(1, boxes[i-1].Max.X-r.Min.X))))
	}
	if i%cols+1 < cols {
		u = min(u, ramp((float64(r.Max.X-x)-.5)/float64(max(1, r.Max.X-boxes[i+1].Min.X))))
	}
	if i >= cols {
		v = min(v, ramp((float64(y-r.Min.Y)+.5)/float64(max(1, boxes[i-cols].Max.Y-r.Min.Y))))
	}
	if i+cols < len(boxes) {
		v = min(v, ramp((float64(r.Max.Y-y)-.5)/float64(max(1, r.Max.Y-boxes[i+cols].Min.Y))))
	}
	return float64(max(1, round(u*255)*round(v*255)/255))
}
func (t *task) legacy() ([]byte, M, []M, error) {
	algorithm := str(t.c.data["algorithm"])
	isNative := algorithm == native
	edgeAware := algorithm != "tiled-edits-v1"
	local := algorithm == "tiled-edits-v3"
	if !isNative && !local && algorithm != "tiled-edits-v1" && algorithm != "tiled-edits-v2" {
		return nil, nil, nil, errors.New("旧断点算法不受支持")
	}
	maxD := math.Inf(1)
	for i, p := range t.pieces {
		f := t.p.Frames[i]
		maxD = min(maxD, ratio(p.returned[0], f.Dx()), ratio(p.returned[1], f.Dy()))
		if !isNative {
			maxD = min(maxD, decimal(p.placement["pixelsPerSourcePixel"]))
		}
	}
	sw, sh := t.p.Size[0], t.p.Size[1]
	d := min(maxD, 12000./float64(max(sw, sh)), math.Sqrt(32000000./float64(sw*sh)))
	w, h := int(float64(sw)*d), int(float64(sh)*d)
	if isNative {
		if d < maxD {
			return nil, nil, nil, errors.New("原生合图超过安全上限，不会缩小回图")
		}
		bounds := pixelRect(t.source.Bounds(), d)
		w, h = bounds.Dx(), bounds.Dy()
	}
	if min(w, h) < 32 || w*h > 32000000 {
		return nil, nil, nil, errors.New("回图可用像素不足或超过安全上限")
	}
	positions := []image.Rectangle{}
	pieces := []legacyPiece{}
	placements := []M{}
	for i, p := range t.pieces {
		if err := t.ctx.Err(); err != nil {
			return nil, nil, nil, err
		}
		raw, err := t.c.checked(i)
		if err != nil {
			return nil, nil, nil, err
		}
		im, err := decode(raw)
		if err != nil {
			return nil, nil, nil, err
		}
		pos := pixelRect(p.box, d).Intersect(image.Rect(0, 0, w, h))
		frame := t.p.Frames[i]
		out := image.NewNRGBA(image.Rect(0, 0, pos.Dx(), pos.Dy()))
		if isNative {
			cut := pos.Sub(pixelRect(frame, d).Min)
			if !cut.In(im.Bounds()) {
				return nil, nil, nil, errors.New("固定裁片覆盖存在空洞")
			}
			for y := 0; y < pos.Dy(); y++ {
				start := (y+cut.Min.Y)*im.Stride + 4*cut.Min.X
				copy(out.Pix[y*out.Stride:(y+1)*out.Stride], im.Pix[start:start+4*pos.Dx()])
			}
		} else {
			q := decimal(p.placement["pixelsPerSourcePixel"])
			o := p.placement["returnedOrigin"].([2]float64)
			for y := 0; y < pos.Dy(); y++ {
				for x := 0; x < pos.Dx(); x++ {
					sx, sy := (float64(x+pos.Min.X)+.5)*q/d+o[0], (float64(y+pos.Min.Y)+.5)*q/d+o[1]
					rgb := sample(im, sx, sy)
					if rgb.A == 0 {
						return nil, nil, nil, errors.New("旧版已配准裁片缺少真实覆盖，保留原片")
					}
					out.SetNRGBA(x, y, rgb)
				}
			}
		}
		entry := legacyPiece{pos: pos, pixels: out}
		if !isNative {
			rgb := make([]byte, pos.Dx()*pos.Dy()*3)
			for j := range rgb {
				rgb[j] = out.Pix[j/3*4+j%3]
			}
			entry.low = filtered(rgb, pos.Dx(), pos.Dy(), 12)
		}
		positions = append(positions, pos)
		pieces = append(pieces, entry)
		placements = append(placements, p.placement)
	}
	var routes []route
	var paths []any
	if edgeAware {
		for i := range pieces {
			for axis, step := range []int{1, t.p.Grid[0]} {
				if i+step >= len(pieces) || axis == 0 && i%t.p.Grid[0] == t.p.Grid[0]-1 {
					continue
				}
				if r, ok := legacyRoute(i, i+step, axis, pieces); ok {
					routes = append(routes, r)
					paths = append(paths, r.path)
				} else {
					paths = append(paths, nil)
				}
			}
		}
	}
	out := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		if err := t.ctx.Err(); err != nil {
			return nil, nil, nil, err
		}
		for x := 0; x < w; x++ {
			var low, high [3]float64
			var lo, hi float64
			top, best := 0., -1
			var first color.NRGBA
			conflict := false
			for i, p := range pieces {
				if !image.Pt(x, y).In(p.pos) {
					continue
				}
				wt := legacyWeight(i, x, y, positions, t.p.Grid[0])
				sharp := sq(sq(wt))
				rgb := p.rgb(x, y)
				if best == -1 {
					first = rgb
				} else if max(abs(int(rgb.R)-int(first.R)), abs(int(rgb.G)-int(first.G)), abs(int(rgb.B)-int(first.B))) >= 23 {
					conflict = true
				}
				if wt > top {
					top, best = wt, i
				}
				if isNative {
					sharp = wt
				}
				lo += wt
				hi += sharp
				for c, value := range [3]byte{rgb.R, rgb.G, rgb.B} {
					base := float64(value)
					if !isNative {
						base = float64(p.low[3*((y-p.pos.Min.Y)*p.pos.Dx()+x-p.pos.Min.X)+c])
					}
					low[c] += base * wt
					high[c] += (float64(value) - base) * sharp
				}
			}
			if best < 0 {
				return nil, nil, nil, errors.New("已拒绝旧断点中的未覆盖像素")
			}
			if edgeAware && conflict {
				for _, r := range routes {
					if image.Pt(x, y).In(r.area) && (best == r.i || best == r.j) {
						best = r.owner(x, y)
						break
					}
				}
				out.SetNRGBA(x, y, pieces[best].rgb(x, y))
				continue
			}
			k := 4 * (y*w + x)
			for c := 0; c < 3; c++ {
				out.Pix[k+c] = enc(low[c]/lo + high[c]/hi)
			}
			out.Pix[k+3] = 255
		}
	}
	details := M{"borderTrim": []int{0, 0, 0, 0}, "resourceLimited": d < maxD-1e-6, "outputSize": pair{w, h}, "seamBands": seams(positions, t.p.Grid), "seamPaths": paths, "assemblyVersion": algorithm}
	if local {
		details["localSeamMatches"] = legacyAlign(out, pieces, routes)
	}
	data, err := encode(out)
	return data, details, placements, err
}

// Match small overlapping contour patches along the v3 cut. Only refine
// confidently translated local samples from the actual adjacent returns.
func legacyAlign(dst *image.NRGBA, pieces []legacyPiece, routes []route) int {
	count := 0
	for _, r := range routes {
		a, b := pieces[r.i], pieces[r.j]
		left, right := luma(a.pixels.SubImage(r.area.Sub(a.pos.Min)).(*image.NRGBA)), luma(b.pixels.SubImage(r.area.Sub(b.pos.Min)).(*image.NRGBA))
		if min(left.w, left.h) < 24 {
			continue
		}
		for _, pt := range r.path {
			x, y := pt[0]-r.area.Min.X, pt[1]-r.area.Min.Y
			if x < 10 || y < 10 || x+10 >= left.w || y+10 >= left.h {
				continue
			}
			p, ok := find(left, right, x, y, 7, vec{float64(x), float64(y)}, 6)
			if !ok || p.score < .88 || p.gap < .055 {
				continue
			}
			delta := p.p.sub(vec{float64(x), float64(y)})
			if delta.length() > 4.5 || delta.length() < .15 {
				continue
			}
			count++
			for v := -7; v <= 7; v++ {
				for u := -7; u <= 7; u++ {
					wx, wy := pt[0]+u, pt[1]+v
					if r.owner(wx, wy) != r.j {
						continue
					}
					weight := smooth(1 - math.Hypot(float64(u), float64(v))/8)
					rgb := sample(b.pixels, float64(wx-b.pos.Min.X)+.5+delta.x*weight, float64(wy-b.pos.Min.Y)+.5+delta.y*weight)
					if rgb.A > 0 {
						dst.SetNRGBA(wx, wy, rgb)
					}
				}
			}
		}
	}
	return count
}
