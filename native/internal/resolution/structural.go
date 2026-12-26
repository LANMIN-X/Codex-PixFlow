package resolution

import (
	"context"
	"math"
	"sort"
)

type line struct {
	a, b   vec
	weight float64
}
type vote struct{ angle, offset int }

func axis(theta float64) vec  { return vec{math.Cos(theta), math.Sin(theta)} }
func perpendicular(v vec) vec { return vec{-v.y, v.x} }

// Gradient-oriented Hough voting at both native guide scales. Verify a
// continuous run at the proposed polarity instead of extending through gaps.
func segments(ctx context.Context, im plane, scale int) []line {
	gx, gy := im.blur(.55 * float64(scale)).grad()
	bins := make(map[vote]int)
	const angles = 180
	var normals [angles]vec
	for i := range normals {
		normals[i] = axis(float64(i) * math.Pi / angles)
	}
	threshold := float64(10) / float64(scale)
	edge := func(i int) vec { return vec{float64(gx.v[i]), float64(gy.v[i])} }
	for y := 2; y < im.h-2; y++ {
		if ctx.Err() != nil {
			return nil
		}
		for x := 2; x < im.w-2; x++ {
			i := y*im.w + x
			g := edge(i)
			power := g.dot(g)
			if power < threshold*threshold {
				continue
			}
			step := 1
			if math.Abs(g.y) > math.Abs(g.x) {
				step = im.w
			}
			u, v := edge(i-step), edge(i+step)
			if power <= u.dot(u) || power < v.dot(v) {
				continue
			}
			dir := round(math.Atan2(g.y, g.x) * angles / math.Pi)
			for a := -2; a <= 2; a++ {
				theta := (dir + a + 2*angles) % angles
				n := normals[theta]
				rho := round(float64(x)*n.x + float64(y)*n.y)
				bins[vote{theta, rho}]++
			}
		}
	}
	peaks := []vote{}
	for k, n := range bins {
		if n >= 16*scale && n > bins[vote{k.angle, k.offset - 1}] && n >= bins[vote{k.angle, k.offset + 1}] {
			peaks = append(peaks, k)
		}
	}
	sort.Slice(peaks, func(i, j int) bool {
		a, b := peaks[i], peaks[j]
		if bins[a] != bins[b] {
			return bins[a] > bins[b]
		}
		if a.angle != b.angle {
			return a.angle < b.angle
		}
		return a.offset < b.offset
	})
	var found []line
	for _, p := range peaks[:min(1000, len(peaks))] {
		if ctx.Err() != nil {
			return nil
		}
		normal := normals[p.angle]
		direction := perpendicular(normal)
		origin := normal.mul(float64(p.offset))
		limit := int(math.Hypot(float64(im.w), float64(im.h)))
		start, last, sign, count := 0, 0, 0, 0
		flush := func() {
			if count >= 16*scale && last-start >= 25*scale && ratio(count, last-start+1) > .55 {
				a, b := origin.add(direction.mul(float64(start+2))), origin.add(direction.mul(float64(last-2)))
				found = append(found, line{a.mul(1 / float64(scale)), b.mul(1 / float64(scale)), ratio(count, last-start+1)})
			}
			count = 0
		}
		for t := -limit; t <= limit; t++ {
			pt := origin.add(direction.mul(float64(t)))
			if pt.x < 2 || pt.y < 2 || pt.x > float64(im.w-3) || pt.y > float64(im.h-3) {
				continue
			}
			g := edge(round(pt.y)*im.w + round(pt.x))
			m := g.dot(normal)
			if math.Abs(m) < threshold*.57 || math.Abs(m) < .93*g.length() {
				continue
			}
			s := 1
			if m < 0 {
				s = -1
			}
			if count > 0 && (t-last > 3*scale || s != sign) {
				flush()
			}
			if count == 0 {
				start = t
				sign = s
			}
			count++
			last = t
		}
		flush()
	}
	return found
}
func profile(a plane, p, n vec) [35]float64 {
	var values [35]float64
	t := perpendicular(n).mul(1.3)
	for i := range values {
		q := p.add(n.mul(float64(i-17) * .4))
		values[i] = (a.at(q.x, q.y) + a.at(q.x+t.x, q.y+t.y) + a.at(q.x-t.x, q.y-t.y)) / 3
	}
	return values
}
func similarity(a, b []float64) float64 {
	sa, sb, aa, bb, ab := 0., 0., 0., 0., 0.
	for i, x := range a {
		y := b[i]
		sa += x
		sb += y
		aa += x * x
		bb += y * y
		ab += x * y
	}
	n := float64(len(a))
	return (ab - sa*sb/n) / math.Sqrt(max(1e-8, (aa-sa*sa/n)*(bb-sb*sb/n)))
}
func edgeProfile(raw, src plane, p, q, n, sourceNormal vec) (float64, bool) {
	a := profile(raw, p, n)
	var dif [34]float64
	for i := range dif {
		dif[i] = a[i+1] - a[i]
	}
	contrast := func(v []float64) float64 {
		return (v[18] + v[19] + v[20] + v[21] - v[13] - v[14] - v[15] - v[16]) * .25
	}
	edge := contrast(a[:])
	if math.Abs(edge) < 3 {
		return 0, false
	}
	var extended [61]float64
	var grad [60]float64
	t := perpendicular(sourceNormal).mul(1.3)
	for i := range extended {
		z := q.add(sourceNormal.mul(float64(i-30) * .4))
		extended[i] = (src.at(z.x, z.y) + src.at(z.x+t.x, z.y+t.y) + src.at(z.x-t.x, z.y-t.y)) / 3
		if i > 0 {
			grad[i-1] = extended[i] - extended[i-1]
		}
	}
	scores := [27]float64{}
	top := -2.
	pos := 0
	for i := range scores {
		b := extended[i : i+35]
		pol := math.Copysign(1, edge) * contrast(b)
		scores[i] = .68*similarity(a[:], b) + .32*similarity(dif[:], grad[i:i+34]) - clamp((1.6-pol)/13, 0, .48)
		if scores[i] > top {
			top = scores[i]
			pos = i
		}
	}
	runner := -2.
	for i, val := range scores {
		if abs(i-pos) > 5 {
			runner = max(runner, val)
		}
	}
	return float64(pos-13) * .4, top > .57 && top-runner > .055
}
func inverseAt(f field, p vec) vec {
	q := p
	for it := 0; it < 18; it++ {
		d := q.add(f.at(q.x, q.y)).sub(p)
		q = q.sub(d.mul(.64))
		if d.dot(d) < .00001 {
			break
		}
	}
	return q
}
func straighten(ctx context.Context, raw, twice, src plane, u field) (field, M) {
	lines := append(segments(ctx, raw, 1), segments(ctx, twice, 2)...)
	if len(lines) == 0 {
		return u, M{"segments": 0}
	}
	sort.SliceStable(lines, func(i, j int) bool { return lines[i].a.sub(lines[i].b).length() > lines[j].a.sub(lines[j].b).length() })
	raw = raw.blur(.7)
	src = src.blur(.65)
	w, h := raw.w, raw.h
	var anchors []match
	mask := src.empty()
	matched, kept := 0, 0
	seen := map[[4]int]bool{}
	for _, seg := range lines {
		if kept >= 1550 || ctx.Err() != nil {
			break
		}
		tangent := seg.b.sub(seg.a)
		length := tangent.length()
		if length < 24 {
			continue
		}
		center := seg.a.add(seg.b).mul(.5)
		n := perpendicular(tangent).mul(1 / length)
		key := [4]int{round(center.x / 9), round(center.y / 9), round(math.Atan2(n.y, n.x) * 45 / math.Pi), round(center.dot(n) / 2.5)}
		if seen[key] {
			continue
		}
		seen[key] = true
		kept++
		k := min(64, max(8, int(math.Ceil(length/4))))
		shifted := make([]vec, k)
		p := make([]vec, k)
		mean, slope := vec{}, vec{}
		den := 0.
		for i := range p {
			t := ratio(i, k-1) - .5
			p[i] = center.add(tangent.mul(t))
			shifted[i] = inverseAt(u, p[i])
			mean = mean.add(shifted[i])
			slope = slope.add(shifted[i].mul(t))
			den += t * t
		}
		mean = mean.mul(1 / float64(k))
		slope = slope.mul(1 / den)
		if slope.length() < 1 {
			continue
		}
		normal := perpendicular(slope).mul(1 / slope.length())
		dx := []float64{}
		var sum, sumT, sumT2, sumV, sumTV float64
		for i, v := range p {
			t := ratio(i, k-1) - .5
			q := mean.add(slope.mul(t))
			if dist, ok := edgeProfile(raw, src, v, q, n, normal); ok {
				dx = append(dx, dist)
				sum++
				sumT += t
				sumT2 += t * t
				sumV += dist
				sumTV += t * dist
			}
		}
		bias, tilt := 0., 0.
		gain := .64
		if ratio(len(dx), k) > .67 {
			det := sum*sumT2 - sumT*sumT
			if det > 1e-8 {
				bias = (sumV*sumT2 - sumTV*sumT) / det
				tilt = (sum*sumTV - sumT*sumV) / det
				if math.Abs(tilt) > 7 || math.Abs(median(dx)-bias) > 1.65 {
					bias, tilt = 0, 0
				} else {
					matched++
					gain = 2.85
				}
			}
		}
		for i, v := range shifted {
			t := ratio(i, k-1) - .5
			target := mean.add(slope.mul(t)).add(normal.mul(bias + tilt*t))
			if v.x < 0 || v.y < 0 || v.x > float64(w-1) || v.y > float64(h-1) {
				continue
			}
			correction := normal.mul(clamp(v.sub(target).dot(normal), -5, 5))
			anchors = append(anchors, match{v, correction, gain * seg.weight})
		}
		for i := 0; i <= int(length); i++ {
			v := seg.a.add(tangent.mul(float64(i) / length))
			x, y := round(v.x), round(v.y)
			if x >= 0 && x < w && y >= 0 && y < h {
				mask.v[y*w+x] = 1
			}
		}
	}
	report := M{"segments": kept, "matched": matched, "observations": len(anchors)}
	if len(anchors) < 4 {
		return u, report
	}
	correction := mesh(anchors, newField(src), 9, .13, 1.05, .20)
	mask = mask.blur(7)
	occupied := 0
	for i, v := range mask.v {
		a := smooth(float64(v) * 26)
		mask.v[i] = float32(a)
		if a > .6 {
			occupied++
		}
	}
	floor := smooth((ratio(occupied, w*h)-.32)/.35) * smooth((ratio(matched*1000, w*h)-.32)/.72)
	report["structuralFloor"] = floor
	out := newField(src)
	for i, v := range mask.v {
		out.set(i, u.get(i).add(correction.get(i).cap(5).mul(floor+(1-floor)*float64(v))))
	}
	return out, report
}
