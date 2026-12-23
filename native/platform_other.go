//go:build !windows

package main

import (
	"errors"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/egoist/mygo"
)

func resourcesFor(exe string) string       { return filepath.Join(filepath.Dir(exe), "../Resources") }
func configureDesktop(*mygo.WindowOptions) {}

// Non-release Intel builds still use the developer’s Python.
func servicePython() string {
	for _, dir := range filepath.SplitList(os.Getenv("PATH")) {
		if !filepath.IsAbs(dir) {
			continue
		}
		bin := filepath.Join(dir, "python3")
		check := exec.Command(bin, "-B", "-c", "import sys; assert sys.version_info >= (3, 9); from PIL import Image, GifImagePlugin")
		check.Dir = "/"
		if check.Run() == nil {
			return bin
		}
	}
	// Without Pillow, static generation and Codex GIF output still work.
	return "python3"
}

func serviceCommand(resources, port string) *exec.Cmd {
	var cmd *exec.Cmd
	if runtime.GOARCH == "arm64" {
		cmd = exec.Command(filepath.Join(resources, "runtime/bin/python3"), "-EsB", "server.py", "--desktop")
		// Main and worker subprocesses must not use Python packages or configuration from the host.
		for _, item := range os.Environ() {
			if !strings.HasPrefix(item, "PYTHON") {
				cmd.Env = append(cmd.Env, item)
			}
		}
		cmd.Env = append(cmd.Env, "PYTHONNOUSERSITE=1", "PYTHONDONTWRITEBYTECODE=1")
	} else {
		cmd = exec.Command(servicePython(), "-B", "server.py", "--desktop")
		cmd.Env = os.Environ()
	}
	cmd.Dir = resources
	cmd.Env = append(cmd.Env, "PORT="+port)
	return cmd
}

func platformListener() (net.Listener, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}
	dir := filepath.Join(home, "Library", "Application Support", "Codex PixFlow", "ipc")
	if err = os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	info, err := os.Lstat(dir)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return nil, errors.New("MCP 通信目录需要仅当前用户可访问")
	}
	path := filepath.Join(dir, "app.sock")
	// The desktop service already owns the single-instance port. A leftover socket is stale.
	if info, err := os.Lstat(path); err == nil && info.Mode()&os.ModeSocket != 0 {
		if err = os.Remove(path); err != nil {
			return nil, err
		}
	}
	l, err := net.Listen("unix", path)
	if err != nil {
		return nil, err
	}
	return l, nil
}
