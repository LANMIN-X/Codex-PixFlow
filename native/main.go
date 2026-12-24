package main

import (
	"bufio"
	_ "embed"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/locales/zh-Hans"
)

// Keep the origin stable so the WebView reopens the same IndexedDB drafts.
var candidate = "0"
var port = "17856"
var origin = "http://127.0.0.1:" + port

func desktopProfile() string {
	if candidate == "1" {
		return "Codex PixFlow Candidate"
	}
	return "Codex PixFlow"
}

// Launch Services may discard inherited environment variables. Carry only the three
// profile paths across an explicit relaunch, using MyGo's supported argument channel.
const reopenFlag = "--pixflow-reopen"

var profileKeys = []string{"FLOW_DATA", "FLOW_CODEX", "CODEX_HOME"}

func init() {
	if len(os.Args) == 3 && os.Args[1] == reopenFlag {
		var paths map[string]string
		if json.Unmarshal([]byte(os.Args[2]), &paths) == nil {
			for _, key := range profileKeys {
				if path := paths[key]; path != "" {
					os.Setenv(key, path)
				}
			}
		}
	}
	if candidate != "1" {
		return
	}
	port = "17865"
	origin = "http://127.0.0.1:" + port
	if os.Getenv("FLOW_DATA") == "" {
		base, err := os.UserConfigDir()
		if base == "" || err != nil {
			panic("无法确定候选数据目录")
		}
		if local := os.Getenv("LOCALAPPDATA"); local != "" {
			base = local
		}
		os.Setenv("FLOW_DATA", filepath.Join(base, desktopProfile(), "Data"))
	}
}

// Both WebViews launch the same server and keep its origin stable across restarts.
func serviceCommand(resources, port string) *exec.Cmd {
	cmd := platformCommand(resources)
	cmd.Dir = resources
	cmd.Env = append(cmd.Env, "PORT="+port)
	return cmd
}

func privatePythonEnv() []string {
	var env []string
	for _, item := range os.Environ() {
		if !strings.HasPrefix(strings.ToUpper(item), "PYTHON") {
			env = append(env, item)
		}
	}
	return env
}

func startService() (func(), error) {
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	resources := resourcesFor(exe)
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
	if err != nil || strings.TrimSuffix(strings.TrimSuffix(line, "\n"), "\r") != origin {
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

func (Storage) ChoosePython() (string, error) {
	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{Title: "选择 Python 解释器", ButtonLabel: "选择"})
	if err != nil || len(paths) == 0 {
		return "", err
	}
	return paths[0], nil
}

func (Storage) RestartPython() error {
	paths := map[string]string{}
	for _, key := range profileKeys {
		if value := os.Getenv(key); value != "" {
			paths[key] = value
		}
	}
	data, err := json.Marshal(paths)
	if err != nil {
		return err
	}
	mygo.App.Relaunch(reopenFlag, string(data))
	return nil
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
	setupDesktop(w, show)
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

func main() {
	mygo.App.SetLanguages("zh-Hans")
	alerts := &TaskAlerts{}
	bridge := &Bridge{}
	if !prepareDesktop() {
		return
	}
	mygo.Bind(Storage{}, alerts, bridge)
	mygo.App.WhenReady(func() {
		opts := mygo.WindowOptions{
			Title:    "Codex PixFlow",
			MinWidth: 920, MinHeight: 620,
			TitleBarStyle:   mygo.TitleBarHidden,
			BackgroundColor: "#171717",
			Page:            mygo.PageOptions{TrustedOrigins: []string{origin}, BackgroundThrottling: mygo.ThrottlingOff},
		}
		configureDesktop(&opts)
		w := mygo.NewWindow(opts)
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
