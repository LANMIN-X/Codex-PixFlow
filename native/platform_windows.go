//go:build windows

package main

import (
	_ "embed"
	"encoding/base64"
	"imageflow/internal/agent"
	"net"
	"os/user"
	"path/filepath"

	"github.com/Microsoft/go-winio"
	"github.com/egoist/mygo"
	"golang.org/x/sys/windows"
)

func resourcesFor(exe string) string { return filepath.Join(filepath.Dir(exe), "Resources") }

func platformListener() (net.Listener, error) {
	u, err := user.Current()
	if err != nil {
		return nil, err
	}
	name, err := agent.Address(candidate == "1")
	if err != nil {
		return nil, err
	}
	return winio.ListenPipe(name, &winio.PipeConfig{SecurityDescriptor: "D:P(A;;GA;;;" + u.Uid + ")"})
}

func prepareDesktop() bool {
	if err := startProfile(); err != nil {
		windows.MessageBox(0, windows.StringToUTF16Ptr(err.Error()), windows.StringToUTF16Ptr("Codex PixFlow 无法启动"), windows.MB_ICONERROR)
		return false
	}
	if activation == 0 {
		return false
	}
	mygo.Bind(&Updates{})
	return true
}

func setupDesktop(w *mygo.Window, show func()) {
	w.SetWindowButtonsTheme(mygo.ThemeDark)
	w.Page().OnContextMenu(func(e *mygo.ContextMenuEvent) {
		e.Menu = mygo.NewMenu([]*mygo.MenuItem{
			{Label: "刷新", Click: func(*mygo.MenuItem, *mygo.Window) { w.Page().Reload() }},
		})
	})
	go func() {
		for {
			result, err := windows.WaitForSingleObject(activation, windows.INFINITE)
			if err != nil || result != windows.WAIT_OBJECT_0 {
				return
			}
			mygo.RunOnMain(show)
		}
	}()
}

func configureDesktop(opts *mygo.WindowOptions) {
	opts.TitleBarHeight = 40
	opts.CornerRadius = 8
	opts.Width, opts.Height = 1140, 760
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
