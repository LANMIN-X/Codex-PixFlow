package desktop

import (
	"context"
	"encoding/json"
	"imageflow/internal/codex"
	"log"
	"maps"
	"math"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

type task struct {
	id  string
	r   M
	api *profile
	cli codex.CLI
}

var uuid = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
var tabID = regexp.MustCompile(`^(draft|[a-f0-9-]{36})$`)

func validate(r M) error {
	for k := range r {
		if strings.HasPrefix(k, "_") {
			return problem("内部任务参数必须由本机载入")
		}
	}
	for _, k := range []string{"model", "effort", "imageModel", "prompt", "provider", "requestId", "uiSource"} {
		if has(r, k) {
			if _, ok := r[k].(string); !ok {
				return problem("任务文本参数格式无效")
			}
		}
	}
	if has(r, "provider") && !in(str(r["provider"]), "codex", "api") {
		return problem("接入方式无效")
	}
	for _, k := range []string{"alpha", "uiExact", "uiPreserve", "localGif", "contentReview", "preserveDetail"} {
		if k == "alpha" || has(r, k) {
			if _, ok := r[k].(bool); !ok {
				return problem("任务开关参数无效")
			}
		}
	}
	if n := length(strings.TrimSpace(str(r["prompt"]))); n == 0 || n > 30000 {
		return problem("请输入 1 至 30000 字的提示词")
	}
	if has(r, "requestId") && !uuid.MatchString(str(r["requestId"])) {
		return problem("任务请求编号无效")
	}
	if has(r, "workflow") {
		wf := obj(r["workflow"])
		id, ok := wf["nodeId"].(float64)
		if len(wf) != 3 || !tabID.MatchString(str(wf["tabId"])) || length(str(wf["name"])) < 1 || length(str(wf["name"])) > 256 || !ok || math.Trunc(id) != id || math.Abs(id) > 9007199254740991 {
			return problem("工作流来源无效")
		}
	}
	if has(r, "preparationIds") {
		a := arr(r["preparationIds"])
		if a == nil || len(a) > 512 {
			return problem("准备步骤编号无效")
		}
		for _, v := range a {
			if !revisionID.MatchString(str(v)) {
				return problem("准备步骤编号无效")
			}
		}
	}
	refs := arr(r["refs"])
	if refs == nil || len(refs) > 5 {
		return problem("最多使用 5 张参考图，请检查参考图和透明参数")
	}
	if _, e := refBytes(refs); e != nil {
		return e
	}
	if has(r, "gif") {
		g := obj(r["gif"])
		count, ms := num(g["frame_count"]), num(g["frame_duration_ms"])
		if len(g) != 2 || count < 2 || count > 16 || ms < 20 || ms > 2000 || ms%10 != 0 {
			return problem("GIF 帧数应为 2–16，每帧 20–2000 毫秒，按 10 毫秒递增")
		}
		if r["provider"] == "api" {
			r["localGif"] = true
		}
	} else if yes(r["localGif"]) {
		return problem("GIF 合成参数无效")
	}
	for _, key := range []string{"outputSize", "targetRatio"} {
		if has(r, key) {
			w, h := pair(r[key])
			if has(r, "gif") || min(w, h) < 1 || max(w, h) > 12000 || key == "outputSize" && (has(r, "targetRatio") || has(r, "rebuild") || w*h > 32000000) {
				return problem("静态图输出尺寸或比例无效")
			}
		}
	}
	if has(r, "preserveDetail") && r["rebuild"] != "depthImage" {
		return problem("保留细节仅用于画质重建")
	}
	if has(r, "rebuild") {
		if r["rebuild"] != "depthImage" || len(refs) != 1 || !has(r, "targetRatio") || has(r, "gif") || has(r, "uiSource") || has(r, "uiLayout") || yes(r["contentReview"]) {
			return problem("画质重建仅支持一张带构图比例的静态图")
		}
		if !has(r, "depthLevels") {
			r["depthLevels"] = M{"blur": 5, "outline": 5}
		}
		levels := obj(r["depthLevels"])
		for _, k := range []string{"blur", "outline"} {
			if n := num(levels[k]); len(levels) != 2 || n < 1 || n > 10 {
				return problem("模糊和描边强度须为 1 到 10 的整数")
			}
		}
	}
	return validateUI(r)
}
func (s *Service) enqueue(ctx context.Context, r M, resume bool) (M, error) {
	var e error
	if !resume {
		if e = validate(r); e != nil {
			return nil, e
		}
		if has(r, "rebuild") {
			if e = s.libs.Ready(); e != nil {
				return nil, e
			}
		}
	}
	var defaultModel string
	payload := r
	t := task{id: id32()}
	local := !resume && has(r, "uiPlan")
	if resume {
		s.mu.Lock()
		r, e = s.engine.Prepare(r, s.records(), true)
		s.mu.Unlock()
		if e != nil {
			return nil, e
		}
		t.id = str(r["_resumeID"])
		local = num(obj(r["_resumeSummary"])["remaining"]) == 0
	}
	if !local {
		if r["provider"] == "api" {
			p, e := resolve(s.dir, str(r["apiRevision"]))
			if e != nil {
				return nil, e
			}
			if p.Model == "" && !yes(r["uiExact"]) {
				return nil, problem("请在 API 接入页选择生图模型")
			}
			if (has(r, "rebuild") || yes(r["contentReview"]) || has(r, "uiLayout")) && p.TextModel == "" {
				return nil, problem("这个流程需要文本处理，请先选择 API 调度模型")
			}
			if !yes(r["uiExact"]) {
				if _, e = apiSize(r, p.Base == official); e != nil {
					return nil, e
				}
			}
			t.api = &p
		} else {
			t.cli, e = codex.Discover(s.dir)
			if e != nil {
				return nil, e
			}
			if !resume || num(obj(r["_resumeSummary"])["remaining"]) > 0 {
				if e = t.cli.Validate(ctx, str(r["model"]), str(r["effort"])); e != nil {
					return nil, e
				}
			}
			if !resume && has(r, "resolution") && str(r["model"]) == "" {
				defaultModel = t.cli.DefaultModel(ctx)
			}
			if has(r, "gif") && !yes(r["localGif"]) && !t.cli.Animation {
				return nil, problem("当前 Codex CLI 不支持 GIF，请选择本地合成")
			}
		}
	}
	loc, e := current(s.dir)
	if e != nil {
		return nil, e
	}
	if !resume {
		loc.Folder, e = checkedFolder(loc.Folder)
		if e != nil {
			return nil, e
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if id := str(r["requestId"]); id != "" {
		for _, j := range s.jobs {
			if j["requestId"] == id {
				return clone(j), nil
			}
		}
	}
	if len(s.queue) >= cap(s.queue) {
		return nil, problem("队列已满")
	}
	var j M
	if resume {
		r, e = s.engine.Prepare(payload, s.records(), true)
		if e != nil {
			return nil, e
		}
		old := s.jobs[t.id]
		if old == nil || old["state"] != "error" || old["image"] != nil {
			return nil, problem("续跑状态已变更")
		}
		j = clone(old)
		j["state"] = "waiting"
		j["msg"] = "正在排队继续生成"
		j["resolutionResumeEpoch"] = r["_resumeEpoch"]
		delete(j, "resolutionCanvas")
		if r["_resumeCanvas"] != nil {
			j["resolutionCanvas"] = r["_resumeCanvas"]
		}
	} else {
		if has(r, "resolution") {
			r, e = s.engine.Prepare(r, s.records(), false)
			if e == nil && defaultModel != "" {
				r["_resolution_default_model"] = defaultModel
			}
			if e != nil {
				return nil, e
			}
		}
		j = M{"id": t.id, "folder": loc.Folder, "state": "waiting", "time": time.Now().UnixMilli(), "prompt": fallback(str(r["uiSource"]), str(r["prompt"])), "alpha": r["alpha"], "msg": "排队中", "referenceCount": len(arr(r["refs"]))}
		for _, k := range []string{"resolution", "uiTask", "outputSize", "targetRatio", "workflow", "requestId", "gif", "localGif"} {
			if has(r, k) {
				j[k] = r[k]
			}
		}
		if t.api != nil {
			j["provider"] = "api"
			j["imageModel"] = t.api.Model
		}
	}
	if e = s.persist(j); e != nil {
		return nil, e
	}
	if !resume {
		s.order = append(s.order, t.id)
	}
	t.r = r
	s.jobs[t.id] = j
	s.queue <- t
	if resume {
		return obj(r["_resumeSummary"]), nil
	}
	return clone(j), nil
}
func (s *Service) records() []M {
	list := make([]M, 0, len(s.jobs))
	for _, j := range s.jobs {
		list = append(list, j)
	}
	return list
}
func (s *Service) work(t task) {
	ctx, cancel := context.WithCancel(s.ctx)
	defer cancel()
	s.mu.Lock()
	j := s.jobs[t.id]
	if j == nil || j["state"] != "waiting" {
		if j != nil && j["state"] == "cancel" && has(j, "resolution") {
			if err := s.engine.Remove(t.id); err != nil {
				log.Print(err)
			}
		}
		s.mu.Unlock()
		return
	}
	s.active[t.id] = cancel
	j["state"] = "running"
	j["msg"] = "正在准备生成"
	j["startedAt"] = time.Now().UnixMilli()
	if e := s.persist(j); e != nil {
		j["state"] = "error"
		j["msg"] = e.Error()
		delete(s.active, t.id)
		s.mu.Unlock()
		return
	}
	snapshot := clone(j)
	s.mu.Unlock()
	run := &execution{task: t, s: s, ctx: ctx}
	var persistErr error
	run.update = func(changes M) {
		s.mu.Lock()
		defer s.mu.Unlock()
		if j["state"] != "running" {
			return
		}
		maps.Copy(j, clone(changes))
		if has(changes, "resolution") || has(changes, "resolutionSourceHash") || has(changes, "thread") {
			if e := s.persist(j); e != nil {
				persistErr = e
				cancel()
			}
		}
	}
	data, e := run.generate(snapshot)
	if persistErr != nil {
		e = persistErr
	}
	var ext string
	var details M
	if e == nil && ctx.Err() == nil {
		data, ext, details, e = prepareResult(snapshot, data)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.active, t.id)
	if j["state"] == "cancel" {
		if has(j, "resolution") {
			if err := s.engine.Remove(t.id); err != nil {
				log.Print(err)
			}
		}
		return
	}
	if ctx.Err() != nil && e == nil {
		e = ctx.Err()
	}
	if e == nil {
		maps.Copy(j, details)
		j["saving"] = true
		var name string
		name, e = s.saveFile(j, data, ext)
		delete(j, "saving")
		if e == nil {
			j["image"] = name
			j["msg"] = "已保存原图"
			j["state"] = "done"
			if has(j, "resolution") {
				if err := s.engine.Finish(j, data); err != nil {
					obj(j["resolution"])["rawArchiveLinkIncomplete"] = true
					j["warning"] = "原片关联未完成：" + err.Error()
				}
			}
		}
	}
	if e != nil {
		j["state"] = "error"
		j["msg"] = e.Error()
		if s.ctx.Err() != nil {
			j["msg"] = "服务已重启"
		}
	}
	if t.api != nil && !yes(t.r["uiExact"]) {
		if err := t.api.record(s.dir, "generation", M{"ok": e == nil}); err != nil {
			log.Print("API 状态写入失败 ", err)
		}
	}
	claimed := run.usage(j)
	if err := s.persist(j); err != nil {
		return
	}
	if e == nil && has(j, "resolution") {
		if err := s.engine.Remove(t.id); err != nil {
			log.Print(err)
		}
	}
	for _, path := range claimed {
		if err := os.Remove(path); err != nil {
			log.Print(err)
		}
	}
	if e == nil {
		for _, path := range run.sources {
			if err := os.Remove(path); err != nil {
				log.Print(err)
			} else {
				_ = os.Remove(filepath.Dir(path))
			}
		}
	}
}
func (x *execution) usage(j M) []string {
	var claimed []string
	seen := map[string]bool{}
	var steps []M
	for _, key := range stringList(x.r["preparationIds"]) {
		if seen[key] || !revisionID.MatchString(key) {
			continue
		}
		seen[key] = true
		path := filepath.Join(x.s.dir, "preparations", key)
		b, e := os.ReadFile(path)
		if os.IsNotExist(e) {
			continue
		}
		var row M
		if e != nil || json.Unmarshal(b, &row) != nil || row == nil {
			j["warning"] = "准备步骤用量读取失败"
			continue
		}
		claimed = append(claimed, path)
		steps = append(steps, row)
	}
	if has(x.r, "_resumeID") {
		prior := arr(j["usageSteps"])
		if len(prior) == 0 {
			prior = arr(x.r["_resumeReports"])
		}
		for _, v := range prior {
			if row := obj(v); row != nil {
				steps = append(steps, row)
			}
		}
	}
	steps = append(steps, x.reports...)
	totals := map[string]int{}
	partial := false
	for _, row := range steps {
		usage := obj(row["usage"])
		row["tokens"] = nil
		if num(usage["input_tokens"]) < 0 || num(usage["output_tokens"]) < 0 {
			partial = true
			delete(row, "usage")
			continue
		}
		clean := M{}
		for _, key := range []string{"input_tokens", "output_tokens", "cached_input_tokens", "cache_write_input_tokens", "reasoning_output_tokens"} {
			if n := num(usage[key]); n >= 0 {
				clean[key] = n
				totals[key] += n
			}
		}
		row["usage"] = clean
		row["tokens"] = num(clean["input_tokens"]) + num(clean["output_tokens"])
	}
	j["usageSteps"] = steps
	if len(totals) > 0 {
		j["usage"] = totals
		j["usagePartial"] = partial
	}
	if x.api != nil {
		j["apiProvider"] = "compatible"
		if x.api.Base == official {
			j["apiProvider"] = "openai"
		}
	}
	return claimed
}
