package resolution

import (
	"context"
	"errors"
	"fmt"
	"image"
	"math"
	"strings"
	"time"

	"imageflow/internal/picture"
)

type generateTile = func(context.Context, string, [][]byte) ([]byte, M, error)
type task struct {
	*Engine
	ctx      context.Context
	id       string
	p        plan
	c        *checkpoint
	a        *archive
	source   *image.NRGBA
	overview []byte
	cfg      M
	pieces   []*piece
	blocks   []M
	update   func(M)
	generate generateTile
}

func (t *task) progress(msg string) {
	t.cfg["blocks"] = t.blocks
	if t.a != nil {
		t.cfg["rawArchive"] = t.a.info()
	}
	t.update(M{"msg": msg, "resolution": clone(t.cfg)})
}
func (t *task) stop(i int, code string, receipt M, err error) error {
	stop := M{"code": code, "index": i, "at": time.Now().UnixMilli()}
	for _, k := range []string{"thread", "exitCode", "tool", "eventCount", "reason"} {
		if v, ok := receipt[k]; ok {
			stop[k] = v
		}
	}
	if t.c.retryContent() && !denied(code) {
		stop["retryContent"] = true
	}
	t.c.data["lastStop"] = stop
	if denied(code) {
		t.update(M{"resolution": clone(t.cfg), "resolutionSourceHash": obj(t.c.data["source"])["sha256"]})
	}
	if saveErr := t.c.save(); saveErr != nil {
		err = errors.Join(err, fmt.Errorf("中止原因写入失败：%w", saveErr))
	}
	return fmt.Errorf("%w。已保留 %d/%d 块；未提交剩余分块", err, len(list(t.c.data["accepted"])), len(t.p.Boxes))
}
func (e *Engine) Run(ctx context.Context, job M, request M, update func(M), generate generateTile) (result []byte, err error) {
	id := str(job["id"])
	raw, err := original(request)
	if err != nil {
		return nil, err
	}
	src, err := decode(raw)
	if err != nil {
		return nil, err
	}
	cfg := obj(request["resolution"])
	n := number(cfg["tiles"])
	p, err := split(dims(src.Bounds()), n)
	if err != nil {
		return nil, err
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	var c *checkpoint
	if request["_resumeID"] == id {
		c, err = e.openCheckpoint(id, false)
		if err != nil {
			return nil, err
		}
		defer c.close()
		if c.signature != request["_resumeSignature"] || obj(c.data["source"])["sha256"] != sha(raw) || size(c.data["grid"]) != p.Grid || number(c.data["tiles"]) != n || denied(str(obj(c.data["lastStop"])["code"])) {
			return nil, ErrStale
		}
		if err = c.verifyTiles(p); err != nil {
			return nil, err
		}
	} else {
		if err = e.require(p.Size, n); err != nil {
			return nil, err
		}
		c, err = e.begin(id, request, raw, p)
		if err != nil {
			return nil, err
		}
		defer c.close()
	}
	t := &task{Engine: e, id: id, source: src, p: p, ctx: ctx, c: c, update: update, generate: generate, cfg: M{"tiles": n, "grid": p.Grid, "sourceSize": p.Size, "neighborGuide": c.data["neighborGuide"]}}
	if c.data["algorithm"] == smart {
		t.cfg["focusProtection"] = c.data["focusProtection"]
		if err = e.require(p.Size, n); err != nil {
			return nil, err
		}
	}
	if c.data["algorithm"] == native {
		t.cfg["nativePaste"] = true
	}
	t.progress("正在核对原片归档")
	e.mu.Lock()
	e.drafts[id] = &draft{grid: p.Grid, source: p.Size, images: map[int][]byte{}, revisions: map[int]int{}}
	e.mu.Unlock()
	defer func() { e.mu.Lock(); delete(e.drafts, id); e.mu.Unlock() }()
	t.a, err = openArchive(job, c, raw)
	if err != nil {
		return nil, t.stop(len(list(c.data["accepted"])), "archive-write", nil, err)
	}
	defer t.a.close()
	defer func() {
		if err != nil {
			state := "interrupted"
			if ctx.Err() != nil {
				state = "cancelled"
			}
			if saveErr := t.a.save(state); saveErr != nil {
				err = errors.Join(err, saveErr)
			}
		}
		t.cfg["rawArchive"] = t.a.info()
		t.cfg["blocks"] = t.blocks
		t.update(M{"resolution": clone(t.cfg)})
	}()
	t.overview, err = encode(thumb(src, 640))
	if err != nil {
		return nil, err
	}
	restored := len(list(c.data["accepted"]))
	single := c.retryContent()
	for i := range p.Boxes {
		if err = ctx.Err(); err != nil {
			return nil, err
		}
		var b M
		var data []byte
		var donor *piece
		if i < restored {
			b = obj(obj(list(c.data["accepted"])[i])["block"])
			t.blocks = append(t.blocks, b)
			data, err = c.checked(i)
			if err != nil {
				return nil, err
			}
			im, decodeErr := decode(data)
			if decodeErr != nil {
				return nil, decodeErr
			}
			if c.data["algorithm"] == smart {
				if err = measureContent(frameImage(src, p.Frames[i])).check(im); err != nil {
					return nil, fmt.Errorf("第 %d 块旧回片不适合续跑：%w。原片已保留，未提交新请求", i+1, err)
				}
			}
			donor, err = t.makePiece(i, im, b)
			if err != nil {
				return nil, err
			}
			if str(b["placement"]) == "native" && !sameFields(b, M{"nativeRect": donor.placement["outputBounds"]}) {
				return nil, errors.New("续跑裁片与固定坐标不符，未提交新请求")
			}
			t.preview(i, number(b["selectedAttempt"]), im)
		} else {
			donor, b, data, err = t.redraw(i)
			if err != nil {
				return nil, err
			}
			if err = ctx.Err(); err != nil {
				return nil, err
			}
			if err = c.accept(i, data, b); err != nil {
				return nil, fmt.Errorf("%s：本机无法保存续跑记录，未提交剩余分块：%w", p.label(i), err)
			}
		}
		if err = t.a.capture(i, data, c, p, donor.placement); err != nil {
			return nil, t.stop(i+1, "archive-write", nil, err)
		}
		t.pieces = append(t.pieces, donor)
		e.mu.Lock()
		e.drafts[id].retry = nil
		e.mu.Unlock()
		t.progress(fmt.Sprintf("分块已回图 · %d/%d", i+1, n))
		if single && i == restored && i+1 < n {
			return nil, t.stop(i+1, "tile-repaired", nil, fmt.Errorf("第 %d 块已重绘并保留，等待继续生成", i+1))
		}
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	var details M
	var placements []M
	if c.data["algorithm"] == smart {
		t.progress("V7 正在对齐原片与融合接缝")
		result, details, placements, err = t.assemble()
		if err != nil {
			t.cfg["v7Refusal"] = err.Error()
			return nil, fmt.Errorf("V7 未合成：%w。已保留全部原片，不使用兼容拼合，不会自动重新生图", err)
		}
	} else {
		t.progress("正在按历史任务的原算法拼合")
		result, details, placements, err = t.legacy()
		if err != nil {
			return nil, err
		}
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	first, retries, guided := 0, 0, 0
	for _, block := range t.blocks {
		attempts := list(block["attempts"])
		retries += len(attempts) - 1
		if len(attempts) > 0 {
			a := obj(attempts[0])
			if (a["placement"] == "registered" || a["placement"] == "native") && len(list(a["issues"])) == 0 {
				first++
			}
		}
		for _, attempt := range attempts {
			if len(list(obj(attempt)["neighborBands"])) > 0 {
				guided++
			}
		}
	}
	t.cfg["stats"] = M{"firstPass": first, "tiles": n, "retries": retries, "guidedCalls": guided}
	t.cfg["issues"] = []M{}
	t.cfg["degraded"] = false
	merge(t.cfg, details)
	if err = t.a.assembled(details, placements); err != nil {
		return nil, err
	}
	return result, nil
}
func (t *task) preview(i, attempt int, im *image.NRGBA) {
	data, err := preview(im, t.p.Boxes[i], t.p.Frames[i])
	if err == nil {
		t.publishDraft(t.id, i, attempt, data)
	}
}
func gcd(a, b int) int {
	for b != 0 {
		a, b = b, a%b
	}
	return a
}
func (t *task) prompt(i int, local bool) string {
	f := t.p.Frames[i]
	d := gcd(f.Dx(), f.Dy())
	detail := "只重绘图 1 原本合焦处的真实细节，保持原有焦平面与景深。焦外前景与背景仍保持原有模糊强度、散景形状和柔和过渡；不要锐化虚焦处、编造纹理、描硬边缘或扩大清晰范围，也不要只做插值放大。"
	if t.c.data["algorithm"] == "tiled-edits-v1" {
		detail = "用真实、清晰的细节重新渲染，不要只是放大或锐化。"
	}
	s := fmt.Sprintf("高清重绘图 1 的整幅裁片，输出同一取景和 %d:%d 画幅。%s图 1 是唯一编辑目标，保留主体、直线轮廓、透视、相对坐标、光线、颜色及现有内容；边缘的物件和线条继续贯通，不能重排或移动。只输出图 1 对应的裁片。不要缩放取景、加边框、留白、补画、贴编号或排成拼图。", f.Dx()/d, f.Dy()/d, detail)
	if local {
		s += " 只依据这张局部裁片。空白、平滑和虚焦区域保持原样，不补全画外内容，不新增人物、物件、轮廓或纹理。"
	} else {
		s += "图 2 是同一原图的低分全景，仅用于核对整体构图、色调和同一物件身份；不要把图 2 的其余部分画进图 1。"
	}
	if t.c.data["algorithm"] == native {
		s += " 原位重制，保持精确比例和方向，保留各条轮廓在画幅上的原始位置、交点和大小，包括裁片边缘。不要改变取景、拉伸、旋转或平移。"
		if len(t.pieces) > 0 {
			sz := t.pieces[0].returned
			s += fmt.Sprintf("回图固定为 %d × %d 像素。", sz[0], sz[1])
		}
	}
	return s
}
func (t *task) redraw(i int) (*piece, M, []byte, error) {
	p := t.p
	f := p.Frames[i]
	side := p.label(i)
	n := len(p.Boxes)
	sourceFrame := frameImage(t.source, f)
	frame := thumb(sourceFrame, 1536)
	primary, err := encode(frame)
	if err != nil {
		return nil, nil, nil, err
	}
	var content *tileContent
	single := t.c.retryContent()
	local := false
	if t.c.data["algorithm"] == smart {
		content = measureContent(sourceFrame)
		local = single || content.lowDetail()
	}
	block := M{"side": side, "accepted": false}
	t.blocks = append(t.blocks, block)
	attempts := []M{}
	var best *piece
	var bestRaw []byte
	var chosen int
	var conflicts []int
	for attempt := 1; attempt <= 3; attempt++ {
		if err = t.ctx.Err(); err != nil {
			return nil, nil, nil, err
		}
		msg := fmt.Sprintf("重绘分块 %d/%d · %s", i+1, n, side)
		if attempt > 1 {
			msg = fmt.Sprintf("%s · 重试 %d/2", side, attempt-1)
			t.mu.Lock()
			t.drafts[t.id].retry = M{"index": i, "attempt": attempt - 1}
			t.mu.Unlock()
		}
		rec := M{"number": attempt, "startedAt": time.Now().UnixMilli()}
		attempts = append(attempts, rec)
		block["attempts"] = attempts
		t.progress(msg)
		prompt := t.prompt(i, local)
		refs := [][]byte{primary}
		if !local {
			refs = append(refs, t.overview)
		} else {
			rec["localOnly"] = true
		}
		if !local && t.cfg["neighborGuide"] == true {
			guide, bands, err := t.guide(i, dims(frame.Bounds()), conflicts)
			if err != nil {
				return nil, nil, nil, err
			}
			if len(guide) > 0 {
				refs = append(refs, guide)
				rec["neighborBands"] = bands
				var locations []string
				for _, band := range bands {
					locations = append(locations, fmt.Sprintf("%s %v", band["side"], band["rect"]))
				}
				prompt += fmt.Sprintf(" 图 3 是已对齐邻块的边缘接续参考，与图 1 的输入坐标同为 %d×%d。只看这些重叠区域（%s，原点在左上）：对齐跨边轮廓的位置、走向、比例和亮度。图 3 不是重绘目标、输出画幅或排版模板；忽略其余透明区域或空白，不在成图添加边框、空白或引导图。图 1 仍是唯一重绘目标，对焦与虚焦程度只以图 1 为准。", frame.Bounds().Dx(), frame.Bounds().Dy(), strings.Join(locations, "；"))
			}
		}
		if attempt > 1 {
			prompt += " 本次只修正拼接，严格沿用图 1 重叠带的轮廓坐标、透视、亮度过渡与物件比例，不要添加边线或改变取景。"
		}
		if t.c.data["algorithm"] == smart {
			if err = t.require(p.Size, n); err != nil {
				return nil, nil, nil, err
			}
		}
		if err = t.ctx.Err(); err != nil {
			return nil, nil, nil, err
		}
		data, receipt, callErr := t.generate(t.ctx, prompt, refs)
		rec["endedAt"] = time.Now().UnixMilli()
		rec["codex"] = receipt
		if model := str(receipt["model"]); model != "" {
			t.c.data["reports"] = append(list(t.c.data["reports"]), M{"model": model, "usage": receipt["usage"], "stage": "重绘 · " + side})
		}
		if err = t.ctx.Err(); err != nil {
			return nil, nil, nil, err
		}
		code := str(receipt["code"])
		if code == "" {
			code = "request-failed"
		}
		if receipt["denied"] == true || denied(code) {
			if !denied(code) {
				code = "moderation"
			}
			if callErr == nil {
				callErr = errors.New("生成被拒绝或未通过图像审核")
			}
		}
		var candidate *piece
		var photo *image.NRGBA
		if callErr == nil {
			photo, callErr = decode(data)
			code = "invalid-image"
			if callErr == nil {
				sz := dims(photo.Bounds())
				rec["returnedSize"] = sz
				code = "invalid-geometry"
				if t.c.data["algorithm"] == smart {
					callErr = p.checkReturn(i, sz, sha(data), list(t.c.data["accepted"]))
					if callErr == nil {
						callErr = content.check(photo)
						if callErr != nil {
							code = "invalid-content"
						}
					}
					if callErr != nil {
						if err = t.a.rejected(i, attempt, data, f, sz, callErr.Error()); err != nil {
							return nil, nil, nil, t.stop(i, "archive-write", nil, err)
						}
						if best == nil {
							t.cfg["v7Refusal"] = callErr.Error()
						}
						callErr = fmt.Errorf("V7 拒收：%w。实际回片已另存，不使用兼容拼合", callErr)
					}
				}
				if callErr == nil {
					candidate, callErr = t.makePiece(i, photo, nil)
				}
			}
		}
		if callErr != nil {
			merge(rec, M{"state": "missing", "reason": callErr.Error(), "failureCode": code})
			if best != nil && !denied(code) && code != "invalid-content" {
				break
			}
			merge(block, M{"reason": callErr.Error(), "failureCode": code})
			t.progress(side + "：" + callErr.Error())
			return nil, nil, nil, t.stop(i, code, receipt, fmt.Errorf("%s：%w", side, callErr))
		}
		conflicts = candidate.conflicts
		issues := []M{}
		for _, idx := range conflicts {
			issues = append(issues, M{"where": p.label(idx), "reason": "重叠处的高反差边缘、颜色或细节不一致"})
		}
		merge(rec, M{"state": "usable", "issues": issues, "placement": candidate.placement["kind"]})
		if best == nil || candidate.rank() < best.rank() {
			best = candidate
			bestRaw = data
			chosen = attempt
			t.preview(i, attempt, photo)
		}
		if single || len(conflicts) == 0 || t.c.data["algorithm"] == native {
			break
		}
	}
	if best == nil {
		return nil, nil, nil, errors.New("未收到可用的分块")
	}
	merge(block, M{"accepted": true, "selectedAttempt": chosen, "placement": best.placement["kind"], "returnedSize": best.returned})
	if best.placement["kind"] == "registered" {
		block["shift"] = best.placement["sourceShift"]
	} else if best.placement["kind"] == "native" {
		block["nativeRect"] = best.placement["outputBounds"]
	} else {
		block["reason"] = "原图缺少可验证的配准轮廓"
	}
	return best, block, bestRaw, nil
}

type piece struct {
	preview              *image.NRGBA
	box                  image.Rectangle
	returned             pair
	placement            M
	confidence, severity float64
	conflicts            []int
	trusted              bool
}

func (p *piece) rank() float64 {
	r := 1000*float64(len(p.conflicts)) + p.severity - p.confidence
	if p.placement["kind"] == "grid" {
		r += 100
	}
	return r
}
func (t *task) neighbors(i int) []int {
	cols := t.p.Grid[0]
	var near []int
	if i%cols != 0 {
		near = append(near, i-1)
	}
	if i >= cols {
		near = append(near, i-cols)
	}
	return near
}
func (t *task) makePiece(i int, photo *image.NRGBA, restored M) (*piece, error) {
	f, b := t.p.Frames[i], t.p.Boxes[i]
	sz := dims(photo.Bounds())
	d := min(ratio(sz[0], f.Dx()), ratio(sz[1], f.Dy()))
	if min(sz[0], sz[1]) < 32 {
		return nil, errors.New("裁片的有效像素太少")
	}
	preview := picture.Resize(photo, f.Dx(), f.Dy())
	ref := frameImage(t.source, f)
	offset, score := translation(luma(ref), luma(preview), b.Sub(f.Min))
	kind := "grid"
	if score >= .81 {
		kind = "registered"
	} else {
		offset = vec{}
	}
	if restored != nil {
		kind = str(restored["placement"])
		if kind == "registered" {
			if s := list(restored["shift"]); len(s) == 2 {
				offset = vec{decimal(s[0]), decimal(s[1])}
			}
		}
		if kind == "grid" {
			offset = vec{}
		}
	}
	donor := &piece{box: b, returned: sz, confidence: score, preview: image.NewNRGBA(image.Rect(0, 0, b.Dx(), b.Dy()))}
	if t.c.data["algorithm"] == native {
		if sz[0]*f.Dy() != sz[1]*f.Dx() || min(sz[0], sz[1]) < 256 || len(t.pieces) > 0 && sz != t.pieces[0].returned {
			return nil, errors.New("原位回图尺寸或画幅与固定坐标不符")
		}
		if err := verifyFixed(ref, photo, b.Sub(f.Min)); err != nil {
			return nil, err
		}
		offset = vec{}
		kind = "native"
		out := pixelRect(b, d)
		cut := out.Sub(pixelRect(f, d).Min)
		donor.placement = M{"kind": "native", "outputBounds": rect(out), "nativeCrop": rect(cut)}
	} else {
		if kind == "grid" {
			d = min(ratio(sz[0]-2, f.Dx()), ratio(sz[1]-2, f.Dy()))
		}
		donor.placement = M{"kind": kind, "sourceBounds": rect(b), "pixelsPerSourcePixel": d, "returnedOrigin": [2]float64{(float64(sz[0])-d*float64(f.Dx()))/2 + (offset.x-float64(f.Min.X))*d, (float64(sz[1])-d*float64(f.Dy()))/2 + (offset.y-float64(f.Min.Y))*d}, "sourceShift": [2]float64{digits(offset.x), digits(offset.y)}}
	}
	for y := 0; y < b.Dy(); y++ {
		for x := 0; x < b.Dx(); x++ {
			donor.preview.SetNRGBA(x, y, preview.NRGBAAt(max(0, min(f.Dx()-1, x+b.Min.X-f.Min.X+round(offset.x))), max(0, min(f.Dy()-1, y+b.Min.Y-f.Min.Y+round(offset.y)))))
		}
	}
	if restored == nil && kind != "native" {
		for _, k := range t.neighbors(i) {
			earlier := t.pieces[k]
			if earlier.placement["kind"] != "registered" {
				continue
			}
			bad, severity := seam(earlier, donor)
			donor.severity += severity
			if bad {
				donor.conflicts = append(donor.conflicts, k)
			}
		}
	}
	donor.trusted = kind == "native" || kind == "registered" && score >= .84 && len(donor.conflicts) == 0
	if restored != nil {
		sel := number(restored["selectedAttempt"])
		donor.trusted = donor.trusted && len(list(obj(list(restored["attempts"])[sel-1])["issues"])) == 0
	}
	return donor, nil
}
func (t *task) guide(i int, sz pair, only []int) ([]byte, []M, error) {
	f := t.p.Frames[i]
	output := image.NewNRGBA(image.Rect(0, 0, sz[0], sz[1]))
	var bands []M
	var first *piece
	for _, k := range t.neighbors(i) {
		donor := t.pieces[k]
		if !donor.trusted {
			continue
		}
		if len(only) > 0 {
			ok := false
			for _, v := range only {
				if v == k {
					ok = true
				}
			}
			if !ok {
				continue
			}
		}
		shared := donor.box.Intersect(t.p.Boxes[i])
		if min(shared.Dx(), shared.Dy()) < 10 {
			continue
		}
		if first != nil {
			if bad, _ := seam(first, donor); bad {
				continue
			}
		}
		region := shared.Sub(f.Min)
		x0, y0 := int(math.Ceil(ratio(region.Min.X*sz[0], f.Dx()))), int(math.Ceil(ratio(region.Min.Y*sz[1], f.Dy())))
		x1, y1 := region.Max.X*sz[0]/f.Dx(), region.Max.Y*sz[1]/f.Dy()
		if min(x1-x0, y1-y0) < 6 {
			continue
		}
		for y := y0; y < y1; y++ {
			for x := x0; x < x1; x++ {
				if output.NRGBAAt(x, y).A == 0 {
					output.SetNRGBA(x, y, donor.preview.NRGBAAt(x*f.Dx()/sz[0]+f.Min.X-donor.box.Min.X, y*f.Dy()/sz[1]+f.Min.Y-donor.box.Min.Y))
				}
			}
		}
		first = donor
		label := "上侧"
		if k == i-1 && i%t.p.Grid[0] != 0 {
			label = "左侧"
		}
		bands = append(bands, M{"side": label, "fromIndex": k, "rect": [4]int{x0, y0, x1, y1}})
	}
	if len(bands) == 0 {
		return nil, nil, nil
	}
	raw, err := encode(output)
	return raw, bands, err
}
