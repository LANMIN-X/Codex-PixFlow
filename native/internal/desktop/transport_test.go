package desktop

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const testAPIKey = "fixture-saved-secret"

func apiPNG(t *testing.T, w, h int, shade uint8) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	img.SetNRGBA(0, 0, color.NRGBA{R: shade, G: 24, B: 60, A: 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestAPIProfileIsolation(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("FLOW_DATA", dir)
	save := func(fields M) string {
		t.Helper()
		result, e := saveSettings(dir, fields)
		if e != nil {
			t.Fatal(e)
		}
		if strings.Contains(js(result), testAPIKey) || strings.Contains(js(result), "fixture-official-secret") {
			t.Fatal("key exposed in settings")
		}
		return str(obj(obj(result["profiles"])[str(result["baseUrl"])])["revision"])
	}
	officialID := save(M{"key": "fixture-official-secret", "baseUrl": "", "model": "official-image"})
	base := "https://proxy.example/v1"
	other := M{"baseUrl": "https://PROXY.example:443/", "model": "my-image-model"}
	otherID := save(merge(other, M{"key": testAPIKey}))
	if _, e := resolve(dir, officialID); e == nil {
		t.Fatal("stale revision accepted")
	}
	if _, e := RevealKey(officialID); e == nil {
		t.Fatal("inactive key revealed")
	}
	p, e := resolve(dir, otherID)
	if e != nil || p.Base != base || p.Key != testAPIKey {
		t.Fatal("wrong active profile", e)
	}
	if e = p.record(dir, "connection", M{"ok": true, "listed": true, "models": []string{p.Model}}); e != nil {
		t.Fatal(e)
	}
	if save(other) != otherID {
		t.Fatal("unchanged profile lost its revision")
	}
	s, e := readSettings(dir)
	if e != nil || !yes(s.Profiles[base].Health["connection"]["listed"]) {
		t.Fatal(e)
	}
	changed := save(merge(other, M{"model": "other-model"}))
	if changed == otherID {
		t.Fatal("revision did not change")
	}
	if e = p.record(dir, "generation", M{"ok": true}); e != nil {
		t.Fatal(e)
	}
	s, e = readSettings(dir)
	if e != nil || s.Profiles[base].Health["generation"] != nil || yes(s.Profiles[base].Health["connection"]["listed"]) {
		t.Fatal("old completion changed new profile", e)
	}
	id := save(M{"baseUrl": official, "model": "official-image"})
	if key, e := RevealKey(id); e != nil || key != "fixture-official-secret" {
		t.Fatal("lost official key", e)
	}
	id = save(M{"baseUrl": "", "model": "official-image", "clearKey": true})
	if _, e := resolve(dir, id); e == nil {
		t.Fatal("cleared key still usable")
	}
	path := filepath.Join(dir, "images-api.json")
	if runtime.GOOS == "windows" {
		raw, e := os.ReadFile(path)
		if e != nil || bytes.Contains(raw, []byte(testAPIKey)) {
			t.Fatal("expected DPAPI protection", e)
		}
	} else if info, e := os.Stat(path); e != nil || info.Mode().Perm() != 0600 {
		t.Fatal("expected private settings", e)
	}
	for _, bad := range []M{{"baseUrl": "https://user@proxy.example"}, {"model": "bad model"}, {"key": "line\nbreak"}, {"clearKey": "true"}, {"revision": id}, {"effort": "invalid"}} {
		if _, e := saveSettings(dir, bad); e == nil {
			t.Fatal("bad settings accepted", bad)
		}
	}
}
func TestAPIAddressAndSize(t *testing.T) {
	for raw, want := range map[string]string{"": "", "https://API.OPENAI.com:443/v1/": "", "https://PROXY.example/": "https://proxy.example/v1", "http://[::1]:8080/proxy/": "http://[::1]:8080/proxy", "http://localhost:80": "http://localhost/v1"} {
		if got, e := normalize(raw); e != nil || got != want {
			t.Errorf("%s => %s, %v", raw, got, e)
		}
	}
	for _, raw := range []string{"http://example.org", "http://127.0.0.1.example", "file:///tmp", "https://name:pass@host", "https://host/?key=invalid", "https://host#fragment", "https://host:0", "https://host:65536", "https://host/ab cd", "https://host\\example"} {
		if _, e := normalize(raw); e == nil {
			t.Error(raw)
		}
	}
	for _, link := range []string{"http://127.0.0.1/", "https://127.0.0.1/", "https://[::1]/", "https://[::ffff:127.0.0.1]", "https://10.0.0.1/", "https://169.254.169.254/", "https://100.64.0.1/", "https://192.0.2.1/", "https://user@127.0.0.1/", "https://127.0.0.1:8080/"} {
		if _, e := fetchImage(t.Context(), link); e == nil {
			t.Error("accepted unsafe image URL", link)
		}
	}
	for _, size := range [][]int{{1000, 1000}, {3840, 3840}, {256, 256}, {3072, 896}, {4096, 1536}} {
		if _, e := apiSize(M{"outputSize": size}, true); e == nil {
			t.Error("invalid native size", size)
		}
	}
	if size, e := apiSize(M{"targetRatio": []int{13, 7}}, false); e != nil || size != "1536x1024" {
		t.Error(size, e)
	}
	if size, e := apiSize(M{"outputSize": []int{3840, 2160}}, true); e != nil || size != "3840x2160" {
		t.Error(size, e)
	}
	var count atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		count.Add(1)
		if r.URL.Path == "/redirect/models" {
			http.Redirect(w, r, "/v1/models", 302)
			return
		}
		http.Error(w, testAPIKey, 401)
	}))
	defer server.Close()
	p := profile{Base: server.URL + "/redirect", Key: testAPIKey}
	if _, e := p.check(t.Context()); e == nil || !strings.Contains(e.Error(), "重定向") || count.Load() != 1 {
		t.Error("followed redirect", e)
	}
	p.Base = server.URL + "/v1"
	if _, e := p.check(t.Context()); e == nil || !strings.Contains(e.Error(), "401") || strings.Contains(e.Error(), testAPIKey) {
		t.Error("unsafe provider error", e)
	}
}

type apiRoundTrip func(*http.Request) (*http.Response, error)

func (f apiRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestOfficialAPITransport(t *testing.T) {
	// Keep official endpoint routing intact while intercepting every request locally.
	old := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = old })
	raw := apiPNG(t, 8, 8, 70)
	p := profile{Base: official, TextModel: "fixture-text", Model: "fixture-image", Key: testAPIKey, Effort: "high", Quality: "high"}
	http.DefaultTransport = apiRoundTrip(func(r *http.Request) (*http.Response, error) {
		defer r.Body.Close()
		var fields M
		if e := json.NewDecoder(r.Body).Decode(&fields); e != nil {
			return nil, e
		}
		if r.Header.Get("Authorization") != "Bearer "+testAPIKey || r.URL.Host != "api.openai.com" || r.Method != "POST" {
			t.Error("unexpected endpoint or credentials")
		}
		var body string
		switch r.URL.Path {
		case "/v1/responses":
			format := obj(obj(fields["text"])["format"])
			input := arr(fields["input"])
			if fields["model"] != p.TextModel || fields["store"] != false || obj(fields["reasoning"])["effort"] != "high" || format["name"] != "describe" || format["strict"] != true || js(format["schema"]) != js(recreateSchema()) || len(input) != 1 {
				t.Fatal(fields)
			}
			parts := arr(obj(input[0])["content"])
			if len(parts) != 2 || obj(parts[1])["type"] != "input_image" || obj(parts[1])["image_url"] != dataURL(raw) {
				t.Fatal(parts)
			}
			body = `{"output":[{"type":"message","content":[{"type":"output_text","text":"Result"}]}],"usage":{"input_tokens":10,"output_tokens":2,"input_tokens_details":{"cached_tokens":3}}}`
		case "/v1/images/generations":
			if fields["model"] != p.Model || fields["quality"] != "high" || fields["output_format"] != "png" || fields["background"] != "transparent" || fields["size"] != "1024x1024" {
				t.Error(fields)
			}
			body = js(M{"data": []M{{"b64_json": base64.StdEncoding.EncodeToString(raw)}}})
		default:
			t.Fatal("unexpected API endpoint", r.URL.Path)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}}, nil
	})
	answer, usage, e := p.text(t.Context(), "Prompt", [][]byte{raw}, recreateSchema(), "describe")
	if e != nil || answer != "Result" || num(usage["input_tokens"]) != 10 || num(usage["output_tokens"]) != 2 || num(usage["cached_input_tokens"]) != 3 {
		t.Fatal(answer, usage, e)
	}
	got, _, e := p.generate(t.Context(), M{"alpha": true, "outputSize": []int{1024, 1024}}, "透明图", nil)
	if e != nil || !bytes.Equal(got, raw) {
		t.Fatal(e)
	}
}

const recreatedUI = `{
"appearance":"浅色界面",
"design":{"typography":[{"scope":"副说明","size":12,"lineHeight":16,"weight":400,"color":"#808894","lines":1,"overflow":"省略"}],
"spacing":[],"iconBoxes":[{"scope":"图标","width":40,"height":40,"align":"居中"}]},
"flatPlan":{"supported":false,"background":"#FFFFFF","items":[]},
"modules":[{"name":"应用卡","box":{"left":50,"top":50,"right":950,"bottom":950},"rows":2,"cols":2,"detail":"",
"cells":[{"row":2,"col":2,"detail":"细字","text":["Claude(海外)","指尖流转"]}]}]}`

type apiEvent struct {
	path, auth string
	fields     M
	refs       [][]byte
}

func fakeImageAPI(t *testing.T, raw []byte) (string, <-chan apiEvent) {
	t.Helper()
	events := make(chan apiEvent, 32)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ev := apiEvent{path: r.URL.Path, auth: r.Header.Get("Authorization"), fields: M{}}
		if ev.path == "/v1/images/edits" {
			if err := r.ParseMultipartForm(1 << 20); err != nil {
				t.Error(err)
				w.WriteHeader(400)
				return
			}
			defer r.MultipartForm.RemoveAll()
			for k, v := range r.MultipartForm.Value {
				ev.fields[k] = v[0]
			}
			for key, files := range r.MultipartForm.File {
				if (len(files) == 1 && key != "image") || (len(files) > 1 && key != "image[]") {
					t.Error("invalid multipart field", key)
				}
				for _, file := range files {
					if file.Header.Get("Content-Type") != "image/png" {
						t.Error("wrong image type")
					}
					f, err := file.Open()
					if err != nil {
						t.Error(err)
						w.WriteHeader(400)
						return
					}
					data, err := io.ReadAll(f)
					f.Close()
					if err != nil {
						t.Error(err)
					}
					ev.refs = append(ev.refs, data)
				}
			}
		} else if r.Method == "POST" {
			if err := json.NewDecoder(r.Body).Decode(&ev.fields); err != nil {
				t.Error(err)
				w.WriteHeader(400)
				return
			}
		}
		events <- ev
		w.Header().Set("Content-Type", "application/json")
		var response M
		switch ev.path {
		case "/v1/models":
			if r.Method != "GET" || r.ContentLength != 0 {
				t.Error("check must only list models")
			}
			response = M{"data": []M{{"id": "my-text-model"}, {"id": "my-image-model"}, {"id": "my-text-model"}, {"id": "not valid"}}}
		case "/v1/images/generations", "/v1/images/edits":
			if ev.fields["model"] != "my-image-model" {
				t.Error("wrong image model")
			}
			response = M{"data": []M{{"b64_json": base64.StdEncoding.EncodeToString(raw)}}, "usage": M{"input_tokens": 15, "output_tokens": 3}}
		case "/v1/chat/completions":
			fields := ev.fields
			if fields["model"] != "my-text-model" || fields["reasoning_effort"] != "low" {
				t.Error("wrong text model or effort")
			}
			format := obj(obj(fields["response_format"])["json_schema"])
			props := obj(obj(format["schema"])["properties"])
			if len(props) > 0 && (!yes(format["strict"]) || str(format["name"]) == "") {
				t.Error("missing structured output format")
			}
			answer := "A red square on white paper"
			switch {
			case has(props, "action"):
				answer = `{"action":"keep","text":""}`
			case has(props, "description"):
				answer = `{"description":"透明水彩、轻柔暖光"}`
			case has(props, "modules"):
				if js(obj(format["schema"])["required"]) != `["appearance","design","flatPlan","modules"]` {
					t.Error("bad recreation schema")
				}
				answer = recreatedUI
			case has(props, "supported"):
				answer = `{"supported":true,"background":"#FCFCFC","items":[{"kind":"text","x":70,"y":70,"w":800,"h":140,"color":"#234567","radius":0,"text":"今日","size":19,"weight":700,"align":"left","ellipsis":false}]}`
			case len(props) > 0:
				t.Error("unexpected schema", props)
			}
			response = M{"choices": []M{{"message": M{"content": answer}}}, "usage": M{"prompt_tokens": 12, "completion_tokens": 4, "prompt_tokens_details": M{"cached_tokens": 5}}}
		default:
			t.Error("unexpected provider route", ev.path)
			w.WriteHeader(404)
			return
		}
		if err := json.NewEncoder(w).Encode(response); err != nil {
			t.Error(err)
		}
	}))
	t.Cleanup(server.Close)
	return server.URL + "/v1", events
}

func TestImageAPIQueue(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("FLOW_DATA", dir)
	t.Setenv("CODEX_HOME", filepath.Join(dir, "codex"))
	t.Setenv("FLOW_CODEX", filepath.Join(dir, "never-run"))
	raw := apiPNG(t, 8, 8, 36)
	base, events := fakeImageAPI(t, raw)
	s, e := New(filepath.Join("..", "..", ".."))
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(s.Close)
	call := func(path string, m M, status int) M {
		t.Helper()
		var req *http.Request
		if m == nil {
			req = httptest.NewRequest("GET", path, nil)
		} else {
			req = httptest.NewRequest("POST", path, strings.NewReader(js(m)))
			req.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		if !s.Handle(w, req) || w.Code != status {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
		}
		if strings.Contains(w.Body.String(), testAPIKey) || strings.Contains(w.Body.String(), "fixture-draft") {
			t.Fatalf("%s leaked an API key", path)
		}
		var result M
		if e := json.Unmarshal(w.Body.Bytes(), &result); e != nil {
			t.Fatal(e)
		}
		return result
	}
	event := func(path, key string) apiEvent {
		t.Helper()
		select {
		case ev := <-events:
			if ev.path != "/v1/"+path || ev.auth != "Bearer "+key {
				t.Fatalf("unexpected request or credentials at %s, expected %s", ev.path, path)
			}
			return ev
		default:
			t.Fatal("missing provider request", path)
			return apiEvent{}
		}
	}
	wait := func(path string) M {
		t.Helper()
		deadline := time.Now().Add(10 * time.Second)
		for {
			job := call(path, nil, 200)
			if strings.HasPrefix(path, "/jobs/") {
				rows := arr(job["items"])
				if len(rows) != 1 {
					t.Fatal(job)
				}
				job = obj(rows[0])
			}
			switch job["state"] {
			case "waiting", "running":
				if time.Now().After(deadline) {
					t.Fatal("timed out", job)
				}
				time.Sleep(10 * time.Millisecond)
			case "done":
				return job
			default:
				t.Fatal(job)
			}
		}
	}
	profileOf := func(settings M) M { return obj(obj(settings["profiles"])[base]) }
	const settingsPath = "/image-api/settings"
	const checkPath = "/image-api/check"
	saved := call(settingsPath, M{"baseUrl": base, "key": testAPIKey, "model": "my-image-model"}, 200)
	rev := str(profileOf(saved)["revision"])
	draft := call(checkPath, M{"baseUrl": base, "key": "fixture-draft", "model": "my-image-model"}, 200)
	if !yes(draft["listed"]) || !slices.Equal(stringList(draft["models"]), []string{"my-image-model", "my-text-model"}) || js(saved) != js(call(settingsPath, nil, 200)) {
		t.Fatal("draft modified saved settings or model list", draft)
	}
	event("models", "fixture-draft")
	call(checkPath, M{"revision": rev}, 200)
	event("models", testAPIKey)
	health := obj(profileOf(call(settingsPath, nil, 200))["health"])
	if !yes(obj(health["connection"])["listed"]) || has(health, "generation") {
		t.Fatal(health)
	}
	common := M{"provider": "api", "apiRevision": rev}
	run := func(fields M) M {
		t.Helper()
		input := merge(merge(common, M{"alpha": false, "prompt": "Local offline test", "refs": []string{}}), fields)
		pending := call("/run", input, 200)
		return wait("/jobs/" + str(pending["id"]))
	}
	refs := []string{}
	originals := [][]byte{}
	for count := 0; count <= 4; count++ {
		if count > 0 {
			b := apiPNG(t, 8, 8, uint8(count*35))
			originals = append(originals, b)
			refs = append(refs, dataURL(b))
		}
		job := run(M{"refs": refs})
		if num(obj(job["usage"])["input_tokens"]) != 15 || job["imageModel"] != "my-image-model" || num(job["referenceCount"]) != count {
			t.Fatal(job)
		}
		b, e := os.ReadFile(filepath.Join(dir, str(job["image"])))
		if e != nil || !bytes.Equal(b, raw) {
			t.Fatal("image changed during save", e)
		}
		if count == 0 {
			event("images/generations", testAPIKey)
		} else {
			ev := event("images/edits", testAPIKey)
			if !slices.EqualFunc(ev.refs, originals, bytes.Equal) {
				t.Fatal("reference bytes or order changed", count)
			}
		}
	}
	health = obj(profileOf(call(settingsPath, nil, 200))["health"])
	if !yes(obj(health["generation"])["ok"]) {
		t.Fatal(health)
	}
	for _, bad := range []M{{"apiRevision": strings.Repeat("f", 32)}, {"contentReview": true}, {"refs": []string{"data:image/png;base64,YQ=="}}} {
		call("/run", merge(merge(common, M{"prompt": "Test", "refs": []string{}, "alpha": false}), bad), 400)
	}
	saved = call(settingsPath, M{"baseUrl": base, "model": "my-image-model", "textModel": "my-text-model", "effort": "low"}, 200)
	common["apiRevision"] = profileOf(saved)["revision"]
	polish := call("/assist", merge(common, M{"mode": "polish", "text": "red square"}), 200)
	if polish["text"] != "A red square on white paper" {
		t.Fatal(polish)
	}
	event("chat/completions", testAPIKey)
	style := call("/assist", merge(common, M{"mode": "style", "src": dataURL(raw), "scope": []string{"媒介"}}), 200)
	if !strings.Contains(str(style["text"]), "水彩") {
		t.Fatal(style)
	}
	content := func() any {
		t.Helper()
		ev := event("chat/completions", testAPIKey)
		messages := arr(ev.fields["messages"])
		if len(messages) != 1 {
			t.Fatal(ev.fields)
		}
		return obj(messages[0])["content"]
	}
	parts := arr(content())
	if len(parts) != 2 || obj(parts[1])["type"] != "image_url" || obj(obj(parts[1])["image_url"])["url"] != dataURL(raw) {
		t.Fatal("style reference missing")
	}
	key := id32()
	desc := call("/describe", merge(common, M{"id": key, "describeMode": "UI 复刻", "describeUiType": "手机 App · iOS", "src": dataURL(apiPNG(t, 1920, 1032, 200))}), 200)
	if desc["state"] != "running" {
		t.Fatal(desc)
	}
	recreated := wait("/describe/" + key)
	parts = arr(content())
	if len(parts) != 2 || !strings.Contains(str(obj(parts[0])["text"]), "手机 App") || strings.Contains(str(obj(parts[0])["text"]), "手机 App · iOS") {
		t.Fatal("UI type was not normalized")
	}
	text := str(recreated["text"])
	if obj(recreated["uiDraft"])["uiType"] != "手机 App" || strings.Contains(text, "UI 类型提示") {
		t.Fatal(recreated)
	}
	for _, part := range []string{"2 行 × 2 列", "Claude(海外)", "指尖流转", "1920×1032", "【原图设计规范】", "#808894", "副说明", "图标", "1. 应用卡"} {
		if !strings.Contains(text, part) {
			t.Fatal("missing recreation detail", part, text)
		}
	}
	job := run(M{"prompt": text, "targetRatio": []int{13, 7}})
	ev := event("images/generations", testAPIKey)
	prompt := str(ev.fields["prompt"])
	if num(job["referenceCount"]) != 0 || !strings.Contains(str(job["generationPrompt"]), "13:7") || !strings.Contains(prompt, "指尖流转") || strings.Index(prompt, "【原图设计规范】") > strings.Index(prompt, "1. 应用卡") || ev.fields["size"] == "1920x1032" {
		t.Fatal(job)
	}
	if runtime.GOOS == "darwin" || runtime.GOOS == "windows" {
		precise := run(M{"prompt": "平台规则只补未指定项", "uiSource": "今日应用，字号 19，粗体", "uiExact": true, "uiTask": M{"kind": "design", "profile": "手机网页"}, "uiLayout": M{"width": 390, "height": 844, "sizes": []int{28, 20, 17, 13}, "labels": []string{"今日"}, "limit": nil}})
		if !yes(precise["uiPrecision"]) || js(precise["imageSize"]) != "[390,844]" || num(precise["referenceCount"]) != 0 {
			t.Fatal(precise)
		}
		spec := str(content())
		if !strings.Contains(spec, "字号 19") || !strings.Contains(spec, "平台规则只补未指定项") {
			t.Fatal(spec)
		}
	}
	job = run(M{"contentReview": true})
	event("chat/completions", testAPIKey)
	event("images/generations", testAPIKey)
	steps := arr(job["usageSteps"])
	if len(steps) != 2 || obj(steps[0])["model"] != "my-text-model" || obj(steps[1])["model"] != "my-image-model" || num(obj(job["usage"])["input_tokens"]) != 27 || num(obj(job["usage"])["cached_input_tokens"]) != 5 || len(events) != 0 {
		t.Fatal(job)
	}
}

func TestMissingDepthPromptsBeforeProviderAccess(t *testing.T) {
	if runtime.GOOS != "darwin" && runtime.GOOS != "windows" {
		t.Skip("desktop platforms only")
	}
	dir := t.TempDir()
	root := filepath.Join(dir, "Resources")
	t.Setenv("FLOW_DATA", filepath.Join(dir, "Data"))
	t.Setenv("FLOW_CODEX", filepath.Join(dir, "never-run"))
	tool := filepath.Join(dir, "MacOS", "PixDepth")
	if runtime.GOOS == "windows" {
		tool = filepath.Join(root, "bin", "onnxruntime.dll")
	}
	if e := os.MkdirAll(filepath.Dir(tool), 0700); e != nil {
		t.Fatal(e)
	}
	// Only a sentinel. Without a model neither inference nor provider access may start.
	if e := os.WriteFile(tool, []byte("not executable"), 0700); e != nil {
		t.Fatal(e)
	}
	s, e := New(root)
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(s.Close)
	post := func(path string, m M, code int) M {
		t.Helper()
		r := httptest.NewRequest("POST", path, strings.NewReader(js(m)))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		var result M
		if !s.Handle(w, r) || w.Code != code || json.Unmarshal(w.Body.Bytes(), &result) != nil {
			t.Fatal(path, w.Code, w.Body.String())
		}
		return result
	}
	info := post("/libraries/size", M{"name": "depth"}, 200)
	if !yes(info["available"]) || yes(info["cached"]) || num(info["bytes"]) <= 0 {
		t.Fatal(info)
	}
	job := M{"provider": "api", "alpha": false, "prompt": "修复", "refs": []string{dataURL(apiPNG(t, 8, 8, 24))}, "rebuild": "depthImage", "targetRatio": []int{1, 1}}
	if result := post("/run", job, 400); result["code"] != "depth-model-required" {
		t.Fatal(result)
	}
	if result := post("/run", merge(job, M{"depthLevels": M{"blur": 0, "outline": 1}}), 400); result["code"] == "depth-model-required" {
		t.Fatal("bad parameters triggered installation")
	}
}
