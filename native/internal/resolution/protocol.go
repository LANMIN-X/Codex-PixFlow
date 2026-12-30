package resolution

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"mime"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type draft struct {
	grid, source pair
	images       map[int][]byte
	revisions    map[int]int
	retry        M
	received     int
}

func (e *Engine) publishDraft(id string, i, attempt int, raw []byte) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if d := e.drafts[id]; d != nil {
		d.images[i] = raw
		d.revisions[i] = attempt
		d.received = max(d.received, i+1)
	}
}
func denied(code string) bool { return code == "moderation" || code == "refusal" }
func policyStop(j, c M) M {
	cfg := obj(j["resolution"])
	if j["state"] != "error" || j["image"] != nil || cfg == nil {
		return nil
	}
	code := ""
	idx := 0
	for i, b := range list(cfg["blocks"]) {
		if v := str(obj(b)["failureCode"]); denied(v) {
			idx = i
			code = v
			break
		}
	}
	stop := obj(c["lastStop"])
	if denied(str(stop["code"])) {
		code = str(stop["code"])
		idx = number(stop["index"])
	}
	if code == "" {
		return nil
	}
	grid := size(cfg["grid"])
	if grid[0] < 1 {
		grid = size(c["grid"])
	}
	side := ""
	if grid[0] > 0 {
		side = fmt.Sprintf("%d 行 %d 列", idx/grid[0]+1, idx%grid[0]+1)
	}
	total := number(cfg["tiles"])
	saved := max(0, number(obj(cfg["rawArchive"])["saved"]))
	source := str(j["resolutionSourceHash"])
	if c != nil {
		saved = len(list(c["accepted"]))
		source = str(obj(c["source"])["sha256"])
	}
	return M{"code": code, "side": side, "total": total, "saved": saved, "source": source, "exportable": c != nil && saved > 0 && saved < total}
}
func (c *checkpoint) summary(j M) (M, string) {
	d := c.data
	cfg := obj(j["resolution"])
	n := number(d["tiles"])
	have := len(list(d["accepted"]))
	left := n - have
	if j["state"] != "error" || j["image"] != nil || cfg == nil || policyStop(j, d) != nil || number(cfg["tiles"]) != n || size(cfg["grid"]) != size(d["grid"]) || size(cfg["sourceSize"]) != size(obj(d["source"])["size"]) || (cfg["nativePaste"] == true) != (d["algorithm"] == native) || d["algorithm"] == smart && (cfg["focusProtection"] != false) != (d["focusProtection"] == true) {
		return nil, ""
	}
	if have == 0 && !c.retryContent() {
		switch str(obj(d["lastStop"])["code"]) {
		case "network", "timeout", "no-image", "missing-file", "invalid-image", "tool-result-unavailable", "tool-failed", "request-failed", "archive-write":
		case "":
			if j["msg"] != "服务已重启" {
				return nil, ""
			}
		default:
			return nil, ""
		}
	}
	maxCalls := left * 3
	if have == 0 && left > 0 {
		maxCalls -= 2
	}
	result := M{"accepted": have, "total": n, "remaining": left, "maxCalls": maxCalls, "legacy": d["legacy"] == true}
	if d["algorithm"] == native {
		result["nativePaste"] = true
		result["maxCalls"] = left
	}
	if c.retryContent() && left > 0 {
		result["retryTile"] = have + 1
		result["maxCalls"] = 1
	}
	if obj(d["lastStop"])["code"] == "tile-repaired" {
		result["repaired"] = true
	}
	return result, sha([]byte(c.signature + ":" + str(j["resolutionResumeEpoch"])))
}
func (c *checkpoint) present() bool {
	a := list(c.data["accepted"])
	for i := -1; i < len(a); i++ {
		name := "original"
		entry := obj(c.data["source"])
		if i >= 0 {
			name = fmt.Sprintf("tile-%02d", i)
			entry = obj(a[i])
		}
		st, err := c.base.Lstat(name)
		if err != nil || !st.Mode().IsRegular() || st.Size() != int64(number(entry["bytes"])) {
			return false
		}
	}
	return true
}
func (e *Engine) Snapshot(j M) {
	defer delete(j, "resolutionResumeEpoch")
	id := str(j["id"])
	if !jobPattern.MatchString(id) || obj(j["resolution"]) == nil {
		return
	}
	e.mu.RLock()
	if d := e.drafts[id]; d != nil && j["state"] == "running" && j["image"] == nil {
		slots := []int{}
		revs := map[int]int{}
		for i := 0; i < d.received; i++ {
			if len(d.images[i]) > 0 {
				slots = append(slots, i)
				revs[i] = d.revisions[i]
			}
		}
		j["resolutionPreview"] = M{"id": id, "grid": d.grid, "sourceSize": d.source, "received": d.received, "slots": slots, "revisions": revs, "retry": d.retry}
	}
	e.mu.RUnlock()
	if j["state"] != "error" || j["image"] != nil {
		return
	}
	c, err := e.openCheckpoint(id, false)
	if err != nil {
		if stop := policyStop(j, nil); stop != nil {
			j["resolutionStop"] = stop
		}
		return
	}
	defer c.close()
	if stop := policyStop(j, c.data); stop != nil {
		j["resolutionStop"] = stop
		return
	}
	summary, rev := c.summary(j)
	if summary == nil || !c.present() {
		return
	}
	options := M{}
	for _, k := range []string{"model", "effort", "imageModel"} {
		options[k] = str(obj(c.data["params"])[k])
	}
	merge(j, M{"resolutionResume": summary, "resolutionResumeRevision": rev, "resolutionResumeV7": c.data["algorithm"] == smart, "resolutionResumeSource": obj(c.data["source"])["sha256"], "resolutionResumeOptions": options})
}
func (e *Engine) Prepare(r M, jobs []M, resume bool) (M, error) {
	var old M
	var raw []byte
	var err error
	if resume {
		for _, j := range jobs {
			if str(j["id"]) == str(r["id"]) {
				old = j
				break
			}
		}
		if old == nil || old["state"] != "error" || old["image"] != nil {
			return nil, ErrStale
		}
		r, err = e.resume(r, old)
		if err != nil {
			return nil, err
		}
	} else {
		for k := range r {
			if strings.HasPrefix(k, "_") {
				return nil, errors.New("内部任务参数必须由本机载入")
			}
		}
		if r["provider"] != nil && r["provider"] != "codex" {
			return nil, errors.New("「重构分辨率」仅支持 Codex 接入，未提交 API 或 Codex 请求")
		}
		cfg := obj(r["resolution"])
		count := number(cfg["tiles"])
		if !validCount(count) || r["alpha"] != false || r["contentReview"] != nil && r["contentReview"] != false {
			return nil, errors.New("重构分辨率只支持一张静态原图和 2、4、8、16、24、32 块")
		}
		for k, v := range cfg {
			switch k {
			case "tiles":
			case "neighborGuide", "nativePaste", "focusProtection":
				if _, ok := v.(bool); !ok {
					return nil, errors.New("分块参数无效")
				}
			default:
				return nil, errors.New("分块参数无效")
			}
		}
		for _, k := range []string{"gif", "localGif", "rebuild", "uiTask", "uiExact", "uiPlan", "uiLayout", "uiSource", "targetRatio", "outputSize"} {
			if _, ok := r[k]; ok {
				return nil, errors.New("重构分辨率只支持一张静态原图")
			}
		}
		raw, err = original(r)
		if err != nil {
			return nil, err
		}
		im, err := decode(raw)
		if err != nil {
			return nil, err
		}
		if err = e.require(dims(im.Bounds()), count); err != nil {
			return nil, err
		}
		delete(cfg, "nativePaste")
	}
	wf := obj(r["workflow"])
	if wf == nil {
		return r, nil
	}
	for _, j := range jobs {
		origin := obj(j["workflow"])
		if obj(j["resolution"]) == nil || origin == nil || str(origin["tabId"]) != str(wf["tabId"]) || number(origin["nodeId"]) != number(wf["nodeId"]) {
			continue
		}
		if j["state"] == "running" || j["state"] == "waiting" {
			return nil, errors.New("这个重构节点已有任务在运行或排队，未提交重绘")
		}
		if resume || j["state"] != "error" {
			continue
		}
		stop := policyStop(j, nil)
		if stop == nil || str(stop["source"]) == "" {
			if prior, err := e.openCheckpoint(str(j["id"]), false); err == nil {
				stop = policyStop(j, prior.data)
				prior.close()
			}
		}
		if stop != nil && str(stop["source"]) == sha(raw) {
			return nil, errors.New("这张原图在此节点的上次生成已被拒绝，未重新提交。可导出已保留分块。")
		}
	}
	return r, nil
}
func (e *Engine) resume(payload, j M) (M, error) {
	for k := range payload {
		switch k {
		case "id", "remaining", "maxCalls", "revision", "canvas":
		default:
			return nil, ErrStale
		}
	}
	c, err := e.openCheckpoint(str(j["id"]), false)
	if err != nil {
		return nil, err
	}
	defer c.close()
	d := c.data
	summary, rev := c.summary(j)
	if summary == nil || rev != payload["revision"] || summary["remaining"] != number(payload["remaining"]) || summary["maxCalls"] != number(payload["maxCalls"]) {
		return nil, ErrStale
	}
	raw, err := c.checked(-1)
	if err != nil {
		return nil, err
	}
	p, err := split(size(obj(d["source"])["size"]), number(d["tiles"]))
	if err != nil {
		return nil, err
	}
	if d["algorithm"] == smart {
		if err = e.require(p.Size, len(p.Boxes)); err != nil {
			return nil, err
		}
	}
	if err = c.verifyTiles(p); err != nil {
		return nil, err
	}
	cfg := M{"tiles": len(p.Boxes), "neighborGuide": d["neighborGuide"] == true}
	if d["algorithm"] == smart {
		cfg["focusProtection"] = d["focusProtection"]
	}
	if d["algorithm"] == native {
		cfg["nativePaste"] = true
	}
	req := merge(M{}, obj(d["params"]))
	if str(req["model"]) == "" {
		used := ""
		for _, v := range list(d["reports"]) {
			if model := str(obj(v)["model"]); model != "" {
				if used != "" && used != model {
					return nil, errors.New("旧任务使用过不同的调度模型，不能自动续跑")
				}
				used = model
			}
		}
		if used == "" {
			used = str(d["defaultModel"])
		}
		if used != "" {
			req["model"] = used
		}
	}
	ext, err := extension(raw)
	if err != nil {
		return nil, err
	}
	if ext == "jpg" {
		ext = "jpeg"
	}
	wf := obj(j["workflow"])
	if wf != nil {
		req["workflow"] = wf
	}
	if payload["canvas"] != nil {
		canvas := obj(payload["canvas"])
		views := list(canvas["views"])
		bad := errors.New("原画布或参考图已变化，请在队列里重新确认")
		if len(canvas) != 2 || wf == nil || canvas["source"] != obj(d["source"])["sha256"] || views == nil || len(views) > 16 {
			return nil, bad
		}
		seen := map[int]bool{}
		for _, v := range views {
			a := list(v)
			if len(a) != 2 || !hashPattern.MatchString(str(a[1])) {
				return nil, bad
			}
			id := number(a[0])
			if (id == -1 && fmt.Sprint(a[0]) != "-1") || math.Abs(float64(id)) > 9007199254740991 || seen[id] {
				return nil, bad
			}
			seen[id] = true
		}
		req["_resumeCanvas"] = merge(M{"source": canvas["source"], "views": views, "nodeId": wf["nodeId"], "tabId": wf["tabId"], "at": time.Now().UnixMilli()}, cfg)
	}
	return merge(req, M{"_resumeID": j["id"], "_resumeReports": list(d["reports"]), "_resumeEpoch": token(), "_resumeSummary": merge(M{"id": j["id"]}, summary), "_resumeSignature": c.signature, "resolution": cfg, "alpha": false, "refs": []any{"data:image/" + ext + ";base64," + base64.StdEncoding.EncodeToString(raw)}}), nil
}
func (c *checkpoint) verifyTiles(p plan) error {
	entries := list(c.data["accepted"])
	for i, v := range entries {
		raw, err := c.checked(i)
		if err != nil {
			return err
		}
		im, err := decode(raw)
		if err != nil {
			return err
		}
		sz := dims(im.Bounds())
		if size(obj(obj(v)["block"])["returnedSize"]) != sz {
			return errors.New("续跑裁片位置或尺寸不符，未提交任何新请求")
		}
		if c.data["algorithm"] == smart {
			if err = p.checkReturn(i, sz, sha(raw), entries); err != nil {
				return fmt.Errorf("第 %d 块已归档但不适合 V7：%w。原片保留，未提交新生图", i+1, err)
			}
		}
	}
	return nil
}

var previewRoute = regexp.MustCompile(`^/resolution-preview/([a-f0-9]{32})/(0|[1-9][0-9]?)\.jpg$`)

func (e *Engine) Handle(w http.ResponseWriter, r *http.Request) bool {
	path := r.URL.Path
	if r.Method == "GET" && strings.HasPrefix(path, "/resolution-preview/") {
		m := previewRoute.FindStringSubmatch(path)
		var data []byte
		if m != nil {
			i, _ := strconv.Atoi(m[2])
			e.mu.RLock()
			if d := e.drafts[m[1]]; d != nil {
				data = d.images[i]
			}
			e.mu.RUnlock()
		}
		if data == nil {
			http.NotFound(w, r)
		} else {
			w.Header().Set("Content-Type", "image/jpeg")
			w.Header().Set("Cache-Control", "no-store")
			w.Write(data)
		}
		return true
	}
	if r.Method != "POST" || (path != "/resolution/preflight" && path != "/resolution/export-partial") {
		return false
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	typ, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	var data M
	var result M
	var err error
	body, readErr := io.ReadAll(http.MaxBytesReader(w, r.Body, 16384))
	if typ != "application/json" || readErr != nil || json.Unmarshal(body, &data) != nil {
		err = errors.New("请求参数无效")
	} else if path == "/resolution/preflight" {
		if len(data) != 2 {
			err = errors.New("预检只接收原图尺寸和块数")
		} else {
			result, err = e.preflight(size(data["size"]), number(data["tiles"]))
		}
	} else if len(data) != 1 || !jobPattern.MatchString(str(data["id"])) {
		err = errors.New("分块导出任务编号无效")
	} else {
		result, err = e.export(str(data["id"]))
	}
	if err != nil {
		w.WriteHeader(400)
		result = M{"error": err.Error()}
	}
	json.NewEncoder(w).Encode(result)
	return true
}
