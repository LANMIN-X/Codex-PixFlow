package resolution

import (
	"errors"
	"image"
	"math"
)

// A verified soft ribbon is a pair of overlapping alternating edge triples.
// All measurements use source pixels. Original RGB may enter the render only
// inside a track ending at an occlusion measured in both source and donor.
type ribbon struct {
	vertical             bool
	edges                [4]int
	mid, good, bad, step int
}

func orientRect(r image.Rectangle, vertical bool) image.Rectangle {
	if vertical {
		return r
	}
	return image.Rect(r.Min.Y, r.Min.X, r.Max.Y, r.Max.X)
}
func orientPoint(x, y int, v bool) image.Point {
	if v {
		return image.Pt(x, y)
	}
	return image.Pt(y, x)
}
func oriented(a plane, x, y int, v bool) float64 {
	if v {
		return a.get(x, y)
	}
	return a.get(y, x)
}
func donorGray(d donor) plane { return luma(d.guide) }
func profileEdges(a plane, r image.Rectangle, y int, v bool) [][4]int {
	// Tangential averaging attenuates texture before mode detection.
	values := make([]float64, r.Dx())
	for k := range values {
		x := r.Min.X + k
		for dy := -6; dy <= 6; dy++ {
			values[k] += oriented(a, x, y+dy, v) / 13
		}
	}
	var peaks []int
	g := make([]float64, len(values))
	for i := 1; i < len(g)-1; i++ {
		g[i] = .5 * (values[i+1] - values[i-1])
	}
	for i := 2; i < len(g)-2; i++ {
		z := math.Abs(g[i])
		if z < 1.68 || z < math.Abs(g[i-1]) || z <= math.Abs(g[i+1]) {
			continue
		}
		if len(peaks) > 0 && i-peaks[len(peaks)-1] < 3 {
			if math.Abs(g[peaks[len(peaks)-1]]) < z {
				peaks[len(peaks)-1] = i
			}
			continue
		}
		peaks = append(peaks, i)
	}
	var out [][4]int
	for k := 3; k < len(peaks); k++ {
		a, b, c, d := peaks[k-3], peaks[k-2], peaks[k-1], peaks[k]
		if d-a <= 24 || d-a >= 82 || max(b-a, c-b, d-c) > 37 || c-a > 62 || d-b > 62 || min(c-a, d-b) < 9 || g[a]*g[b] >= 0 || g[b]*g[c] >= 0 || g[c]*g[d] >= 0 {
			continue
		}
		low, high := values[a], values[a]
		for _, v := range values[a : d+1] {
			low = min(low, v)
			high = max(high, v)
		}
		if high-low < 9 {
			continue
		}
		out = append(out, [4]int{r.Min.X + a, r.Min.X + b, r.Min.X + c, r.Min.X + d})
	}
	return out
}
func softStats(src, good, bad plane, boxGood, boxBad image.Rectangle, q ribbon) (bool, M) {
	start, end := q.edges[0], q.edges[3]
	var fine, tangent, first, second []float64
	var e1, e2 float64
	n := 0
	for y := q.mid - 20; y <= q.mid+20; y++ {
		for x := start; x <= end; x++ {
			measure := func(a plane, x, y int) (lum, hf, tan float64) {
				z := oriented(a, x, y, q.vertical)
				var mean float64
				for dx := -1; dx <= 1; dx++ {
					for dy := -1; dy <= 1; dy++ {
						mean += oriented(a, x+dx, y+dy, q.vertical) / 9
					}
				}
				return mean, math.Abs(z - mean), math.Abs(oriented(a, x, y+1, q.vertical)-oriented(a, x, y-1, q.vertical)) * .5
			}
			s, hf, g := measure(src, x, y)
			u, fh, _ := measure(good, x-boxGood.Min.X, y-boxGood.Min.Y)
			b, bh, _ := measure(bad, x-boxBad.Min.X, y-boxBad.Min.Y)
			fine = append(fine, hf)
			tangent = append(tangent, g)
			first = append(first, fh)
			second = append(second, bh)
			e1 += sq(u - s)
			e2 += sq(b - s)
			n++
		}
	}
	e1 = math.Sqrt(e1 / float64(n))
	e2 = math.Sqrt(e2 / float64(n))
	s, t, fg, fb := median(fine), median(tangent), median(first), median(second)
	return s < 2.3 && t < 1.48 && e1 < 7 && e2 > max(12., 2.5*e1) && fb+.3 > 1.6*(fg+.3), M{"sourceFine": s, "sourceTangent": t, "nativeRMSE": []float64{e1, e2}, "nativeFine": []float64{fg, fb}}
}
func findRibbons(src plane, ds []donor, grid pair) []ribbon {
	var out []ribbon
	for _, vertical := range []bool{true, false} {
		step := 1
		if vertical {
			step = grid[0]
		}
		for i, a := range ds {
			if i+step >= len(ds) || !vertical && i%grid[0] == grid[0]-1 {
				continue
			}
			b := ds[i+step]
			overlap := orientRect(a.box.Intersect(b.box), vertical)
			if overlap.Dy() < 56 || overlap.Dx() < 32 {
				continue
			}
			mid := (overlap.Min.Y + overlap.Max.Y) / 2
			mid = 4 + 7*((mid-4)/7)
			candidates := profileEdges(src, overlap, mid, vertical)
			if len(candidates) == 0 {
				continue
			}
			type track struct {
				edge       [4]int
				start, end int
				valid      bool
			}
			tracks := make([]track, len(candidates))
			for j, e := range candidates {
				tracks[j] = track{e, mid, mid, true}
			}
			last := src.w
			if vertical {
				last = src.h
			}
			for _, sign := range []int{-1, 1} {
				for j := range tracks {
					tracks[j].valid = true
					tracks[j].edge = candidates[j]
				}
				for y := mid + 7*sign; y >= 4 && y < last-3 && abs(y-mid) <= 154; y += 7 * sign {
					any := false
					edges := profileEdges(src, overlap, y, vertical)
					for j, tr := range tracks {
						if !tr.valid {
							continue
						}
						tracks[j].valid = false
						best := 20
						for _, edge := range edges {
							diff := 0
							for a := range edge {
								diff = max(diff, abs(edge[a]-tr.edge[a]))
							}
							if diff < 4 && diff < best {
								best = diff
								tracks[j].valid = true
								tracks[j].edge = edge
								tracks[j].start = min(y, tr.start)
								tracks[j].end = max(y, tr.end)
								any = true
							}
						}
					}
					if !any {
						break
					}
				}
			}
			ga, gb := donorGray(a), donorGray(b)
			boxA, boxB := orientRect(a.box, vertical), orientRect(b.box, vertical)
			for j, tr := range tracks {
				if tr.end-tr.start < 117 || min(tr.end, overlap.Max.Y)-max(tr.start, overlap.Min.Y) < 49 || tr.start > mid-14 || tr.end < mid+14 {
					continue
				}
				q := ribbon{vertical, candidates[j], mid, i, i + step, 1}
				if ok, _ := softStats(src, ga, gb, boxA, boxB, q); ok {
					out = append(out, q)
					continue
				}
				q.good, q.bad, q.step = i+step, i, -1
				if ok, _ := softStats(src, gb, ga, boxB, boxA, q); ok {
					out = append(out, q)
				}
			}
		}
	}
	return out
}

type trackRow struct{ y, dx int }

func trackRibbon(a plane, q ribbon, box image.Rectangle) []trackRow {
	l, r := q.edges[0], q.edges[3]
	ref, row := make([]float64, r-l+1), make([]float64, r-l+1)
	for x := range ref {
		for y := q.mid - 20; y <= q.mid+20; y++ {
			ref[x] += oriented(a, l+x, y, q.vertical) / 41
		}
	}
	var rows []trackRow
	blank := 0
	last := 0.
	for y := q.mid - q.step*26; y >= box.Min.Y && y < box.Max.Y; y += q.step {
		best := -2.
		shift := 0
		for d := -5; d <= 5; d++ {
			if l+d < box.Min.X || r+d >= box.Max.X {
				continue
			}
			err := 0.
			for x := range row {
				row[x] = oriented(a, l+x+d, y, q.vertical)
				err += sq(row[x] - ref[x])
			}
			score := similarity(ref, row) - .006*min(35, math.Sqrt(err/float64(len(row)))) - .04*math.Abs(float64(d)-last)
			if score > best {
				best = score
				shift = d
			}
		}
		if best < .63 {
			blank++
			if blank >= 14 {
				break
			}
			continue
		}
		if n := len(rows); n > 0 && blank > 0 {
			prev := rows[n-1]
			for k := 1; k <= blank; k++ {
				rows = append(rows, trackRow{prev.y + q.step*k, prev.dx + round(ratio(k*(shift-prev.dx), blank+1))})
			}
		}
		blank = 0
		last = .7*last + .3*float64(shift)
		rows = append(rows, trackRow{y, round(last)})
	}
	return rows
}

// Dynamic programming across the ribbon normal. Only a high-coverage,
// same-polarity contact can terminate a source-assisted strip.
func terminal(src, bad plane, box image.Rectangle, q ribbon, end, l, r int) []int {
	lo, hi := max(box.Min.Y+3, min(end-4*q.step, end+35*q.step)), min(box.Max.Y-4, max(end-4*q.step, end+35*q.step))
	if hi-lo < 17 {
		return nil
	}
	n := hi - lo + 1
	width := r - l + 1
	bestScore := -1e9
	var result []int
	for _, sg := range []float64{-1, 1} {
		score := make([]float64, n)
		next := make([]float64, n)
		back := make([]int, width*n)
		evidence := func(x, y int) (float64, float64) {
			edge := func(a plane, x, y int) float64 {
				return sg * (oriented(a, x, y+1, q.vertical) - oriented(a, x, y-1, q.vertical)) * .5
			}
			a, b := edge(src, x, y), edge(bad, x-box.Min.X, y-box.Min.Y)
			return clamp(min(a, b), 0, 10), math.Abs(oriented(src, x, y, q.vertical) - oriented(bad, x-box.Min.X, y-box.Min.Y, q.vertical))
		}
		for x := l; x <= r; x++ {
			for j := 0; j < n; j++ {
				y := lo + j
				grad, diff := evidence(x, y)
				cost := 3.4*math.Tanh(grad/3) - .105*min(diff, 24) - .01*float64(max(0, abs(y-end)-3))
				k := j
				prev := score[j]
				if j > 0 && score[j-1]-.31 > prev {
					k = j - 1
					prev = score[k] - .31
				}
				if j+1 < n && score[j+1]-.31 > prev {
					k = j + 1
					prev = score[k] - .31
				}
				next[j] = cost + prev
				back[(x-l)*n+j] = k
			}
			score, next = next, score
		}
		j := 0
		for k, v := range score {
			if v > score[j] {
				j = k
			}
		}
		path := make([]int, width)
		var gradients, gaps []float64
		ok := 0
		minEnd := 99
		for x := r; x >= l; x-- {
			y := lo + j
			path[x-l] = y
			j = back[(x-l)*n+j]
			if x < q.edges[0]-2 || x > q.edges[3]+2 {
				continue
			}
			g, d := evidence(x, y)
			gradients = append(gradients, g)
			gaps = append(gaps, d)
			if g > 1.15 {
				ok++
			}
			minEnd = min(minEnd, q.step*(y-end))
		}
		if len(gradients) == 0 {
			continue
		}
		coverage, grad, gap := ratio(ok, len(gradients)), median(gradients), median(gaps)
		value := coverage - .025*gap + .1*grad
		if value > bestScore && coverage >= .73 && gap <= 16.5 && grad >= 2.05 && minEnd >= -5 {
			result = path
			bestScore = value
		}
	}
	return result
}

type protection struct {
	region, native float32
	owner          int
}

func (t *task) protect(full *image.NRGBA, ds []donor, density float64) (M, M, error) {
	source := luma(t.source)
	candidates := findRibbons(source, ds, t.p.Grid)
	eligible := 0
	mask := map[int]protection{}
	decisions := []M{}
	for _, q := range candidates {
		if err := t.ctx.Err(); err != nil {
			return nil, nil, err
		}
		good, bad := ds[q.good], ds[q.bad]
		g, b := orientRect(good.box, q.vertical), orientRect(bad.box, q.vertical)
		sg, sb := donorGray(good), donorGray(bad)
		ok, report := softStats(source, sg, sb, g, b, q)
		if !ok {
			continue
		}
		sm := source.blur(1.5)
		rows := trackRibbon(sm, q, b)
		if len(rows) < 30 {
			continue
		}
		left, right := q.edges[0], q.edges[3]
		margin := max(11, min(24, round(float64(right-left)*.6)))
		lo, hi := max(b.Min.X, left-margin-5), min(b.Max.X-1, right+margin+5)
		end := rows[len(rows)-1].y
		path := terminal(sm, sb.blur(1.5), b, q, end, lo, hi)
		if len(path) == 0 {
			continue
		}
		eligible++
		report["edges"] = q.edges
		report["nativeContact"] = path
		report["good"] = q.good
		report["bad"] = q.bad
		report["vertical"] = q.vertical
		decisions = append(decisions, report)
		last := rows[len(rows)-1]
		for y := end + q.step; y >= b.Min.Y && y < b.Max.Y && abs(y-end) < 42; y += q.step {
			rows = append(rows, trackRow{y, last.dx})
		}
		for i, row := range rows {
			y, dx := row.y, row.dx
			support := 0.
			if y >= g.Min.Y && y < g.Max.Y && left+dx >= g.Min.X && right+dx < g.Max.X {
				var aa, bb []float64
				err := 0.
				for x := left + dx; x <= right+dx; x++ {
					a := oriented(source, x, y, q.vertical)
					v := oriented(sg, x-g.Min.X, y-g.Min.Y, q.vertical)
					aa = append(aa, a)
					bb = append(bb, v)
					err += sq(a - v)
				}
				if similarity(aa, bb) >= .89 && math.Sqrt(err/float64(len(aa))) <= 9.1 {
					support = 1
					if g.Min.Y > 0 {
						support *= smooth(ratio(y-g.Min.Y-2, 11))
					}
					support *= smooth(ratio(g.Max.Y-y-3, 11))
				}
			}
			for x := lo; x <= hi; x++ {
				dist := max(0, left+dx-x, x-right-dx)
				weight := smooth(float64(i)/10) * smooth(1-ratio(dist, margin)) * smooth((float64(q.step*(path[x-lo]-y))+3.6)/7.2)
				if dist > 0 {
					hf := math.Abs(oriented(source, x, y, q.vertical) - oriented(sm, x, y, q.vertical))
					weight *= max(smooth(1-float64(dist)/4.5), smooth((3.9-hf)/2))
				}
				pt := orientPoint(x, y, q.vertical)
				idx := pt.Y*source.w + pt.X
				if weight > float64(mask[idx].region) {
					mask[idx] = protection{float32(weight), float32(weight * support), q.good}
				}
			}
		}
	}
	result := M{"eligible": eligible, "decisions": decisions, "uses_original_RGB": false, "fraction_any_source_alpha": 0., "actual_source_alpha_effective_fraction": 0.}
	files := M{}
	if len(mask) == 0 {
		return result, files, nil
	}
	alpha, region, owner := image.NewGray(full.Bounds()), image.NewGray(full.Bounds()), image.NewGray(full.Bounds())
	// Read the already warped native color rows, never infer a new owner when
	// the corresponding raw mask is absent.
	rows := map[int][]byte{}
	defer clear(rows)
	var count int
	total := 0.
	im := t.source
	low := gaussianRGB(im, .55)
	for y := 0; y < full.Bounds().Dy(); y++ {
		if err := t.ctx.Err(); err != nil {
			return nil, nil, err
		}
		clear(rows)
		sy := t.viewport.y + (float64(y)+.5)/density - .5
		iy := max(0, min(source.h-1, round(sy)))
		for x := 0; x < full.Bounds().Dx(); x++ {
			sx := t.viewport.x + (float64(x)+.5)/density - .5
			ix := max(0, min(source.w-1, round(sx)))
			m := mask[iy*source.w+ix]
			if m.region <= 0 {
				continue
			}
			j := y*full.Bounds().Dx() + x
			r := float64(m.region)
			nativeWeight := 0.
			var rgb [3]float64
			d := ds[m.owner]
			if m.native > 0 && image.Pt(x, y).In(d.pos) {
				if rows[m.owner] == nil {
					b, err := slab(d.file, 8*(y-d.pos.Min.Y)*d.pos.Dx(), 8*d.pos.Dx())
					if err != nil {
						return nil, nil, err
					}
					rows[m.owner] = b
				}
				pos := 8 * (x - d.pos.Min.X)
				row := rows[m.owner]
				if row[pos+3] > 0 {
					nativeWeight = float64(m.native)
					owner.Pix[j] = byte(m.owner + 1)
					for k := range rgb {
						rgb[k] = clamp(float64(row[pos+k])+math.RoundToEven(d.offset[k]), 0, 255)
					}
				}
			}
			a := clamp(r-nativeWeight, 0, 1)
			src := sample(low, sx+.5, sy+.5)
			base := [3]uint8{src.R, src.G, src.B}
			for k := range base {
				full.Pix[4*j+k] = enc(float64(full.Pix[4*j+k])*(1-r) + float64(base[k])*a + rgb[k]*nativeWeight)
			}
			alpha.Pix[j] = enc(255 * a)
			region.Pix[j] = enc(255 * r)
			total += a
			if a > 1./510 {
				count++
			}
		}
	}
	size := len(alpha.Pix)
	if size == 0 {
		return nil, nil, errors.New("虚焦保护掩码为空")
	}
	result["uses_original_RGB"] = total > 0
	result["fraction_any_source_alpha"] = ratio(count, size)
	result["actual_source_alpha_effective_fraction"] = total / float64(size)
	for _, m := range []struct {
		key, file string
		im        *image.Gray
	}{{"source-alpha.png", "虚焦-原图权重.png", alpha}, {"protected-region.png", "虚焦-保护区域.png", region}, {"actual-native-owner.png", "虚焦-供片来源.png", owner}} {
		data, err := encode(m.im)
		if err != nil {
			return nil, nil, err
		}
		if err = immutable(t.a.root, m.file, data); err != nil {
			return nil, nil, err
		}
		files[m.key] = m.file
	}
	return result, files, nil
}
func gaussianRGB(im *image.NRGBA, sigma float64) *image.NRGBA {
	w, h := im.Bounds().Dx(), im.Bounds().Dy()
	out := image.NewNRGBA(im.Bounds())
	for c := 0; c < 3; c++ {
		a := blank(w, h)
		for i := range a.v {
			a.v[i] = float32(im.Pix[(i/w)*im.Stride+(i%w)*4+c])
		}
		a = a.blur(sigma)
		for i, v := range a.v {
			out.Pix[4*i+c] = enc(float64(v))
			out.Pix[4*i+3] = 255
		}
	}
	return out
}
