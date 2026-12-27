package codex

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/windows"
	"imageflow/internal/winprofile"
)

func platform(cmd *exec.Cmd) {
	winprofile.External(cmd)
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
}
func executable(path string) bool {
	f, err := os.Stat(path)
	return filepath.IsAbs(path) && err == nil && f.Mode().IsRegular()
}
func candidates(dir string) ([]string, error) {
	if path, err := exec.LookPath("codex.exe"); err == nil {
		return []string{path}, nil
	}
	npm := filepath.Join(os.Getenv("APPDATA"), "npm", "node_modules", "@openai", "codex")
	roots, _ := filepath.Glob(filepath.Join(npm, "node_modules", "@openai", "codex-win32-*"))
	roots = append([]string{npm}, roots...)
	archs := []string{"x86_64", "aarch64"}
	if os.Getenv("PROCESSOR_ARCHITEW6432") == "ARM64" {
		archs[0], archs[1] = archs[1], archs[0]
	}
	for _, arch := range archs {
		for _, root := range roots {
			path := filepath.Join(root, "vendor", arch+"-pc-windows-msvc", "codex", "codex.exe")
			if executable(path) {
				return []string{path}, nil
			}
		}
	}
	ps := filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
	if !filepath.IsAbs(ps) {
		return nil, exec.ErrNotFound
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	data, err := command(ctx, dir, ps, "-NoProfile", "-NonInteractive", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8; (Get-AppxPackage OpenAI.Codex).InstallLocation").Output()
	path := filepath.Join(strings.TrimSpace(string(data)), "app", "resources", "codex.exe")
	if err == nil && executable(path) {
		return []string{path}, nil
	}
	return nil, exec.ErrNotFound
}

func isolate(cmd *exec.Cmd) {
	cmd.Cancel = func() error {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		kill := exec.CommandContext(ctx, filepath.Join(os.Getenv("SystemRoot"), "System32", "taskkill.exe"), "/PID", strconv.Itoa(cmd.Process.Pid), "/T", "/F")
		platform(kill)
		if err := kill.Run(); err != nil {
			return cmd.Process.Kill()
		}
		return nil
	}
}
