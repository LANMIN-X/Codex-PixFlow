package picture

import (
	"bytes"
	"errors"
	"golang.org/x/image/draw"
	"image"
)

func DecodeOriented(data []byte, maxPixels int) (image.Image, error) {
	return decode(data, maxPixels, 0)
}
func DecodeStill(data []byte) (*image.NRGBA, error) { return decode(data, 32000000, 12000) }
func decode(data []byte, limit, edge int) (*image.NRGBA, error) {
	if len(data) < 12 {
		return nil, invalid
	}
	c, f, e := image.DecodeConfig(bytes.NewReader(data))
	if e != nil || (f != "png" && f != "webp" && f != "jpeg") || c.Width <= 0 || c.Height <= 0 {
		return nil, invalid
	}
	if c.Width > limit/c.Height || edge > 0 && max(c.Width, c.Height) > edge {
		return nil, errors.New("图片尺寸超过限制")
	}
	m := inspect(data, f)
	if m.animated {
		return nil, animated
	}
	src, _, e := image.Decode(bytes.NewReader(data))
	if e != nil || src.Bounds().Size() != image.Pt(c.Width, c.Height) {
		return nil, invalid
	}
	return orient(Resize(src, c.Width, c.Height), m.orientation), nil
}
func Resize(src image.Image, w, h int) *image.NRGBA {
	dst := image.NewNRGBA(image.Rect(0, 0, w, h))
	if src.Bounds().Size() == image.Pt(w, h) {
		draw.Draw(dst, dst.Bounds(), src, src.Bounds().Min, draw.Src)
	} else {
		lanczos.Scale(dst, dst.Bounds(), src, src.Bounds(), draw.Src, nil)
	}
	return dst
}
