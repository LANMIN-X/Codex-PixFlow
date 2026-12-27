package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/gif"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"imageflow/internal/desktop"
)

func must(err error) {
	if err != nil {
		panic(err)
	}
}
func assert(ok bool, format string, args ...any) {
	if !ok {
		panic(fmt.Errorf(format, args...))
	}
}
func read(path string) []byte { data, err := os.ReadFile(path); must(err); return data }
func decode(data []byte) object {
	var result object
	must(json.Unmarshal(data, &result))
	return result
}
func encode(input any) []byte { b, err := json.Marshal(input); must(err); return b }

func (h *host) request(method, path, mime string, data []byte, status int, origin string) []byte {
	req, err := http.NewRequest(method, h.origin+path, bytes.NewReader(data))
	must(err)
	if mime != "" {
		req.Header.Set("Content-Type", mime)
	}
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	client := http.Client{Timeout: 15 * time.Second, Transport: &http.Transport{Proxy: nil, DisableKeepAlives: true}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	resp, err := client.Do(req)
	must(err)
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 32<<20))
	must(err)
	assert(resp.StatusCode == status, "%s %s expected %d, got %d: %.160s", method, path, status, resp.StatusCode, body)
	return body
}
func (h *host) get(path string) []byte { return h.request("GET", path, "", nil, 200, "") }
func (h *host) send(path string, input object) []byte {
	return h.request("POST", path, "application/json", encode(input), 200, h.origin)
}
func (h *host) job(id, state string) object {
	for until := time.Now().Add(15 * time.Second); time.Now().Before(until); time.Sleep(50 * time.Millisecond) {
		doc := decode(h.get("/jobs/" + id))
		for _, value := range doc["items"].([]any) {
			item := value.(object)
			if item["id"] != id || item["state"] == "waiting" || item["state"] == "running" {
				continue
			}
			assert(item["state"] == state, "任务状态应为 %s，收到 %v，%v", state, item["state"], item["msg"])
			return item
		}
	}
	panic(errors.New("离线任务未按时结束"))
}
func (s sandbox) resources(h *host) {
	assert(bytes.Contains(h.get("/"), []byte("app.js")), "未收到画布页面")
	nodes := h.get("/bundled-nodes.js")
	assert(bytes.Contains(nodes, []byte("bundledNodes=")), "节点定义未加载")
	workflows := decode(h.get("/workflows"))
	assert(workflows["bundled"] == true, "未使用包内模板")
	file := filepath.Join(s.root, "resources-lock.json")
	if _, err := os.Stat(file); os.IsNotExist(err) {
		assert(filepath.Base(s.root) != "Resources", "成品缺少资源锁")
		return
	}
	lock := decode(read(file))
	hashes := lock["sha256"].(object)
	channel := lock["nodeChannel"].(string)
	version, module, err := desktop.Bundle(s.root, channel)
	must(err)
	assert(version == lock["nodeVersion"] && bytes.Contains(nodes, []byte(module)), "节点版本或包内模块不一致")
	name := "nodes-" + channel + ".json"
	pack := decode(read(filepath.Join(s.root, name)))
	assert(pack["source"] == "export default "+module && pack["channel"] == channel, "签名快照与内置节点不一致")
	check := func(key, name string) {
		data := read(filepath.Join(s.root, name))
		assert(fmt.Sprintf("%x", sha256.Sum256(data)) == hashes[key], "包内文件摘要错误 %s", name)
	}
	check(name, name)
	check("workflows-pixflow-general-2.json", "frontend/workflows.json")
	if runtime.GOOS == "windows" {
		assert(channel == "pixflow-windows-1", "Windows 节点频道错误")
		preview := lock["preview"] == true
		assert(lock["nodeUpdates"] == !preview && lock["applicationUpdates"] == !preview, "Windows 更新开关错误")
		key := "windows.pub"
		if preview {
			key = "preview.pub"
			assert(bytes.Contains(nodes, []byte("nodeUpdatesEnabled=false")), "预览版不应启用节点更新")
		}
		check(key, "native/update.pub")
	} else if runtime.GOOS == "darwin" {
		assert(channel == "pixflow-3", "Mac 节点频道错误")
	}
}
func (s sandbox) check() (err error) {
	defer func() {
		if failure := recover(); failure != nil {
			err = fmt.Errorf("离线验收失败，%v", failure)
		}
	}()
	var id, name string
	png := sample()
	func() {
		h, e := s.start()
		must(e)
		defer func() { must(h.close()) }()
		s.resources(h)
		h.request("POST", "/run", "application/json", []byte("{}"), 403, "https://example.invalid")
		h.request("POST", "/run", "application/json", []byte(`{"provider":"api"}`), 403, h.origin)
		status := decode(h.get("/status"))
		assert(status["ok"] == true, "离线 CLI 未连接")
		assert(decode(h.get("/account"))["email"] == "offline@example.invalid", "模拟账号不符")
		assert(bytes.Contains(h.get("/models"), []byte(fixtureModel)), "未收到模拟模型")
		assert(decode(h.get("/image-api/status"))["localGif"] == true, "本地 GIF 不可用")
		webp := h.request("POST", "/reference-image", "image/png", png, 200, h.origin)
		cfg, format, e := image.DecodeConfig(bytes.NewReader(webp))
		must(e)
		assert(format == "webp" && cfg.Width == 128 && cfg.Height == 96, "参考图转换异常")
		if _, err := os.Stat(filepath.Join(s.root, "resources-lock.json")); err == nil {
			assert(status["depthRebuild"] == true, "成品缺少深度组件")
			missingModel := object{"prompt": "修复纹理", "alpha": false, "rebuild": "depthImage", "targetRatio": []int{4, 3},
				"refs": []string{"data:image/png;base64," + base64.StdEncoding.EncodeToString(png)}}
			problem := decode(h.request("POST", "/run", "application/json", encode(missingModel), 400, h.origin))
			assert(problem["code"] == "depth-model-required", "缺少深度模型时未返回管理内置库引导，%v", problem)
			assert(bytes.Equal(bytes.TrimSpace(h.get("/jobs")), []byte("[]")), "模型缺失时不应创建任务")
		}
		h.send("/storage", object{"folder": s.folder})
		assert(decode(h.get("/storage"))["folder"] == s.folder, "中文路径未保留")
		h.request("POST", "/storage", "application/json", encode(object{"folder": filepath.Dir(s.data)}), 403, h.origin)
		public := h.send("/image-api/settings", object{"baseUrl": "", "key": fixtureKey, "model": "offline-image"})
		assert(!bytes.Contains(public, []byte(fixtureKey)), "HTTP 响应泄露密钥")
		revision := decode(public)["profiles"].(object)[""].(object)["revision"].(string)
		secret, e := desktop.RevealKey(revision)
		must(e)
		assert(secret == fixtureKey, "密钥读回失败")
		if runtime.GOOS == "windows" {
			assert(!bytes.Contains(read(filepath.Join(s.data, "images-api.json")), []byte(fixtureKey)), "DPAPI 文件包含明文")
		}
		request := object{"prompt": "静态几何图", "alpha": false, "refs": []string{}, "requestId": "8151d785-e15a-4f4c-b4d2-e5db17516950", "model": fixtureModel, "effort": "low"}
		for _, tc := range []struct{ mode, code string }{{"login", "codex-login-required"}, {"network", "codex-network"}} {
			must(os.Setenv("PIXF_TEST_PREFLIGHT", tc.mode))
			failure := decode(h.request("POST", "/run", "application/json", encode(request), 400, h.origin))
			must(os.Unsetenv("PIXF_TEST_PREFLIGHT"))
			assert(failure["code"] == tc.code, "连接失败提示错误 %v", failure)
			assert(bytes.Equal(bytes.TrimSpace(h.get("/jobs")), []byte("[]")), "未通过连接检查时不应入队")
		}
		id = decode(h.send("/run", request))["id"].(string)
		assert(decode(h.send("/run", request))["id"] == id, "任务重复提交")
		item := h.job(id, "done")
		name = item["image"].(string)
		assert(bytes.Equal(h.get("/"+name), png) && bytes.Equal(read(filepath.Join(s.folder, name)), png), "原图字节被修改")
		zipData := h.send("/archive", object{"prefix": "离线 测试", "ids": []string{id}})
		z, e := zip.NewReader(bytes.NewReader(zipData), int64(len(zipData)))
		must(e)
		assert(len(z.File) == 1 && z.File[0].Name == "离线 测试-001.png", "归档文件名异常")
		f, e := z.File[0].Open()
		must(e)
		b, e := io.ReadAll(f)
		must(f.Close())
		must(e)
		assert(bytes.Equal(b, png), "归档图像不一致")
		gifID := decode(h.send("/run", object{"prompt": "分帧图", "alpha": false, "refs": []string{}, "localGif": true, "gif": object{"frame_count": 4, "frame_duration_ms": 100}}))["id"].(string)
		gifName := h.job(gifID, "done")["image"].(string)
		anim, e := gif.DecodeAll(bytes.NewReader(h.get("/" + gifName)))
		must(e)
		assert(len(anim.Image) == 4 && anim.Delay[0] == 10, "GIF 帧或延时不正确")
		denied := decode(h.send("/run", object{"prompt": "fixture-request-refusal", "alpha": false, "refs": []string{}}))["id"].(string)
		assert(strings.Contains(h.job(denied, "error")["msg"].(string), "拒绝"), "未区分模拟拒绝")
		h.send("/resolution/preflight", object{"size": []int{1280, 768}, "tiles": 2})
	}()
	h, e := s.start()
	must(e)
	defer func() { must(h.close()) }()
	assert(h.job(id, "done")["image"] == name && bytes.Equal(h.get("/"+name), png), "重启后历史不一致")
	h.send("/delete", object{"id": id})
	if _, e := os.Stat(filepath.Join(s.folder, name)); !os.IsNotExist(e) {
		return errors.New("删除后原图仍存在")
	}
	must(os.WriteFile(filepath.Join(s.data, "images-api.json"), []byte("invalid"), 0600))
	h.request("GET", "/image-api/settings", "", nil, 400, "")
	fmt.Println("离线服务验收通过", runtime.GOOS, runtime.GOARCH, s.data)
	return nil
}
