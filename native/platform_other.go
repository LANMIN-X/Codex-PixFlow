//go:build !windows

package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"

	"github.com/egoist/mygo"
)

func resourcesFor(exe string) string { return filepath.Join(filepath.Dir(exe), "../Resources") }
func configureDesktop(opts *mygo.WindowOptions) {
	opts.Width, opts.Height = 1390, 890
	opts.TrafficLightPosition = &mygo.Point{X: 14, Y: 13}
}

func restartForPython() error {
	if runtime.GOOS != "darwin" || os.Getenv("FLOW_DATA") == "" && os.Getenv("FLOW_CODEX") == "" && os.Getenv("CODEX_HOME") == "" {
		mygo.App.Relaunch()
		return nil
	}
	// Launch Services does not inherit a custom data profile from the old process.
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	bundle := filepath.Clean(filepath.Join(filepath.Dir(exe), "../.."))
	args := []string{"-n"}
	for _, key := range []string{"FLOW_DATA", "FLOW_CODEX", "CODEX_HOME", "SSL_CERT_FILE"} {
		if value := os.Getenv(key); value != "" {
			args = append(args, "--env", key+"="+value)
		}
	}
	args = append(args, bundle)
	off := mygo.App.OnQuit(func() {
		if err := exec.Command("/usr/bin/open", args...).Run(); err != nil {
			fmt.Fprintln(os.Stderr, err)
		}
	})
	mygo.App.OnQuitCanceled(off)
	mygo.App.Quit()
	return nil
}

func prepareDesktop() bool {
	os.Setenv("PATH", "/opt/homebrew/bin:/usr/local/bin:"+os.Getenv("PATH"))
	mygo.Bind(&Updates{})
	return true
}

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

func platformCommand(resources string) *exec.Cmd {
	var cmd *exec.Cmd
	if runtime.GOARCH == "arm64" {
		cmd = exec.Command(filepath.Join(resources, "runtime/bin/python3"), "-I", "-S", "-B", "-X", "utf8", "backend/runtime_entry.py", "launch")
		cmd.Env = append(privatePythonEnv(), "PYTHONNOUSERSITE=1", "PYTHONDONTWRITEBYTECODE=1")
	} else {
		cmd = exec.Command(servicePython(), "-B", "server.py", "--desktop")
		cmd.Env = os.Environ()
	}
	return cmd
}

func platformListener() (net.Listener, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}
	dir := filepath.Join(home, "Library", "Application Support", desktopProfile(), "ipc")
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

func setupDesktop(w *mygo.Window, _ func()) {
	checking := false
	closeActive := func(*mygo.MenuItem, *mygo.Window) {
		if checking || w.IsDestroyed() || !w.IsVisible() {
			return
		}
		checking = true
		// The command asks the page first. The titlebar's red button keeps its native behavior.
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
			defer cancel()
			result, err := w.Page().EvalContext(ctx,
				"typeof window.requestFlowClose === 'function' ? window.requestFlowClose() : location.href === 'about:blank'")
			mygo.RunOnMain(func() {
				checking = false
				if canClose, _ := result.(bool); canClose && err == nil && !w.IsDestroyed() && w.IsVisible() {
					w.Close()
				}
			})
		}()
	}
	mygo.App.SetMenu(mygo.NewMenu([]*mygo.MenuItem{
		{Role: mygo.RoleAppMenu},
		{Role: mygo.RoleFileMenu, Submenu: []*mygo.MenuItem{
			{Label: "关闭", Accelerator: "CmdOrCtrl+W", Click: closeActive},
		}},
		{Role: mygo.RoleEditMenu},
		{Role: mygo.RoleViewMenu, Submenu: []*mygo.MenuItem{
			{Role: mygo.RoleReload},
			{Role: mygo.RoleForceReload},
			{Role: mygo.RoleToggleDevTools},
			mygo.Separator(),
			{Role: mygo.RoleToggleFullScreen},
		}},
		{Role: mygo.RoleWindowMenu},
	}))
}

func (b *Bridge) Install() error {
	return b.runAgent("install-agent")
}

func (b *Bridge) Uninstall() error {
	return b.runAgent("uninstall-agent")
}

func (b *Bridge) runAgent(action string) error {
	path, err := b.Command()
	if err != nil {
		return err
	}
	if out, err := exec.Command(path, action).CombinedOutput(); err != nil {
		return fmt.Errorf("%w %s", err, out)
	}
	return nil
}
