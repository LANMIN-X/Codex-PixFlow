package desktop

import (
	"encoding/json"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"
)

var revisionID = regexp.MustCompile(`^[a-f0-9]{32}$`)
var printableKey = regexp.MustCompile(`^[!-~]{1,512}$`)
var modelID = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$`)

const official = "https://api.openai.com/v1"

var apiMu sync.Mutex

type profile struct {
	Model     string       `json:"model"`
	TextModel string       `json:"textModel"`
	Quality   string       `json:"quality"`
	Effort    string       `json:"effort"`
	Key       string       `json:"key"`
	Revision  string       `json:"revision"`
	Health    map[string]M `json:"health,omitempty"`
	Base      string       `json:"-"`
}
type settings struct {
	Active   string             `json:"active"`
	Profiles map[string]profile `json:"profiles"`
}

func normalize(value string) (string, error) {
	invalid := problem("中转地址须为 HTTPS（本机可用 HTTP），不能含账号或查询参数")
	value = strings.TrimRight(strings.TrimSpace(value), "/")
	if value == "" {
		return "", nil
	}
	u, e := url.Parse(value)
	if e != nil || u.Hostname() == "" || u.User != nil || strings.ContainsAny(value, "\\?#") || strings.Contains(u.Host, "%") || strings.IndexFunc(value, unicode.IsSpace) >= 0 || length(value) > 500 {
		return "", invalid
	}
	host := strings.ToLower(u.Hostname())
	if u.Scheme != "https" && !(u.Scheme == "http" && in(host, "localhost", "127.0.0.1", "::1")) {
		return "", invalid
	}
	if strings.Contains(host, ":") {
		host = "[" + host + "]"
	}
	if p := u.Port(); p != "" {
		n, e := strconv.ParseUint(p, 10, 16)
		if e != nil || n == 0 {
			return "", problem("中转端口不正确")
		}
		if !(u.Scheme == "https" && n == 443 || u.Scheme == "http" && n == 80) {
			host += ":" + strconv.Itoa(int(n))
		}
	}
	base := u.Scheme + "://" + host + fallback(u.EscapedPath(), "/v1")
	if base == official {
		return "", nil
	}
	return base, nil
}
func readSettings(dir string) (settings, error) {
	var s settings
	path := filepath.Join(dir, "images-api.json")
	info, e := os.Lstat(path)
	if os.IsNotExist(e) {
		return settings{Profiles: map[string]profile{}}, nil
	}
	bad := problem("无法读取本机 API 配置")
	if e != nil || !info.Mode().IsRegular() {
		return s, bad
	}
	raw, e := os.ReadFile(path)
	if e != nil {
		return s, bad
	}
	defer clear(raw)
	data, e := privateData(raw)
	if e != nil {
		return s, bad
	}
	defer clear(data)
	if json.Unmarshal(data, &s) != nil || s.Profiles == nil {
		return s, bad
	}
	return s, nil
}
func (s settings) write(dir string) error {
	data, e := json.Marshal(s)
	if e != nil {
		return e
	}
	defer clear(data)
	payload, e := protect(data)
	if e != nil {
		return e
	}
	return atomicWrite(filepath.Join(dir, "images-api.json"), payload)
}
func (s settings) public() M {
	list := M{}
	for base, p := range s.Profiles {
		health := p.Health
		if health == nil {
			health = map[string]M{}
		}
		list[base] = M{"model": p.Model, "textModel": p.TextModel, "effort": p.Effort, "quality": p.Quality, "configured": p.Key != "", "revision": p.Revision, "health": health}
	}
	return M{"baseUrl": s.Active, "profiles": list}
}
func resolve(dir, revision string) (profile, error) {
	apiMu.Lock()
	defer apiMu.Unlock()
	s, e := readSettings(dir)
	if e != nil {
		return profile{}, e
	}
	p := s.Profiles[s.Active]
	if !printableKey.MatchString(p.Key) {
		return profile{}, problem("请在「模型 → API 接入」保存 API Key")
	}
	if !revisionID.MatchString(revision) || p.Revision != revision {
		return profile{}, problem("API 配置已切换，请重新运行，未发送生图请求")
	}
	base, e := normalize(s.Active)
	if e != nil || base != s.Active {
		return profile{}, problem("API 地址无效")
	}
	p.Base = fallback(base, official)
	return p, nil
}
func RevealKey(revision string) (string, error) {
	dir, e := DataDir()
	if e != nil {
		return "", e
	}
	p, e := resolve(dir, revision)
	if e != nil {
		return "", problem("无法查看 Key，请重新打开模型面板")
	}
	return p.Key, nil
}
func saveSettings(dir string, m M) (M, error) {
	apiMu.Lock()
	defer apiMu.Unlock()
	if !only(m, "baseUrl", "model", "quality", "key", "clearKey", "textModel", "effort") {
		return nil, problem("API 配置格式无效")
	}
	for k, v := range m {
		if k == "clearKey" {
			if _, ok := v.(bool); !ok {
				return nil, problem("清除选项无效")
			}
		} else if _, ok := v.(string); !ok {
			return nil, problem("API 配置格式无效")
		}
	}
	base, e := normalize(str(m["baseUrl"]))
	if e != nil {
		return nil, e
	}
	s, e := readSettings(dir)
	if e != nil {
		return nil, e
	}
	old, ok := s.Profiles[base]
	if !ok && len(s.Profiles) >= 16 {
		return nil, problem("最多保存 16 个 API 地址")
	}
	p := old
	p.Model = strings.TrimSpace(str(m["model"]))
	p.Quality = fallback(str(m["quality"]), "auto")
	if has(m, "textModel") {
		p.TextModel = str(m["textModel"])
	}
	if has(m, "effort") {
		p.Effort = str(m["effort"])
	}
	if p.Model != "" && !modelID.MatchString(p.Model) || !in(p.Quality, "auto", "low", "medium", "high", "xhigh", "max") {
		return nil, problem("请填写有效的生图模型和画质")
	}
	if p.TextModel != "" && !modelID.MatchString(p.TextModel) || !in(p.Effort, "", "none", "minimal", "low", "medium", "high", "xhigh") {
		return nil, problem("调度模型或推理强度无效")
	}
	if k := str(m["key"]); k != "" {
		if !printableKey.MatchString(k) {
			return nil, problem("API Key 格式无效")
		}
		p.Key = k
	}
	if yes(m["clearKey"]) {
		p.Key = ""
	}
	if old.Key != p.Key || p.Key == "" {
		p.Health = nil
	}
	if old.Model != p.Model || old.Quality != p.Quality {
		delete(p.Health, "generation")
		if conn := p.Health["connection"]; conn != nil {
			conn["listed"] = slices.Contains(stringList(conn["models"]), p.Model)
		}
	}
	if old.Key != p.Key || old.Model != p.Model || old.Quality != p.Quality || old.Effort != p.Effort || old.TextModel != p.TextModel || !ok {
		p.Revision = id32()
	}
	s.Active = base
	s.Profiles[base] = p
	if e = s.write(dir); e != nil {
		return nil, e
	}
	return s.public(), nil
}
func (p profile) record(dir, kind string, m M) error {
	apiMu.Lock()
	defer apiMu.Unlock()
	s, e := readSettings(dir)
	if e != nil {
		return e
	}
	base := p.Base
	if base == official {
		base = ""
	}
	saved, ok := s.Profiles[base]
	if !ok || saved.Revision != p.Revision {
		return nil
	}
	if saved.Health == nil {
		saved.Health = map[string]M{}
	}
	saved.Health[kind] = merge(m, M{"time": time.Now().UnixMilli()})
	s.Profiles[base] = saved
	return s.write(dir)
}
func apiSettings(w http.ResponseWriter, r *http.Request, dir string) {
	if r.Method == "GET" {
		apiMu.Lock()
		s, e := readSettings(dir)
		apiMu.Unlock()
		respond(w, s.public(), e)
		return
	}
	m, ok := input(w, r)
	if !ok {
		return
	}
	if r.URL.Path == "/image-api/settings" {
		v, e := saveSettings(dir, m)
		respond(w, v, e)
		return
	}
	var p profile
	var e error
	if len(m) == 3 && only(m, "baseUrl", "key", "model") && printableKey.MatchString(str(m["key"])) {
		base, ok := m["baseUrl"].(string)
		if !ok {
			fail(w, 400, "地址无效")
			return
		}
		p.Base, e = normalize(base)
		p.Base = fallback(p.Base, official)
		p.Key = str(m["key"])
		p.Model = str(m["model"])
	} else if len(m) == 1 && only(m, "revision") {
		p, e = resolve(dir, str(m["revision"]))
	} else {
		e = problem("请先保存 API 配置")
	}
	if e != nil {
		fail(w, 400, e.Error())
		return
	}
	result, e := p.check(r.Context())
	if p.Revision != "" {
		record := result
		if e != nil {
			record = M{"ok": false, "error": e.Error()}
		}
		if err := p.record(dir, "connection", record); err != nil {
			fail(w, 500, err.Error())
			return
		}
	}
	respond(w, result, e)
}
