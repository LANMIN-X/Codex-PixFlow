package main

import (
	"fmt"
	"imageflow/internal/desktop"
	"log"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

// The WebView and native routes stay live across generation worker restarts.
type desktopEndpoint struct {
	local       desktop.Service
	startWorker func()
	listener    net.Listener
	server      *http.Server
	target      atomic.Pointer[url.URL]
	previous    []string
	changed     bool
}

func portFile() string {
	dir := os.Getenv("FLOW_DATA")
	if dir == "" {
		base, err := os.UserConfigDir()
		if err != nil {
			return ""
		}
		dir = filepath.Join(base, desktopProfile())
	}
	return filepath.Join(dir, "desktop-port")
}

func bindDesktop(path, preferred string) (*desktopEndpoint, error) {
	// Retain previous origins for recovery. Never contact a process that owns one.
	ports := []string{}
	if data, err := os.ReadFile(path); err == nil {
		for _, value := range strings.Fields(string(data)) {
			if p, err := strconv.ParseUint(value, 10, 16); err == nil && p >= 1024 {
				ports = append(ports, strconv.Itoa(int(p)))
			}
		}
	}
	if len(ports) == 0 && preferred != "0" {
		ports = []string{preferred}
	}
	var listener net.Listener
	var err error
	for _, p := range ports {
		listener, err = net.Listen("tcp4", "127.0.0.1:"+p)
		if err == nil {
			break
		}
	}
	changed := err != nil || (listener != nil && listener.Addr().String() != "127.0.0.1:"+ports[0])
	if listener == nil {
		listener, err = net.Listen("tcp4", "127.0.0.1:0")
		if err != nil {
			return nil, err
		}
	}
	e := &desktopEndpoint{listener: listener, changed: changed}
	for _, p := range ports {
		if p != e.currentPort() {
			e.previous = append(e.previous, p)
		}
	}
	e.server = &http.Server{Handler: e, ReadHeaderTimeout: 10 * time.Second}
	return e, nil
}

func (e *desktopEndpoint) currentPort() string {
	return strconv.Itoa(e.listener.Addr().(*net.TCPAddr).Port)
}

func (e *desktopEndpoint) remember(path string) error {
	return savePorts(path, append([]string{e.currentPort()}, e.previous...))
}

func savePorts(path string, ports []string) error {
	if path == "" {
		return fmt.Errorf("无法定位端口配置目录")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".desktop-port-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	_, err = fmt.Fprintln(tmp, strings.Join(ports, "\n"))
	closeErr := tmp.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(tmp.Name(), path)
}

func (e *desktopEndpoint) serve() {
	if err := e.server.Serve(e.listener); err != nil && err != http.ErrServerClosed {
		log.Print(err)
	}
}

func serviceURL(line string) (*url.URL, error) {
	raw := strings.TrimRight(line, "\r\n")
	const prefix = "http://127.0.0.1:"
	p, err := strconv.ParseUint(strings.TrimPrefix(raw, prefix), 10, 16)
	if err != nil || p == 0 || raw != prefix+strconv.Itoa(int(p)) {
		return nil, fmt.Errorf("本地服务未返回有效的回环地址")
	}
	return url.Parse(raw)
}

var localTransport = &http.Transport{Proxy: nil, DisableCompression: true, DisableKeepAlives: true}

func workerUnavailable(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusServiceUnavailable)
	fmt.Fprint(w, `{"error":"生成服务暂不可用，请检查应用完整性后重启。工作流仍可编辑和导出。"}`)
}

func (e *desktopEndpoint) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	host := e.listener.Addr().String()
	if r.Host != host || (r.Method == "POST" && r.Header.Get("Origin") != "http://"+host) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}
	if e.local.Root != "" && e.local.Handle(w, r) {
		return
	}
	if e.startWorker != nil && e.target.Load() == nil {
		e.startWorker()
	}
	target := e.target.Load()
	if target == nil {
		workerUnavailable(w)
		return
	}
	proxy := httputil.ReverseProxy{Transport: localTransport, FlushInterval: -1, ErrorHandler: func(w http.ResponseWriter, _ *http.Request, _ error) { workerUnavailable(w) }, Rewrite: func(p *httputil.ProxyRequest) {
		p.Out.URL.Scheme = target.Scheme
		p.Out.URL.Host = target.Host
		p.Out.Host = target.Host
		if p.In.Method == "POST" {
			p.Out.Header.Set("Origin", target.String())
		}
	}}
	proxy.ServeHTTP(w, r)
}

// Only expose the recovery action after a conflict, never an arbitrary host or port.
func (s *Storage) WorkspaceState() map[string]bool {
	e := s.endpoint
	return map[string]bool{"alternate": len(e.previous) > 0, "changed": e.changed}
}

func (s *Storage) RestoreWorkspace() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	e := s.endpoint
	for i, p := range e.previous {
		l, err := net.Listen("tcp4", "127.0.0.1:"+p)
		if err != nil {
			continue
		}
		defer l.Close()
		// If the requested address becomes busy before relaunch, keep the active workspace.
		ports := []string{p, e.currentPort()}
		ports = append(ports, e.previous[:i]...)
		ports = append(ports, e.previous[i+1:]...)
		return savePorts(portFile(), ports)
	}
	return fmt.Errorf("之前的工作区仍被占用，请稍后重试")
}
