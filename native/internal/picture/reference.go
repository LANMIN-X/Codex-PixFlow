package picture

import (
	"bytes"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"math"

	"github.com/HugoSmits86/nativewebp"
	"golang.org/x/image/draw"
)

const maxPixels = 89478485

var invalid = errors.New("无法读取或转换图片，请检查图片格式和尺寸")
var animated = errors.New("加载图片仅支持静态 PNG、JPEG、WebP，动图请使用 GIF")
var lanczos = &draw.Kernel{Support: 3, At: func(t float64) float64 {
	if t == 0 {
		return 1
	}
	if t >= 3 {
		return 0
	}
	x := math.Pi * t
	return math.Sin(x) * math.Sin(x/3) * 3 / (x * x)
}}

func orient(src *image.NRGBA, code int) *image.NRGBA {
	if code == 1 {
		return src
	}
	w, h := src.Bounds().Dx(), src.Bounds().Dy()
	bounds := src.Bounds()
	if code >= 5 {
		bounds = image.Rect(0, 0, h, w)
	}
	dst := image.NewNRGBA(bounds)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			dx, dy := x, y
			switch code {
			case 2:
				dx = w - 1 - x
			case 3:
				dx, dy = w-1-x, h-1-y
			case 4:
				dy = h - 1 - y
			case 5:
				dx, dy = y, x
			case 6:
				dx, dy = h-1-y, x
			case 7:
				dx, dy = h-1-y, w-1-x
			case 8:
				dx, dy = y, w-1-x
			}
			dst.SetNRGBA(dx, dy, src.NRGBAAt(x, y))
		}
	}
	return dst
}

func Reference(data []byte, limit int) ([]byte, error) {
	if limit < 256 || limit > 4096 {
		return nil, errors.New("参考图长边上限无效")
	}
	if len(data) < 12 {
		return nil, invalid
	}
	config, format, err := image.DecodeConfig(bytes.NewReader(data))
	if format != "png" && format != "jpeg" && format != "webp" {
		return nil, invalid
	}
	meta := inspect(data, format)
	if meta.animated {
		return nil, animated
	}
	w, h := config.Width, config.Height
	if err != nil || w <= 0 || h <= 0 {
		return nil, invalid
	}
	if w > maxPixels/h {
		return nil, errors.New("图片像素过多，请缩小后再导入")
	}
	source, _, err := image.Decode(bytes.NewReader(data))
	if err != nil || source.Bounds().Size() != image.Pt(w, h) {
		return nil, invalid
	}
	if format == "webp" && max(w, h) <= limit && meta.orientation == 1 {
		return data, nil
	}
	var frame *image.NRGBA
	if longest := max(w, h); longest > limit {
		width, height := max(1, (w*limit+longest/2)/longest), max(1, (h*limit+longest/2)/longest)
		frame = image.NewNRGBA(image.Rect(0, 0, width, height))
		lanczos.Scale(frame, frame.Bounds(), source, source.Bounds(), draw.Src, nil)
	} else {
		frame = image.NewNRGBA(image.Rect(0, 0, w, h))
		draw.Draw(frame, frame.Bounds(), source, source.Bounds().Min, draw.Src)
	}
	frame = orient(frame, meta.orientation)
	var buf bytes.Buffer
	options := nativewebp.Options{UseExtendedFormat: len(meta.profile) > 0, CompressionLevel: 3}
	if err := nativewebp.Encode(&buf, frame, &options); err != nil {
		return nil, invalid
	}
	if len(meta.profile) > 0 {
		if buf.Len() < 30 || string(buf.Bytes()[12:16]) != "VP8X" {
			return nil, invalid
		}
		return insertProfile(buf.Bytes(), meta.profile), nil
	}
	return buf.Bytes(), nil
}
