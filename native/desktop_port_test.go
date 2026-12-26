package main

import (
	"imageflow/internal/desktop"
	"io"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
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
}

func TestDesktopOrigin(t *testing.T) {
	e, err := bindDesktop("", "0")
	if err != nil {
		t.Fatal(err)
	}
	e.local = &desktop.Service{Root: ".."}
	go e.serve()
	defer e.server.Close()
	origin := "http://" + e.listener.Addr().String()
	for _, test := range []struct {
		host, from string
		code       int
	}{{"", origin, 404}, {"", "http://invalid.example", 403}, {"invalid.example", origin, 403}, {"", "", 403}} {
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
