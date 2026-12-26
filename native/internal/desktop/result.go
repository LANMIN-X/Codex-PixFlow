package desktop

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"image"
	"image/color"
	"image/color/palette"
	"image/draw"
	"image/gif"
	"math"
)

func grid(count int) (int, int) {
	cols := int(math.Ceil(math.Sqrt(float64(count))))
	return cols, (count + cols - 1) / cols
}
func sheet(b []byte, count, delay int) ([]byte, error) {
	cfg, _, e := image.DecodeConfig(bytes.NewReader(b))
	if e != nil || cfg.Height < 1 || cfg.Width > 25000000/cfg.Height {
		return nil, problem("分帧图尺寸无效，请调整画面尺寸")
	}
	src, _, e := image.Decode(bytes.NewReader(b))
	if e != nil {
		return nil, e
	}
	cols, rows := grid(count)
	w, h := cfg.Width/cols, cfg.Height/rows
	if w <= 0 || h <= 0 {
		return nil, problem("分帧图尺寸无效")
	}
	out := gif.GIF{LoopCount: 0}
	colors := append(color.Palette{color.Transparent}, palette.Plan9[:255]...)
	var previous []byte
	for i := 0; i < count; i++ {
		x, y := i%cols*cfg.Width/cols, i/cols*cfg.Height/rows
		frame := image.NewNRGBA(image.Rect(0, 0, w, h))
		draw.Draw(frame, frame.Bounds(), src, image.Pt(x, y), draw.Src)
		if bytes.Equal(previous, frame.Pix) {
			return nil, problem("分帧图存在相同的连续帧，请在提示词中加强动作变化")
		}
		previous = frame.Pix
		dst := image.NewPaletted(frame.Bounds(), colors)
		draw.FloydSteinberg.Draw(dst, dst.Bounds(), frame, image.Point{})
		out.Image = append(out.Image, dst)
		out.Delay = append(out.Delay, delay/10)
		out.Disposal = append(out.Disposal, gif.DisposalBackground)
	}
	var buf bytes.Buffer
	e = gif.EncodeAll(&buf, &out)
	return buf.Bytes(), e
}
func prepareResult(j M, data []byte) ([]byte, string, M, error) {
	info := M{}
	if params := obj(j["gif"]); params != nil {
		count := num(params["frame_count"])
		if count < 2 || count > 16 {
			return nil, "", nil, problem("GIF 帧数无效")
		}
		if yes(j["localGif"]) {
			var e error
			data, e = sheet(data, count, num(params["frame_duration_ms"]))
			if e != nil {
				return nil, "", nil, e
			}
		}
		cfg, e := gif.DecodeConfig(bytes.NewReader(data))
		if e != nil || cfg.Height <= 0 || cfg.Width > 25000000/cfg.Height {
			return nil, "", nil, problem("未收到完整 GIF 动图")
		}
		animation, e := gif.DecodeAll(bytes.NewReader(data))
		if e != nil || len(animation.Image) != count {
			return nil, "", nil, problem("返回的 GIF 数据不完整或帧数不符")
		}
		return data, "gif", info, nil
	}
	cfg, f, e := image.DecodeConfig(bytes.NewReader(data))
	bad := problem("图片不完整或格式不支持")
	if e != nil || cfg.Width <= 0 || cfg.Height <= 0 || !in(f, "png", "jpeg", "webp") {
		return nil, "", nil, bad
	}
	if f == "png" && !bytes.HasSuffix(data, []byte("IEND\xaeB\x60\x82")) || f == "jpeg" && !bytes.HasSuffix(data, []byte("\xff\xd9")) || f == "webp" && int(binary.LittleEndian.Uint32(data[4:]))+8 != len(data) {
		return nil, "", nil, bad
	}
	if !has(j, "resolution") {
		if cfg.Width > 89478485/cfg.Height {
			return nil, "", nil, bad
		}
		if _, _, e = image.Decode(bytes.NewReader(data)); e != nil {
			return nil, "", nil, bad
		}
	}
	w, h := cfg.Width, cfg.Height
	if has(j, "uiTask") {
		info["imageSize"] = []int{w, h}
	}
	x, y := pair(j["targetRatio"])
	a, b := pair(j["outputSize"])
	if x > 0 && math.Abs(float64(w*y-h*x)) > float64(max(x, y)) {
		info["sizeWarning"] = fmt.Sprintf("要求宽高比 %d:%d，模型返回 %d×%d，已保留原图", x, y, w, h)
	} else if x == 0 && a > 0 && (w != a || h != b) {
		info["sizeWarning"] = fmt.Sprintf("要求 %d×%d，模型返回 %d×%d，已保留原图", a, b, w, h)
	}
	if f == "jpeg" {
		f = "jpg"
	}
	return data, f, info, nil
}
