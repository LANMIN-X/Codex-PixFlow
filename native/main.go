package main

import (
	"bufio"
	"context"
	_ "embed"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/locales/zh-Hans"
)

// Keep the origin stable so WKWebView reopens the same IndexedDB drafts.
const port = "17856"
const origin = "http://127.0.0.1:" + port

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

func startService() (func(), error) {
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	resources := filepath.Join(filepath.Dir(exe), "../Resources")
	cmd := serviceCommand(resources, port)
	cmd.Stderr = os.Stderr
	input, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	output, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	if err = cmd.Start(); err != nil {
		return nil, err
	}
	stop := func() {
		input.Close()
		if err := cmd.Wait(); err != nil {
			log.Print(err)
		}
	}
	line, err := bufio.NewReader(output).ReadString('\n')
	if err != nil || line != origin+"\n" {
		stop()
		return nil, fmt.Errorf("本地服务无法启动，请检查端口 %s 是否已被占用；仍失败请重新解压应用。%s", port, line)
	}
	return stop, nil
}

//go:embed startup.html
var startupHTML string

//go:embed brand/mark.svg
var mark string

//go:embed brand/wordmark.svg
var wordmark string

type Storage struct{}

func (Storage) ChooseFolder() (string, error) {
	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{
		Title: "选择图片保存位置", ButtonLabel: "选择文件夹", Directory: true, CreateDirectories: true,
	})
	if err != nil || len(paths) == 0 {
		return "", err
	}
	return paths[0], nil
}

type saveResult struct {
	URL   string `json:"url"`
	Path  string `json:"path"`
	Error string `json:"error"`
}

var psdSaved = mygo.NewEvent[saveResult]("psd-save")

func setupDownloads(w *mygo.Window) {
	type destination struct {
		path string
		psd  bool
	}
	pending := map[string]destination{}
	notify := func(url string, dest destination, err error) {
		if !dest.psd {
			if err != nil {
				mygo.Dialog.Error("保存失败", err.Error())
			}
			return
		}
		result := saveResult{URL: url, Path: dest.path}
		if err != nil {
			result.Error = err.Error()
		}
		if err := psdSaved.Emit(w, result); err != nil {
			log.Print(err)
		}
	}
	w.Page().OnWillDownload(func(e *mygo.DownloadEvent) {
		ext := strings.ToLower(filepath.Ext(e.SuggestedName))
		dest := destination{psd: ext == ".psd"}
		opts := mygo.SaveDialogOptions{
			Parent: w, Title: "保存文件", DefaultPath: e.Path, CreateDirectories: true,
		}
		if dest.psd {
			opts.Title = "保存分层 PSD"
		}
		if len(ext) > 1 {
			opts.Filters = []mygo.FileFilter{{Name: strings.ToUpper(ext[1:]), Extensions: []string{ext[1:]}}}
		}
		path, err := mygo.Dialog.Save(opts)
		if err != nil || path == "" {
			e.PreventDefault()
			notify(e.URL, dest, err)
			return
		}
		// WebKit removes its destination before writing. Replace an existing file only after success.
		tmp, err := os.CreateTemp(filepath.Dir(path), ".pixflow-*")
		if err != nil {
			e.PreventDefault()
			notify(e.URL, dest, err)
			return
		}
		tmp.Close()
		e.Path = tmp.Name()
		dest.path = path
		pending[e.Path] = dest
	})
	w.Page().OnDownloadDone(func(d *mygo.Download) {
		dest, ok := pending[d.Path]
		if !ok {
			return
		}
		delete(pending, d.Path)
		err := d.Err
		if err == nil {
			err = os.Rename(d.Path, dest.path)
		}
		if err != nil {
			os.Remove(d.Path)
		}
		notify(d.URL, dest, err)
	})
}

//go:embed tray.png
var trayIcon []byte

func setupTray(w *mygo.Window, alerts *TaskAlerts) {
	show := func() {
		mygo.App.Show()
		if w.IsMinimized() {
			w.Restore()
		}
		w.Show()
		w.Focus()
	}
	w.OnFocus(func() { alerts.setCount(0) })
	mygo.App.OnNotificationClick(func(string) { show() })
	tray, err := mygo.NewTray(mygo.TrayOptions{
		Icon: trayIcon, IconIsTemplate: true, ToolTip: "Codex PixFlow",
		Menu: mygo.NewMenu([]*mygo.MenuItem{
			{Label: "打开 Codex PixFlow", Click: func(*mygo.MenuItem, *mygo.Window) { show() }},
			mygo.Separator(),
			{Label: "退出 Codex PixFlow", Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }},
		}),
	})
	if err != nil {
		mygo.Dialog.Error("无法创建状态栏图标", err.Error()+"。关闭窗口将退出应用。")
		return
	}
	alerts.tray = tray
	quitting := false
	mygo.App.OnBeforeQuit(func(*mygo.QuitEvent) { quitting = true })
	mygo.App.OnQuitCanceled(func() { quitting = false })
	mygo.App.OnWillQuit(func(*mygo.QuitEvent) { tray.Destroy() })
	mygo.App.OnActivate(func(visible bool) {
		if !quitting && !visible {
			show()
		}
	})
	w.OnClose(func(e *mygo.CloseEvent) {
		if !quitting {
			e.PreventDefault()
			w.Hide()
		}
	})
}

func setupMenu(w *mygo.Window) {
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

func main() {
	mygo.App.SetLanguages("zh-Hans")
	alerts := &TaskAlerts{}
	bridge := &Bridge{}
	mygo.Bind(Storage{}, &Updates{}, alerts, bridge)
	os.Setenv("PATH", "/opt/homebrew/bin:/usr/local/bin:"+os.Getenv("PATH"))
	mygo.App.WhenReady(func() {
		w := mygo.NewWindow(mygo.WindowOptions{
			Title: "Codex PixFlow",
			Width: 1390, Height: 890, MinWidth: 920, MinHeight: 620,
			TitleBarStyle:        mygo.TitleBarHidden,
			TrafficLightPosition: &mygo.Point{X: 14, Y: 13},
			BackgroundColor:      "#171717",
			Page:                 mygo.PageOptions{TrustedOrigins: []string{origin}, BackgroundThrottling: mygo.ThrottlingOff},
		})
		setupMenu(w)
		setupDownloads(w)
		setupScrollSource(w)
		setupTray(w, alerts)
		w.Page().LoadHTML(strings.NewReplacer("{{mark}}", mark, "{{wordmark}}", wordmark).Replace(startupHTML), "")
		go func() {
			stop, err := startService()
			if err == nil {
				mygo.App.OnQuit(stop)
				listener, listenErr := bridge.listen(w)
				if listenErr != nil {
					mygo.RunOnMain(func() { mygo.Dialog.Error("无法启动本机 MCP", listenErr.Error()) })
				} else {
					mygo.App.OnQuit(func() { listener.Close() })
				}
			}
			mygo.RunOnMain(func() {
				if w.IsDestroyed() {
					return
				}
				if err == nil {
					err = w.Page().LoadURL(origin + "/")
				}
				if err != nil {
					mygo.Dialog.Error("Codex PixFlow 启动失败", err.Error())
					mygo.App.Quit()
				}
			})
		}()
		w.Page().OnWillNavigate(func(e *mygo.NavigateEvent) {
			if e.URL != origin+"/" {
				e.PreventDefault()
			}
		})
	})
	mygo.App.OnWindowAllClosed(mygo.App.Quit)
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
