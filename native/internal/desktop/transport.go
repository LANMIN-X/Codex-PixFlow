package desktop

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"io"
	"mime/multipart"
	"net"
	"net/http"
	"net/textproto"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
)

const apiLimit = 64 << 20

func noRedirect(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
func (p profile) request(ctx context.Context, path string, body io.Reader, typ string) (M, error) {
	method, timeout := "GET", 12*time.Second
	if body != nil {
		method = "POST"
		timeout = 170 * time.Second
	}
	r, e := http.NewRequestWithContext(ctx, method, p.Base+path, body)
	if e != nil {
		return nil, problem("API 地址无效")
	}
	r.Header.Set("Authorization", "Bearer "+p.Key)
	r.Header.Set("Accept", "application/json")
	if body != nil {
		r.Header.Set("Content-Type", fallback(typ, "application/json"))
	}
	client := http.Client{Timeout: timeout, CheckRedirect: noRedirect}
	resp, e := client.Do(r)
	if e != nil {
		return nil, problem("无法连接 API 服务或响应超时，请检查地址和网络")
	}
	defer resp.Body.Close()
	if code := resp.StatusCode; code < 200 || code >= 300 {
		msg := map[int]string{400: "请求参数或图片不被服务接受，请检查模型、尺寸及编辑接口", 401: "API Key 无效，请检查密钥及 Base URL", 402: "服务余额不足或需要开通 API 付费", 403: "账号没有权限使用该接口或模型", 404: "找不到接口或模型，请检查 Base URL 和模型名称", 413: "图片或请求太大，请缩小后重试", 429: "请求达到限速或额度上限，请检查服务端余额和限额"}[code]
		if code >= 300 && code < 400 {
			msg = "服务要求重定向，请直接填写最终 Base URL"
		} else if code >= 500 {
			msg = "服务暂时不可用"
		}
		return nil, fmt.Errorf("API 返回 %d：%s", code, fallback(msg, "服务拒绝了请求"))
	}
	b, e := io.ReadAll(io.LimitReader(resp.Body, apiLimit+1))
	if e != nil || len(b) > apiLimit {
		return nil, problem("API 响应不完整或超过本机大小限制")
	}
	var result M
	if json.Unmarshal(b, &result) != nil || result == nil {
		return nil, problem("API 没有返回兼容的 JSON")
	}
	if result["error"] != nil {
		return nil, problem("API 返回错误，请检查服务配置和所选模型")
	}
	return result, nil
}
func (p profile) check(ctx context.Context) (M, error) {
	out, e := p.request(ctx, "/models", nil, "")
	if e != nil {
		return nil, e
	}
	if arr(out["data"]) == nil {
		return nil, problem("服务的 /models 响应不兼容")
	}
	models := []string{}
	for _, row := range arr(out["data"]) {
		if id := str(obj(row)["id"]); modelID.MatchString(id) {
			models = append(models, id)
		}
	}
	slices.Sort(models)
	models = slices.Compact(models)
	models = models[:min(len(models), 500)]
	return M{"ok": true, "listed": slices.Contains(models, p.Model), "models": models}, nil
}
func (p profile) text(ctx context.Context, instruction string, refs [][]byte, schema M, stage string) (string, M, error) {
	if p.TextModel == "" {
		return "", nil, problem("请选择支持文本处理的调度模型")
	}
	fields := M{"model": p.TextModel}
	if key := map[string]string{"内容检查": "review", "精准文字布局规划": "ui-flat", "UI 布局规划": "ui", "滤镜、明亮度与文字识别": "ocr", "反推提示词": "describe", "风格提取": "style", "提示词优化": "polish", "提示词翻译": "translate", "PSD 分析": "psd"}[stage]; key != "" {
		stage = key
	}
	name := regexp.MustCompile(`[^A-Za-z0-9_-]`).ReplaceAllString(stage, "_")
	format := M{"name": fallback(name, "workflow"), "schema": schema, "strict": true}
	officialAPI := p.Base == official
	path := "/chat/completions"
	if officialAPI {
		path = "/responses"
		content := []M{{"type": "input_text", "text": instruction}}
		for _, ref := range refs {
			content = append(content, M{"type": "input_image", "image_url": dataURL(ref), "detail": "auto"})
		}
		fields["input"] = []M{{"role": "user", "content": content}}
		fields["store"] = false
		if p.Effort != "" {
			fields["reasoning"] = M{"effort": p.Effort}
		}
		if schema != nil {
			format["type"] = "json_schema"
			fields["text"] = M{"format": format}
		}
	} else {
		msg := M{"role": "user", "content": instruction}
		if len(refs) > 0 {
			content := []M{{"type": "text", "text": instruction}}
			for _, ref := range refs {
				content = append(content, M{"type": "image_url", "image_url": M{"url": dataURL(ref)}})
			}
			msg["content"] = content
		}
		fields["messages"] = []M{msg}
		if p.Effort != "" {
			fields["reasoning_effort"] = p.Effort
		}
		if schema != nil {
			fields["response_format"] = M{"type": "json_schema", "json_schema": format}
		}
	}
	out, e := p.request(ctx, path, strings.NewReader(js(fields)), "")
	if e != nil {
		return "", nil, e
	}
	answer := ""
	usage := obj(out["usage"])
	if officialAPI {
		for _, v := range arr(out["output"]) {
			if obj(v)["type"] == "message" {
				for _, part := range arr(obj(v)["content"]) {
					if obj(part)["type"] == "output_text" {
						answer += str(obj(part)["text"])
					}
				}
			}
		}
		answer = fallback(answer, str(out["output_text"]))
		if usage != nil {
			usage["cached_input_tokens"] = obj(usage["input_tokens_details"])["cached_tokens"]
		}
	} else if choices := arr(out["choices"]); len(choices) > 0 {
		content := obj(obj(choices[0])["message"])["content"]
		answer = str(content)
		for _, part := range arr(content) {
			answer += str(obj(part)["text"])
		}
		usage = M{"input_tokens": usage["prompt_tokens"], "output_tokens": usage["completion_tokens"], "cached_input_tokens": obj(usage["prompt_tokens_details"])["cached_tokens"]}
	}
	if strings.TrimSpace(answer) == "" {
		return "", nil, problem("API 未返回文本，请检查调度模型是否支持此任务")
	}
	return strings.TrimSpace(answer), usage, nil
}
func fetchImage(ctx context.Context, link string) ([]byte, error) {
	bad := problem("服务返回的图片链接无法下载，请改用 Base64 返回")
	u, e := url.Parse(link)
	if e != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || !in(u.Port(), "", "443") {
		return nil, bad
	}
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	ips, e := net.DefaultResolver.LookupIPAddr(ctx, u.Hostname())
	if e != nil || len(ips) == 0 {
		return nil, bad
	}
	for _, ip := range ips {
		if !ip.IP.IsGlobalUnicast() || ip.IP.IsPrivate() || ip.Zone != "" {
			return nil, bad
		}
		for _, cidr := range []string{"100.64.0.0/10", "198.18.0.0/15", "192.0.0.0/24", "192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4", "2001:db8::/32", "64:ff9b::/96", "2002::/16"} {
			_, block, _ := net.ParseCIDR(cidr)
			if block.Contains(ip.IP) {
				return nil, bad
			}
		}
	}
	client := http.Client{CheckRedirect: noRedirect, Transport: &http.Transport{DisableKeepAlives: true, DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "tcp", net.JoinHostPort(ips[0].IP.String(), "443"))
	}}}
	req, e := http.NewRequestWithContext(ctx, "GET", link, nil)
	if e != nil {
		return nil, bad
	}
	res, e := client.Do(req)
	if e != nil {
		return nil, bad
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, bad
	}
	b, e := io.ReadAll(io.LimitReader(res.Body, apiLimit+1))
	if e != nil || len(b) > apiLimit {
		return nil, bad
	}
	return b, nil
}
func apiSize(r M, officialAPI bool) (string, error) {
	valid := func(w, h int) bool {
		return w%16 == 0 && h%16 == 0 && min(w, h) > 0 && max(w, h) <= 3840 && max(w, h) <= min(w, h)*3 && w*h >= 655360 && w*h <= 8294400
	}
	if w, h := pair(r["outputSize"]); w > 0 {
		if officialAPI && !valid(w, h) {
			return "", problem("API 原生尺寸须为 16 的倍数、最长边不超过 3840，且符合模型像素与比例限制")
		}
		return fmt.Sprintf("%dx%d", w, h), nil
	}
	x, y := pair(r["targetRatio"])
	if x <= 0 || y <= 0 {
		return "auto", nil
	}
	if !officialAPI {
		if x == y {
			return "1024x1024", nil
		}
		if x > y {
			return "1536x1024", nil
		}
		return "1024x1536", nil
	}
	for _, side := range []int{1536, 2048, 3072} {
		w, h := side, side
		if x >= y {
			h = (side*y + 8*x) / (16 * x) * 16
		} else {
			w = (side*x + 8*y) / (16 * y) * 16
		}
		if valid(w, h) {
			return fmt.Sprintf("%dx%d", w, h), nil
		}
	}
	return "", problem("官方 Images API 目前不支持超过 3:1 的画面比例")
}
func (p profile) generate(ctx context.Context, r M, prompt string, refs [][]byte) ([]byte, M, error) {
	direct := p.Base == official
	size, e := apiSize(r, direct)
	if e != nil {
		return nil, nil, e
	}
	fields := M{"model": p.Model, "prompt": prompt, "n": 1}
	if direct || size != "auto" {
		fields["size"] = size
	}
	if direct || p.Quality != "auto" {
		fields["quality"] = p.Quality
	}
	if direct || yes(r["alpha"]) {
		fields["output_format"] = "png"
		fields["background"] = "opaque"
		if yes(r["alpha"]) {
			fields["background"] = "transparent"
		}
	}
	var result M
	if len(refs) == 0 {
		result, e = p.request(ctx, "/images/generations", strings.NewReader(js(fields)), "")
	} else {
		var buf bytes.Buffer
		writer := multipart.NewWriter(&buf)
		for k, v := range fields {
			if err := writer.WriteField(k, fmt.Sprint(v)); err != nil {
				return nil, nil, err
			}
		}
		key := "image"
		if len(refs) > 1 {
			key = "image[]"
		}
		for i, b := range refs {
			_, f, err := image.DecodeConfig(bytes.NewReader(b))
			if err != nil {
				return nil, nil, err
			}
			ext := f
			if f == "jpeg" {
				ext = "jpg"
			}
			part, err := writer.CreatePart(textproto.MIMEHeader{"Content-Disposition": {fmt.Sprintf(`form-data; name="%s"; filename="ref-%d.%s"`, key, i, ext)}, "Content-Type": {"image/" + f}})
			if err != nil {
				return nil, nil, err
			}
			if _, err = part.Write(b); err != nil {
				return nil, nil, err
			}
		}
		if e = writer.Close(); e != nil {
			return nil, nil, e
		}
		result, e = p.request(ctx, "/images/edits", &buf, writer.FormDataContentType())
	}
	if e != nil {
		return nil, nil, e
	}
	items := arr(result["data"])
	if len(items) == 0 {
		return nil, nil, problem("API 响应没有可用的图片")
	}
	item := obj(items[0])
	var data []byte
	if encoded := str(item["b64_json"]); encoded != "" {
		data, e = base64.StdEncoding.Strict().DecodeString(encoded)
	} else {
		data, e = fetchImage(ctx, str(item["url"]))
	}
	return data, obj(result["usage"]), e
}
