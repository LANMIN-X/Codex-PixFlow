package desktop

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"image"
	"maps"
	"math"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"
)

type M = map[string]any

var problem = errors.New

func id32() string     { var b [16]byte; rand.Read(b[:]); return hex.EncodeToString(b[:]) }
func str(a any) string { s, _ := a.(string); return s }
func yes(a any) bool   { b, _ := a.(bool); return b }
func obj(a any) M      { o, _ := a.(M); return o }
func arr(a any) []any  { s, _ := a.([]any); return s }
func num(a any) int {
	switch v := a.(type) {
	case int:
		return v
	case int64:
		return int(v)
	case float64:
		if v == math.Trunc(v) && math.Abs(v) <= 9007199254740991 {
			return int(v)
		}
	}
	return -1
}
func pair(a any) (int, int) {
	switch v := a.(type) {
	case []any:
		if len(v) == 2 {
			return num(v[0]), num(v[1])
		}
	case []int:
		if len(v) == 2 {
			return v[0], v[1]
		}
	}
	return 0, 0
}
func has(a M, key string) bool { _, ok := a[key]; return ok }
func only(a M, keys ...string) bool {
	for k := range a {
		if !slices.Contains(keys, k) {
			return false
		}
	}
	return a != nil
}
func merge(a, b M) M {
	o := maps.Clone(a)
	if o == nil {
		o = M{}
	}
	maps.Copy(o, b)
	return o
}
func js(a any) string { data, _ := json.Marshal(a); return string(data) }
func fallback(a, b string) string {
	if a != "" {
		return a
	}
	return b
}
func length(a string) int                  { return utf8.RuneCountInString(a) }
func in(value string, opts ...string) bool { return slices.Contains(opts, value) }

var dataPrefix = regexp.MustCompile(`^data:image/(png|jpeg|webp);base64,`)

func rawImage(src string) ([]byte, error) {
	prefix := dataPrefix.FindString(src)
	if prefix == "" {
		return nil, problem("请选择 PNG、JPEG 或 WebP 静态图片")
	}
	b, e := base64.StdEncoding.Strict().DecodeString(strings.TrimPrefix(src, prefix))
	if e != nil {
		return nil, problem("图片编码无效")
	}
	cfg, f, e := image.DecodeConfig(bytes.NewReader(b))
	if e != nil || !strings.Contains(prefix, "/"+f+";") || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 89478485/cfg.Height {
		return nil, problem("图片无效或像素过多")
	}
	return b, nil
}
func dataURL(data []byte) string {
	_, format, _ := image.DecodeConfig(bytes.NewReader(data))
	return "data:image/" + format + ";base64," + base64.StdEncoding.EncodeToString(data)
}
func refBytes(a any) ([][]byte, error) {
	refs := [][]byte{}
	for _, v := range arr(a) {
		b, e := rawImage(str(v))
		if e != nil {
			return nil, e
		}
		refs = append(refs, b)
	}
	return refs, nil
}
func stringList(a any) []string {
	var list []string
	for _, v := range arr(a) {
		list = append(list, str(v))
	}
	return list
}
