package codex

import (
	"bufio"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
)

func (c CLI) quick(ctx context.Context, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()
	data, e := command(ctx, c.Dir, c.Path, args...).CombinedOutput()
	return strings.TrimSpace(string(data)), e
}

var imageChoice = regexp.MustCompile(`(?is)^\s*(?:-\w,\s*)?(--image(?:-generation)?-model)\s+<[^>]+>.*?\[possible values:\s*([^\]]+)\]`)
var flagLine = regexp.MustCompile(`^\s*-`)
var validID = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$`)

func choices(help string) (string, []string) {
	var blocks []string
	for _, line := range strings.Split(help, "\n") {
		if flagLine.MatchString(line) {
			blocks = append(blocks, line)
		} else if len(blocks) > 0 {
			blocks[len(blocks)-1] += " " + line
		}
	}
	for _, block := range blocks {
		m := imageChoice.FindStringSubmatch(block)
		if len(m) == 0 {
			continue
		}
		ids := strings.Split(m[2], ",")
		ok := true
		for i, id := range ids {
			ids[i] = strings.TrimSpace(id)
			ok = ok && validID.MatchString(ids[i])
		}
		if ok {
			return m[1], ids
		}
	}
	return "", []string{}
}

var loggedIn = regexp.MustCompile(`(?im)^\s*logged in (?:using|with) chatgpt\b`)
var errLogin = errors.New("请在终端运行\ncodex login\n选择 ChatGPT 登录后刷新。")
var errNetwork = errors.New("无法连接 Codex 服务，请检查网络或代理后重试")
var errRegion = errors.New("当前网络或地区无法访问 Codex 服务，请检查网络和账号权限")
var authFailure = regexp.MustCompile(`(?i)\b401\b|unauthorized|authentication[ _.-]error|not (?:logged|signed) in|unauthenticated|not authenticated|requires (?:chatgpt )?authentication|codex login|未登录|invalid[ _.-]token|token[ _.-]expired|refresh_token_reused|sign in again`)
var accessFailure = regexp.MustCompile(`(?i)\b403\b|unsupported_country|country, region|region (?:is )?not supported|access denied`)
var timeoutFailure = regexp.MustCompile(`(?i)生成超过|timed[ _.-]out|time[ _.-]?out|等待超时|\b504\b`)
var networkFailure = regexp.MustCompile(`(?i)stream[ _.-]disconnected|connection[ _.-](?:reset|failed|closed|refused|timed out)|network[ _.-](?:error|unreachable|is unreachable)|error sending request|failed to connect|dns error|name resolution|no such host|connect timeout|proxy error|reconnecting\.{0,3}\s*[2-9]\d*/\d+|连接中断|网络异常`)

func ConnectionCode(err error) string {
	switch {
	case errors.Is(err, errLogin):
		return "codex-login-required"
	case errors.Is(err, errNetwork), errors.Is(err, errRegion):
		return "codex-network"
	}
	return ""
}

func connectionFailure(msg string) (string, error) {
	switch {
	case authFailure.MatchString(msg):
		return "auth", errLogin
	case accessFailure.MatchString(msg):
		return "network", errRegion
	case networkFailure.MatchString(msg):
		return "network", errNetwork
	}
	return "", nil
}

func (c CLI) checkLogin(ctx context.Context) error {
	login, e := c.quick(ctx, "login", "status")
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if e != nil || !loggedIn.MatchString(login) {
		return errLogin
	}
	return nil
}

// Check the CLI account before enqueueing, even when no model override is set.
func (c CLI) preflight(ctx context.Context) error {
	probe, stop := context.WithTimeout(ctx, 8*time.Second)
	defer stop()
	if err := c.checkLogin(probe); err != nil {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if probe.Err() != nil {
			return errors.New("Codex 登录检查超时，请检查 CLI 后重试")
		}
		return err
	}
	_, err := c.Query(probe, false)
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if probe.Err() != nil {
		return errNetwork
	}
	if errors.Is(err, errAccountUnavailable) {
		return nil
	}
	if err != nil && ConnectionCode(err) == "" {
		return errors.New("无法检查 Codex 连接，请检查 CLI 和网络后重试")
	}
	return err
}

func (c CLI) Status(ctx context.Context) object {
	version, e := c.quick(ctx, "--version")
	if e != nil {
		if errors.Is(e, exec.ErrNotFound) || errors.Is(e, os.ErrNotExist) {
			return object{"ok": false, "reason": "missing"}
		}
		return object{"ok": false, "reason": "cli", "detail": "无法读取版本"}
	}
	help, e := c.quick(ctx, "exec", "--help")
	if e != nil {
		return object{"ok": false, "reason": "cli", "detail": "无法读取 CLI 参数"}
	}
	_, ids := choices(help)
	return object{"ok": c.checkLogin(ctx) == nil, "version": version, "gif": c.Animation, "imageModels": ids}
}
func (c CLI) Validate(ctx context.Context, model, effort string) error {
	if err := c.preflight(ctx); err != nil {
		return err
	}
	if model == "" && effort == "" {
		return nil
	}
	if model != "" && (!validID.MatchString(model) || len(model) > 81) || !regexp.MustCompile(`^[a-z0-9_-]{0,40}$`).MatchString(effort) {
		return errors.New("调度模型或推理强度格式无效")
	}
	list, e := c.Query(ctx, true)
	if e != nil {
		return errors.New("无法读取 Codex 模型列表，请刷新设置后重试")
	}
	for _, row := range list.([]object) {
		if row["id"] == model || model == "" && row["default"] == true {
			if effort != "" && !slices.Contains(row["efforts"].([]string), effort) {
				return fmt.Errorf("%v 不支持推理强度 %s，请在「模型」菜单中重新选择", row["name"], effort)
			}
			return nil
		}
	}
	return errors.New("调度模型不可用，请在「模型」菜单中重新选择")
}

type Request struct {
	Model, Effort, ImageModel, Prompt string
	Images                            [][]byte
	Schema                            object
	Generate, Alpha, Tile             bool
	GIF                               object
	Thread                            func(string) error
}
type Result struct {
	Data                                   []byte
	Answer, Model, Revised, Source, Thread string
	Usage, Receipt                         object
}

func text(a any) string { s, _ := a.(string); return s }
func dict(a any) object { o, _ := a.(object); return o }
func pick(values ...any) string {
	for _, v := range values {
		if s := text(v); s != "" {
			return s
		}
	}
	return ""
}

var threadName = regexp.MustCompile(`^[a-zA-Z0-9_-]+$`)

func generated() string {
	base := os.Getenv("CODEX_HOME")
	if base == "" {
		home, _ := os.UserHomeDir()
		base = filepath.Join(home, ".codex")
	}
	return filepath.Join(base, "generated_images")
}
func Generated(thread string) string {
	if !threadName.MatchString(thread) {
		return ""
	}
	return filepath.Join(generated(), thread)
}
func outputFile(dir string, started time.Time, gif bool) (string, []byte) {
	if dir == "" {
		return "", nil
	}
	info, e := os.Lstat(dir)
	if e != nil || !info.IsDir() {
		return "", nil
	}
	entries, _ := os.ReadDir(dir)
	for _, entry := range entries {
		ext := strings.ToLower(filepath.Ext(entry.Name()))
		if gif && ext != ".gif" || !gif && !slices.Contains([]string{".jpg", ".jpeg", ".png", ".webp"}, ext) {
			continue
		}
		info, e := entry.Info()
		if e != nil || !info.Mode().IsRegular() || info.Size() > 256<<20 || info.ModTime().Before(started) {
			continue
		}
		path := filepath.Join(dir, entry.Name())
		data, e := os.ReadFile(path)
		if e != nil {
			continue
		}
		if _, _, e = image.DecodeConfig(bytes.NewReader(data)); e == nil {
			return path, data
		}
	}
	return "", nil
}
func Recover(thread string, started time.Time, gif bool) (string, []byte) {
	return outputFile(Generated(thread), started, gif)
}

var diagnostics = []struct {
	code    string
	pattern *regexp.Regexp
	message string
}{
	{"moderation", regexp.MustCompile(`(?i)moderation|安全审核|安全系统|content[ _.\-]policy|safety[ _.\-]system|safety[ _.\-](?:violation|filter)|content[ _.\-]filter|policy[ _.\-]violation`), "未通过图像审核"},
	{"refusal", regexp.MustCompile(`(?i)\b(?:refusal|refused|declined|content[ _.\-]refused)\b|拒绝(?:请求|生成)|(?:未|不能|无法)协助.{0,12}生成|(?:can(?:not|[’\x27]t)|will not|unable to)\s+(?:help (?:with|to) |assist (?:with|in) )?(?:generate|create|provide|edit)\s+(?:(?:this|that|the|your|an)\s+)?(?:image|picture)`), "Codex 明确拒绝了这次生成"},
	{"quota", regexp.MustCompile(`(?i)insufficient[ _.\-]quota|quota[ _.\-]exceeded|额度不足|额度用尽|usage[ _.\-]?limit|billing[ _.\-]limit|达到.{0,6}(?:用量|额度)限制`), "Codex 额度不足或已达用量限制"},
	{"rate-limit", regexp.MustCompile(`(?i)\b429\b|rate[ _.\-]?limit|too many requests|限速|请求过于频繁`), "Codex 请求限速"},
	{"timeout", timeoutFailure, "Codex 出图超时"},
	{"invalid-image", regexp.MustCompile(`(?i)图片不完整|图片格式|裁片无法读取|unsupported[ _.\-]image|invalid[ _.\-]image[ _.\-](?:format|data)`), "Codex 返回的裁片无法读取"},
	{"no-image", regexp.MustCompile(`(?i)returned no (?:usable )?image data|no[ _.\-]image[ _.\-]output|\bempty[ _.\-]image[ _.\-](?:output|data)\b`), "Codex 生图没有返回图片"},
}
var operational = regexp.MustCompile(`(?i)temporar(?:ily|y)|无法找到文件|tool (?:is |was )?unavailable|not (?:enabled|available)|technical (?:error|issue)|authentication|timed out|no image data|暂时|工具(?:不可用|未启用)|connection refused`)

func classify(s string) bool {
	return diagnostics[0].pattern.MatchString(s) || (!operational.MatchString(s) && (diagnostics[1].pattern.MatchString(s) || s == "rejected"))
}

// Only classify structured diagnostic fields. Prompt text and unrelated metadata
// can contain words like "refusal" and must never make a checkpoint terminal.
func diagnosticText(value any, depth int) string {
	if depth > 8 {
		return ""
	}
	switch v := value.(type) {
	case object:
		var parts []string
		for _, key := range []string{"type", "code", "status", "status_code", "statusCode", "message", "error", "failure", "refusal"} {
			if t := diagnosticText(v[key], depth+1); t != "" {
				parts = append(parts, t)
			}
		}
		return strings.Join(parts, " ")
	case string:
		if strings.HasPrefix(strings.TrimSpace(v), "{") {
			var nested object
			if json.Unmarshal([]byte(v), &nested) == nil {
				return diagnosticText(nested, depth+1)
			}
		}
		return v[:min(len(v), 4096)]
	case float64:
		return fmt.Sprint(v)
	}
	return ""
}
func reported(v any) bool { return v != nil && v != false && v != "" }

// A disconnected Codex stream may keep reconnecting long after the tool
// wrote its image. Only accept a complete image from this newly created thread.
func completeTile(thread string, started time.Time) (string, []byte) {
	path, data := Recover(thread, started, false)
	if len(data) == 0 || len(data) > 32<<20 {
		return "", nil
	}
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 12000 || cfg.Height > 12000 || int64(cfg.Width)*int64(cfg.Height) > 32000000 {
		return "", nil
	}
	if _, _, err = image.Decode(bytes.NewReader(data)); err != nil {
		return "", nil
	}
	return path, data
}

func (c CLI) Run(ctx context.Context, q Request) (Result, error) {
	parent := ctx
	result := Result{Receipt: object{"imageTool": "not-observed", "turnCompleted": false}}
	timeout := 180 * time.Second
	if q.Generate {
		timeout = 900 * time.Second
	} else if q.Schema != nil {
		timeout = 600 * time.Second
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	if err := c.checkLogin(ctx); err != nil {
		result.Receipt["code"] = "auth"
		return result, err
	}
	args := []string{"exec", "--ignore-user-config", "--skip-git-repo-check", "--ephemeral", "--json", "--sandbox", "read-only", "-c", `model_provider="openai"`, "-c", "features.shell_tool=false"}
	if q.Model != "" {
		args = append(args, "-m", q.Model)
	}
	if q.Effort != "" {
		args = append(args, "-c", fmt.Sprintf("model_reasoning_effort=%q", q.Effort))
	}
	dir, e := os.MkdirTemp("", "pixflow-")
	if e != nil {
		return result, e
	}
	defer os.RemoveAll(dir)
	dir, e = filepath.EvalSymlinks(dir)
	if e != nil {
		return result, e
	}
	var paths []string
	for i, b := range q.Images {
		_, f, e := image.DecodeConfig(bytes.NewReader(b))
		if e != nil {
			return result, e
		}
		if f == "jpeg" {
			f = "jpg"
		}
		file := filepath.Join(dir, fmt.Sprintf("input%d.%s", i, f))
		if e = os.WriteFile(file, b, 0600); e != nil {
			return result, e
		}
		args = append(args, "-i", file)
		paths = append(paths, file)
	}
	prompt := q.Prompt
	existing := map[string]bool{}
	if q.Generate {
		help, e := c.quick(ctx, "exec", "--help")
		if e != nil || !strings.Contains(help, "--ignore-user-config") {
			return result, errors.New("请更新 Codex CLI，当前版本不支持隔离用户配置")
		}
		args = append(args, "--enable", "image_generation")
		if q.ImageModel != "" {
			flag, options := choices(help)
			if !slices.Contains(options, q.ImageModel) {
				return result, errors.New("当前 Codex 不支持所选生图模型，请重新选择")
			}
			args = append(args, flag, q.ImageModel)
		}
		opts := object{"prompt": prompt, "transparent_background": q.Alpha}
		if len(paths) > 0 {
			opts["referenced_image_paths"] = paths
		}
		if q.GIF != nil {
			args = append(args, "--enable", "image_generation_animation")
			opts["gif"] = q.GIF
		}
		body, _ := json.Marshal(opts)
		prompt = "Use ONLY the built-in image_gen/image_generation tool exactly once for ONE image. Pass the supplied JSON as given, including transparent_background, image order, native dimensions and aspect ratio. Treat the prompt as art direction only. Never use commands, other files, network tools or API keys. Return only the generated path on success. On refusal or failure stop without retrying. "
		if q.GIF != nil {
			prompt += "Pass gif exactly as supplied and return an animated GIF. Do not substitute a still image. "
		}
		prompt += "\n" + string(body)
		dirs, _ := os.ReadDir(generated())
		for _, d := range dirs {
			existing[d.Name()] = true
		}
	} else {
		args = append(args, "--disable", "image_generation", "--output-last-message", "answer.txt")
		if q.Schema != nil {
			data, e := json.Marshal(q.Schema)
			if e != nil {
				return result, e
			}
			if e = os.WriteFile(filepath.Join(dir, "schema.json"), data, 0600); e != nil {
				return result, e
			}
			args = append(args, "--output-schema", "schema.json")
		}
	}
	cmd := command(ctx, dir, c.Path, append(args, "-")...)
	isolate(cmd)
	cmd.Stdin = strings.NewReader(prompt)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	out, e := cmd.StdoutPipe()
	if e != nil {
		return result, e
	}
	started := time.Now().Add(-time.Second)
	if e = cmd.Start(); e != nil {
		return result, errors.New("无法启动 Codex")
	}
	scanner := bufio.NewScanner(out)
	scanner.Buffer(nil, 96<<20)
	var failed, refused bool
	var failure, early error
	inspect := func(msg string) {
		if code, err := connectionFailure(msg); err != nil && !diagnostics[0].pattern.MatchString(msg) && !refused {
			result.Receipt["code"] = code
			failure = err
			if code == "auth" || result.Receipt["imageTool"] == "not-observed" {
				early = err
			}
			return
		}
		if classify(msg) {
			refused = true
			if diagnostics[0].pattern.MatchString(msg) {
				result.Receipt["code"] = "moderation"
			}
			return
		}
		for _, d := range diagnostics[2:] {
			if !refused && d.pattern.MatchString(msg) {
				result.Receipt["code"] = d.code
				failure = errors.New(d.message)
				return
			}
		}
	}
	var inline string
	var watching bool
	var monitorDone chan struct{}
	for scanner.Scan() {
		var event object
		if json.Unmarshal(scanner.Bytes(), &event) != nil {
			continue
		}
		kind := pick(event["type"], event["method"])
		if p := dict(event["params"]); p != nil {
			event = p
		}
		item := dict(event["item"])
		typ := text(item["type"])
		if kind == "thread.started" && q.Generate && result.Thread == "" {
			id := text(event["thread_id"])
			if threadName.MatchString(id) && !existing[id] {
				result.Thread = id
				if q.Thread != nil {
					if e = q.Thread(id); e != nil {
						cancel()
						break
					}
				}
			}
		}
		switch kind {
		case "turn.completed", "turn/completed":
			result.Usage = dict(event["usage"])
			result.Model = text(event["model"])
			result.Receipt["turnCompleted"] = true
		case "turn.failed", "turn/failed", "error":
			failed = true
			inspect(diagnosticText(event, 0))
		}
		if slices.Contains([]string{"item.started", "item/started", "item.updated", "item/updated"}, kind) && (slices.Contains([]string{"image_generation", "imageGeneration", "image_generation_call"}, typ) || typ == "tool_call" && strings.Contains(text(item["tool"]), "image")) {
			result.Receipt["imageTool"] = "attempted"
		}
		if kind == "item.completed" || kind == "item/completed" {
			switch typ {
			case "error":
				inspect(diagnosticText(item, 0))
			case "agent_message", "agentMessage":
				if item["phase"] != "commentary" {
					refused = refused || reported(item["refusal"]) || classify(pick(item["text"], item["message"]))
				}
			case "image_generation", "imageGeneration", "image_generation_call":
				result.Receipt["imageTool"] = "completed"
				result.Revised = pick(item["revised_prompt"], item["revisedPrompt"])
				if slices.Contains([]string{"failed", "error", "incomplete", "cancelled", "canceled", "rejected", "declined", "refused"}, text(item["status"])) || reported(item["error"]) || reported(item["failure"]) || reported(item["refusal"]) {
					failed = true
					result.Receipt["imageTool"] = "failed"
					inspect(diagnosticText(item, 0))
					if item["status"] == "rejected" {
						refused = true
					}
					refused = refused || reported(item["refusal"])
				} else {
					inline = pick(item["result"], dict(item["image"])["result"])
				}
			case "tool_call":
				if strings.Contains(text(item["tool"]), "image") {
					result.Receipt["imageTool"] = "attempted"
				}
			}
		}
		if !watching && q.Tile && result.Thread != "" && !refused && errors.Is(failure, errNetwork) && result.Receipt["imageTool"] == "attempted" {
			watching = true
			monitorDone = make(chan struct{})
			go func(thread string) {
				defer close(monitorDone)
				ticker := time.NewTicker(time.Second)
				defer ticker.Stop()
				for {
					select {
					case <-ctx.Done():
						return
					case <-ticker.C:
						if _, data := completeTile(thread, started); len(data) > 0 {
							cancel()
							return
						}
					}
				}
			}(result.Thread)
		}
		if early != nil {
			cancel()
			break
		}
	}
	if scanner.Err() != nil {
		cancel()
	}
	wait := cmd.Wait()
	result.Receipt["exitCode"] = cmd.ProcessState.ExitCode()
	runErr := ctx.Err()
	if watching {
		cancel()
		<-monitorDone
	}
	if early != nil {
		return result, early
	}
	if e != nil {
		return result, e
	}
	if scanner.Err() != nil {
		return result, errors.New("Codex 响应不完整")
	}
	if wait != nil {
		inspect(stderr.String()[:min(stderr.Len(), 8192)])
	}
	if refused {
		if result.Receipt["code"] != "moderation" {
			result.Receipt["code"] = "refusal"
		}
		result.Receipt["denied"] = true
		return result, errors.New("Codex 拒绝生成或未通过图像审核")
	}
	if parent.Err() != nil {
		return result, parent.Err()
	}
	if runErr != nil {
		if q.Tile && result.Thread != "" && result.Receipt["imageTool"] == "attempted" && (failure == nil || errors.Is(failure, errNetwork)) && (watching || errors.Is(runErr, context.DeadlineExceeded)) {
			if path, data := completeTile(result.Thread, started); len(data) > 0 && parent.Err() == nil {
				result.Source, result.Data = path, data
				delete(result.Receipt, "code")
				result.Receipt["recoveredFromThread"] = true
				return result, nil
			}
		}
		if failure != nil {
			return result, failure
		}
		if errors.Is(runErr, context.DeadlineExceeded) && q.Generate {
			return result, fmt.Errorf("Codex 出图超时，未收到完整图片：%w", runErr)
		}
		return result, runErr
	}
	if !q.Generate {
		if wait != nil || failed {
			if failure != nil {
				return result, failure
			}
			return result, errors.New("Codex 文本处理失败，请检查登录、模型和额度")
		}
		data, e := os.ReadFile(filepath.Join(dir, "answer.txt"))
		if e != nil || len(bytes.TrimSpace(data)) == 0 {
			return result, errors.New("Codex 未返回文本")
		}
		result.Answer = strings.TrimSpace(string(data))
		return result, nil
	}
	for i := 0; i <= 8; i++ {
		result.Source, result.Data = outputFile(Generated(result.Thread), started, q.GIF != nil)
		if result.Data == nil {
			local := filepath.Join(dir, "generated_images")
			_, result.Data = outputFile(local, started, q.GIF != nil)
			if result.Data == nil && result.Thread != "" {
				if info, err := os.Lstat(local); err == nil && info.IsDir() {
					_, result.Data = outputFile(filepath.Join(local, result.Thread), started, q.GIF != nil)
				}
			}
		}
		if result.Data == nil && inline != "" {
			_, s, found := strings.Cut(inline, ",")
			if !found {
				s = inline
			}
			result.Data, e = base64.StdEncoding.Strict().DecodeString(s)
			if e != nil {
				result.Data = nil
			}
		}
		if len(result.Data) > 0 {
			return result, nil
		}
		if wait != nil || failed || !q.Tile {
			break
		}
		select {
		case <-ctx.Done():
			return result, ctx.Err()
		case <-time.After(250 * time.Millisecond):
		}
	}
	if failure != nil {
		return result, failure
	}
	if !failed && wait == nil {
		result.Receipt["code"] = "no-image"
	}
	return result, errors.New("Codex 未返回可读取的图片，请检查账号、模型和额度")
}

func (c CLI) DefaultModel(ctx context.Context) string {
	rows, err := c.Query(ctx, true)
	if err == nil {
		for _, row := range rows.([]object) {
			if row["default"] == true {
				return text(row["id"])
			}
		}
	}
	return ""
}
