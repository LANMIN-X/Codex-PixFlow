package main

import (
	"bufio"
	_ "embed"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/locales/zh-Hans"
)

// Keep the origin stable so the WebView reopens the same IndexedDB drafts.
var candidate = "0"
var port = "17856"

func desktopProfile() string {
	if candidate == "1" {
		return "Codex PixFlow Candidate"
	}
	return "Codex PixFlow"
}

func init() {
	if candidate != "1" {
		return
	}
	port = "17865"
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

func startService(endpoint *desktopEndpoint) (func(), error) {
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	return launchService(endpoint, resourcesFor(exe))
}

func launchService(endpoint *desktopEndpoint, resources string) (func(), error) {
	cmd := serviceCommand(resources, "0")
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
	target, parseErr := serviceURL(line)
	if err != nil || parseErr != nil {
		stop()
		return nil, fmt.Errorf("本地服务启动失败，请检查 Python 运行环境和应用完整性")
	}
	endpoint.target.Store(target)
	done := make(chan struct{})
	go func() {
		defer close(done)
		if err := cmd.Wait(); err != nil {
			log.Print(err)
		}
		endpoint.target.CompareAndSwap(target, nil)
	}()
	return func() { endpoint.target.CompareAndSwap(target, nil); input.Close(); <-done }, nil
}

//go:embed startup.html
var startupHTML string

//go:embed brand/mark.svg
var mark string

//go:embed brand/wordmark.svg
var wordmark string

type Storage struct {
	endpoint *desktopEndpoint
	mu       sync.Mutex
	stop     func()
	closed   bool
}

func (s *Storage) close() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.closed = true
	if s.stop != nil {
		s.stop()
		s.stop = nil
	}
}

// Restart only the local service. Keep the window, drafts and profile intact.
func (s *Storage) RestartPython() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return fmt.Errorf("应用正在退出")
	}
	if s.stop != nil {
		s.stop()
	}
	var err error
	s.stop, err = startService(s.endpoint)
	return err
}

// Reveal only the active revision to the trusted desktop WebView. Never put
// the credential in process arguments, HTTP responses or diagnostic output.
func (*Storage) RevealAPIKey(revision string) (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return readAPIKey(resourcesFor(exe), revision)
}

func readAPIKey(resources, revision string) (string, error) {
	cmd := platformCommand(resources)
	if len(revision) != 32 || strings.ContainsAny(revision, "\r\n") || cmd.Args[len(cmd.Args)-1] != "launch" {
		return "", fmt.Errorf("当前配置不可查看")
	}
	cmd.Args[len(cmd.Args)-1] = "reveal-key"
	cmd.Dir = resources
	cmd.Stdin = strings.NewReader(revision + "\n")
	out, err := cmd.Output()
	if err != nil || len(out) == 0 || len(out) > 512 {
		return "", fmt.Errorf("无法查看 Key，请重新打开模型面板")
	}
	return string(out), nil
}

func (*Storage) ChooseFolder() (string, error) {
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
	setupDesktop(w, show)
	w.OnFocus(func() { alerts.setCount(0) })
	mygo.App.OnNotificationClick(func(string) { show() })
	items := []*mygo.MenuItem{
		{Label: "打开 Codex PixFlow", Click: func(*mygo.MenuItem, *mygo.Window) { show() }},
		mygo.Separator(),
		{Label: "退出 Codex PixFlow", Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }},
	}
	if runtime.GOOS == "windows" {
		items[0].Label, items[2].Label = "打开", "退出"
		items = []*mygo.MenuItem{items[0], items[2]}
	}
	tray, err := mygo.NewTray(mygo.TrayOptions{
		Icon: trayIcon, IconIsTemplate: true, ToolTip: "Codex PixFlow",
		Menu: mygo.NewMenu(items),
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
	storage := &Storage{}
	mygo.Bind(storage, alerts, bridge)
	mygo.App.WhenReady(func() {
		path := portFile()
		endpoint, err := bindDesktop(path, port)
		if err != nil {
			mygo.Dialog.Error("无法启动本地服务", err.Error())
			mygo.App.Quit()
			return
		}
		storage.endpoint = endpoint
		origin := "http://" + endpoint.listener.Addr().String()
		go endpoint.serve()
		mygo.App.OnQuit(func() { endpoint.server.Close(); storage.close() })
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
			err := storage.RestartPython()
			if err == nil {
				if err := endpoint.remember(path); err != nil {
					log.Print("无法保存本地端口：", err)
				}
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
