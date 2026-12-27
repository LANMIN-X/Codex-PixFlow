package main

import (
	"errors"
	"fmt"
	"os"
	"os/user"
	"path/filepath"
	"strings"

	"github.com/egoist/mygo"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
	"imageflow/internal/desktop"
)

// A session-local event avoids MyGo's temporary socket and its 100-byte path limit.
var activation windows.Handle

func startProfile() error {
	u, err := user.Current()
	if err != nil {
		return err
	}
	name := windows.StringToUTF16Ptr("Local\\PixFlow-Show-" + u.Uid + "-" + candidate)
	event, err := windows.CreateEvent(nil, 0, 0, name)
	if errors.Is(err, windows.ERROR_ALREADY_EXISTS) {
		defer windows.CloseHandle(event)
		return windows.SetEvent(event)
	}
	if err != nil {
		return err
	}
	activation = event
	if os.Getenv("FLOW_DATA") == "" {
		exe, err := os.Executable()
		if err != nil {
			return err
		}
		dir, err := desktop.ProgramData(exe)
		if err != nil {
			return err
		}
		if installedAt(filepath.Dir(dir), exe) {
			if err := migrateProfile(dir); err != nil {
				return fmt.Errorf("迁移旧版数据失败，请关闭旧版并检查磁盘空间。原数据已保留。\n%w", err)
			}
		}
	}
	dir, err := desktop.DataDir()
	if err == nil {
		err = configureProfile(dir)
	}
	if err != nil {
		return fmt.Errorf("无法写入程序数据目录，请将 PixFlow 安装或解压到可写的本机文件夹。\n%w", err)
	}
	return nil
}

func configureProfile(dir string) error {
	tmp := filepath.Join(dir, "Temp")
	for key, path := range map[mygo.PathName]string{
		mygo.PathUserData: dir, mygo.PathCache: filepath.Join(dir, "Cache"),
		mygo.PathLogs: filepath.Join(dir, "Logs"), mygo.PathTemp: tmp,
	} {
		if err := os.MkdirAll(path, 0700); err != nil {
			return err
		}
		mygo.App.SetPath(key, path)
	}
	for _, path := range []string{dir, tmp} {
		f, err := os.CreateTemp(path, ".write-*")
		if err != nil {
			return err
		}
		if err = f.Close(); err != nil {
			return err
		}
		if err = os.Remove(f.Name()); err != nil {
			return err
		}
	}
	for key, value := range map[string]string{
		"FLOW_DATA": dir, "TMP": tmp, "TEMP": tmp, "TMPDIR": tmp,
		"LOCALAPPDATA": dir, "WEBVIEW2_USER_DATA_FOLDER": webProfile(dir),
	} {
		if err := os.Setenv(key, value); err != nil {
			return err
		}
	}
	return nil
}

func webProfile(dir string) string { return filepath.Join(dir, "Codex PixFlow", "WebView2") }

// Only an installation registered by setup may import the old user profile.
// Merely launching an extracted ZIP must never copy credentials to it.
func installedAt(root, exe string) bool {
	if !strings.EqualFold(filepath.Dir(exe), filepath.Join(root, "app")) {
		return false
	}
	key := "CodexPixFlow"
	if candidate == "1" {
		key = "PixFlowRuntimeCandidate"
	}
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Uninstall\`+key, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	path, _, err := k.GetStringValue("InstallLocation")
	return err == nil && strings.EqualFold(filepath.Clean(path), root)
}
