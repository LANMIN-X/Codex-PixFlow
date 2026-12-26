// Package desktop serves the WebView directly on the host's stable loopback listener.
package desktop

import (
	"encoding/json"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"

	"imageflow/internal/agent"
)

type Service struct{ Root string }

var examples = regexp.MustCompile(`^/example-inputs/[a-z-]+\.(jpg|png|gif)$`)
var contentTypes = map[string]string{".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif"}

func asset(path string) string {
	switch path {
	case "/":
		return "frontend/index.html"
	case "/native/brand/mark.svg", "/native/brand/wordmark.svg":
		return path[1:]
	case "/index.html", "/platform.js", "/app.js", "/actions.js", "/settings.js", "/style.css", "/catalog.js", "/templates.js", "/libraries.js", "/python-env.js", "/node-library.js", "/studio.js", "/studio.css", "/psd.js", "/sample.png", "/vendor/basecoat.min.css", "/vendor/basecoat.min.js", "/vendor/basecoat-select.min.js", "/vendor/psd-writer.js":
		return "frontend" + path
	}
	if examples.MatchString(path) {
		return "frontend" + path
	}
	return ""
}
func headers(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("X-Content-Type-Options", "nosniff")
}
func reply(w http.ResponseWriter, code int, data any) {
	headers(w)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(data)
}
func fail(w http.ResponseWriter, code int, message string) {
	reply(w, code, map[string]string{"error": message})
}
func (s Service) file(w http.ResponseWriter, r *http.Request, name string) {
	headers(w)
	f, err := os.OpenInRoot(s.Root, name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", contentTypes[filepath.Ext(name)])
	w.Header().Set("Content-Length", strconv.FormatInt(info.Size(), 10))
	if r.Method == "GET" {
		io.Copy(w, f)
	}
}

func body(w http.ResponseWriter, r *http.Request, limit int64) ([]byte, bool) {
	typ, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || typ != "application/json" {
		fail(w, 403, "请求格式无效")
		return nil, false
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
	if err != nil || !json.Valid(data) {
		fail(w, 400, "请求过大或 JSON 格式无效")
		return nil, false
	}
	return data, true
}

// The caller enforces Host and Origin before dispatch. Only routes still owned
// by the generation service may pass through without writing a response.
func (s Service) Handle(w http.ResponseWriter, r *http.Request) bool {
	path := r.URL.Path
	if path == "/favicon.ico" {
		headers(w)
		http.NotFound(w, r)
		return true
	}
	switch r.Method {
	case "GET", "HEAD":
		if name := asset(path); name != "" {
			s.file(w, r, name)
			return true
		}
		if r.Method == "HEAD" {
			return false
		}
		switch path {
		case "/account", "/models":
			account(w, r)
		case "/storage", "/storage/usage":
			storage(w, r)
		case "/agent/status":
			reply(w, 200, map[string]bool{"installed": agent.Installed(s.Root)})
		case "/analysis-rules.js":
			data, err := os.ReadFile(filepath.Join(s.Root, "frontend", "analysis-rules.json"))
			if err != nil || !json.Valid(data) {
				fail(w, 500, "分析规则不可用")
				return true
			}
			headers(w)
			w.Header().Set("Content-Type", "text/javascript")
			w.Write(append([]byte("const analysisRules="), data...))
		case "/bundled-nodes.js":
			script, err := builtin(s.Root)
			if err != nil {
				fail(w, 500, err.Error())
				return true
			}
			headers(w)
			w.Header().Set("Content-Type", "text/javascript")
			w.Write(script)
		default:
			return false
		}
	case "POST":
		switch path {
		case "/storage", "/storage/open":
			storage(w, r)
		case "/reference-image":
			reference(w, r)
		case "/nodes/check":
			if _, ok := body(w, r, 65536); !ok {
				return true
			}
			pack, err := remoteNodes(r.Context(), s.Root)
			if err != nil {
				fail(w, 503, err.Error())
			} else {
				reply(w, 200, pack)
			}
		default:
			return false
		}
	default:
		fail(w, 405, "不支持的请求方法")
	}
	return true
}
