package library

import (
	"bytes"
	"encoding/xml"
	"errors"
	"image"
	"image/draw"
	"image/gif"
	"io"
	"path"
	"strconv"
	"strings"

	"github.com/HugoSmits86/nativewebp"
	"github.com/srwiley/oksvg"
	"github.com/srwiley/rasterx"
	"imageflow/internal/picture"
)

type coverFrames struct {
	raw, icc  []byte
	frames    []image.Image
	durations []uint
	loop      uint16
}

var invalidAsset = errors.New("原图格式或尺寸与清单不符")

func rasterSVG(b []byte, w, h int) (image.Image, error) {
	if len(b) > 64<<10 || bytes.Contains(b, []byte("<!")) {
		return nil, invalidAsset
	}
	scan := xml.NewDecoder(bytes.NewReader(b))
	root := false
	for {
		tok, err := scan.Token()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, err
		}
		switch tag := tok.(type) {
		case xml.ProcInst:
			if root || tag.Target != "xml" {
				return nil, invalidAsset
			}
		case xml.StartElement:
			if tag.Name.Space != "http://www.w3.org/2000/svg" || !contains(tag.Name.Local, "svg", "g", "path", "circle", "title", "desc") {
				return nil, invalidAsset
			}
			attrs := map[string]string{}
			for _, a := range tag.Attr {
				if a.Name.Local == "xmlns" && a.Value == "http://www.w3.org/2000/svg" {
					continue
				}
				if a.Name.Space != "" || !contains(a.Name.Local, "id", "viewBox", "width", "height", "d", "fill", "fill-rule", "cx", "cy", "r") || strings.Contains(strings.ToLower(a.Value), "url(") {
					return nil, invalidAsset
				}
				attrs[a.Name.Local] = a.Value
			}
			if !root {
				if tag.Name.Local != "svg" || attrs["width"] != strconv.Itoa(w) || attrs["height"] != strconv.Itoa(h) {
					return nil, invalidAsset
				}
				root = true
			} else if tag.Name.Local == "svg" {
				return nil, invalidAsset
			}
		}
	}
	if !root {
		return nil, invalidAsset
	}
	icon, err := oksvg.ReadIconStream(bytes.NewReader(b), oksvg.StrictErrorMode)
	if err != nil {
		return nil, err
	}
	dst := image.NewRGBA(image.Rect(0, 0, w, h))
	icon.SetTarget(0, 0, float64(w), float64(h))
	icon.Draw(rasterx.NewDasher(w, h, rasterx.NewScannerGV(w, h, dst, dst.Bounds())), 1)
	return dst, nil
}

func decodeAsset(raw []byte, asset object) (coverFrames, error) {
	var out coverFrames
	w, h := dimensions(asset)
	n := integer(asset["frames"])
	format := formats[strings.ToLower(path.Ext(str(asset["path"])))]
	if format == "svg" && n == 1 {
		img, err := rasterSVG(raw, w, h)
		if err != nil {
			return out, err
		}
		out.frames = []image.Image{img}
		return out, nil
	}
	config, kind, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil || kind != format || config.Width != w || config.Height != h {
		return out, invalidAsset
	}
	if format == "gif" {
		if !checkGIF(raw, n) {
			return out, invalidAsset
		}
		anim, err := gif.DecodeAll(bytes.NewReader(raw))
		if err != nil || len(anim.Image) != n {
			return out, invalidAsset
		}
		canvas := image.NewNRGBA(image.Rect(0, 0, w, h))
		for i, f := range anim.Image {
			var prior *image.NRGBA
			if anim.Disposal[i] == gif.DisposalPrevious {
				prior = picture.Resize(canvas, w, h)
			}
			draw.Draw(canvas, f.Bounds(), f, f.Bounds().Min, draw.Over)
			out.frames = append(out.frames, picture.Resize(canvas, w, h))
			out.durations = append(out.durations, uint(anim.Delay[i])*10)
			switch anim.Disposal[i] {
			case gif.DisposalBackground:
				draw.Draw(canvas, f.Bounds(), image.Transparent, image.Point{}, draw.Src)
			case gif.DisposalPrevious:
				canvas = prior
			}
		}
		out.loop = uint16(max(anim.LoopCount, 0))
		return out, nil
	}
	if n != 1 {
		return out, invalidAsset
	}
	src, err := picture.DecodeOriented(raw, maxSourcePixels)
	if err != nil {
		return out, err
	}
	out.frames = []image.Image{src}
	if format == "webp" {
		out.raw = raw
	}
	out.icc = picture.ICC(raw, format)
	return out, nil
}

// Count GIF image descriptors before DecodeAll allocates frame buffers.
// Compressed data contains arbitrary bytes and must be skipped by block length.
func checkGIF(b []byte, n int) bool {
	if len(b) < 14 {
		return false
	}
	palette := func(flags byte) int {
		if flags&128 == 0 {
			return 0
		}
		return 6 << (flags & 7)
	}
	i := 13 + palette(b[10])
	for i < len(b) {
		switch b[i] {
		case 0x3b:
			return n == 0
		case 0x21:
			i += 2
		case 0x2c:
			n--
			if n < 0 || i+10 >= len(b) {
				return false
			}
			i += 11 + palette(b[i+9])
		default:
			return false
		}
		for i < len(b) && b[i] != 0 {
			i += int(b[i]) + 1
		}
		i++
	}
	return false
}
func (f coverFrames) render(spec object) ([]byte, error) {
	box := list(spec["crop"])
	if len(box) == 0 && f.raw != nil {
		return f.raw, nil
	}
	frames := f.frames
	if len(box) == 4 {
		r := image.Rect(integer(box[0]), integer(box[1]), integer(box[2]), integer(box[3]))
		frames = make([]image.Image, len(f.frames))
		for i, src := range f.frames {
			if !r.In(src.Bounds()) {
				return nil, errors.New("原图裁切区域无效")
			}
			dst := image.NewNRGBA(image.Rect(0, 0, r.Dx(), r.Dy()))
			draw.Draw(dst, dst.Bounds(), src, r.Min, draw.Src)
			frames[i] = dst
		}
	}
	opts := &nativewebp.Options{CompressionLevel: nativewebp.BestSpeed, UseExtendedFormat: len(f.icc) > 0}
	var out bytes.Buffer
	if len(frames) > 1 {
		disposal := make([]uint, len(frames))
		for i := range disposal {
			disposal[i] = 1
		}
		err := nativewebp.EncodeAll(&out, &nativewebp.Animation{Images: frames, Durations: f.durations, Disposals: disposal, LoopCount: f.loop}, opts)
		if err != nil {
			return nil, err
		}
	} else if err := nativewebp.Encode(&out, frames[0], opts); err != nil {
		return nil, err
	}
	if len(f.icc) > 0 {
		if out.Len() < 30 || string(out.Bytes()[12:16]) != "VP8X" {
			return nil, invalidAsset
		}
		return picture.AttachICC(out.Bytes(), f.icc), nil
	}
	return out.Bytes(), nil
}
