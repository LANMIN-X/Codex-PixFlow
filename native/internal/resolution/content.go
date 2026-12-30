package resolution

import (
	"errors"
	"image"
	"math"
)

// Compare large features at a common scale. Average samples within each cell
// so fine detail added by the redraw is not treated as a change of subject.
const contentGrid = 24

type tileContent struct {
	cells   [contentGrid * contentGrid][3]float64
	mean    [3]float64
	spread  float64
	texture float64 // pooled variation within cells
}

func measureContent(im *image.NRGBA) *tileContent {
	var c tileContent
	b := im.Bounds()
	const samples = 6
	const width = contentGrid * samples
	for y := 0; y < width; y++ {
		py := b.Min.Y + (2*y+1)*b.Dy()/(2*width)
		for x := 0; x < width; x++ {
			px := b.Min.X + (2*x+1)*b.Dx()/(2*width)
			i := im.PixOffset(px, py)
			cell := &c.cells[y/samples*contentGrid+x/samples]
			for k := range cell {
				v := float64(im.Pix[i+k])
				cell[k] += v
				c.texture += v * v
			}
		}
	}
	for i := range c.cells {
		for k := range c.mean {
			c.cells[i][k] /= samples * samples
			c.texture -= sq(c.cells[i][k]) * samples * samples
			c.mean[k] += c.cells[i][k] / float64(len(c.cells))
		}
	}
	for _, v := range c.cells {
		for k, m := range c.mean {
			c.spread += sq(v[k] - m)
		}
	}
	c.texture = math.Sqrt(max(0, c.texture) / (width * width * 3))
	c.spread = math.Sqrt(c.spread / float64(len(c.cells)*3))
	return &c
}

func (c *tileContent) lowDetail() bool { return c.spread < 12 && c.texture < 12 }

func (c *tileContent) check(im *image.NRGBA) error {
	out := measureContent(im)
	var shift, delta float64
	changed := 0
	for k, m := range c.mean {
		shift += sq(m - out.mean[k])
	}
	for i, a := range c.cells {
		var diff float64
		for k, m := range c.mean {
			diff += sq((a[k] - m) - (out.cells[i][k] - out.mean[k]))
		}
		delta += diff
		if diff > 3*sq(40) {
			changed++
		}
	}
	// Allow exposure drift and gentle gradients, but reject new shapes on
	// plain backgrounds and gross changes of composition on busy crops.
	rms := math.Sqrt(delta / float64(3*len(c.cells)))
	if c.lowDetail() && out.texture > max(15, 2*c.texture+6) {
		return errors.New("低纹理区域出现异常密集的纹理")
	}
	if c.lowDetail() && (out.spread > max(14, 2*c.spread+6) || changed >= 12) {
		return errors.New("低纹理区域出现原裁片没有的轮廓或色块")
	}
	if shift > 3*sq(48) || rms > max(24, 0.82*max(c.spread, out.spread)) {
		return errors.New("回片的主体布局或颜色与原裁片明显不符")
	}
	return nil
}

func (c *checkpoint) retryContent() bool {
	stop := obj(c.data["lastStop"])
	return c.data["algorithm"] == smart && (stop["code"] == "invalid-content" || stop["retryContent"] == true) && number(stop["index"]) == len(list(c.data["accepted"])) && !denied(str(stop["code"]))
}
