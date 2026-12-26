package library

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"
)

const remote = "https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/resources/"

type Manager struct {
	root, dir, cache, previews, models string
	mu                                 sync.Mutex
	active                             *transfer
	checked                            map[string]catalogReceipt
	client                             *http.Client
	previewsBusy                       chan struct{}
}

func New(root, dir string) *Manager {
	cache, previews := dir, dir
	if runtime.GOOS == "darwin" && os.Getenv("FLOW_DATA") == "" {
		if home, err := os.UserHomeDir(); err == nil && filepath.Clean(dir) == filepath.Join(home, "ImageFlow") {
			cache = filepath.Join(home, "Library", "Caches", "Codex PixFlow")
			previews = filepath.Join(home, "Library", "Application Support", "Codex PixFlow")
		}
	}
	client := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	return &Manager{root: root, dir: dir, cache: filepath.Join(cache, "presets"), previews: previews, models: filepath.Join(cache, "models"), client: client, previewsBusy: make(chan struct{}, 1)}
}

type transfer struct {
	id     string
	ctx    context.Context
	cancel context.CancelFunc
	mu     sync.Mutex
	paused chan struct{}
}

func (t *transfer) control(action string) error {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.ctx.Err() != nil {
		return errors.New("当前下载已结束")
	}
	switch action {
	case "pause":
		if t.paused == nil {
			t.paused = make(chan struct{})
		}
	case "resume":
		if t.paused != nil {
			close(t.paused)
			t.paused = nil
		}
	case "cancel":
		t.cancel()
	default:
		return errors.New("更新操作无效")
	}
	return nil
}
func (t *transfer) checkpoint() error {
	for {
		t.mu.Lock()
		ch := t.paused
		t.mu.Unlock()
		if t.ctx.Err() != nil {
			return errors.New("已取消")
		}
		if ch == nil {
			return nil
		}
		select {
		case <-ch:
		case <-t.ctx.Done():
			return errors.New("已取消")
		case <-time.After(5 * time.Minute):
			return errors.New("暂停超过五分钟，请重新下载")
		}
	}
}
func (m *Manager) control(id, action string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if id == "" || m.active == nil || m.active.id != id {
		return errors.New("当前下载已结束")
	}
	return m.active.control(action)
}

type progress func(done, total int, details object) error
type event func(object) error

var idPattern = regexp.MustCompile(`^[a-f0-9-]{36}$`)
var imagePattern = regexp.MustCompile(`^/(styles|local-previews|style-covers)/([a-f0-9]{64})\.webp$`)

func (m *Manager) update(ctx context.Context, name, id string, send event) (object, error) {
	if versions[name] == "" && name != "depth" || send != nil && !idPattern.MatchString(id) {
		return nil, errors.New("更新请求无效")
	}
	m.mu.Lock()
	if m.active != nil {
		m.mu.Unlock()
		return nil, errors.New("已有内置库正在更新")
	}
	ctx, cancel := context.WithCancel(ctx)
	t := &transfer{id: id, ctx: ctx, cancel: cancel}
	m.active = t
	m.mu.Unlock()
	defer func() { cancel(); m.mu.Lock(); m.active = nil; m.mu.Unlock() }()
	if send != nil {
		if err := send(object{"started": true}); err != nil {
			return nil, err
		}
	}
	report := func(done, total int, details object) error {
		if err := t.checkpoint(); err != nil {
			return err
		}
		if send == nil {
			return nil
		}
		if details == nil {
			details = object{}
		}
		details["done"] = done
		details["total"] = total
		return send(details)
	}
	if name == "depth" {
		return nil, m.installDepth(t, report)
	}
	return m.refresh(t, name, report)
}
func (m *Manager) stream(w http.ResponseWriter, r *http.Request, input object) {
	w.Header().Set("Content-Type", "application/x-ndjson")
	out := json.NewEncoder(w)
	send := func(msg object) error {
		if err := out.Encode(msg); err != nil {
			return err
		}
		if f, ok := w.(http.Flusher); ok {
			f.Flush()
		}
		return nil
	}
	_, err := m.update(r.Context(), str(input["name"]), str(input["id"]), send)
	if err != nil {
		_ = send(object{"error": err.Error()})
		return
	}
	_ = send(object{"complete": true})
}

func (m *Manager) size(ctx context.Context, name string) (object, error) {
	switch name {
	case "catalog":
		return object{"bytes": 0}, nil
	case "depth":
		return object{"bytes": depthTotal(), "cached": m.cachedDepth(), "available": m.Available()}, nil
	case "workflows":
		if receipt := m.receipt(name); receipt.size > 0 {
			return object{"bytes": receipt.size}, nil
		}
		ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
		defer cancel()
		req, err := http.NewRequestWithContext(ctx, http.MethodHead, remote+workflowFile, nil)
		if err != nil {
			return nil, err
		}
		resp, err := m.client.Do(req)
		if err != nil {
			return nil, err
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return nil, errors.New("无法获取工作流大小")
		}
		return object{"bytes": max(resp.ContentLength, 0)}, nil
	default:
		return nil, errors.New("未知的内置库")
	}
}

func (m *Manager) Handle(w http.ResponseWriter, r *http.Request) bool {
	name := strings.TrimPrefix(r.URL.Path, "/")
	get := r.Method == "GET"
	post := r.Method == "POST"
	if !get && !post {
		return false
	}
	match := imagePattern.FindStringSubmatch(r.URL.Path)
	if versions[name] == "" && !(get && match != nil) && !(post && contains(name, "workflows/check", "catalog/check", "libraries/update", "libraries/control", "libraries/size", "depth-preview")) {
		return false
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	if match != nil {
		data := m.cover(match[1], match[2])
		if data == nil {
			http.NotFound(w, r)
			return true
		}
		w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
		w.Header().Set("Content-Type", "image/webp")
		w.Write(data)
		return true
	}
	w.Header().Set("Content-Type", "application/json")
	fail := func(code int, err error) bool {
		w.WriteHeader(code)
		json.NewEncoder(w).Encode(object{"error": err.Error()})
		return true
	}
	var input object
	if post {
		typ, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || typ != "application/json" {
			return fail(403, errors.New("请求格式无效"))
		}
		limit := int64(65536)
		if name == "depth-preview" {
			limit = 64000000
		}
		data, e := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
		if e != nil || decode(data, &input) != nil || input == nil {
			return fail(400, errors.New("请求过大或格式无效"))
		}
	}
	var result any
	var err error
	ctx := r.Context()
	switch name {
	case "catalog", "workflows":
		if get {
			result, err = m.cached(name)
		} else {
			result, err = m.update(ctx, name, "", nil)
		}
	case "catalog/check", "workflows/check":
		result, err = m.check(ctx, strings.TrimSuffix(name, "/check"))
	case "libraries/size":
		result, err = m.size(ctx, str(input["name"]))
	case "libraries/update":
		m.stream(w, r, input)
		return true
	case "libraries/control":
		err = m.control(str(input["id"]), str(input["action"]))
		result = object{}
	case "depth-preview":
		select {
		case m.previewsBusy <- struct{}{}:
			defer func() { <-m.previewsBusy }()
		case <-ctx.Done():
			return true
		}
		result, err = preview(ctx, str(input["src"]), str(input["kind"]))
	}
	if err != nil {
		if get {
			return fail(503, err)
		}
		return fail(400, err)
	}
	json.NewEncoder(w).Encode(result)
	return true
}
