//go:build windows

package main

import (
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/egoist/mygo"
)

// Set only by the release build. Never consult the Mac latest-release feed.
var windowsVersion string

const windowsFeed = "https://github.com/LANMIN-X/Codex-PixFlow/releases/download/windows-stable/"

//go:embed windows/update.pub
var windowsPublicKey string

var updateProgress = mygo.NewEvent[int]("update-progress")

type windowsManifest struct {
	Version   string
	Size      int64
	SHA256    string
	Signature string
}

type releaseInfo struct {
	Version string `json:"version"`
	Ready   bool   `json:"ready"`
	Message string `json:"message,omitempty"`
}

type Updates struct {
	mu        sync.Mutex
	available windowsManifest
	staged    string
}

func versionParts(v string) ([4]int, error) {
	var parts [4]int
	fields := strings.Split(v, ".")
	if len(fields) != 4 {
		return parts, errors.New("Windows 版本格式错误")
	}
	for i, s := range fields {
		n, err := strconv.ParseUint(s, 10, 16)
		if err != nil || strconv.FormatUint(n, 10) != s {
			return parts, errors.New("Windows 版本号无效")
		}
		parts[i] = int(n)
	}
	return parts, nil
}

func (m windowsManifest) newer() (bool, error) {
	key, err := base64.StdEncoding.DecodeString(strings.TrimSpace(windowsPublicKey))
	sig, e := base64.StdEncoding.DecodeString(m.Signature)
	digest, d := hex.DecodeString(m.SHA256)
	payload := fmt.Sprintf("Codex PixFlow application\nwindows-x64\n%s\n%d\n%s", m.Version, m.Size, m.SHA256)
	if err != nil || e != nil || d != nil || len(key) != ed25519.PublicKeySize || len(digest) != sha256.Size ||
		m.Size <= 0 || m.Size > 512<<20 || !ed25519.Verify(key, []byte(payload), sig) {
		return false, errors.New("Windows 更新清单签名或内容无效")
	}
	remote, err := versionParts(m.Version)
	if err != nil {
		return false, err
	}
	current, err := versionParts(windowsVersion)
	if err != nil {
		return false, err
	}
	for i, n := range remote {
		if n != current[i] {
			return n > current[i], nil
		}
	}
	return false, nil
}

func windowsAsset(ctx context.Context, name string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, windowsFeed+name, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Cache-Control", "no-cache")
	client := http.Client{CheckRedirect: func(r *http.Request, via []*http.Request) error {
		host := r.URL.Hostname()
		if len(via) > 5 || r.URL.Scheme != "https" || (host != "github.com" && !strings.HasSuffix(host, ".githubusercontent.com")) {
			return errors.New("更新地址无效")
		}
		return nil
	}}
	response, err := client.Do(req)
	if err != nil {
		return nil, errors.New("无法连接 GitHub，请检查网络后重试")
	}
	return response, nil
}

func (u *Updates) Check(ctx context.Context) (releaseInfo, error) {
	u.mu.Lock()
	defer u.mu.Unlock()
	if windowsVersion == "" {
		return releaseInfo{Message: "预览版不检查正式版更新"}, nil
	}
	if u.staged != "" {
		return releaseInfo{Version: u.available.Version, Ready: true}, nil
	}
	u.available = windowsManifest{}
	ctx, cancel := context.WithTimeout(ctx, 25*time.Second)
	defer cancel()
	resp, err := windowsAsset(ctx, "windows-x64.json")
	if err != nil {
		return releaseInfo{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return releaseInfo{Message: "Windows 更新尚未发布"}, nil
	}
	if resp.StatusCode != http.StatusOK {
		return releaseInfo{}, fmt.Errorf("检查 Windows 更新失败（%d）", resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, 8193))
	var m windowsManifest
	if err != nil || len(data) > 8192 || json.Unmarshal(data, &m) != nil {
		return releaseInfo{}, errors.New("Windows 更新清单无效")
	}
	newer, err := m.newer()
	if err != nil || !newer {
		return releaseInfo{}, err
	}
	u.available = m
	return releaseInfo{Version: m.Version}, nil
}

func (u *Updates) Install(ctx context.Context, version string) error {
	u.mu.Lock()
	defer u.mu.Unlock()
	m := u.available
	if version == "" || version != m.Version || u.staged != "" {
		return errors.New("请重新检查版本")
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	name := "Codex-PixFlow-" + m.Version[:strings.LastIndex(m.Version, ".")] + "-windows-x64-Setup.exe"
	resp, err := windowsAsset(ctx, name)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK || (resp.ContentLength >= 0 && resp.ContentLength != m.Size) {
		return errors.New("Windows 安装包不可用或大小不符")
	}
	dir, err := os.MkdirTemp("", "PixFlow-Update-")
	if err != nil {
		return err
	}
	defer func() {
		if u.staged == "" {
			os.RemoveAll(dir)
		}
	}()
	path := filepath.Join(dir, name)
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	w := mygo.CallerWindow(ctx)
	h := sha256.New()
	out := io.MultiWriter(f, h)
	var done int64
	last := -1
	for done < m.Size {
		n, e := io.CopyN(out, resp.Body, min(256<<10, m.Size-done))
		if e != nil {
			f.Close()
			return errors.New("下载中断，请重试")
		}
		done += n
		percent := int(done * 100 / m.Size)
		if w != nil && percent != last {
			updateProgress.Emit(w, percent)
			last = percent
		}
	}
	extra, e := io.CopyN(io.Discard, resp.Body, 1)
	if f.Close() != nil || extra != 0 || e != io.EOF || hex.EncodeToString(h.Sum(nil)) != m.SHA256 {
		return errors.New("安装包完整性校验失败")
	}
	u.staged = path
	return nil
}

func (u *Updates) Restart() error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.staged == "" {
		return errors.New("请先下载更新")
	}
	f, err := os.Open(u.staged)
	if err != nil {
		return errors.New("请重新下载更新")
	}
	defer f.Close()
	h := sha256.New()
	n, err := io.Copy(h, io.LimitReader(f, u.available.Size+1))
	if err != nil || n != u.available.Size || hex.EncodeToString(h.Sum(nil)) != u.available.SHA256 {
		return errors.New("安装包已改变，已停止更新")
	}
	cmd := exec.Command(u.staged)
	cmd.Dir = filepath.Dir(u.staged)
	if err := cmd.Start(); err != nil {
		return errors.New("无法打开 Windows 安装程序")
	}
	_ = cmd.Process.Release()
	mygo.App.Quit()
	return nil
}
