package library

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"math"
	"slices"
	"strings"
	"time"

	"golang.org/x/image/draw"
	"imageflow/internal/picture"
)

const modelW, modelH = 518, 392

func depthImage(data []byte) (*image.NRGBA, error) {
	src, err := picture.DecodeOriented(data, 40_000_000)
	if err != nil {
		return nil, err
	}
	w, h := src.Bounds().Dx(), src.Bounds().Dy()
	scale := min(1, 1536/math.Sqrt(float64(w*h)), 3072/float64(max(w, h)))
	if rgb, ok := src.(*image.NRGBA); ok {
		for i := 3; i < len(rgb.Pix); i += 4 {
			rgb.Pix[i] = 255
		}
		if scale == 1 {
			return rgb, nil
		}
	}
	return picture.Resize(src, max(1, int(math.RoundToEven(scale*float64(w)))), max(1, int(math.RoundToEven(scale*float64(h))))), nil
}

func tone(img *image.NRGBA) string {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	var sum, sq, sat, low, high float64
	var counts, grid [9]int
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			p := img.NRGBAAt(x, y)
			lum := math.Round(.2126*float64(p.R) + .7152*float64(p.G) + .0722*float64(p.B))
			sum += lum
			sq += lum * lum
			if lum < 32 {
				low++
			}
			if lum >= 180 {
				high++
			}
			if top := max(p.R, p.G, p.B); top > 0 {
				sat += float64(top-min(p.R, p.G, p.B)) / float64(top)
			}
			k := (y*3/h)*3 + x*3/w
			counts[k]++
			grid[k] += int(lum)
		}
	}
	n := float64(w * h)
	rows := make([]string, 3)
	for y := 0; y < 3; y++ {
		for x := 0; x < 3; x++ {
			i := 3*y + x
			if counts[i] == 0 {
				p := img.NRGBAAt(x*w/3, y*h/3)
				grid[i] = int(math.Round(.2126*float64(p.R) + .7152*float64(p.G) + .0722*float64(p.B)))
				counts[i] = 1
			}
			if x > 0 {
				rows[y] += " "
			}
			rows[y] += fmt.Sprint((grid[i] + counts[i]/2) / counts[i])
		}
	}
	return fmt.Sprintf("原图实测（亮度 0–255）：平均亮度 %.1f，亮度标准差 %.1f，平均饱和度（HSV）%.1f%%，暗部（<32）占 %.1f%%，高光（≥180）占 %.1f%%。\n九宫格平均亮度（从上到下，每行从左到右）：%s", sum/n, math.Sqrt(max(0, sq/n-sum*sum/n/n)), sat*100/n, low*100/n, high*100/n, strings.Join(rows, " / "))
}

// Three fractional box passes per axis approximate the Gaussian at a constant
// cost per pixel, including the largest preview radius.
func gaussian(src *image.NRGBA, sigma float64) *image.NRGBA {
	w, h := src.Bounds().Dx(), src.Bounds().Dy()
	variance := sigma * sigma / 3
	r := int(math.Floor((math.Sqrt(12*variance+1) - 1) / 2))
	a := float64(r)
	weight := (2*a + 1) * (a*(a+1) - 3*variance) / (6 * (variance - (a+1)*(a+1)))
	scale := 1 / (float64(2*r+1) + 2*weight)
	first := image.NewNRGBA(src.Bounds())
	second := image.NewNRGBA(src.Bounds())
	pass := func(src, dst *image.NRGBA, width, height, step, row int) {
		for y := 0; y < height; y++ {
			for ch := 0; ch < 3; ch++ {
				start := y*row + ch
				at := func(x int) int { return int(src.Pix[start+min(width-1, max(0, x))*step]) }
				total := (r + 1) * at(0)
				for k := 1; k <= r; k++ {
					total += at(k)
				}
				for x := 0; x < width; x++ {
					pixel := (float64(total) + weight*float64(at(x-r-1)+at(x+r+1))) * scale
					dst.Pix[start+x*step] = uint8(min(255, pixel+.5))
					total += at(x+r+1) - at(x-r)
				}
			}
		}
	}
	for range 3 {
		pass(src, first, w, h, 4, src.Stride)
		pass(first, second, h, w, src.Stride, 4)
		src = second
	}
	for i := 3; i < len(second.Pix); i += 4 {
		second.Pix[i] = 255
	}
	return second
}
func blur(img *image.NRGBA, level int) *image.NRGBA {
	return gaussian(img, max(1.5, 4*float64(max(img.Rect.Dx(), img.Rect.Dy()))/1024)*math.Pow(float64(level)/5, 1.5))
}
func luminance(img *image.NRGBA) *image.Gray {
	gray := image.NewGray(img.Bounds())
	draw.Draw(gray, gray.Bounds(), img, image.Point{}, draw.Src)
	return gray
}
func outline(img *image.NRGBA) func(int) image.Image {
	w, h := img.Rect.Dx(), img.Rect.Dy()
	gs := luminance(img)
	mono := picture.Resize(gs, w, h)
	src := gaussian(mono, max(1.2, 1.25*float64(max(w, h))/1024))
	contrast := image.NewGray(img.Rect)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			lo, hi := byte(255), byte(0)
			for j := max(0, y-1); j <= min(h-1, y+1); j++ {
				for i := max(0, x-1); i <= min(w-1, x+1); i++ {
					v := src.Pix[src.PixOffset(i, j)]
					lo = min(lo, v)
					hi = max(hi, v)
				}
			}
			contrast.Pix[y*w+x] = hi - lo
		}
	}
	return func(level int) image.Image {
		dst := image.NewGray(img.Rect)
		for i, v := range contrast.Pix {
			dst.Pix[i] = uint8(max(0, 255-math.RoundToEven((2.5+float64(level)/2)*float64(max(0, int(v)-(35-3*level))))))
		}
		return dst
	}
}
func detailGuide(img *image.NRGBA) *image.NRGBA {
	w, h := img.Rect.Dx(), img.Rect.Dy()
	median := image.NewNRGBA(img.Rect)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			base := img.PixOffset(x, y)
			for c := 0; c < 3; c++ {
				var values [9]byte
				k := 0
				for j := y - 1; j <= y+1; j++ {
					for i := x - 1; i <= x+1; i++ {
						values[k] = img.Pix[img.PixOffset(min(w-1, max(0, i)), min(h-1, max(0, j)))+c]
						k++
					}
				}
				slices.Sort(values[:])
				median.Pix[base+c] = values[4]
			}
			median.Pix[base+3] = 255
		}
	}
	g := luminance(median)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			edge := int(g.GrayAt(x, y).Y)
			if x > 0 && x < w-1 && y > 0 && y < h-1 {
				edge *= 9
				for j := y - 1; j <= y+1; j++ {
					for i := x - 1; i <= x+1; i++ {
						edge -= int(g.GrayAt(i, j).Y)
					}
				}
			}
			a := max(0, 144-3*max(0, edge))
			base := img.PixOffset(x, y)
			for k := base; k < base+3; k++ {
				median.Pix[k] = byte((a*int(median.Pix[k]) + (255-a)*int(img.Pix[k]) + 127) / 255)
			}
		}
	}
	return median
}
func preview(ctx context.Context, src, kind string) ([]string, error) {
	header, encoded, ok := strings.Cut(src, ",")
	if !ok || !contains(header, "data:image/png;base64", "data:image/jpeg;base64", "data:image/webp;base64") {
		return nil, errors.New("原图格式无效")
	}
	data, err := base64.StdEncoding.Strict().DecodeString(encoded)
	if err != nil {
		return nil, errors.New("原图编码无效")
	}
	img, err := depthImage(data)
	if err != nil {
		return nil, err
	}
	render := func(level int) image.Image { return blur(img, level) }
	if kind == "outline" {
		render = outline(img)
	} else if kind != "blur" {
		return nil, errors.New("无效的引导图类型")
	}
	w, h := img.Rect.Dx(), img.Rect.Dy()
	scale := min(1, 512/float64(max(w, h)))
	frames := make([]string, 10)
	for i := range frames {
		if err = ctx.Err(); err != nil {
			return nil, err
		}
		frame := render(i + 1)
		if scale < 1 {
			frame = picture.Resize(frame, max(1, int(math.Round(float64(w)*scale))), max(1, int(math.Round(float64(h)*scale))))
		}
		var out bytes.Buffer
		if err = jpeg.Encode(&out, frame, &jpeg.Options{Quality: 92}); err != nil {
			return nil, err
		}
		frames[i] = "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(out.Bytes())
	}
	return frames, nil
}

func (m *Manager) Guides(ctx context.Context, data []byte, blurLevel, outlineLevel int, detail bool) ([][]byte, string, error) {
	if min(blurLevel, outlineLevel) < 1 || max(blurLevel, outlineLevel) > 10 {
		return nil, "", errors.New("模糊和描边强度须为 1 到 10 的整数")
	}
	if err := m.Ready(); err != nil {
		return nil, "", err
	}
	img, err := depthImage(data)
	if err != nil {
		return nil, "", err
	}
	scene := picture.Resize(img, modelW, modelH)
	task, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	values, err := m.estimate(task, scene)
	if task.Err() != nil {
		return nil, "", task.Err()
	}
	if err != nil {
		return nil, "", fmt.Errorf("本地深度估计失败：%w", err)
	}
	if len(values) != modelW*modelH {
		return nil, "", errors.New("深度图尺寸异常")
	}
	src := &image.Gray{Pix: values, Stride: modelW, Rect: scene.Bounds()}
	depth := image.NewGray(img.Bounds())
	draw.BiLinear.Scale(depth, depth.Bounds(), src, src.Bounds(), draw.Src, nil)
	guides := []image.Image{blur(img, blurLevel), depth, outline(img)(outlineLevel)}
	if detail {
		guides = append(guides, detailGuide(img))
	}
	result := make([][]byte, len(guides))
	for i, frame := range guides {
		if err = ctx.Err(); err != nil {
			return nil, "", err
		}
		var buf bytes.Buffer
		if err = png.Encode(&buf, frame); err != nil {
			return nil, "", err
		}
		result[i] = buf.Bytes()
	}
	return result, tone(img), nil
}
