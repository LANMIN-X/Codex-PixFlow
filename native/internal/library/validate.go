// Package library owns optional, versioned resources. All downloaded manifests
// are data. Paths, origins and image dimensions are checked before use.
package library

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/url"
	"path"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"
)

type object = map[string]any

const (
	styleFile       = "style-catalog-pixflow-3.json"
	workflowFile    = "workflows-pixflow-general-2.json"
	galleryIndex    = "style-gallery-v1.json"
	maxCatalog      = 8 << 20
	maxAsset        = 16 << 20
	maxCover        = 8 << 20
	maxSourcePixels = 35_000_000
)

var versionRE = regexp.MustCompile(`^\d{1,6}\.\d{1,6}\.\d{1,6}$`)
var hashRE = regexp.MustCompile(`^[a-f0-9]{64}$`)
var sourceRE = regexp.MustCompile(`^https://github\.com/VaneAi888/vane-gpt-image-skills/blob/[0-9a-f]{40}/docs/[a-z-]+\.md$`)
var versions = map[string]string{"workflows": workflowFile, "catalog": styleFile}

func decode(raw []byte, dst any) error {
	if !utf8.Valid(raw) {
		return errors.New("目录文本编码无效")
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	d.UseNumber()
	if err := d.Decode(dst); err != nil {
		return err
	}
	if d.Decode(new(any)) != io.EOF {
		return errors.New("目录包含多余数据")
	}
	return nil
}
func str(v any) string            { s, _ := v.(string); return s }
func list(v any) []any            { a, _ := v.([]any); return a }
func obj(v any) object            { a, _ := v.(object); return a }
func has(a object, k string) bool { _, ok := a[k]; return ok }
func integer(v any) int {
	n, ok := v.(json.Number)
	if !ok {
		return -1
	}
	i, err := strconv.Atoi(n.String())
	if err != nil {
		return -1
	}
	return i
}
func nonempty(v any) bool                      { return strings.TrimSpace(str(v)) != "" }
func contains(s string, values ...string) bool { return slices.Contains(values, s) }
func version(a object) int64 {
	var n int64
	for _, piece := range strings.Split(str(a["version"]), ".") {
		k, _ := strconv.ParseInt(piece, 10, 64)
		n = n*1000000 + k
	}
	return n
}

func parse(name string, raw []byte) (object, error) {
	var a object
	if len(raw) > maxCatalog || decode(raw, &a) != nil || !versionRE.MatchString(str(a["version"])) {
		return nil, errors.New("预设库版本或目录无效")
	}
	switch name {
	case "workflows", workflowFile:
		return a, validateWorkflows(a)
	case "catalog", styleFile, "legacy":
		if err := validateStyles(a); err != nil {
			return nil, err
		}
		if name == "legacy" {
			return a, nil
		}
		return a, validateGallery(a)
	}
	return nil, errors.New("未知的内置库")
}

func ValidateCatalog(name string, raw []byte) error { _, err := parse(name, raw); return err }
func CompatibleWorkflows(old, new []byte) bool {
	a, e := parse("workflows", old)
	b, f := parse("workflows", new)
	return e == nil && f == nil && compatible(a, b)
}
func compatible(a, b object) bool {
	if str(a["collection"]) != str(b["collection"]) {
		return false
	}
	for _, el := range list(b["templates"]) {
		t := obj(el)
		if has(t, "sourceUrl") || t["recipe"] == "vane-series" || strings.HasPrefix(strings.ToLower(strings.TrimSpace(str(t["group"]))), "vane ") {
			return false
		}
	}
	return true
}
func validateWorkflows(a object) error {
	items := list(a["templates"])
	if len(items) == 0 || len(items) > 1000 {
		return errors.New("工作流目录无效")
	}
	if has(a, "collection") && !nonempty(a["collection"]) {
		return errors.New("工作流集合无效")
	}
	seen := map[string]bool{}
	platforms := map[string][]string{"手机 App": {"iOS", "Android", "微信小程序"}, "桌面 App": {"Windows", "macOS"}, "手机网页": {"移动 Web"}, "桌面网页": {"桌面 Web"}}
	text := func(v any) bool { return nonempty(v) && utf8.RuneCountInString(str(v)) <= 12000 }
	for _, el := range items {
		t := obj(el)
		if !text(t["name"]) || !text(t["group"]) {
			return errors.New("工作流名称或分组无效")
		}
		name, recipe := str(t["name"]), str(t["recipe"])
		if seen[name] {
			return errors.New("工作流名称重复")
		}
		seen[name] = true
		series := contains(recipe, "prompt-series", "vane-series")
		for key, value := range t {
			valid := false
			switch key {
			case "follow", "sample", "gif", "nextGif", "uiReference":
				_, valid = value.(bool)
			case "refs", "roles", "lines", "variants":
				upper := 8
				if key == "lines" && series {
					upper = 16
				}
				rows := list(value)
				valid = len(rows) >= 1 && len(rows) <= upper
				for _, v := range rows {
					valid = valid && text(v)
				}
			case "group", "name", "style", "compare", "styleFallback", "compareFallback", "text", "avoid", "keep", "extra", "next", "format", "alpha", "ratio", "recipe", "hint", "guide", "recent", "width", "height", "compression", "uiType", "uiPlatform", "exampleAsset", "sourceUrl":
				valid = text(value)
			}
			if !valid {
				return fmt.Errorf("工作流字段无效：%s", key)
			}
		}
		if !series && !contains(recipe, "", "repaint", "expand", "remake", "ui-recreate", "transfer", "character", "album", "styles") {
			return errors.New("工作流类型不受支持，请更新应用")
		}
		if has(t, "uiReference") && recipe != "ui-recreate" || recipe == "ui-recreate" && has(t, "uiType") {
			return errors.New("UI 复刻模板不得叠加新设计规范")
		}
		options := platforms[str(t["uiType"])]
		if has(t, "uiType") && len(options) == 0 || has(t, "uiPlatform") && !slices.Contains(options, str(t["uiPlatform"])) {
			return errors.New("UI 工作流平台无效")
		}
		if has(t, "lines") != (series || contains(recipe, "character", "styles")) {
			return errors.New("工作流提示词列表无效")
		}
		if (series || contains(recipe, "transfer", "album", "styles")) && !has(t, "text") {
			return errors.New("工作流缺少改绘要求")
		}
		if recipe == "" && !has(t, "text") && !has(t, "format") {
			return errors.New("工作流缺少提示词或导出格式")
		}
		if has(t, "exampleAsset") && (!contains(str(t["exampleAsset"]), "vane-mountain.png", "vane-pet.png", "vane-sticker.png") || len(list(t["refs"])) != 1) {
			return errors.New("工作流演示图片无效")
		}
		if has(t, "sourceUrl") && !sourceRE.MatchString(str(t["sourceUrl"])) {
			return errors.New("工作流来源无效")
		}
		if !contains(str(t["format"]), "", "PNG", "JPEG", "WebP", "PSD") || !contains(str(t["recent"]), "", "1", "2") {
			return errors.New("工作流输出格式或历史数量无效")
		}
		if has(t, "styleFallback") && !has(t, "style") || has(t, "compareFallback") && !has(t, "compare") {
			return errors.New("备用风格词缺少对应的风格预设")
		}
		if t["follow"] == true && !has(t, "refs") || has(t, "compare") && !has(t, "style") {
			return errors.New("工作流缺少参考图或对照风格")
		}
		if has(t, "roles") {
			if len(list(t["roles"])) != len(list(t["refs"])) {
				return errors.New("工作流参考图数量不符")
			}
			for _, role := range list(t["roles"]) {
				if !contains(str(role), "整体", "角色", "构图", "风格", "UI 布局") {
					return errors.New("工作流参考图用途无效")
				}
			}
		}
	}
	return nil
}

func validateStyles(a object) error {
	items, examples := list(a["presets"]), obj(a["examples"])
	if len(items) < 1 || len(items) > 10000 || examples == nil {
		return errors.New("预设目录无效")
	}
	for key, v := range examples {
		if key == "" || !nonempty(v) {
			return errors.New("风格示例无效")
		}
	}
	if _, ok := a["originalOnly"].(bool); has(a, "originalOnly") && !ok {
		return errors.New("风格预览策略无效")
	}
	categories := map[string]bool{}
	if a["categories"] != nil {
		values := list(a["categories"])
		if len(values) < 1 || len(values) > 64 {
			return errors.New("风格分类无效")
		}
		for _, v := range values {
			k := str(v)
			if !nonempty(k) || utf8.RuneCountInString(k) > 24 || categories[k] || contains(k, "全部", "最近使用", "收藏") {
				return errors.New("风格分类无效")
			}
			categories[k] = true
		}
	}
	names := map[string]bool{"自定义": true}
	used := map[string]bool{}
	for _, raw := range items {
		t := obj(raw)
		for _, k := range []string{"kind", "group", "name", "text", "image"} {
			if !nonempty(t[k]) {
				return errors.New("预设字段不完整")
			}
		}
		name := str(t["name"])
		if names[name] || !hashRE.MatchString(str(t["image"])) {
			return errors.New("预设名称重复或图片标识无效")
		}
		names[name] = true
		used[str(t["kind"])] = true
		if slot := integer(t["slot"]); has(t, "slot") && (slot < 1 || slot > 9) {
			return errors.New("预览格编号无效")
		}
		if has(t, "url") {
			u, err := url.Parse(str(t["url"]))
			_, ok := t["author"].(string)
			if !ok || err != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil {
				return errors.New("预设来源必须使用 HTTPS")
			}
		}
	}
	if len(categories) > 0 {
		if len(categories) != len(used) {
			return errors.New("风格分类与预设不符")
		}
		for k := range used {
			if !categories[k] {
				return errors.New("风格分类与预设不符")
			}
		}
	}
	return nil
}

type source struct {
	base     string
	prefixes []string
}

var sources = map[string]source{
	"vane":   {"VaneAi888/vane-gpt-image-skills/82cce89548afd91367e8a5286a2e37495ee27824/", []string{"skills/versatile-cover-designer/assets/previews/", "previews/", "skills/vane-pet-new-year-portrait/assets/", "skills/wechat-red-packet-cover/assets/style-gallery/"}},
	"xianyu": {"xianyu110/awesome-gpt-images-2.6/a17dfec89e1ef8e1c15c67405fc606bff422f3b6/", []string{"docs/gallery/assets/media/"}},
	"boost":  {"ai-boost/awesome-image-video-prompts/093bb86151b692b9801a3261c01342bd22c38080/", []string{"previews/"}},
}
var formats = map[string]string{".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp", ".gif": "gif", ".svg": "svg"}

func origin(t object) (string, error) {
	s, p := str(t["source"]), str(t["path"])
	src, ok := sources[s]
	if !ok {
		return "", errors.New("封面来源未获支持")
	}
	allowed := false
	for _, prefix := range src.prefixes {
		allowed = allowed || strings.HasPrefix(p, prefix)
	}
	fmt := formats[strings.ToLower(path.Ext(p))]
	if !allowed || utf8.RuneCountInString(p) > 300 || path.Clean(p) != p || strings.ContainsAny(p, "\\%?#") || strings.IndexFunc(p, func(r rune) bool { return r < 32 }) >= 0 || fmt == "" {
		return "", errors.New("原图路径无效")
	}
	if fmt == "svg" && (s != "xianyu" || utf8.RuneCountInString(p) > 200) {
		return "", errors.New("未核对的矢量原图来源")
	}
	u := url.URL{Scheme: "https", Host: "raw.githubusercontent.com", Path: "/" + src.base + p}
	return u.String(), nil
}
func dimensions(asset object) (int, int) {
	a := list(asset["size"])
	if len(a) != 2 {
		return 0, 0
	}
	return integer(a[0]), integer(a[1])
}
func validateGallery(a object) error {
	if a["collection"] != "pixflow-style-collection" || integer(a["gallerySchema"]) != 1 || a["originalOnly"] != true {
		return errors.New("风格库格式不兼容，未替换现有预设")
	}
	assets, items := obj(a["assets"]), list(a["presets"])
	invalid := errors.New("风格封面清单无效")
	if assets == nil || len(assets) > 600 || len(items) > 1000 {
		return invalid
	}
	total := 0
	for digest, entry := range assets {
		asset := obj(entry)
		if !hashRE.MatchString(digest) || len(asset) != 5 {
			return invalid
		}
		if _, err := origin(asset); err != nil {
			return err
		}
		w, h := dimensions(asset)
		n, size := integer(asset["frames"]), integer(asset["bytes"])
		if w < 1 || h < 1 || w > 4096 || h > 4096 || n < 1 || n > 80 || w*h*n > maxSourcePixels || size < 1 || size > maxAsset {
			return errors.New("原图尺寸或大小超出限制")
		}
		total += size
	}
	if total > 160<<20 {
		return errors.New("风格封面下载量超出限制")
	}
	used, ids := map[string]bool{}, map[string]bool{}
	for _, entry := range items {
		t := obj(entry)
		key := str(t["image"])
		if ids[key] {
			return errors.New("风格封面标识重复")
		}
		ids[key] = true
		if !has(t, "cover") {
			continue
		}
		spec := obj(t["cover"])
		digest := str(spec["asset"])
		asset := obj(assets[digest])
		if asset == nil || len(spec) > 2 || len(spec) == 2 && !has(spec, "crop") {
			return errors.New("风格未对应原图")
		}
		used[digest] = true
		if has(spec, "crop") {
			box := list(spec["crop"])
			bad := errors.New("原图裁切区域无效")
			if len(box) != 4 {
				return bad
			}
			x, y, x2, y2 := integer(box[0]), integer(box[1]), integer(box[2]), integer(box[3])
			w, h := dimensions(asset)
			if x < 0 || y < 0 || x >= x2 || y >= y2 || x2 > w || y2 > h {
				return bad
			}
		}
	}
	if len(used) != len(assets) {
		return errors.New("风格库含未使用原图")
	}
	return nil
}
