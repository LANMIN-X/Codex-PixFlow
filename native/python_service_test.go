package main

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestPackagedPythonService(t *testing.T) {
	if runtime.GOARCH != "arm64" {
		t.Skip("Apple Silicon release runtime")
	}
	resources := os.Getenv("PIXFLOW_TEST_RESOURCES")
	if resources == "" {
		t.Skip("set PIXFLOW_TEST_RESOURCES to Resources from the signed archive")
	}
	home := t.TempDir()
	poison := filepath.Join(home, "poison")
	if err := os.Mkdir(poison, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(poison, "python3"), []byte("#!/bin/sh\nexit 99\n"), 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("HOME", home)
	t.Setenv("FLOW_DATA", filepath.Join(home, "images"))
	t.Setenv("FLOW_CODEX", filepath.Join(home, "never-run-codex"))
	t.Setenv("PATH", poison)
	t.Setenv("PYTHONHOME", poison)
	t.Setenv("PYTHONPATH", poison)

	cmd := serviceCommand(resources, "0")
	if cmd.Path != filepath.Join(resources, "runtime/bin/python3") {
		t.Fatalf("expected packaged interpreter, got %s", cmd.Path)
	}
	for _, e := range cmd.Env {
		if strings.HasPrefix(e, "PYTHONHOME=") || strings.HasPrefix(e, "PYTHONPATH=") {
			t.Fatalf("host Python setting leaked into service subprocess")
		}
	}
	stdin, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { stdin.Close(); cmd.Wait() }()
	result := make(chan string, 1)
	go func() { line, _ := bufio.NewReader(stdout).ReadString('\n'); result <- strings.TrimSpace(line) }()
	var origin string
	select {
	case origin = <-result:
	case <-time.After(10 * time.Second):
		cmd.Process.Kill()
		t.Fatal("bundled Python service did not start")
	}
	if !strings.HasPrefix(origin, "http://127.0.0.1:") {
		t.Fatalf("expected local service, got %q", origin)
	}
	client := &http.Client{Transport: &http.Transport{}, Timeout: 5 * time.Second}
	response, err := client.Get(origin + "/image-api/status")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	var status struct {
		AppVersion   string
		LocalGIF     bool
		UIPlanning   bool
		DepthRebuild bool
	}
	if err := json.NewDecoder(response.Body).Decode(&status); err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != http.StatusOK || status.AppVersion == "" || status.LocalGIF || status.UIPlanning || status.DepthRebuild {
		t.Fatalf("unexpected first-launch image capabilities: HTTP %d, %+v", response.StatusCode, status)
	}
}

func TestRevealActiveAPIKey(t *testing.T) {
	resources := os.Getenv("PIXFLOW_TEST_RESOURCES")
	if resources == "" || runtime.GOOS != "darwin" || runtime.GOARCH != "arm64" {
		t.Skip("requires Mac bundle")
	}
	home := t.TempDir()
	t.Setenv("FLOW_DATA", home)
	revision := strings.Repeat("a", 32)
	fixture := `{"active":"","profiles":{"":{"key":"fixture-local-only","revision":"` + revision + `","model":"example","quality":"auto"}}}`
	if err := os.WriteFile(filepath.Join(home, "images-api.json"), []byte(fixture), 0600); err != nil {
		t.Fatal(err)
	}
	if value, err := readAPIKey(resources, revision); err != nil || value != "fixture-local-only" {
		t.Fatal("cannot reveal fixture key", err)
	}
	if value, err := readAPIKey(resources, strings.Repeat("b", 32)); err == nil || value != "" {
		t.Fatal("stale revision accepted")
	}
}
