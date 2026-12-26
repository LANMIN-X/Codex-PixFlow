package resolution

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"io"
	"os"
	"path/filepath"
	"sync"
)

type Engine struct {
	dir      string
	mu       sync.RWMutex
	drafts   map[string]*draft
	savePure func(*image.NRGBA) error
	viewport viewport // only the offline replay tool can set a historical crop
}

func New(dir string) *Engine { return &Engine{dir: dir, drafts: make(map[string]*draft)} }
func rootAt(folder string) (*os.Root, error) {
	real, err := filepath.EvalSymlinks(folder)
	if err != nil {
		return nil, err
	}
	if !filepath.IsAbs(folder) || real != folder {
		return nil, errors.New("任务的原保存位置不可用")
	}
	return os.OpenRoot(folder)
}
func sub(parent *os.Root, name string, create, exclusive, secure bool) (*os.Root, error) {
	if create {
		if err := parent.Mkdir(name, 0700); err != nil && (exclusive || !os.IsExist(err)) {
			return nil, err
		}
	}
	s, err := parent.Lstat(name)
	if err != nil {
		return nil, err
	}
	if !s.IsDir() || !safeDir(s) || secure && !private(s) {
		return nil, errors.New("分块记录目录不是受信任的文件夹")
	}
	d, err := parent.OpenRoot(name)
	if err != nil {
		return nil, err
	}
	actual, err := d.Stat(".")
	if err != nil || !os.SameFile(s, actual) {
		d.Close()
		return nil, errors.New("分块目录已变化")
	}
	return d, nil
}
func read(root *os.Root, name string, limit int) ([]byte, error) {
	st, err := root.Lstat(name)
	if err != nil {
		return nil, err
	}
	if !st.Mode().IsRegular() || st.Size() <= 0 || st.Size() > int64(limit) {
		return nil, errors.New("分块记录文件类型或大小无效")
	}
	f, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	actual, err := f.Stat()
	if err != nil || !os.SameFile(st, actual) {
		return nil, errors.New("分块文件已变化")
	}
	b, err := io.ReadAll(io.LimitReader(f, int64(limit+1)))
	if err != nil {
		return nil, err
	}
	if int64(len(b)) != st.Size() {
		return nil, errors.New("读取分块时文件已变化")
	}
	return b, nil
}
func write(root *os.Root, name string, b []byte, replace bool) error {
	tmp := ".pixflow-write-" + token()
	f, err := root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(tmp)
	if _, err = f.Write(b); err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	if replace {
		err = root.Rename(tmp, name)
	} else {
		err = publish(root, tmp, name)
	}
	if err != nil {
		return err
	}
	return flushDir(root)
}
func immutable(root *os.Root, name string, raw []byte) error {
	if len(raw) == 0 || len(raw) > maxBlob {
		return errors.New("原片大小超过限制")
	}
	old, err := read(root, name, maxBlob)
	if os.IsNotExist(err) {
		return write(root, name, raw, false)
	}
	if err != nil {
		return err
	}
	if !bytes.Equal(old, raw) {
		return errors.New("已有原片内容不同，未覆盖")
	}
	return nil
}
func serialized(data any) ([]byte, error) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(data); err != nil {
		return nil, err
	}
	return bytes.TrimSpace(buf.Bytes()), nil
}
func (e *Engine) checkpoints(create bool) (*os.Root, error) {
	root, err := rootAt(e.dir)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	return sub(root, "resolution-checkpoints", create, false, true)
}
func (e *Engine) Remove(id string) error {
	if !jobPattern.MatchString(id) {
		return errors.New("续跑任务编号无效")
	}
	d, err := e.checkpoints(false)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	defer d.Close()
	info, err := d.Lstat(id)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	if !info.IsDir() || !safeDir(info) || !private(info) {
		return errors.New("拒绝删除异常续跑目录")
	}
	return d.RemoveAll(id)
}

type checkpoint struct {
	base      *os.Root
	data      M
	signature string
	key       []byte
}

func (c *checkpoint) close() { clear(c.key); c.base.Close() }
func loadKey(root *os.Root, create bool) ([]byte, error) {
	if create {
		if _, err := root.Lstat("key"); os.IsNotExist(err) {
			secret := make([]byte, 32)
			rand.Read(secret)
			defer clear(secret)
			raw, err := keyData(secret, true)
			if err != nil {
				return nil, err
			}
			if err = write(root, "key", raw, false); err != nil && !os.IsExist(err) {
				return nil, err
			}
		}
	}
	st, err := root.Lstat("key")
	if err != nil {
		return nil, err
	}
	if !private(st) {
		return nil, errors.New("续跑校验密钥权限无效")
	}
	b, err := read(root, "key", 4096)
	if err != nil {
		return nil, err
	}
	k, err := keyData(b, false)
	if err != nil || len(k) != 32 {
		return nil, errors.New("续跑校验密钥无效")
	}
	return k, nil
}
func (c *checkpoint) sign(data []byte) string {
	mac := hmac.New(sha256.New, c.key)
	mac.Write(data)
	return hex.EncodeToString(mac.Sum(nil))
}
func (c *checkpoint) save() error {
	body, err := serialized(c.data)
	if err != nil {
		return err
	}
	signature := c.sign(body)
	env := append([]byte(`{"data":`), body...)
	env = append(env, `,"signature":"`+signature+`"}`...)
	if len(env) > maxMeta {
		return errors.New("续跑记录超过安全上限")
	}
	if err = write(c.base, "manifest.json", env, true); err != nil {
		return err
	}
	c.signature = signature
	return nil
}
func (e *Engine) openCheckpoint(id string, create bool) (*checkpoint, error) {
	if !jobPattern.MatchString(id) {
		return nil, errors.New("续跑任务编号无效")
	}
	root, err := e.checkpoints(create)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	key, err := loadKey(root, create)
	if err != nil {
		return nil, err
	}
	dir, err := sub(root, id, create, create, true)
	if err != nil {
		clear(key)
		return nil, err
	}
	c := &checkpoint{base: dir, key: key}
	if create {
		return c, nil
	}
	if err = c.load(id); err != nil {
		c.close()
		return nil, err
	}
	return c, nil
}
func (c *checkpoint) load(id string) error {
	b, err := read(c.base, "manifest.json", maxMeta)
	if err != nil {
		return err
	}
	// Legacy manifests signed the exact compact, sorted data object. Preserve
	// numeric spelling (notably 0.0 vs 0) and non-ASCII text on verification.
	var env struct {
		Data      json.RawMessage
		Signature string
	}
	if json.Unmarshal(b, &env) != nil || !hmac.Equal([]byte(env.Signature), []byte(c.sign(env.Data))) {
		return errors.New("续跑记录校验失败")
	}
	c.signature = env.Signature
	dec := json.NewDecoder(bytes.NewReader(env.Data))
	dec.UseNumber()
	if err = dec.Decode(&c.data); err != nil {
		return err
	}
	d := c.data
	bad := errors.New("续跑记录与当前版本不兼容")
	if number(d["schema"]) != 1 || d["job"] != id || obj(d["params"]) == nil {
		return bad
	}
	switch d["algorithm"] {
	case smart:
		if _, ok := d["focusProtection"].(bool); !ok {
			return bad
		}
	case "tiled-edits-v1", "tiled-edits-v2", "tiled-edits-v3", native:
	default:
		return bad
	}
	n := number(d["tiles"])
	p, err := split(size(obj(d["source"])["size"]), n)
	if err != nil || p.Grid != size(d["grid"]) || list(d["accepted"]) == nil || len(list(d["accepted"])) > n {
		return bad
	}
	for i, v := range list(d["accepted"]) {
		row := obj(v)
		block := obj(row["block"])
		sel := number(block["selectedAttempt"])
		sz := size(block["returnedSize"])
		if len(row) != 3 || block["accepted"] != true || block["side"] != p.label(i) || sel < 1 || sel > len(list(block["attempts"])) || !hashPattern.MatchString(str(row["sha256"])) || min(sz[0], sz[1]) < 1 {
			return bad
		}
	}
	return nil
}
func (c *checkpoint) checked(i int) ([]byte, error) {
	name := "original"
	entry := obj(c.data["source"])
	if i >= 0 {
		name = fmt.Sprintf("tile-%02d", i)
		entry = obj(list(c.data["accepted"])[i])
	}
	raw, err := read(c.base, name, maxBlob)
	if err != nil {
		return nil, err
	}
	if len(raw) != number(entry["bytes"]) || sha(raw) != entry["sha256"] {
		return nil, errors.New("续跑原图或裁片已变动，未提交任何新请求")
	}
	return raw, nil
}
func (c *checkpoint) accept(i int, data []byte, block M) error {
	entries := list(c.data["accepted"])
	if len(entries) != i || block["accepted"] != true || len(data) == 0 || len(data) > maxBlob {
		return errors.New("无法保存已回图的裁片")
	}
	if err := write(c.base, fmt.Sprintf("tile-%02d", i), data, true); err != nil {
		return err
	}
	c.data["accepted"] = append(entries, M{"sha256": sha(data), "bytes": len(data), "block": block})
	delete(c.data, "lastStop")
	if err := c.save(); err != nil {
		c.data["accepted"] = entries
		return err
	}
	return nil
}
func (e *Engine) begin(id string, r M, raw []byte, p plan) (*checkpoint, error) {
	c, err := e.openCheckpoint(id, true)
	if err != nil {
		return nil, err
	}
	cfg := obj(r["resolution"])
	params := M{}
	for _, key := range []string{"prompt", "model", "effort", "imageModel"} {
		if v, ok := r[key]; ok {
			params[key] = v
		}
	}
	c.data = M{"schema": 1, "algorithm": smart, "job": id, "params": params, "tiles": len(p.Boxes), "grid": p.Grid, "neighborGuide": cfg["neighborGuide"] == true, "focusProtection": cfg["focusProtection"] != false, "source": M{"sha256": sha(raw), "bytes": len(raw), "size": p.Size}, "accepted": []any{}, "reports": []any{}, "legacy": false, "defaultModel": r["_resolution_default_model"]}
	if err = write(c.base, "original", raw, false); err == nil {
		err = c.save()
	}
	if err != nil {
		c.close()
		return nil, errors.Join(err, e.Remove(id))
	}
	return c, nil
}
