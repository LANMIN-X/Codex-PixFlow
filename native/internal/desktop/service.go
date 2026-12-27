package desktop

import (
	"context"
	"encoding/json"
	"errors"
	"imageflow/internal/codex"
	"imageflow/internal/library"
	"imageflow/internal/resolution"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"
)

type Service struct {
	Root, dir    string
	engine       *resolution.Engine
	libs         *library.Manager
	ctx          context.Context
	cancel       context.CancelFunc
	mu           sync.Mutex
	jobs         map[string]M
	order        []string
	queue        chan task
	active       map[string]context.CancelFunc
	descriptions map[string]M
	layouts      map[[32]byte]M
	layoutOrder  [][32]byte
	wg           sync.WaitGroup
}

func New(root string) (*Service, error) {
	dir, e := DataDir()
	if e != nil {
		return nil, e
	}
	ctx, cancel := context.WithCancel(context.Background())
	s := &Service{Root: root, dir: dir, ctx: ctx, cancel: cancel, engine: resolution.New(dir), libs: library.New(root, dir), jobs: map[string]M{}, active: map[string]context.CancelFunc{}, descriptions: map[string]M{}, queue: make(chan task, 20)}
	if e = s.restore(); e != nil {
		cancel()
		return nil, e
	}
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		for {
			select {
			case <-ctx.Done():
				return
			case t := <-s.queue:
				if ctx.Err() != nil {
					return
				}
				s.work(t)
			}
		}
	}()
	return s, nil
}
func (s *Service) Close() { s.cancel(); s.wg.Wait() }
func input(w http.ResponseWriter, r *http.Request) (M, bool) {
	data, ok := body(w, r, 64000000)
	if !ok {
		return nil, false
	}
	var m M
	if json.Unmarshal(data, &m) != nil || m == nil {
		fail(w, 400, "请求格式无效")
		return nil, false
	}
	return m, true
}
func respond(w http.ResponseWriter, v any, e error) {
	if e == nil {
		reply(w, 200, v)
		return
	}
	if code := codex.ConnectionCode(e); code != "" {
		reply(w, 400, M{"error": e.Error(), "code": code})
		return
	}
	if errors.Is(e, library.ErrModel) {
		reply(w, 400, M{"error": e.Error(), "code": "depth-model-required"})
		return
	}
	if errors.Is(e, resolution.ErrStale) {
		reply(w, 409, M{"error": e.Error(), "code": "resolution-resume-stale"})
		return
	}
	fail(w, 400, e.Error())
}
func (s *Service) status(ctx context.Context, full bool) M {
	read := func(name string) string {
		data, _ := os.ReadFile(filepath.Join(s.Root, name))
		return strings.TrimSpace(string(data))
	}
	version, build := read("VERSION"), read("BUILD")
	if runtime.GOOS == "windows" {
		rev := read("windows-release")
		if rev == "" {
			version += " Windows 预览版"
			rev = "2"
		}
		build += "-win." + rev
	}
	result := M{"appVersion": version, "appBuild": build, "strictResolutionEngine": resolution.Version, "localGif": true, "uiPlanning": true, "contentReview": true, "depthRebuild": s.libs.Available()}
	if full {
		cli, e := codex.Discover(s.dir)
		if e != nil {
			return merge(result, M{"ok": false, "reason": "missing"})
		}
		return merge(result, cli.Status(ctx))
	}
	return result
}

var watchID = regexp.MustCompile(`^(active|[a-f0-9]{32}|[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12})$`)

func (s *Service) route(w http.ResponseWriter, r *http.Request) bool {
	path := r.URL.Path
	if r.Method == "POST" && path != "/reference-image" {
		if strings.TrimSpace(strings.SplitN(r.Header.Get("Content-Type"), ";", 2)[0]) != "application/json" {
			fail(w, 403, "请求格式无效")
			return true
		}
	}
	if r.Method == "GET" || r.Method == "POST" {
		if path == "/image-api/settings" || path == "/image-api/check" && r.Method == "POST" {
			apiSettings(w, r, s.dir)
			return true
		}
		if s.libs.Handle(w, r) || s.engine.Handle(w, r) {
			return true
		}
	}
	if r.Method == "GET" || r.Method == "HEAD" {
		if imageName.MatchString(strings.TrimPrefix(path, "/")) {
			s.serveImage(w, r)
			return true
		}
		if r.Method == "HEAD" {
			return false
		}
		switch {
		case path == "/status" || path == "/image-api/status":
			reply(w, 200, s.status(r.Context(), path == "/status"))
		case path == "/jobs" || strings.HasPrefix(path, "/jobs/"):
			watch := ""
			if path != "/jobs" {
				watch = strings.TrimPrefix(path, "/jobs/")
				if !watchID.MatchString(watch) {
					fail(w, 400, "任务编号无效")
					return true
				}
			}
			s.mu.Lock()
			list := s.snapshots(watch)
			total := len(s.jobs)
			s.mu.Unlock()
			if watch == "" {
				reply(w, 200, list)
			} else {
				reply(w, 200, M{"items": list, "total": total})
			}
		case strings.HasPrefix(path, "/describe/"):
			s.mu.Lock()
			item := s.descriptions[strings.TrimPrefix(path, "/describe/")]
			s.mu.Unlock()
			if item == nil {
				fail(w, 404, "未找到反推任务，请重新反推")
			} else {
				reply(w, 200, item)
			}
		case path == "/image2-prices" || strings.HasPrefix(path, "/job-price/"):
			s.prices(w, r)
		default:
			return false
		}
		return true
	}
	if r.Method != "POST" || !in(path, "/assist", "/describe", "/psd-error", "/archive", "/run", "/resolution/resume", "/history/folder", "/history/save", "/delete", "/cancel") {
		return false
	}
	m, ok := input(w, r)
	if !ok {
		return true
	}
	var v any = M{}
	var e error
	switch path {
	case "/describe":
		v, e = s.describe(m)
	case "/assist":
		v, e = s.assist(r.Context(), m)
	case "/psd-error":
		e = s.psdLog(str(m["detail"]))
	case "/run", "/resolution/resume":
		v, e = s.enqueue(r.Context(), m, path == "/resolution/resume")
	case "/archive":
		var data []byte
		data, e = s.archive(m)
		if e == nil {
			headers(w)
			w.Header().Set("Content-Type", "application/zip")
			w.Write(data)
			return true
		}
	default:
		v, e = s.action(path, str(m["id"]))
	}
	respond(w, v, e)
	return true
}
func (s *Service) describe(r M) (M, error) {
	id := str(r["id"])
	if !revisionID.MatchString(id) {
		return nil, problem("反推任务编号无效")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for k, v := range s.descriptions {
		if n, ok := v["finished"].(int64); ok && time.Now().Unix()-n > 3600 {
			delete(s.descriptions, k)
		}
	}
	if item := s.descriptions[id]; item != nil {
		return item, nil
	}
	r["mode"] = "describe"
	s.descriptions[id] = M{"state": "running"}
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		result, e := s.assist(s.ctx, r)
		if e != nil {
			result = M{"state": "error", "error": e.Error()}
		} else {
			result["state"] = "done"
		}
		result["finished"] = time.Now().Unix()
		s.mu.Lock()
		s.descriptions[id] = result
		s.mu.Unlock()
	}()
	return s.descriptions[id], nil
}
func (s *Service) psdLog(detail string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	path := filepath.Join(s.dir, "psd.log")
	if info, e := os.Lstat(path); e == nil {
		if !info.Mode().IsRegular() {
			return problem("日志路径无效")
		}
		if info.Size() > 512000 {
			if e = os.Rename(path, path+".1"); e != nil {
				return e
			}
		}
	}
	file, e := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if e != nil {
		return e
	}
	defer file.Close()
	detail = strings.Join(strings.Fields(detail), " ")
	return log.New(file, "", log.LstdFlags).Output(1, detail[:min(len(detail), 2000)])
}
