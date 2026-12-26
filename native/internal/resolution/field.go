package resolution

import (
	"encoding/json"
	"image"
	"math"
	"sort"
)

func decimal(v any) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case json.Number:
		n, _ := x.Float64()
		return n
	case int:
		return float64(x)
	}
	return 0
}
func pixelRect(b image.Rectangle, d float64) image.Rectangle {
	f := func(x int) int { return int(math.Floor(float64(x)*d + .5)) }
	return image.Rect(f(b.Min.X), f(b.Min.Y), f(b.Max.X), f(b.Max.Y))
}
func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}
func sq(x float64) float64     { return x * x }
func smooth(x float64) float64 { x = clamp(x, 0, 1); return x * x * (3 - 2*x) }
func median(a []float64) float64 {
	if len(a) == 0 {
		return 0
	}
	sort.Float64s(a)
	return (a[len(a)/2] + a[(len(a)-1)/2]) * .5
}

type vec struct{ x, y float64 }

func (v vec) add(b vec) vec     { return vec{v.x + b.x, v.y + b.y} }
func (v vec) sub(b vec) vec     { return vec{v.x - b.x, v.y - b.y} }
func (v vec) mul(t float64) vec { return vec{v.x * t, v.y * t} }
func (v vec) dot(b vec) float64 { return v.x*b.x + v.y*b.y }
func (v vec) length() float64   { return math.Sqrt(v.dot(v)) }
func (v vec) cap(r float64) vec {
	if n := v.length(); n > r {
		return v.mul(r / n)
	}
	return v
}

type plane struct {
	w, h int
	v    []float32
}

func blank(w, h int) plane   { return plane{w, h, make([]float32, w*h)} }
func (a plane) empty() plane { return blank(a.w, a.h) }
func (a plane) get(x, y int) float64 {
	return float64(a.v[min(a.h-1, max(0, y))*a.w+min(a.w-1, max(0, x))])
}
func (a plane) at(x, y float64) float64 {
	x = clamp(x, 0, float64(a.w-1))
	y = clamp(y, 0, float64(a.h-1))
	i, j := int(x), int(y)
	dx, dy := x-float64(i), y-float64(j)
	k := j*a.w + i
	l := min(j+1, a.h-1)*a.w + i
	u := min(1, a.w-i-1)
	return (1-dy)*((1-dx)*float64(a.v[k])+dx*float64(a.v[k+u])) + dy*((1-dx)*float64(a.v[l])+dx*float64(a.v[l+u]))
}
func (a plane) half() plane {
	b := blank((a.w+1)/2, (a.h+1)/2)
	for i := range b.v {
		b.v[i] = a.v[(i/b.w*2)*a.w+(i%b.w)*2]
	}
	return b
}
func luma(src *image.NRGBA) plane {
	b := src.Bounds()
	a := blank(b.Dx(), b.Dy())
	for y := 0; y < a.h; y++ {
		for x := 0; x < a.w; x++ {
			p := src.Pix[y*src.Stride+x*4:]
			a.v[y*a.w+x] = .2126*float32(p[0]) + .7152*float32(p[1]) + .0722*float32(p[2])
		}
	}
	return a
}
func mirror(i, n int) int {
	if i < 0 {
		return min(n-1, -i-1)
	}
	if i >= n {
		return max(0, 2*n-1-i)
	}
	return i
}
func (a plane) box(radius int) plane {
	if radius < 1 {
		return a
	}
	step := func(src, dst plane) {
		for y := 0; y < src.h; y++ {
			row := src.v[y*src.w : (y+1)*src.w]
			sum := 0.
			for k := -radius; k <= radius; k++ {
				sum += float64(row[mirror(k, src.w)])
			}
			d := 1 / float64(2*radius+1)
			for x := 0; x < src.w; x++ {
				dst.v[x*src.h+y] = float32(sum * d)
				sum += float64(row[mirror(x+radius+1, src.w)]) - float64(row[mirror(x-radius, src.w)])
			}
		}
	}
	t, out := blank(a.h, a.w), a.empty()
	step(a, t)
	step(t, out)
	return out
}
func (a plane) blur(sigma float64) plane {
	if sigma <= 0 {
		return a
	}
	if sigma >= 2 {
		width := math.Sqrt(4*sigma*sigma + 1)
		l := int(width)
		if l%2 == 0 {
			l--
		}
		k := round((12*sigma*sigma - float64(3*l*l+12*l+9)) / float64(-4*l-4))
		for i := 0; i < 3; i++ {
			radius := l / 2
			if i >= k {
				radius++
			}
			a = a.box(radius)
		}
		return a
	}
	radius := int(math.Ceil(3 * sigma))
	kernel := make([]float32, 2*radius+1)
	sum := 0.
	for i := range kernel {
		v := math.Exp(-.5 * sq(float64(i-radius)/sigma))
		kernel[i] = float32(v)
		sum += v
	}
	for i := range kernel {
		kernel[i] /= float32(sum)
	}
	pass := func(src, dst plane) {
		pad := make([]float32, src.w+2*radius)
		for y := 0; y < src.h; y++ {
			row := src.v[y*src.w : (y+1)*src.w]
			copy(pad[radius:], row)
			for k := 0; k < radius; k++ {
				pad[k] = row[mirror(k-radius, src.w)]
				pad[src.w+radius+k] = row[mirror(src.w+k, src.w)]
			}
			for x := 0; x < src.w; x++ {
				var s float32
				for j, w := range kernel {
					s += pad[x+j] * w
				}
				dst.v[x*src.h+y] = s
			}
		}
	}
	t, out := blank(a.h, a.w), a.empty()
	pass(a, t)
	pass(t, out)
	return out
}
func (a plane) grad() (plane, plane) {
	x, y := a.empty(), a.empty()
	for j := 0; j < a.h; j++ {
		for i := 0; i < a.w; i++ {
			k := j*a.w + i
			x.v[k] = float32((a.get(i+1, j) - a.get(i-1, j)) * .5)
			y.v[k] = float32((a.get(i, j+1) - a.get(i, j-1)) * .5)
		}
	}
	return x, y
}
func (a plane) feature() plane {
	lum := a.blur(.82)
	mu := lum.blur(9)
	varp := a.empty()
	for i := range lum.v {
		lum.v[i] -= mu.v[i]
		varp.v[i] = lum.v[i] * lum.v[i]
	}
	varp = varp.blur(8)
	for i := range lum.v {
		lum.v[i] = float32(clamp(float64(lum.v[i])/math.Sqrt(max(0, float64(varp.v[i]))+30), -4, 4))
	}
	return lum
}

type field struct{ x, y plane }

func newField(a plane) field         { return field{a.empty(), a.empty()} }
func (f field) at(x, y float64) vec  { return vec{f.x.at(x, y), f.y.at(x, y)} }
func (f field) get(i int) vec        { return vec{float64(f.x.v[i]), float64(f.y.v[i])} }
func (f field) set(i int, v vec)     { f.x.v[i] = float32(v.x); f.y.v[i] = float32(v.y) }
func (f field) blur(s float64) field { return field{f.x.blur(s), f.y.blur(s)} }
func (f field) warp(a plane) plane {
	b := a.empty()
	for i := range b.v {
		v := f.get(i)
		b.v[i] = float32(a.at(float64(i%a.w)+v.x, float64(i/a.w)+v.y))
	}
	return b
}
func cross(a, b plane) plane {
	ma, mb := a.blur(5), b.blur(5)
	ab := a.empty()
	for i := range ab.v {
		x, y := a.v[i]-ma.v[i], b.v[i]-mb.v[i]
		ma.v[i], mb.v[i], ab.v[i] = x*x, y*y, x*y
	}
	ma, mb, ab = ma.blur(5), mb.blur(5), ab.blur(5)
	for i := range ab.v {
		ab.v[i] = float32(clamp(float64(ab.v[i])/math.Sqrt(max(1e-5, float64(ma.v[i]*mb.v[i]))), -1, 1))
	}
	return ab
}
func subpixel(a, b, c float64) float64 { return clamp(.5*(a-c)/min(-1e-5, a-2*b+c), -.5, .5) }
func translation(a, b plane, crop image.Rectangle) (vec, float64) {
	scale := 1
	for max(a.w, a.h) > 420 {
		a = a.half()
		b = b.half()
		scale *= 2
	}
	a, b = a.blur(.85), b.blur(.85)
	w, h := a.w, a.h
	limit := max(1, int(float64(min(w, h))*.035))
	type grad struct {
		i    int
		x, y float64
	}
	var quadrants [4][]grad
	inset := limit + 3
	for y := max(inset, crop.Min.Y/scale); y < min(h-inset, crop.Max.Y/scale); y++ {
		for x := max(inset, crop.Min.X/scale); x < min(w-inset, crop.Max.X/scale); x++ {
			i := y*w + x
			dx, dy := float64(a.v[i+1]-a.v[i-1]), float64(a.v[i+w]-a.v[i-w])
			if math.Abs(dx)+math.Abs(dy) < 13 {
				continue
			}
			k := 0
			if x*2*scale >= crop.Min.X+crop.Max.X {
				k++
			}
			if y*2*scale >= crop.Min.Y+crop.Max.Y {
				k += 2
			}
			quadrants[k] = append(quadrants[k], grad{i, dx, dy})
		}
	}
	var samples []grad
	groups := 0
	for k, part := range quadrants {
		if len(part) < 12 {
			quadrants[k] = nil
			continue
		}
		groups++
		used := []grad{}
		for j := 0; j < len(part); j += (len(part) + 143) / 144 {
			used = append(used, part[j])
		}
		quadrants[k] = used
		samples = append(samples, used...)
	}
	if groups < 2 || len(samples) < 36 {
		return vec{}, 0
	}
	corr := func(points []grad, delta int) float64 {
		xx, yy, xy := 0., 0., 0.
		for _, pt := range points {
			i := pt.i + delta
			x, y := float64(b.v[i+1]-b.v[i-1]), float64(b.v[i+w]-b.v[i-w])
			xx += pt.x*pt.x + pt.y*pt.y
			yy += x*x + y*y
			xy += x*pt.x + y*pt.y
		}
		return xy / math.Sqrt(max(1e-8, xx*yy))
	}
	best := -2.
	bx, by := 0, 0
	peaks := make(map[pair]float64)
	for y := -limit; y <= limit; y++ {
		for x := -limit; x <= limit; x++ {
			v := corr(samples, x+y*w)
			peaks[pair{x, y}] = v
			if v > best {
				best, bx, by = v, x, y
			}
		}
	}
	if best < .81 || max(abs(bx), abs(by)) == limit {
		return vec{}, 0
	}
	for pt, val := range peaks {
		if max(abs(pt[0]-bx), abs(pt[1]-by)) >= 3 && best-val < .014 {
			return vec{}, 0
		}
	}
	for _, part := range quadrants {
		if len(part) > 0 && corr(part, bx+by*w) < .64 {
			return vec{}, 0
		}
	}
	return vec{float64(bx) + subpixel(peaks[pair{bx - 1, by}], best, peaks[pair{bx + 1, by}]), float64(by) + subpixel(peaks[pair{bx, by - 1}], best, peaks[pair{bx, by + 1}])}.mul(float64(scale)), best
}
func seam(a, b *piece) (bool, float64) {
	shared := a.box.Intersect(b.box)
	if min(shared.Dx(), shared.Dy()) < 8 {
		return true, 4
	}
	toGray := func(p *piece) plane { return luma(p.preview.SubImage(shared.Sub(p.box.Min)).(*image.NRGBA)).blur(1.15) }
	x, y := toGray(a), toGray(b)
	ax, ay := x.grad()
	bx, by := y.grad()
	xx, yy, xy := 0., 0., 0.
	strong := 0
	diff := []float64{}
	step := max(2, max(x.w, x.h)/144)
	for j := 2; j < x.h-2; j += step {
		for k := 2; k < x.w-2; k += step {
			i := j*x.w + k
			u, v := vec{float64(ax.v[i]), float64(ay.v[i])}, vec{float64(bx.v[i]), float64(by.v[i])}
			if max(math.Abs(u.x)+math.Abs(u.y), math.Abs(v.x)+math.Abs(v.y)) >= 11.5 {
				strong++
				xx += u.dot(u)
				yy += v.dot(v)
				xy += u.dot(v)
			}
			diff = append(diff, float64(x.v[i]-y.v[i]))
		}
	}
	corr := 1.
	if strong >= 9 {
		corr = xy / math.Sqrt(max(1e-8, xx*yy))
	}
	bias := median(diff)
	res := 0.
	for _, z := range diff {
		res += math.Abs(z - bias)
	}
	res /= float64(max(1, len(diff)))
	return corr < .68 || math.Abs(bias) > 50 || res > 17, 1 - corr + math.Abs(bias)/100 + res/30
}
