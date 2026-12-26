//go:build !windows

package main

import (
	"context"
	"errors"
	"imageflow/internal/agent"
	"net"
	"os"
	"path/filepath"
	"time"

	"github.com/egoist/mygo"
)

func resourcesFor(exe string) string { return filepath.Join(filepath.Dir(exe), "../Resources") }
func configureDesktop(opts *mygo.WindowOptions) {
	opts.Width, opts.Height = 1390, 890
	opts.TrafficLightPosition = &mygo.Point{X: 14, Y: 13}
}

func prepareDesktop() bool {
	os.Setenv("PATH", "/opt/homebrew/bin:/usr/local/bin:"+os.Getenv("PATH"))
	mygo.Bind(&Updates{})
	return true
}

func platformListener() (net.Listener, error) {
	path, err := agent.Address(candidate == "1")
	if err != nil {
		return nil, err
	}
	dir := filepath.Dir(path)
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

	// Only remove a stale socket. A busy HTTP port alone no longer identifies another instance.
	if info, err := os.Lstat(path); err == nil && info.Mode()&os.ModeSocket != 0 {
		if conn, dialErr := net.DialTimeout("unix", path, time.Second); dialErr == nil {
			conn.Close()
			return nil, errors.New("已有 PixFlow 实例正在使用 MCP")
		}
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
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	_, err = agent.Manage(resourcesFor(exe), action == "install-agent")
	return err
}
