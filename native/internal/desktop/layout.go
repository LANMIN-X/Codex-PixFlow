package desktop

import (
	"bytes"
	"crypto/sha256"
	"fmt"
	"golang.org/x/image/font"
	"golang.org/x/image/font/opentype"
	"golang.org/x/image/math/fixed"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"math"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strconv"
	"strings"
)

func validateUI(r M) error {
	ui := obj(r["uiTask"])
	refs := arr(r["refs"])
	if has(r, "uiTask") {
		if has(r, "gif") || has(r, "rebuild") {
			return problem("UI 任务类型无效")
		}
		switch ui["kind"] {
		case "recreate":
			if len(ui) != 3 || !has(ui, "version") || !in(str(ui["spec"]), "original", "legacy", "manual", "none") || ui["version"] != nil && num(ui["version"]) != 2 || has(r, "uiLayout") || has(r, "uiSource") || has(r, "uiPreserve") {
				return problem("UI 复刻不应套用新设计规范")
			}
		case "design":
			if len(ui) != 2 || !has(r, "uiSource") || !in(str(ui["profile"]), "手机 App", "桌面 App", "手机网页", "桌面网页") {
				return problem("UI 设计类型无效")
			}
		default:
			return problem("UI 任务类型无效")
		}
	}
	if has(r, "uiExact") || has(r, "uiPlan") {
		if !yes(r["uiExact"]) || ui == nil || len(refs) > 0 || yes(r["alpha"]) || yes(r["contentReview"]) {
			return problem("精准文字仅支持不带参考图的不透明平面 UI，不能叠加内容检查")
		}
		if ui["kind"] == "recreate" {
			plan := obj(r["uiPlan"])
			w, h := pair(plan["sourceSize"])
			if ui["spec"] != "original" || len(plan) != 2 || min(w, h) <= 0 || !validFlat(obj(plan["plan"])) {
				return problem("请重新反推以取得可用的精准文字排版")
			}
		} else if !has(r, "uiLayout") || has(r, "uiPlan") {
			return problem("新设计的精准文字需要启用智能 UI 规划")
		}
	}
	if has(r, "uiPreserve") && !has(r, "uiSource") {
		return problem("原文保留参数无效")
	}
	if has(r, "uiSource") && (has(r, "gif") || strings.TrimSpace(str(r["uiSource"])) == "" || length(str(r["uiSource"])) > 30000) {
		return problem("UI 仅支持静态图和 1 至 30000 字原稿")
	}
	if has(r, "uiLayout") {
		spec := obj(r["uiLayout"])
		w, h := num(spec["width"]), num(spec["height"])
		if !has(r, "uiSource") || len(refs) > 4 || len(spec) != 5 || !only(spec, "width", "height", "sizes", "labels", "limit") || min(w, h) < 300 || max(w, h) > 2000 || len(arr(spec["sizes"])) != 4 {
			return problem("智能 UI 规划参数无效")
		}
		for _, v := range arr(spec["sizes"]) {
			if num(v) < 10 || num(v) > 48 {
				return problem("UI 字号无效")
			}
		}
		if spec["limit"] != nil && (num(spec["limit"]) < 1 || num(spec["limit"]) > 100 || spec["labels"] != nil) || yes(r["uiPreserve"]) && (spec["labels"] != nil || spec["limit"] != nil) {
			return problem("UI 文案数量限制无效")
		}
		if spec["labels"] != nil {
			labels := arr(spec["labels"])
			if labels == nil || len(labels) > 100 {
				return problem("指定文字过多")
			}
			for _, v := range labels {
				if n := length(str(v)); n < 1 || n > 100 {
					return problem("指定文字每行最多 100 字")
				}
			}
		}
		if a, b := pair(r["targetRatio"]); a > 0 {
			if 2000*min(a, b) < 300*max(a, b) {
				return problem("此比例超出线框尺寸范围，请关闭智能 UI 规划")
			}
			spec["height"] = int(math.Round(float64(w*b) / float64(a)))
		}
	}
	return nil
}
func labels(plan M) []string {
	var result []string
	for _, v := range arr(plan["items"]) {
		item := obj(v)
		if in(str(item["kind"]), "text", "title", "heading", "body", "caption") {
			result = append(result, str(item["text"]))
		}
	}
	return result
}
func sameLabels(a, b []string) bool {
	a = slices.Clone(a)
	b = slices.Clone(b)
	slices.Sort(a)
	slices.Sort(b)
	return slices.Equal(a, b)
}
func validFlat(p M) bool {
	if !conforms(p, flatSchema()) || !yes(p["supported"]) || !hexColor.MatchString(str(p["background"])) || len(arr(p["items"])) < 1 || len(arr(p["items"])) > 200 {
		return false
	}
	for _, v := range arr(p["items"]) {
		item := obj(v)
		a, b, w, h := num(item["x"]), num(item["y"]), num(item["w"]), num(item["h"])
		if min(a, b) < 0 || min(w, h) < 1 || a+w > 1000 || b+h > 1000 || !hexColor.MatchString(str(item["color"])) || num(item["radius"]) < 0 || num(item["radius"]) > 1000 {
			return false
		}
		if item["kind"] == "text" {
			t := str(item["text"])
			if strings.TrimSpace(t) == "" || length(t) > 400 || strings.ContainsAny(t, "\r\n") || num(item["size"]) < 6 || num(item["size"]) > 256 || num(item["weight"]) != 400 && num(item["weight"]) != 700 {
				return false
			}
		}
	}
	return true
}
func (x *execution) precise() ([]byte, error) {
	spec := obj(x.r["uiLayout"])
	w, h := num(spec["width"]), num(spec["height"])
	var plan M
	if saved := obj(x.r["uiPlan"]); saved != nil {
		plan = obj(saved["plan"])
		w, h = pair(saved["sourceSize"])
		x.report("本地精准文字", "", nil)
	} else {
		instruction := fmt.Sprintf("为本地排版绘制静态界面，不调用工具。%s%s 原画布 %d×%d 像素，指定文字清单按原文放入文字框，不增加额外文案。\n原稿：%s\n平台兜底：%s", guide("UI_USER_PRIORITY"), guide("FLAT_GUIDE"), w, h, x.r["uiSource"], x.r["prompt"])
		var e error
		plan, e = x.structured("精准文字布局规划", instruction, nil, flatSchema())
		if e != nil {
			return nil, e
		}
	}
	if !validFlat(plan) {
		return nil, problem("精准文字只支持可完整绘制的平面卡片、导航与列表；复杂页面请关闭精准文字")
	}
	if e := x.s.checkAnalysis(labels(plan)...); e != nil {
		return nil, e
	}
	if a, b := pair(x.r["targetRatio"]); a > 0 && math.Abs(float64(a*h)/float64(b*w)-1) > .015 {
		return nil, problem("精准文字必须保持原布局比例")
	}
	x.update(M{"msg": "正在本地绘制 UI", "uiPrecision": true})
	ow, oh := pair(x.r["outputSize"])
	if ow == 0 {
		ow, oh = w, h
	}
	if min(w, h, ow, oh) < 32 || max(w, h, ow, oh) > 4096 || max(w*h, ow*oh) > 12000000 || math.Abs(float64(ow*h)/float64(oh*w)-1) > .015 {
		return nil, problem("精准文字画布须保持原比例，边长 32–4096 像素，总计不超过 1200 万像素")
	}
	return renderLayout(plan, spec, w, h, ow, oh, true)
}
func (x *execution) wireframe(prompt string, refs [][]byte) ([]byte, string, error) {
	spec := obj(x.r["uiLayout"])
	w, h := num(spec["width"]), num(spec["height"])
	instruction := guide("UI_PLANNING") + guide("PLANNING") + fmt.Sprintf("\n逻辑画布 %d×%d。原稿：%s\n设计规范：%s", w, h, x.r["uiSource"], prompt)
	if yes(x.r["uiPreserve"]) {
		instruction += "逐条原样保留原稿与参考图的指定文字和单位。"
	}
	keyParts := []any{instruction, spec, x.r["provider"], x.r["apiRevision"], x.r["model"], x.r["effort"]}
	for _, ref := range refs {
		keyParts = append(keyParts, sha256.Sum256(ref))
	}
	key := sha256.Sum256([]byte(js(keyParts)))
	var plan M
	if x.s != nil {
		x.s.mu.Lock()
		plan = clone(x.s.layouts[key])
		x.s.mu.Unlock()
	}
	cached := len(plan) > 0
	if !cached {
		var e error
		plan, e = x.structured("UI 布局规划", instruction, refs, wireSchema())
		if e != nil {
			return nil, "", e
		}
	}
	direction := strings.TrimSpace(str(plan["direction"]))
	if direction == "" || length(direction) > 1200 || len(arr(plan["items"])) < 1 || len(arr(plan["items"])) > 160 {
		return nil, "", problem("UI 规划缺少有效的设计说明或界面元素")
	}
	scale := 2 * min(2000/float64(max(w, h)), max(1., 300/float64(min(w, h))))
	data, e := renderLayout(plan, spec, w, h, int(math.Round(float64(w)*scale)), int(math.Round(float64(h)*scale)), false)
	if e != nil {
		return nil, "", e
	}
	if !cached && x.s != nil {
		x.s.mu.Lock()
		if x.s.layouts == nil {
			x.s.layouts = make(map[[32]byte]M)
		}
		if x.s.layouts[key] == nil {
			if len(x.s.layoutOrder) >= 16 {
				delete(x.s.layouts, x.s.layoutOrder[0])
				x.s.layoutOrder = x.s.layoutOrder[1:]
			}
			x.s.layoutOrder = append(x.s.layoutOrder, key)
			x.s.layouts[key] = clone(plan)
		}
		x.s.mu.Unlock()
	}
	if has(x.r, "targetRatio") {
		prompt += "\n" + direction
	} else {
		prompt = direction + "\n" + prompt
	}
	if yes(x.r["uiPreserve"]) {
		prompt += "\n线框中的文案位置参考：" + js(labels(plan))
	} else if spec["labels"] == nil {
		prompt += "\n仅允许线框中的这些文字，各按清单次数原样出现，不得补充：" + js(labels(plan))
	}
	return data, prompt, nil
}
func pigment(s string) color.RGBA {
	v, _ := strconv.ParseUint(strings.TrimPrefix(s, "#"), 16, 32)
	return color.RGBA{byte(v >> 16), byte(v >> 8), byte(v), 255}
}

type typefaces struct {
	fonts map[bool]*opentype.Font
	faces map[[2]int]font.Face
}

func (t *typefaces) get(size int, bold bool) (font.Face, error) {
	key := [2]int{size, 0}
	if bold {
		key[1] = 1
	}
	if f := t.faces[key]; f != nil {
		return f, nil
	}
	if t.fonts[bold] == nil {
		paths := []string{"/System/Library/Fonts/Hiragino Sans GB.ttc", "/System/Library/Fonts/PingFang.ttc"}
		if runtime.GOOS == "windows" {
			paths = nil
			names := []string{"msyh.ttc", "simsun.ttc"}
			if bold {
				names = append([]string{"msyhbd.ttc"}, names...)
			}
			for _, n := range names {
				paths = append(paths, filepath.Join(os.Getenv("SystemRoot"), "Fonts", n))
			}
		}
		for _, path := range paths {
			b, e := os.ReadFile(path)
			if e != nil {
				continue
			}
			collection, e := opentype.ParseCollection(b)
			if e != nil {
				continue
			}
			index := 0
			if runtime.GOOS != "windows" && bold && collection.NumFonts() > 2 {
				index = 2
			}
			f, e := collection.Font(index)
			if e == nil {
				t.fonts[bold] = f
				break
			}
		}
		if t.fonts[bold] == nil {
			return nil, problem("无法读取简体中文字体，请检查系统语言和字体设置")
		}
	}
	face, e := opentype.NewFace(t.fonts[bold], &opentype.FaceOptions{Size: float64(size), DPI: 72, Hinting: font.HintingFull})
	if e == nil {
		t.faces[key] = face
	}
	return face, e
}
func renderLayout(plan, spec M, w, h, ow, oh int, flat bool) ([]byte, error) {
	words := labels(plan)
	if spec["labels"] != nil && !sameLabels(words, stringList(spec["labels"])) {
		return nil, problem("布局文案与指定文字不一致，已停止生图")
	}
	if spec["limit"] != nil && len(words) > num(spec["limit"]) {
		return nil, problem("布局文案超过信息密度上限")
	}
	scale := min(float64(ow)/float64(w), float64(oh)/float64(h))
	dx, dy := (float64(ow)-float64(w)*scale)/2, (float64(oh)-float64(h)*scale)/2
	img := image.NewRGBA(image.Rect(0, 0, ow, oh))
	draw.Draw(img, img.Bounds(), image.NewUniform(pigment(fallback(str(plan["background"]), "#ffffff"))), image.Point{}, draw.Src)
	fonts := typefaces{map[bool]*opentype.Font{}, map[[2]int]font.Face{}}
	defer func() {
		for _, f := range fonts.faces {
			f.Close()
		}
	}()
	for i, v := range arr(plan["items"]) {
		m := obj(v)
		kind := str(m["kind"])
		x, y, bw, bh := num(m["x"]), num(m["y"]), num(m["w"]), num(m["h"])
		ww, hh := w, h
		if flat {
			ww, hh = 1000, 1000
		}
		if min(x, y) < 0 || min(bw, bh) < 1 || x+bw > ww || y+bh > hh {
			return nil, fmt.Errorf("UI 第 %d 个元素超出画布", i+1)
		}
		sx, sy := scale*float64(w)/float64(ww), scale*float64(h)/float64(hh)
		rect := image.Rect(int(dx+float64(x)*sx), int(dy+float64(y)*sy), int(math.Round(dx+float64(x+bw)*sx)), int(math.Round(dy+float64(y+bh)*sy))).Intersect(img.Bounds())
		if rect.Empty() {
			return nil, problem("界面元素过小")
		}
		col := str(m["color"])
		if col != "" && !hexColor.MatchString(col) {
			return nil, problem("UI 颜色无效")
		}
		if shape := str(obj(prompts["SHAPES"])[kind]); shape != "" || in(kind, "rect", "ellipse") {
			radius := float64(max(0, num(m["radius"]))) * scale
			if !flat {
				col = shape
				radius = 8 * scale
			}
			fillShape(img, rect, radius, kind, pigment(col))
			continue
		}
		text := str(m["text"])
		size, weight := num(m["size"]), num(m["weight"])
		if !flat {
			idx := slices.Index(stringList(prompts["TEXT"]), kind)
			if idx < 0 || size > 256 || weight > 900 || length(text) > 100 {
				return nil, problem("UI 文字参数无效")
			}
			if size <= 0 {
				size = num(arr(spec["sizes"])[idx])
			}
			if weight <= 0 && idx < 2 {
				weight = 700
			}
		}
		if strings.TrimSpace(text) == "" || strings.ContainsAny(text, "\r\n") {
			return nil, problem("每个文字框仅支持一行文字")
		}
		face, e := fonts.get(max(1, int(math.Round(scale*float64(size)))), weight >= 600)
		if e != nil {
			return nil, e
		}
		d := font.Drawer{Dst: img, Src: image.NewUniform(pigment(fallback(col, "#222222"))), Face: face}
		if d.MeasureString(text).Ceil() > rect.Dx() {
			if !yes(m["ellipsis"]) || d.MeasureString("…").Ceil() > rect.Dx() {
				return nil, fmt.Errorf("第 %d 个文字框过窄，不缩字或自动换行", i+1)
			}
			chars := []rune(strings.TrimRight(text, "…"))
			for len(chars) > 0 && d.MeasureString(string(chars)+"…").Ceil() > rect.Dx() {
				chars = chars[:len(chars)-1]
			}
			text = string(chars) + "…"
		}
		left := rect.Min.X
		extra := rect.Dx() - d.MeasureString(text).Ceil()
		switch m["align"] {
		case "right":
			left += extra
		case "center":
			left += extra / 2
		}
		metric := face.Metrics()
		d.Dot = fixed.P(left, (rect.Min.Y+rect.Max.Y+(metric.Ascent-metric.Descent).Round())/2)
		d.DrawString(text)
	}
	var out bytes.Buffer
	e := png.Encode(&out, img)
	return out.Bytes(), e
}
func fillShape(dst *image.RGBA, b image.Rectangle, r float64, kind string, c color.RGBA) {
	w, h := float64(b.Dx()), float64(b.Dy())
	r = min(r, w/2, h/2)
	for y := 0; y < b.Dy(); y++ {
		offset := 0.
		if kind == "ellipse" {
			d := (2*float64(y) + 1 - h) / h
			offset = w / 2 * (1 - math.Sqrt(max(0, 1-d*d)))
		} else if r > 0 {
			d := max(0, r-min(float64(y)+.5, h-float64(y)-.5))
			offset = r - math.Sqrt(max(0, r*r-d*d))
		}
		x := int(math.Round(offset))
		line := image.Rect(b.Min.X+x, b.Min.Y+y, b.Max.X-x, b.Min.Y+y+1)
		draw.Draw(dst, line, image.NewUniform(c), image.Point{}, draw.Src)
		if kind == "image" {
			a := int(float64(y) * w / h)
			dst.SetRGBA(b.Min.X+a, b.Min.Y+y, pigment("#bbbbbb"))
			dst.SetRGBA(b.Max.X-1-a, b.Min.Y+y, pigment("#bbbbbb"))
		}
	}
}
