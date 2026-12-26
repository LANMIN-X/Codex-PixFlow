package library

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const coreRevision = "a28985fdef9730fe6173b338d090beffb17c4318"
const onnxRevision = "4472b7362082ad9968fee890ca0f1e5aca36b93d"

type modelPart struct {
	name string
	size int
	sha  string
}

var coreWeight = modelPart{"Data/com.apple.CoreML/weights/weight.bin", 49419072, "fa60d9b6a155734f59029ebb882fd54e549bfaee3539c1a9cbd2cbbab64a0fed"}
var coreParts = []modelPart{
	{"Manifest.json", 617, "2883ae290c48fe916dc5ececac03a7d847fa277165a49ef5652fa1d2b9cb55f7"},
	{"Data/com.apple.CoreML/model.mlmodel", 399433, "44ac97a3efcfd52113183fb2862ff59cd0368e9ec2e30a90a54980dd11407042"},
	coreWeight,
}
var onnx = modelPart{"model_fp16.onnx", 49642442, "2df6223f206b5164e21f664ace61dabeb9bb6a49b8b5a3e00510b4807d0f5b04"}

func depthTotal() int {
	if runtime.GOOS == "windows" {
		return onnx.size
	}
	total := 0
	for _, p := range coreParts {
		total += p.size
	}
	return total
}
func (m *Manager) modelPath() string {
	if runtime.GOOS == "windows" {
		return filepath.Join(m.models, "Depth-"+onnxRevision[:12]+".onnx-model")
	}
	return filepath.Join(m.models, "Depth-"+coreRevision[:12]+".mlmodelc")
}
func (m *Manager) tool() string {
	if runtime.GOOS == "windows" {
		return filepath.Join(m.root, "bin", "onnxruntime.dll")
	}
	return filepath.Join(filepath.Dir(m.root), "MacOS", "PixDepth")
}
func (m *Manager) Available() bool {
	info, err := os.Lstat(m.tool())
	return err == nil && info.Mode().IsRegular() && (runtime.GOOS == "windows" || runtime.GOOS == "darwin" && info.Mode().Perm()&0111 != 0)
}
func (p modelPart) valid(path string) bool {
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() != int64(p.size) {
		return false
	}
	f, err := os.Open(path)
	if err != nil {
		return false
	}
	defer f.Close()
	h := sha256.New()
	n, err := io.Copy(h, io.LimitReader(f, int64(p.size)+1))
	return err == nil && n == int64(p.size) && hex.EncodeToString(h.Sum(nil)) == p.sha
}
func (m *Manager) cachedDepth() bool {
	path := m.modelPath()
	if info, err := os.Lstat(path); err != nil || !info.IsDir() {
		return false
	}
	if runtime.GOOS == "windows" {
		return onnx.valid(filepath.Join(path, onnx.name))
	}
	return compiledCoreReady(path)
}

// This pinned ML Program keeps its original FP16 blob in the compiled bundle.
// A leftover directory or metadata alone cannot be used for prediction.
func compiledCoreReady(path string) bool {
	for _, name := range []string{"coremldata.bin", "model.mil"} {
		info, err := os.Lstat(filepath.Join(path, name))
		if err != nil || !info.Mode().IsRegular() || info.Size() == 0 {
			return false
		}
	}
	weights := filepath.Join(path, "weights")
	info, err := os.Lstat(weights)
	return err == nil && info.IsDir() && coreWeight.valid(filepath.Join(weights, "weight.bin"))
}

var ErrModel = errors.New("请在「管理内置库」下载画质重建深度模型")

func (m *Manager) Ready() error {
	if !m.Available() {
		return errors.New("桌面版深度组件缺失，请检查安装包是否完整")
	}
	if !m.cachedDepth() {
		return ErrModel
	}
	return nil
}

func (m *Manager) installDepth(t *transfer, report progress) error {
	if !m.Available() {
		return errors.New("桌面版深度组件缺失，请检查安装包是否完整")
	}
	if m.cachedDepth() {
		return nil
	}
	if err := os.MkdirAll(m.models, 0700); err != nil {
		return err
	}
	if info, err := os.Lstat(m.models); err != nil || !info.IsDir() {
		return errors.New("深度模型缓存目录无效")
	}
	if runtime.GOOS == "windows" {
		return m.downloadONNX(t, report)
	}
	dir, err := os.MkdirTemp(m.models, ".depth-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(dir)
	pkg := filepath.Join(dir, "Depth.mlpackage")
	done := 0
	for _, part := range coreParts {
		target := filepath.Join(pkg, part.name)
		if err = os.MkdirAll(filepath.Dir(target), 0700); err != nil {
			return err
		}
		url := "https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/" + coreRevision + "/native/DepthAnythingV2SmallF16.mlpackage/" + part.name
		if err = m.downloadPart(t, url, target, part, done, report, false); err != nil {
			return fmt.Errorf("深度模型下载失败：%w", err)
		}
		done += part.size
	}
	if err = t.checkpoint(); err != nil {
		return err
	}
	compiled := filepath.Join(dir, "Depth.mlmodelc")
	if err = compileCore(t.ctx, m.tool(), pkg, compiled); err != nil {
		return err
	}
	if err = t.checkpoint(); err != nil {
		return err
	}
	if !compiledCoreReady(compiled) {
		return errors.New("编译后的深度模型校验失败")
	}
	dest := m.modelPath()
	if info, e := os.Lstat(dest); e == nil {
		if !info.IsDir() {
			return errors.New("深度模型缓存目录无效")
		}
		// Keep the old cache until the verified replacement is ready.
		old := filepath.Join(dir, "incomplete.mlmodelc")
		if err = os.Rename(dest, old); err != nil {
			return err
		}
		if err = os.Rename(compiled, dest); err != nil {
			return errors.Join(err, os.Rename(old, dest))
		}
		return nil
	} else if !os.IsNotExist(e) {
		return e
	}
	return os.Rename(compiled, dest)
}
func (m *Manager) downloadONNX(t *transfer, report progress) error {
	target := m.modelPath()
	if err := os.MkdirAll(target, 0700); err != nil {
		return err
	}
	if info, err := os.Lstat(target); err != nil || !info.IsDir() {
		return errors.New("深度模型目录无效")
	}
	dest := filepath.Join(target, onnx.name)
	var err error
	for _, host := range []string{"huggingface.co", "hf-mirror.com"} {
		if e := t.checkpoint(); e != nil {
			return e
		}
		addr := "https://" + host + "/onnx-community/depth-anything-v2-small/resolve/" + onnxRevision + "/onnx/" + onnx.name
		err = m.downloadPart(t, addr, dest+".part", onnx, 0, report, true)
		if err == nil {
			if err = t.checkpoint(); err != nil {
				return err
			}
			return os.Rename(dest+".part", dest)
		}
	}
	return fmt.Errorf("深度模型下载失败，请检查网络后重试：%w", err)
}
func modelRedirect(r *http.Request, via []*http.Request) error {
	if len(via) < 8 && r.URL.Scheme == "https" && r.URL.User == nil && contains(r.URL.Port(), "", "443") {
		for _, host := range []string{"huggingface.co", "hf.co", "hf-mirror.com"} {
			h := strings.ToLower(r.URL.Hostname())
			if h == host || strings.HasSuffix(h, "."+host) {
				return nil
			}
		}
	}
	return errors.New("深度模型重定向地址无效")
}
func (m *Manager) downloadPart(t *transfer, addr, dest string, p modelPart, base int, report progress, resume bool) error {
	offset := 0
	if info, err := os.Lstat(dest); err == nil {
		if !info.Mode().IsRegular() {
			return errors.New("深度模型缓存文件无效")
		}
		if p.valid(dest) {
			return report(base+p.size, depthTotal(), nil)
		}
		if resume && info.Size() < int64(p.size) {
			offset = int(info.Size())
		} else if err = os.Remove(dest); err != nil {
			return err
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	ctx, cancel := context.WithTimeout(t.ctx, 12*time.Minute)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, addr, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept-Encoding", "identity")
	if offset > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", offset))
	}
	client := *m.client
	if resume {
		client.CheckRedirect = modelRedirect
	}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case http.StatusOK:
		offset = 0
	case http.StatusPartialContent:
		if resp.Header.Get("Content-Range") != fmt.Sprintf("bytes %d-%d/%d", offset, p.size-1, p.size) {
			return errors.New("镜像返回的续传范围不符")
		}
	default:
		return fmt.Errorf("模型下载失败 HTTP %d", resp.StatusCode)
	}
	if resp.ContentLength > 0 && resp.ContentLength != int64(p.size-offset) {
		return errors.New("深度模型文件大小异常")
	}
	flags := os.O_WRONLY | os.O_CREATE | os.O_APPEND
	if offset == 0 {
		if err = os.Remove(dest); err != nil && !os.IsNotExist(err) {
			return err
		}
		flags = os.O_WRONLY | os.O_CREATE | os.O_EXCL
	}
	f, err := os.OpenFile(dest, flags, 0600)
	if err != nil {
		return err
	}
	err = func() error {
		chunk := make([]byte, 256<<10)
		for {
			if err := t.checkpoint(); err != nil {
				return err
			}
			n, err := resp.Body.Read(chunk)
			if n > 0 {
				offset += n
				if offset > p.size {
					return errors.New("深度模型文件大小异常")
				}
				if _, e := f.Write(chunk[:n]); e != nil {
					return e
				}
				if e := report(base+offset, depthTotal(), nil); e != nil {
					return e
				}
			}
			if err == io.EOF {
				break
			}
			if err != nil {
				return err
			}
		}
		if offset != p.size {
			return errors.New("深度模型下载中断")
		}
		return f.Sync()
	}()
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	if !p.valid(dest) {
		return errors.New("深度模型校验失败，请重新下载")
	}
	return nil
}
