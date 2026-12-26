package resolution

import (
	"errors"
	"image"
	"math"

	"imageflow/internal/picture"
)

// Native historical checkpoints lock every output coordinate. Verify the
// stationary contour both globally and per region. A good global score alone
// cannot distinguish a slight zoom that moves opposite corners in reverse.
func verifyFixed(frame, photo *image.NRGBA, crop image.Rectangle) error {
	weak := errors.New("原图裁片的可靠轮廓不足，无法确认原位")
	moved := errors.New("回图轮廓未能对上原图固定坐标，未使用此回图")
	w, h := photo.Bounds().Dx(), photo.Bounds().Dy()
	density := ratio(w, frame.Bounds().Dx())
	sigma := clamp(density*.7, 1.15, 4.5)
	step := max(1, min(4, round(sigma)))
	margin := 4 + step
	region := image.Rect(round(float64(crop.Min.X)*density), round(float64(crop.Min.Y)*density), round(float64(crop.Max.X)*density), round(float64(crop.Max.Y)*density)).Intersect(photo.Bounds().Inset(margin))
	if min(region.Dx(), region.Dy()) < 24 {
		return weak
	}
	a := luma(picture.Resize(frame, w, h)).blur(sigma)
	type edge struct {
		pos int
		g   vec
	}
	var blocks [9][]edge
	stride := max(1, int(math.Ceil(math.Sqrt(ratio(region.Dx()*region.Dy(), 185000)))))
	grad := func(a plane, i int) vec {
		return vec{float64(a.v[i+step] - a.v[i-step]), float64(a.v[i+step*w] - a.v[i-step*w])}
	}
	for y := region.Min.Y; y < region.Max.Y; y += stride {
		for x := region.Min.X; x < region.Max.X; x += stride {
			i := y*w + x
			g := grad(a, i)
			if math.Abs(g.x)+math.Abs(g.y) < 14 {
				continue
			}
			k := 3*(3*(y-region.Min.Y)/region.Dy()) + 3*(x-region.Min.X)/region.Dx()
			blocks[k] = append(blocks[k], edge{i, g})
		}
	}
	var all []edge
	var groups [][]edge
	var xx, yy, xy float64
	xmin, xmax, ymin, ymax := w, 0, h, 0
	for _, block := range blocks {
		if len(block) < 18 {
			continue
		}
		var part []edge
		for k := 0; k < len(block); k += (len(block) + 179) / 180 {
			v := block[k]
			part = append(part, v)
			xx += sq(v.g.x)
			yy += sq(v.g.y)
			xy += v.g.x * v.g.y
			xmin = min(xmin, v.pos%w)
			xmax = max(xmax, v.pos%w)
			ymin = min(ymin, v.pos/w)
			ymax = max(ymax, v.pos/w)
		}
		all = append(all, part...)
		groups = append(groups, part)
	}
	if len(groups) < 3 || len(all) < 72 || xx*yy-xy*xy < .043*sq(xx+yy) || ratio(xmax-xmin, region.Dx()) < .38 || ratio(ymax-ymin, region.Dy()) < .38 {
		return weak
	}
	b := luma(photo).blur(sigma)
	stationary := func(edges []edge, threshold, gain, sub float64) bool {
		score := func(dx, dy int) float64 {
			var dot, ref, other float64
			for _, v := range edges {
				g := grad(b, v.pos+dy*w+dx)
				dot += v.g.dot(g)
				ref += v.g.dot(v.g)
				other += g.dot(g)
			}
			if other <= 0 {
				return -1
			}
			return dot / math.Sqrt(ref*other)
		}
		center := score(0, 0)
		if center < threshold {
			return false
		}
		for _, v := range []pair{{1, 0}, {0, 1}, {2, 0}, {0, 2}, {2, 2}, {2, -2}} {
			before, after := score(-v[0], -v[1]), score(v[0], v[1])
			if max(before, after) > center+gain {
				return false
			}
			curvature := before + after - 2*center
			if max(v[0], v[1]) == 1 && curvature < -.012 && math.Abs(.5*(before-after)/curvature) > sub {
				return false
			}
		}
		return true
	}
	if !stationary(all, .91, .008, .46) {
		return moved
	}
	for _, part := range groups {
		if !stationary(part, .85, .014, .64) {
			return moved
		}
	}
	return nil
}
