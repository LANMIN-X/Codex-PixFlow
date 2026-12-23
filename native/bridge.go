package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"time"

	"github.com/egoist/mygo"
)

// Only the desktop WebView can answer requests. No HTTP route or script execution.
type Bridge struct {
	pending sync.Map
}

type call struct {
	ID      string          `json:"id"`
	Request json.RawMessage `json:"request"`
}

var appCall = mygo.NewEvent[call]("pixflow-request")

func (b *Bridge) Reply(id, response string) error {
	pending, ok := b.pending.LoadAndDelete(id)
	if !ok {
		return errors.New("请求已失效")
	}
	pending.(chan string) <- response
	return nil
}

func (b *Bridge) serve(w *mygo.Window, c net.Conn) {
	defer c.Close()
	c.SetDeadline(time.Now().Add(100 * time.Second))
	var data json.RawMessage
	if err := json.NewDecoder(io.LimitReader(c, 16<<20)).Decode(&data); err != nil {
		json.NewEncoder(c).Encode(map[string]string{"error": "请求无效或超过 16 MiB"})
		return
	}
	var key [16]byte
	rand.Read(key[:])
	id := hex.EncodeToString(key[:])
	result := make(chan string, 1)
	b.pending.Store(id, result)
	defer b.pending.Delete(id)
	if err := appCall.Emit(w, call{id, data}); err != nil {
		json.NewEncoder(c).Encode(map[string]string{"error": err.Error()})
		return
	}
	select {
	case response := <-result:
		io.WriteString(c, response+"\n")
	case <-time.After(90 * time.Second):
		json.NewEncoder(c).Encode(map[string]string{"error": "窗口响应超时，请重新读取状态后再操作"})
	}
}

func (b *Bridge) listen(w *mygo.Window) (net.Listener, error) {
	l, err := platformListener()
	if err != nil {
		return nil, err
	}
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			go b.serve(w, c)
		}
	}()
	return l, nil
}

// Config always points into the bundle, even before the optional CLI is installed.
func (b *Bridge) Command() (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return filepath.Join(resourcesFor(exe), "backend/pixflow_mcp.py"), nil
}

func (b *Bridge) Install() error {
	return b.runAgent("install-agent")
}

func (b *Bridge) Uninstall() error {
	return b.runAgent("uninstall-agent")
}

func (b *Bridge) runAgent(action string) error {
	if runtime.GOOS == "windows" {
		return errors.New("Windows 预览版请使用 MCP 配置")
	}
	path, err := b.Command()
	if err != nil {
		return err
	}
	if out, err := exec.Command(path, action).CombinedOutput(); err != nil {
		return fmt.Errorf("%w %s", err, out)
	}
	return nil
}
