// Command serve is a QA-only host for the same service used by the desktop.
// It is never staged by packageapp. All generation uses this binary's own
// deterministic fixture, never an installed CLI or remote provider.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"time"

	"imageflow/internal/desktop"
)

type object = map[string]any
type sandbox struct{ root, data, folder, exe string }

func isolate(resources string) (sandbox, error) {
	var s sandbox
	base := os.Getenv("FLOW_DATA")
	if !filepath.IsAbs(base) {
		return s, errors.New("必须显式指定独立的 FLOW_DATA 绝对路径")
	}
	// Use a fresh child even when the supplied QA directory has old results.
	if !strings.Contains(strings.ToLower(filepath.ToSlash(filepath.Clean(base)))+"/", "/dist/qa/") {
		return s, errors.New("FLOW_DATA 必须位于工程 dist/qa 下")
	}
	if err := os.MkdirAll(base, 0700); err != nil {
		return s, err
	}
	base, err := filepath.EvalSymlinks(base)
	if err != nil {
		return s, err
	}
	if !strings.Contains(strings.ToLower(filepath.ToSlash(base))+"/", "/dist/qa/") {
		return s, errors.New("FLOW_DATA 解析到了隔离目录以外")
	}
	s.root, err = filepath.Abs(resources)
	if err != nil {
		return s, err
	}
	for _, name := range []string{"VERSION", "frontend/index.html", "frontend/nodes/library.json", "native/update.pub"} {
		if info, err := os.Stat(filepath.Join(s.root, name)); err != nil || !info.Mode().IsRegular() {
			return s, fmt.Errorf("资源不完整 %s", name)
		}
	}
	s.exe, err = os.Executable()
	if err != nil {
		return s, err
	}
	s.exe, err = filepath.EvalSymlinks(s.exe)
	if err != nil {
		return s, err
	}
	s.data, err = os.MkdirTemp(base, "offline-")
	if err != nil {
		return s, err
	}
	s.folder = filepath.Join(s.data, "中文 路径")
	tmp := filepath.Join(s.data, "tmp")
	home := filepath.Join(s.data, "profile")
	for _, path := range []string{tmp, home, s.folder, filepath.Join(home, "codex")} {
		if err := os.MkdirAll(path, 0700); err != nil {
			return s, err
		}
	}
	for _, key := range []string{"OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL", "CODEX_ACCESS_TOKEN", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"} {
		if err := os.Unsetenv(key); err != nil {
			return s, err
		}
	}
	vars := map[string]string{
		"FLOW_DATA": s.data, "FLOW_CODEX": s.exe, "PIXF_OFFLINE_FIXTURE": "1", "CODEX_HOME": filepath.Join(home, "codex"),
		"HOME": home, "USERPROFILE": home, "APPDATA": home, "LOCALAPPDATA": home, "TMPDIR": tmp, "TMP": tmp, "TEMP": tmp,
	}
	for name, value := range vars {
		if err := os.Setenv(name, value); err != nil {
			return s, err
		}
	}
	return s, nil
}

type noNetwork struct{}

func (noNetwork) RoundTrip(*http.Request) (*http.Response, error) {
	return nil, errors.New("离线验收禁止外部网络请求")
}

type host struct {
	server  *http.Server
	service *desktop.Service
	origin  string
	done    chan error
}

func (s sandbox) start() (*host, error) {
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return nil, err
	}
	service, err := desktop.New(s.root)
	if err != nil {
		listener.Close()
		return nil, err
	}
	addr := listener.Addr().String()
	h := &host{service: service, origin: "http://" + addr, done: make(chan error, 1)}
	h.server = &http.Server{ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", "connect-src 'self'; img-src 'self' data: blob:; frame-ancestors 'none'")
		if r.Host != addr || r.Method == "POST" && r.Header.Get("Origin") != h.origin || !s.permitted(r) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusForbidden)
			json.NewEncoder(w).Encode(object{"error": "离线验收已阻止该请求"})
			return
		}
		if !service.Handle(w, r) {
			http.NotFound(w, r)
		}
	})}
	go func() { h.done <- h.server.Serve(listener) }()
	return h, nil
}
func (s sandbox) permitted(r *http.Request) bool {
	path := r.URL.Path
	if r.Method == "GET" || r.Method == "HEAD" {
		return path != "/image2-prices" && !strings.HasPrefix(path, "/job-price/")
	}
	if r.Method != "POST" {
		return false
	}
	switch path {
	case "/archive", "/history/save", "/delete", "/cancel", "/psd-error", "/reference-image", "/depth-preview", "/resolution/preflight", "/resolution/resume":
		return true
	case "/storage", "/run", "/assist", "/describe", "/image-api/settings", "/libraries/size":
		data, err := io.ReadAll(io.LimitReader(r.Body, 64000001))
		r.Body.Close()
		var params object
		if err != nil || len(data) > 64000000 || json.Unmarshal(data, &params) != nil || params == nil {
			return false
		}
		r.Body = io.NopCloser(bytes.NewReader(data))
		switch path {
		case "/storage":
			return params["folder"] == s.folder || params["folder"] == s.data
		case "/image-api/settings":
			return params["key"] == fixtureKey && params["baseUrl"] == ""
		case "/libraries/size":
			return params["name"] == "depth"
		default:
			return params["provider"] == nil || params["provider"] == "codex"
		}
	default:
		return false
	}
}
func (h *host) close() error {
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	err := h.server.Shutdown(ctx)
	if err != nil {
		h.server.Close()
	}
	h.service.Close()
	return err
}
func run() error {
	resources := flag.String("resources", "", "应用 Resources 目录或源码根目录")
	check := flag.Bool("check", false, "执行离线自检后退出")
	flag.Parse()
	if *resources == "" || flag.NArg() != 0 {
		return errors.New("请指定 --resources 目录")
	}
	s, err := isolate(*resources)
	if err != nil {
		return err
	}
	http.DefaultTransport = noNetwork{}
	if *check {
		return s.check()
	}
	h, err := s.start()
	if err != nil {
		return err
	}
	defer h.close()
	fmt.Println(h.origin)
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	select {
	case <-ctx.Done():
		return nil
	case e := <-h.done:
		return e
	}
}
func main() {
	if os.Getenv("PIXF_OFFLINE_FIXTURE") == "1" {
		fixture()
		return
	}
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
