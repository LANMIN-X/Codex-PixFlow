//go:build windows

package main

import (
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"fmt"
	"net"
	"os"
	"os/exec"
	"os/user"
	"path/filepath"
	"strings"
	"syscall"

	"github.com/Microsoft/go-winio"
	"github.com/egoist/mygo"
	"golang.org/x/sys/windows"
)

func resourcesFor(exe string) string { return filepath.Join(filepath.Dir(exe), "Resources") }

func serviceCommand(resources, port string) *exec.Cmd {
	cmd := exec.Command(filepath.Join(resources, "runtime", "python.exe"), "-I", "-X", "utf8", "-B", "server.py", "--desktop")
	cmd.Dir = resources
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
	for _, item := range os.Environ() {
		if !strings.HasPrefix(strings.ToUpper(item), "PYTHON") {
			cmd.Env = append(cmd.Env, item)
		}
	}
	if os.Getenv("SSL_CERT_FILE") == "" {
		cmd.Env = append(cmd.Env, "SSL_CERT_FILE="+filepath.Join(resources, "runtime", "packages", "certifi", "cacert.pem"))
	}
	if os.Getenv("FLOW_DATA") == "" {
		cmd.Env = append(cmd.Env, "FLOW_DATA="+filepath.Join(os.Getenv("LOCALAPPDATA"), "Codex PixFlow", "Data"))
	}
	cmd.Env = append(cmd.Env, "PORT="+port)
	return cmd
}

func platformListener() (net.Listener, error) {
	u, err := user.Current()
	if err != nil {
		return nil, err
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}
	// Match the adapter's stable per-profile name. Only this SID can open the local pipe.
	name := fmt.Sprintf(`\\.\pipe\PixFlow-%x`, sha256.Sum256([]byte(home)))
	return winio.ListenPipe(name, &winio.PipeConfig{SecurityDescriptor: "D:P(A;;GA;;;" + u.Uid + ")"})
}

func configureDesktop(opts *mygo.WindowOptions) {
	opts.TitleBarStyle = mygo.TitleBarHidden
	opts.TitleBarHeight = 40
	opts.CornerRadius = 8
	opts.Width, opts.Height = 1140, 760
	opts.TrafficLightPosition = nil
	opts.Maximized = true
}

//go:embed windows/icon.png
var windowIcon []byte

var user32 = windows.NewLazySystemDLL("user32.dll")

type windowIconInfo struct {
	Image         string `json:"image"`
	DoubleClickMS int    `json:"doubleClickMS"`
}

func (*Bridge) WindowIcon() windowIconInfo {
	delay, _, _ := user32.NewProc("GetDoubleClickTime").Call()
	return windowIconInfo{"data:image/png;base64," + base64.StdEncoding.EncodeToString(windowIcon), int(delay)}
}

func (*Bridge) WindowMenu(doubleClick bool) error {
	w := mygo.FocusedWindow()
	if w == nil || !w.IsVisible() || w.IsMinimized() {
		return nil
	}
	if doubleClick {
		w.Close()
		return nil
	}
	// Let Windows handle Alt+Space, including menu placement, disabled items and keyboard navigation.
	const wmSysCommand, scKeyMenu, vkSpace = 0x0112, 0xf100, 0x20
	ok, _, err := user32.NewProc("PostMessageW").Call(w.NativeHandle(), wmSysCommand, scKeyMenu, vkSpace)
	if ok == 0 {
		return err
	}
	return nil
}
