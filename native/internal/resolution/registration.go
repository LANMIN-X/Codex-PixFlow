package resolution

import (
	"context"
	"errors"
	"math"
	"math/rand/v2"
	"sort"
)

// Bidirectional normalized cross-correlation in the source coordinate system.
// The coarse scan ranks candidates from interleaved taps, then remeasures the
// finalists and their subpixel neighborhoods from the full patch.
type match struct {
	p, d   vec
	weight float64
}
type peak struct {
	p          vec
	score, gap float64
}

func find(a, b plane, x, y, k int, guess vec, radius int) (peak, bool) {
	cx, cy := round(guess.x), round(guess.y)
	l, r := max(k, cx-radius), min(b.w-1-k, cx+radius)
	t, bot := max(k, cy-radius), min(b.h-1-k, cy+radius)
	if r <= l || bot <= t || x < k || x+k >= a.w || y < k || y+k >= a.h {
		return peak{}, false
	}
	area := (2*k + 1) * (2*k + 1)
	a0, a2 := 0., 0.
	for j := -k; j <= k; j++ {
		row := a.v[(y+j)*a.w+x-k:]
		for _, v := range row[:2*k+1] {
			a0 += float64(v)
			a2 += float64(v * v)
		}
	}
	av := a2 - a0*a0/float64(area)
	if av < float64(area)*.026 {
		return peak{}, false
	}
	score := func(u, v, step int) float64 {
		var sa, sb, sa2, sb2, sab float32
		n := 0
		for j := -k; j <= k; j += step {
			ai := (y+j)*a.w + x
			bi := (v+j)*b.w + u
			for i := -k + ((j+k)/step)%step; i <= k; i += step {
				p, q := a.v[ai+i], b.v[bi+i]
				sa += p
				sa2 += p * p
				sb += q
				sb2 += q * q
				sab += p * q
				n++
			}
		}
		z := float32(n)
		return float64(sab-sa*sb/z) / math.Sqrt(max(1e-6, float64((sa2-sa*sa/z)*(sb2-sb*sb/z))))
	}
	type candidate struct {
		x, y  int
		score float64
	}
	const keep = 14
	var best [keep]candidate
	for i := range best {
		best[i].score = -2
	}
	step := 3
	if radius >= 25 {
		step = 4
	}
	for v := t; v <= bot; v++ {
		for u := l; u <= r; u++ {
			val := score(u, v, step)
			if val <= best[keep-1].score {
				continue
			}
			i := keep - 1
			for i > 0 && val > best[i-1].score {
				best[i] = best[i-1]
				i--
			}
			best[i] = candidate{u, v, val}
		}
	}
	bx, by := 0, 0
	high := -2.
	for i, c := range best {
		if c.score <= -2 {
			continue
		}
		v := score(c.x, c.y, 1)
		best[i].score = v
		if v > high {
			high, bx, by = v, c.x, c.y
		}
	}
	second := -1.
	for _, c := range best {
		if sq(float64(c.x-bx))+sq(float64(c.y-by)) >= max(9, sq(float64(k)*.35)) {
			second = max(second, c.score)
		}
	}
	sx, sy := 0., 0.
	if bx > l && bx < r {
		sx = subpixel(score(bx-1, by, 1), high, score(bx+1, by, 1))
	}
	if by > t && by < bot {
		sy = subpixel(score(bx, by-1, 1), high, score(bx, by+1, 1))
	}
	return peak{vec{float64(bx) + sx, float64(by) + sy}, high, high - second}, true
}
func matches(ctx context.Context, a, b plane, step, k, radius int, prior *field, qual, gap float64, phase int) []match {
	var points []match
	for y := k + 3 + phase; y < a.h-k-2; y += step {
		if ctx.Err() != nil {
			return nil
		}
		for x := k + 3 + phase; x < a.w-k-2; x += step {
			p := vec{float64(x), float64(y)}
			guess := p
			if prior != nil {
				guess = guess.add(prior.get(y*a.w + x))
			}
			f, ok := find(a, b, x, y, k, guess, radius)
			if !ok || f.score < qual || f.gap < gap {
				continue
			}
			rev, ok := find(b, a, round(f.p.x), round(f.p.y), k, p, max(7, min(18, radius)))
			if !ok || rev.p.sub(p).length() > 2.15 || rev.score < qual-.035 || rev.gap < gap*.55 {
				continue
			}
			wt := clamp((min(f.score, rev.score)-qual+.18)/.42, .12, 1) * clamp((f.gap+.045)/.18, .3, 1)
			points = append(points, match{p, f.p.sub(p), wt})
		}
	}
	return points
}

type affine [3]vec

func (a affine) at(p vec, w, h int) vec {
	return a[2].add(a[0].mul(p.x/float64(w) - .5)).add(a[1].mul(p.y/float64(h) - .5))
}
func fitAffine(observations []match, w, h int) affine {
	var model affine
	if len(observations) < 5 {
		return model
	}
	fit := func(obs []match, robust bool) (affine, bool) {
		var q [3][3]float64
		var rhs affine
		n := 0
		for _, o := range obs {
			v := [3]float64{o.p.x/float64(w) - .5, o.p.y/float64(h) - .5, 1}
			wt := o.weight
			if robust {
				dist := o.d.sub(model.at(o.p, w, h)).length()
				if dist >= 17 {
					continue
				}
				wt *= sq(min(1, 3/max(.1, dist)))
			} else {
				wt = 1
			}
			n++
			for i, x := range v {
				rhs[i] = rhs[i].add(o.d.mul(x * wt))
				for j, y := range v {
					q[i][j] += x * y * wt
				}
			}
		}
		if robust && n < 5 {
			return affine{}, false
		}
		for i := 0; i < 3; i++ {
			pivot := q[i][i]
			if math.Abs(pivot) < 1e-10 {
				return affine{}, false
			}
			for j := i; j < 3; j++ {
				q[i][j] /= pivot
			}
			rhs[i] = rhs[i].mul(1 / pivot)
			for k := 0; k < 3; k++ {
				if k == i {
					continue
				}
				v := q[k][i]
				for j := i; j < 3; j++ {
					q[k][j] -= v * q[i][j]
				}
				rhs[k] = rhs[k].sub(rhs[i].mul(v))
			}
		}
		return rhs, true
	}
	rng := rand.New(rand.NewPCG(9124, 1))
	best := 0.
	for trial := 0; trial < 330; trial++ {
		sample := [3]match{}
		for i := range sample {
			sample[i] = observations[rng.IntN(len(observations))]
		}
		a, b := sample[1].p.sub(sample[0].p), sample[2].p.sub(sample[0].p)
		if math.Abs(a.x*b.y-a.y*b.x) < .033*float64(w*h) {
			continue
		}
		m, ok := fit(sample[:], false)
		if !ok || max(math.Abs(m[2].x), math.Abs(m[2].y)) > 78 || max(m[0].length()/float64(w), m[1].length()/float64(h)) > .42 {
			continue
		}
		score := 0.
		for _, o := range observations {
			d := m.at(o.p, w, h).sub(o.d)
			score += (o.weight + .07) * max(0, 1-d.dot(d)/64)
		}
		if score > best {
			model = m
			best = score
		}
	}
	for j := 0; j < 5; j++ {
		if m, ok := fit(observations, true); ok {
			model = m
		} else {
			break
		}
	}
	return model
}

type stencil struct {
	indices [4]int
	weights [4]float64
}

func support(p vec, w, h, nx, ny int) stencil {
	gx, gy := p.x*ratio(nx-1, w-1), p.y*ratio(ny-1, h-1)
	x, y := max(0, min(nx-2, int(gx))), max(0, min(ny-2, int(gy)))
	dx, dy := gx-float64(x), gy-float64(y)
	i := y*nx + x
	return stencil{[4]int{i, i + 1, i + nx, i + nx + 1}, [4]float64{(1 - dx) * (1 - dy), dx * (1 - dy), (1 - dx) * dy, dx * dy}}
}
func (s stencil) eval(x []vec) vec {
	var out vec
	for i, k := range s.indices {
		out = out.add(x[k].mul(s.weights[i]))
	}
	return out
}
func (s stencil) scatter(x []vec, u vec) {
	for i, k := range s.indices {
		x[k] = x[k].add(u.mul(s.weights[i]))
	}
}
func inner(a, b []vec) float64 {
	var v float64
	for i := range a {
		v += a[i].dot(b[i])
	}
	return v
}

// Matrix-free conjugate gradients for the coupled displacement lattice.
func solve(x, rhs []vec, apply func([]vec, []vec)) {
	n := len(x)
	r, p, z := make([]vec, n), make([]vec, n), make([]vec, n)
	apply(x, z)
	for i := range r {
		r[i] = rhs[i].sub(z[i])
		p[i] = r[i]
	}
	rr := inner(r, r)
	tol := max(1e-13, rr*1e-10)
	for it := 0; it < 90 && rr > tol; it++ {
		apply(p, z)
		denom := inner(p, z)
		if denom < 1e-18 {
			break
		}
		alpha := rr / denom
		for i := range r {
			x[i] = x[i].add(p[i].mul(alpha))
			r[i] = r[i].sub(z[i].mul(alpha))
		}
		next := inner(r, r)
		for i := range p {
			p[i] = r[i].add(p[i].mul(next / rr))
		}
		rr = next
	}
}
func regularize(x, y []vec, nx, ny int, prior, bend, lap float64) {
	for i, v := range x {
		y[i] = v.mul(prior)
	}
	edge := func(i, stride, remaining int) {
		if remaining < 2 {
			return
		}
		j := i + stride
		d := x[i].sub(x[j]).mul(lap)
		y[i] = y[i].add(d)
		y[j] = y[j].sub(d)
		if remaining > 2 {
			k := j + stride
			b := x[i].add(x[k]).sub(x[j].mul(2)).mul(bend)
			y[i] = y[i].add(b)
			y[j] = y[j].sub(b.mul(2))
			y[k] = y[k].add(b)
		}
	}
	for i := range x {
		edge(i, 1, nx-i%nx)
		edge(i, nx, ny-i/nx)
	}
}
func mesh(obs []match, base field, cell int, prior, bend, lap float64) field {
	if len(obs) < 4 {
		return base
	}
	w, h := base.x.w, base.x.h
	nx, ny := (w-2)/cell+2, (h-2)/cell+2
	n := nx * ny
	windows := make([]stencil, len(obs))
	targets := make([]vec, len(obs))
	weights := make([]float64, len(obs))
	for i, o := range obs {
		windows[i] = support(o.p, w, h, nx, ny)
		targets[i] = o.d.sub(base.at(o.p.x, o.p.y))
		weights[i] = math.Pow(min(1, 7/max(.001, targets[i].length())), .6)
	}
	coeff := make([]vec, n)
	for iter := 0; iter < 5; iter++ {
		rhs := make([]vec, n)
		for i, o := range obs {
			weights[i] = clamp(o.weight, 0, 1.6)*weights[i] + .00001
			windows[i].scatter(rhs, targets[i].mul(weights[i]))
		}
		solve(coeff, rhs, func(x, y []vec) {
			regularize(x, y, nx, ny, prior, bend, lap)
			for i, s := range windows {
				s.scatter(y, s.eval(x).mul(weights[i]))
			}
		})
		for i, s := range windows {
			weights[i] = math.Pow(min(1, 2.6/max(.1, s.eval(coeff).sub(targets[i]).length())), 1.6)
		}
	}
	out := newField(base.x)
	for i := range out.x.v {
		out.set(i, support(vec{float64(i % w), float64(i / w)}, w, h, nx, ny).eval(coeff))
	}
	out = out.blur(3.5)
	for i := range out.x.v {
		out.set(i, out.get(i).add(base.get(i)))
	}
	return out
}
func refine(ctx context.Context, a, b plane, base field) field {
	u := base
	for _, stage := range []struct {
		sigma, reg, cap float64
		n               int
	}{{2.1, 7, 1.2, 5}, {1.05, 4, .78, 5}, {.62, 2.4, .42, 3}} {
		src, dst := a.blur(stage.sigma), b.blur(stage.sigma)
		gx, gy := dst.grad()
		rx, ry := src.grad()
		for it := 0; it < stage.n; it++ {
			if ctx.Err() != nil {
				return base
			}
			mov := u.warp(dst)
			confidence := cross(src, mov)
			aa, ab, bb, ad, bd := a.empty(), a.empty(), a.empty(), a.empty(), a.empty()
			for i := range aa.v {
				q := u.get(i)
				x, y := float64(i%a.w)+q.x, float64(i/a.w)+q.y
				ix, iy := gx.at(x, y)*.86+float64(rx.v[i])*.14, gy.at(x, y)*.86+float64(ry.v[i])*.14
				diff := float64(src.v[i] - mov.v[i])
				wt := clamp((float64(confidence.v[i])-.05)/.65, .06, 1) / math.Sqrt(1+sq(diff/.58))
				aa.v[i], ab.v[i], bb.v[i], ad.v[i], bd.v[i] = float32(ix*ix*wt), float32(ix*iy*wt), float32(iy*iy*wt), float32(ix*diff*wt), float32(iy*diff*wt)
			}
			for _, im := range []*plane{&aa, &ab, &bb, &ad, &bd} {
				*im = im.blur(stage.reg)
			}
			delta := newField(a)
			for i := range aa.v {
				A, B, C, D, E := float64(aa.v[i])+.0008, float64(ab.v[i]), float64(bb.v[i])+.0008, float64(ad.v[i]), float64(bd.v[i])
				det := max(1e-8, A*C-B*B)
				change := vec{(C*D - B*E) / det, (A*E - B*D) / det}.cap(stage.cap)
				delta.set(i, u.get(i).sub(base.get(i)).add(change.mul(.81)))
			}
			delta = delta.blur(max(.9, stage.reg*.3))
			for i := range delta.x.v {
				delta.set(i, base.get(i).add(delta.get(i).mul(.98).cap(8.5)))
			}
			u = delta
		}
	}
	return u
}
func jacobian(f field, i int) (det, lo, hi float64) {
	w, h := f.x.w, f.x.h
	x, y := i%w, i/w
	l, r := max(0, x-1), min(w-1, x+1)
	t, b := max(0, y-1), min(h-1, y+1)
	dx := f.get(y*w + r).sub(f.get(y*w + l)).mul(1 / float64(r-l))
	dy := f.get(b*w + x).sub(f.get(t*w + x)).mul(1 / float64(b-t))
	dx.x++
	dy.y++
	det = dx.x*dy.y - dx.y*dy.x
	s := dx.dot(dx) + dy.dot(dy)
	hi = math.Sqrt(max(1e-7, .5*(s+math.Sqrt(max(0, s*s-4*det*det)))))
	lo = det / hi
	return
}
func safe(f, anchor field) (field, M, error) {
	info := M{}
	for it := 0; it <= 9; it++ {
		mask := f.x.empty()
		low, high, minDet := math.Inf(1), 0., math.Inf(1)
		for i := range mask.v {
			det, a, b := jacobian(f, i)
			minDet = min(minDet, det)
			low = min(low, a)
			high = max(high, b)
			if a < .27 || b > 2.13 {
				mask.v[i] = 1
			}
		}
		if it == 0 {
			info["det_before_min"] = minDet
		}
		if low >= .27 && high <= 2.13 || it == 9 {
			info["det_after_min"] = minDet
			info["sing_min"] = low
			info["sing_max"] = high
			info["iterations"] = it
			if low < .15 || high > 3.5 {
				return field{}, nil, errors.New("回片局部变形过大，无法可靠配准")
			}
			return f, info, nil
		}
		mask = mask.box(3)
		for i, v := range mask.v {
			if v > 0 {
				mask.v[i] = 1
			}
		}
		mask = mask.blur(2.6)
		alt := f.blur(2.3 + float64(it)*.35)
		next := newField(f.x)
		for i := range mask.v {
			m := min(1, float64(mask.v[i])*2.1)
			v := alt.get(i)
			if it >= 6 {
				v = v.mul(.65).add(anchor.get(i).mul(.35))
			}
			next.set(i, f.get(i).mul(1-m).add(v.mul(m)))
		}
		f = next
	}
	return field{}, nil, errors.New("配准场未收敛")
}
func register(ctx context.Context, source, raw, twice plane) (field, plane, M, error) {
	a, b := source.feature(), raw.feature()
	w, h := a.w, a.h
	exact := true
	for i, v := range source.v {
		if math.Abs(float64(v-raw.v[i])) > .001 {
			exact = false
			break
		}
	}
	if exact {
		co := a.empty()
		for i := range co.v {
			co.v[i] = 1
		}
		return newField(a), co, M{"identity": true, "sing_min": 1, "sing_max": 1}, nil
	}
	coarse := matches(ctx, a.half(), b.half(), 15, 9, 37, nil, .53, .052, 0)
	for i := range coarse {
		coarse[i].p = coarse[i].p.mul(2)
		coarse[i].d = coarse[i].d.mul(2)
	}
	pose := fitAffine(coarse, w, h)
	aff := newField(a)
	for i := range a.v {
		aff.set(i, pose.at(vec{float64(i % w), float64(i / w)}, w, h))
	}
	u := mesh(coarse, aff, 33, .055, .62, .20)
	mid := matches(ctx, a, b, 22, 13, 19, &u, .56, .048, 0)
	for i := range coarse {
		coarse[i].weight *= .52
	}
	pts := append(coarse, mid...)
	u = mesh(pts, aff, 27, .043, .47, .13)
	fine := matches(ctx, a, b, 15, 9, 10, &u, .56, .052, 7)
	pts = append(pts, fine...)
	if err := ctx.Err(); err != nil {
		return field{}, plane{}, nil, err
	}
	base := mesh(pts, aff, 21, .04, .48, .15)
	refined := refine(ctx, a, b, base)
	if err := ctx.Err(); err != nil {
		return field{}, plane{}, nil, err
	}
	best := -2.
	var selected field
	scores := []float64{}
	for _, f := range []field{newField(a), aff, base, refined} {
		co := cross(a, f.warp(b))
		vals := make([]float64, 0, len(co.v)/4)
		for y := 12; y < h-12; y += 2 {
			for x := 12; x < w-12; x += 2 {
				vals = append(vals, float64(co.v[y*w+x]))
			}
		}
		sort.Float64s(vals)
		sc := vals[len(vals)/2]
		scores = append(scores, sc)
		if sc > best {
			best = sc
			selected = f
		}
	}
	aligned, lines := straighten(ctx, raw, twice, source, selected)
	checked, report, err := safe(aligned, base)
	if err != nil {
		return field{}, plane{}, nil, err
	}
	co := cross(a, checked.warp(b))
	for i := range co.v {
		co.v[i] = (co.v[i] + 1) * .5
	}
	report["matchCounts"] = []int{len(coarse), len(mid), len(fine)}
	report["medianCorrelations"] = scores
	report["structural"] = lines
	return checked, co.blur(2).blur(4), report, nil
}
