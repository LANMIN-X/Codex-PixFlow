package main

import (
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestBoundDesktopPort(t *testing.T) {
	path := filepath.Join(t.TempDir(), "profile", "desktop-port")
	busy, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer busy.Close()
	_, preferred, _ := net.SplitHostPort(busy.Addr().String())
	bind := func() *desktopEndpoint {
		e, err := bindDesktop(path, preferred)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { e.server.Close(); e.listener.Close() })
		if !e.listener.Addr().(*net.TCPAddr).IP.IsLoopback() {
			t.Fatal("external binding")
		}
		return e
	}
	first := bind()
	if err := first.remember(path); err != nil {
		t.Fatal(err)
	}
	addr := first.listener.Addr().String()
	if addr == busy.Addr().String() {
		t.Fatal("occupied port")
	}
	first.listener.Close()
	second := bind()
	if second.listener.Addr().String() != addr {
		t.Fatal("lost saved port")
	}
	third := bind()
	if third.listener.Addr().String() == addr {
		t.Fatal("occupied saved port")
	}
	if err := third.remember(path); err != nil {
		t.Fatal(err)
	}
	for _, s := range []string{"http://localhost:123", "http://127.0.0.1:0", "http://127.0.0.1:99999", "http://127.0.0.1:12/a", "http://127.0.0.1:12@remote"} {
		if _, err := serviceURL(s); err == nil {
			t.Fatal(s)
		}
	}
}

func TestDesktopOrigin(t *testing.T) {
	e, err := bindDesktop("", "0")
	if err != nil {
		t.Fatal(err)
	}
	go e.serve()
	defer e.server.Close()
	origin := "http://" + e.listener.Addr().String()
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Origin") != "http://"+r.Host {
			t.Error("invalid origin")
		}
		io.Copy(w, r.Body)
	}))
	defer backend.Close()
	u, err := serviceURL(backend.URL + "\r\n")
	if err != nil {
		t.Fatal(err)
	}
	e.target.Store(u)
	for _, test := range []struct {
		host, from string
		code       int
	}{{"", origin, 200}, {"", backend.URL, 403}, {"invalid.example", origin, 403}, {"", "", 403}} {
		req, _ := http.NewRequest("POST", origin+"/test", strings.NewReader("payload"))
		if test.host != "" {
			req.Host = test.host
		}
		req.Header.Set("Origin", test.from)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		b, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if resp.StatusCode != test.code || test.code == 200 && string(b) != "payload" {
			t.Fatal(test, resp.StatusCode)
		}
	}
}

func TestPackagedRestart(t *testing.T) {
	res := os.Getenv("PIXFLOW_TEST_RESOURCES")
	if res == "" {
		t.Skip("requires packaged service")
	}
	t.Setenv("FLOW_DATA", t.TempDir())
	t.Setenv("FLOW_CODEX", filepath.Join(t.TempDir(), "missing"))
	t.Setenv("CODEX_HOME", t.TempDir())
	e, err := bindDesktop("", "0")
	if err != nil {
		t.Fatal(err)
	}
	go e.serve()
	defer e.server.Close()
	origin := "http://" + e.listener.Addr().String()
	client := http.Client{Timeout: 10 * time.Second}
	for i := 0; i < 2; i++ {
		stop, err := launchService(e, res)
		if err != nil {
			t.Fatal(err)
		}
		func() {
			defer stop()
			for _, path := range []string{"/", "/python/status", "/bundled-nodes.js"} {
				resp, err := client.Get(origin + path)
				if err != nil {
					t.Fatal(err)
				}
				b, err := io.ReadAll(resp.Body)
				resp.Body.Close()
				if resp.StatusCode != 200 || err != nil || len(b) == 0 {
					t.Fatal(path, resp.StatusCode, err)
				}
			}
		}()
		resp, err := client.Get(origin + "/")
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != 503 {
			t.Fatal("stale service")
		}
	}
}

func TestRecoverWorkspace(t *testing.T) {
	t.Setenv("FLOW_DATA", t.TempDir())
	path := portFile()
	initial, err := bindDesktop(path, "0")
	if err != nil {
		t.Fatal(err)
	}
	defer initial.listener.Close()
	if err := initial.remember(path); err != nil {
		t.Fatal(err)
	}
	fallback, err := bindDesktop(path, "0")
	if err != nil {
		t.Fatal(err)
	}
	defer fallback.listener.Close()
	s := Storage{endpoint: fallback}
	if !s.WorkspaceState()["changed"] || !s.WorkspaceState()["alternate"] {
		t.Fatal("missing recovery")
	}
	if err := fallback.remember(path); err != nil {
		t.Fatal(err)
	}
	if s.RestoreWorkspace() == nil {
		t.Fatal("old port still occupied")
	}
	initial.listener.Close()
	if err := s.RestoreWorkspace(); err != nil {
		t.Fatal(err)
	}
	recovered, err := bindDesktop(path, "0")
	if err != nil {
		t.Fatal(err)
	}
	defer recovered.listener.Close()
	if recovered.currentPort() != initial.currentPort() || len(recovered.previous) != 1 || recovered.previous[0] != fallback.currentPort() {
		t.Fatal("lost a workspace")
	}
}
