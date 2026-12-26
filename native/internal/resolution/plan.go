// Package resolution keeps true edit returns and a private, authenticated
// checkpoint. The renderer is local and has no ability to dispatch model calls.
package resolution

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"math"
	"regexp"
	"strings"

	"imageflow/internal/picture"
)

type M = map[string]any
type pair = [2]int

const Version = "smart-v7.2+focus-b.1.go.1"
const smart = "tiled-edits-v7"
const native = "native-tiles-v1"
const maxBlob = 32 << 20
const maxMeta = 2 << 20

var counts = []int{2, 4, 8, 16, 24, 32}
var jobPattern = regexp.MustCompile(`^[0-9a-f]{32}$`)
var hashPattern = regexp.MustCompile(`^[0-9a-f]{64}$`)
var ErrStale = errors.New("续跑状态已更新，未提交请求，请按最新进度确认")

func sha(data []byte) string { sum := sha256.Sum256(data); return hex.EncodeToString(sum[:]) }
func token() string          { b := make([]byte, 16); rand.Read(b); return hex.EncodeToString(b) }
func str(x any) string       { s, _ := x.(string); return s }
func obj(x any) M            { v, _ := x.(M); return v }
func list(x any) []any {
	switch v := x.(type) {
	case []any:
		return v
	case []M:
		a := make([]any, len(v))
		for i, x := range v {
			a[i] = x
		}
		return a
	case []string:
		a := make([]any, len(v))
		for i, x := range v {
			a[i] = x
		}
		return a
	}
	return nil
}
func number(x any) int {
	switch v := x.(type) {
	case int:
		return v
	case int64:
		return int(v)
	case float64:
		if float64(int(v)) == v {
			return int(v)
		}
	case json.Number:
		n, e := v.Int64()
		if e == nil {
			return int(n)
		}
	}
	return -1
}
func size(x any) pair {
	switch a := x.(type) {
	case pair:
		return a
	case []int:
		if len(a) == 2 {
			return pair{a[0], a[1]}
		}
	case []any:
		if len(a) == 2 {
			return pair{number(a[0]), number(a[1])}
		}
	}
	return pair{}
}
func dims(r image.Rectangle) pair   { return pair{r.Dx(), r.Dy()} }
func rect(r image.Rectangle) [4]int { return [4]int{r.Min.X, r.Min.Y, r.Max.X, r.Max.Y} }
func validCount(n int) bool {
	for _, v := range counts {
		if v == n {
			return true
		}
	}
	return false
}
func round(x float64) int           { return int(math.RoundToEven(x)) }
func ratio(a, b int) float64        { return float64(a) / float64(b) }
func clamp(v, l, h float64) float64 { return min(h, max(l, v)) }
func digits(v float64) float64      { return math.RoundToEven(v*100) / 100 }
func merge(dst, src M) M {
	for k, v := range src {
		dst[k] = v
	}
	return dst
}
func clone(x M) M { raw, _ := json.Marshal(x); var c M; json.Unmarshal(raw, &c); return c }

type plan struct {
	Size, Grid    pair
	Boxes, Frames []image.Rectangle
	Reason        string
	Budget        int64
}

func split(s pair, n int) (plan, error) {
	p := plan{Size: s}
	w, h := s[0], s[1]
	if !validCount(n) || min(w, h) < 1 || max(w, h) > 12000 {
		return p, errors.New("原图尺寸或块数无效")
	}
	span := func(edge, cells int) int { return (4*edge + 3*cells) / (1 + 3*cells) }
	best := math.Inf(1)
	orient := false
	for c := 1; c <= n; c++ {
		if n%c != 0 {
			continue
		}
		r := n / c
		aspect := ratio(span(w, c), span(h, r))
		score := min(math.Abs(math.Log(aspect)), math.Abs(math.Log(aspect/1.5)), math.Abs(math.Log(aspect/(2.0/3)))) + .15*math.Abs(math.Log(aspect))
		good := (w >= h && c >= r) || (w < h && r >= c)
		if score < best || score == best && good && !orient {
			p.Grid = pair{c, r}
			best = score
			orient = good
		}
	}
	cols, rows := p.Grid[0], p.Grid[1]
	bw, bh := span(w, cols), span(h, rows)
	if min(bw, bh) < 64 {
		return p, errors.New("分块裁片太窄，请减少分块或选较大的原图")
	}
	area := w * h
	shape := 0
	for i := 0; i < n; i++ {
		x := round(ratio((i%cols)*(w-bw), max(1, cols-1)))
		y := round(ratio((i/cols)*(h-bh), max(1, rows-1)))
		box := image.Rect(x, y, x+bw, y+bh)
		frame := frameRect(s, box)
		cut := frame.Intersect(image.Rect(0, 0, w, h))
		p.Boxes = append(p.Boxes, box)
		p.Frames = append(p.Frames, frame)
		shape += cut.Dx() * cut.Dy()
		if p.Reason == "" {
			switch {
			case area > 10000000:
				p.Reason = "原图超过已验证的 1000 万源像素预算"
			case min(cut.Dx(), cut.Dy()) < 56:
				p.Reason = "单块有效源图边长不足 56 像素"
			case max(cut.Dx(), cut.Dy()) > 1600 || cut.Dx()*cut.Dy() > 1250000:
				p.Reason = "单块原尺寸配准超过 1600 边长或 125 万像素预算"
			}
		}
	}
	p.Budget = int64(math.Ceil(float64(180000000+shape*64) + min(32000000*max(1, ratio(shape, area)), 100000000)*24))
	return p, nil
}
func frameRect(s pair, b image.Rectangle) image.Rectangle {
	fw, fh := math.MaxInt32, math.MaxInt32
	for _, dim := range []pair{{1, 1}, {3, 2}, {2, 3}} {
		x, y := dim[0], dim[1]
		u := max((b.Dx()+x-1)/x, (b.Dy()+y-1)/y)
		if x*y*u*u < fw*fh {
			fw = x * u
			fh = y * u
		}
	}
	origin := func(a, b, edge, f int) int {
		if f > edge {
			return (edge - f) >> 1
		}
		return max(0, min((a+b-f)>>1, edge-f))
	}
	x, y := origin(b.Min.X, b.Max.X, s[0], fw), origin(b.Min.Y, b.Max.Y, s[1], fh)
	return image.Rect(x, y, x+fw, y+fh)
}
func (p plan) label(i int) string { return fmt.Sprintf("%d 行 %d 列", i/p.Grid[0]+1, i%p.Grid[0]+1) }
func (e *Engine) preflight(s pair, n int) (M, error) {
	p, err := split(s, n)
	if err != nil {
		return nil, err
	}
	choices := []int{}
	if p.Reason != "" && s[0]*s[1] <= 10000000 {
		for _, k := range counts {
			if k != n {
				if alt, err := split(s, k); err == nil && alt.Reason == "" {
					choices = append(choices, k)
				}
			}
		}
	}
	if p.Reason == "" {
		free, err := available(e.dir)
		if err != nil {
			return nil, fmt.Errorf("无法核对临时磁盘空间：%w", err)
		}
		if free < p.Budget {
			p.Reason = fmt.Sprintf("临时磁盘空间不足（需约 %.1f GiB）", float64(p.Budget)/(1<<30))
		}
	}
	var why any
	if p.Reason != "" {
		why = p.Reason
	}
	return M{"eligible": why == nil, "reason": why, "runtimeMissing": false, "grid": p.Grid, "compatibleCounts": choices, "minReturnSize": dims(p.Frames[0]), "scratchBudgetBytes": p.Budget}, nil
}
func (e *Engine) require(s pair, n int) error {
	m, err := e.preflight(s, n)
	if err != nil {
		return err
	}
	if m["eligible"] == true {
		return nil
	}
	var options []string
	for _, v := range m["compatibleCounts"].([]int) {
		options = append(options, fmt.Sprint(v))
	}
	suggestion := ""
	if len(options) > 0 {
		suggestion = "；当前原图可用 " + strings.Join(options, "、") + " 块"
	}
	return fmt.Errorf("V7 预检未通过：%s%s。未提交任何新生图，不使用兼容拼合。", m["reason"], suggestion)
}
func (p plan) checkReturn(i int, sz pair, digest string, accepted []any) error {
	f := p.Frames[i]
	w, h := f.Dx(), f.Dy()
	rw, rh := sz[0], sz[1]
	if min(rw, rh) < 1 || max(rw, rh) > 6144 || rw*rh > 19000000 {
		return errors.New("单张原始回片超过安全内存预算")
	}
	if min(math.Abs(float64(rw)-ratio(rh*w, h)), math.Abs(float64(rh)-ratio(rw*h, w))) > 1.01 {
		return errors.New("回片原生宽高比不匹配，不能锁定真实裁框")
	}
	if rw < w || rh < h {
		return fmt.Errorf("回片为 %d×%d，小于所需原生裁框 %d×%d，不放大回片补足细节", rw, rh, w, h)
	}
	total := rw * rh
	d := min(ratio(rw, w), ratio(rh, h))
	for j, old := range accepted {
		if j >= i {
			break
		}
		if obj(old)["sha256"] == digest {
			return errors.New("不同位置回片完全相同，不能证实供片来源")
		}
		v := size(obj(obj(old)["block"])["returnedSize"])
		total += v[0] * v[1]
		d = min(d, ratio(v[0], p.Frames[j].Dx()), ratio(v[1], p.Frames[j].Dy()))
	}
	if total > 100000000 {
		return errors.New("本批原始回片超过本机原生像素预算")
	}
	if i == len(p.Boxes)-1 {
		ow, oh := int(float64(p.Size[0])*d), int(float64(p.Size[1])*d)
		if ow*oh > 32000000 || max(ow, oh) > 12000 {
			return errors.New("原生密度输出超过 3200 万像素或 12000 边长，不降采样替代")
		}
	}
	return nil
}
func original(r M) ([]byte, error) {
	refs := list(r["refs"])
	if len(refs) != 1 {
		return nil, errors.New("重构分辨率仅支持一张原图")
	}
	header, b64, ok := strings.Cut(str(refs[0]), ",")
	if !ok || (header != "data:image/png;base64" && header != "data:image/jpeg;base64" && header != "data:image/webp;base64") {
		return nil, errors.New("原图格式无效")
	}
	data, err := base64.StdEncoding.Strict().DecodeString(b64)
	if err != nil || len(data) == 0 || len(data) > maxBlob {
		return nil, errors.New("原图编码无效或超过本机归档上限")
	}
	return data, nil
}
func decode(data []byte) (*image.NRGBA, error) {
	if len(data) > maxBlob {
		return nil, errors.New("分块超过单文件安全上限")
	}
	im, err := picture.DecodeStill(data)
	if err != nil {
		return nil, err
	}
	if !im.Opaque() {
		return nil, errors.New("分块重绘暂不支持透明图片，请先合成到不透明背景")
	}
	return im, nil
}
func thumb(im image.Image, limit int) image.Image {
	w, h := im.Bounds().Dx(), im.Bounds().Dy()
	if max(w, h) <= limit {
		return im
	}
	d := ratio(limit, max(w, h))
	return picture.Resize(im, max(1, round(float64(w)*d)), max(1, round(float64(h)*d)))
}
func encode(im image.Image) ([]byte, error) {
	var buf bytes.Buffer
	enc := png.Encoder{CompressionLevel: png.BestSpeed}
	err := enc.Encode(&buf, im)
	return buf.Bytes(), err
}
func preview(im *image.NRGBA, b, f image.Rectangle) ([]byte, error) {
	w, h := im.Bounds().Dx(), im.Bounds().Dy()
	if math.Abs(math.Log(ratio(w*f.Dy(), h*f.Dx()))) < .12 {
		c := b.Sub(f.Min)
		crop := image.Rect(round(ratio(c.Min.X*w, f.Dx())), round(ratio(c.Min.Y*h, f.Dy())), round(ratio(c.Max.X*w, f.Dx())), round(ratio(c.Max.Y*h, f.Dy())))
		if !crop.Empty() {
			im = im.SubImage(crop).(*image.NRGBA)
		}
	}
	var buf bytes.Buffer
	err := jpeg.Encode(&buf, thumb(im, 512), &jpeg.Options{Quality: 82})
	return buf.Bytes(), err
}
func frameImage(src *image.NRGBA, f image.Rectangle) *image.NRGBA {
	out := image.NewNRGBA(image.Rect(0, 0, f.Dx(), f.Dy()))
	w, h := src.Bounds().Dx(), src.Bounds().Dy()
	for y := 0; y < f.Dy(); y++ {
		for x := 0; x < f.Dx(); x++ {
			out.SetNRGBA(x, y, src.NRGBAAt(min(w-1, max(0, x+f.Min.X)), min(h-1, max(0, y+f.Min.Y))))
		}
	}
	return out
}
