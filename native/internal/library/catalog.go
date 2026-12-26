package library

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"imageflow/internal/mirror"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"time"
)

func digest(data []byte) string { h := sha256.Sum256(data); return hex.EncodeToString(h[:]) }
func readFile(path string, limit int) ([]byte, error) {
	info, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Size() > int64(limit) {
		return nil, errors.New("文件大小或类型无效")
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, int64(limit)+1))
	if err != nil {
		return nil, err
	}
	if len(b) > limit {
		return nil, errors.New("文件过大")
	}
	return b, nil
}
func writeFile(path string, data []byte) error {
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	if info, err := os.Lstat(dir); err != nil || !info.IsDir() {
		return errors.New("缓存目录无效")
	}
	f, err := os.CreateTemp(dir, ".pixflow-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(data)
	if err == nil {
		err = f.Sync()
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}

func webp(b []byte) bool { return len(b) >= 12 && string(b[:4]) == "RIFF" && string(b[8:12]) == "WEBP" }
func (m *Manager) cover(kind, key string) []byte {
	if !hashRE.MatchString(key) {
		return nil
	}
	var dirs []string
	switch kind {
	case "styles":
		dirs = []string{filepath.Join(m.root, "frontend", "style-thumbnails"), m.cache}
	case "local-previews":
		for _, name := range []string{"Vane Local Previews", "Community Style Previews"} {
			dirs = append(dirs, filepath.Join(m.previews, name, "images"))
		}
	case "style-covers":
		dirs = []string{filepath.Join(m.cache, "style-covers-v1")}
	}
	for _, dir := range dirs {
		b, err := readFile(filepath.Join(dir, key+".webp"), maxCover)
		if err == nil && webp(b) && digest(b) == key {
			return b
		}
	}
	return nil
}
func (m *Manager) legacy() []object {
	items := []object{}
	idx := map[string]int{}
	for _, name := range []string{"catalog.json", "vane-catalog.json", "style-catalog.json"} {
		raw, err := readFile(filepath.Join(m.cache, name), maxCatalog)
		if err != nil {
			continue
		}
		catalog, err := parse("legacy", raw)
		if err != nil {
			continue
		}
		for _, v := range list(catalog["presets"]) {
			item := obj(v)
			key := str(item["name"])
			if i, ok := idx[key]; ok {
				items[i] = item
			} else {
				idx[key] = len(items)
				items = append(items, item)
			}
		}
	}
	return items
}
func (m *Manager) workflows() (object, error) {
	data, err := readFile(filepath.Join(m.root, "frontend", "workflows.json"), maxCatalog)
	if err != nil {
		return nil, err
	}
	bundled, err := parse("workflows", data)
	if err != nil {
		return nil, err
	}
	result := object{"catalog": bundled, "bundled": true, "stale": false}
	raw, err := readFile(filepath.Join(m.cache, "workflows.json"), maxCatalog)
	if os.IsNotExist(err) {
		return result, nil
	}
	var local object
	if err == nil {
		local, err = parse("workflows", raw)
	}
	if err != nil {
		result["warning"] = "已使用内置模板，无法读取工作流缓存。" + err.Error()
		return result, nil
	}
	if compatible(bundled, local) && version(local) >= version(bundled) && !reflect.DeepEqual(local, bundled) {
		result["catalog"] = local
		result["bundled"] = false
	}
	return result, nil
}

type gallery struct {
	Catalog object            `json:"catalog"`
	Covers  map[string]string `json:"covers"`
}

func entries(catalog object) map[string]object {
	result := map[string]object{}
	for _, v := range list(catalog["presets"]) {
		p := obj(v)
		if has(p, "cover") {
			result[str(p["image"])] = obj(p["cover"])
		}
	}
	return result
}
func (m *Manager) gallery() (gallery, error) {
	b, err := readFile(filepath.Join(m.cache, galleryIndex), 16<<20)
	if os.IsNotExist(err) {
		return gallery{}, nil
	}
	if err != nil {
		return gallery{}, err
	}
	var g gallery
	bad := errors.New("风格库缓存格式无效，请重新下载")
	if decode(b, &g) != nil || g.Covers == nil || !versionRE.MatchString(str(g.Catalog["version"])) || validateStyles(g.Catalog) != nil || validateGallery(g.Catalog) != nil {
		return gallery{}, bad
	}
	wanted := entries(g.Catalog)
	if len(wanted) != len(g.Covers) {
		return gallery{}, bad
	}
	for id := range wanted {
		if !hashRE.MatchString(g.Covers[id]) {
			return gallery{}, bad
		}
	}
	return g, nil
}
func (m *Manager) readyCovers(g gallery) map[string]string {
	ready := map[string]string{}
	checked := map[string]bool{}
	for k, d := range g.Covers {
		if _, ok := checked[d]; !ok {
			checked[d] = m.cover("style-covers", d) != nil
		}
		if checked[d] {
			ready[k] = d
		}
	}
	return ready
}
func (m *Manager) cached(name string) (object, error) {
	if name == "workflows" {
		return m.workflows()
	}
	g, err := m.gallery()
	if err != nil {
		return nil, err
	}
	covers := m.readyCovers(g)
	return object{"catalog": g.Catalog, "bundled": false, "legacy": m.legacy(), "previews": covers, "coverCount": len(covers), "missing": len(g.Covers) - len(covers)}, nil
}
func (m *Manager) check(ctx context.Context, name string) (object, error) {
	data, err := m.officialCatalog(ctx, versions[name])
	if err != nil {
		return nil, err
	}
	incoming, err := parse(name, data)
	if err != nil {
		return nil, err
	}
	m.rememberCatalog(name, data)
	result := object{"update": nil}
	var local object
	if name == "workflows" {
		doc, err := m.workflows()
		if err != nil {
			return nil, err
		}
		local = obj(doc["catalog"])
		if !compatible(local, incoming) {
			return result, nil
		}
	} else {
		g, err := m.gallery()
		if err != nil {
			return nil, err
		}
		local = g.Catalog
		result["missing"] = len(g.Covers) - len(m.readyCovers(g))
	}
	if version(incoming) >= version(local) && !reflect.DeepEqual(local, incoming) {
		result["update"] = incoming["version"]
	}
	return result, nil
}
func (m *Manager) download(ctx context.Context, addr string, limit int, report progress) ([]byte, error) {
	timeout := 20 * time.Second
	if report != nil {
		timeout += 5 * time.Minute
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "GET", addr, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Codex PixFlow style library")
	if req.URL.Host == "api.github.com" {
		req.Header.Set("Accept", "application/vnd.github.raw+json")
	}
	resp, err := m.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("资源下载失败 HTTP %d", resp.StatusCode)
	}
	total := int(max(resp.ContentLength, 0))
	if total > limit {
		return nil, errors.New("预设文件过大")
	}
	var data bytes.Buffer
	buf := make([]byte, 65536)
	for {
		n, e := resp.Body.Read(buf)
		if n > 0 {
			if data.Len()+n > limit {
				return nil, errors.New("预设文件过大")
			}
			data.Write(buf[:n])
			if report != nil {
				if err := report(data.Len(), total, nil); err != nil {
					return nil, err
				}
			}
		}
		if e == io.EOF {
			break
		}
		if e != nil {
			return nil, e
		}
	}
	if total > 0 && data.Len() != total {
		return nil, io.ErrUnexpectedEOF
	}
	return data.Bytes(), nil
}
func (m *Manager) refresh(t *transfer, name string, report progress) (object, error) {
	if err := report(0, 0, object{"stage": "下载目录"}); err != nil {
		return nil, err
	}
	raw, pinned, err := m.releaseCatalog(t.ctx, name)
	if err != nil {
		return nil, err
	}
	incoming, err := parse(name, raw)
	if err != nil {
		return nil, err
	}

	older := errors.New("线上版本较旧，已保留本地版本")
	// Don't replace same-version fixes with an older snapshot after an outage.
	stale := func(local object) bool {
		return version(incoming) < version(local) || pinned && version(incoming) == version(local) && !reflect.DeepEqual(incoming, local)
	}
	if name == "workflows" {
		doc, err := m.workflows()
		if err != nil {
			return nil, err
		}
		local := obj(doc["catalog"])
		if !compatible(local, incoming) {
			return nil, errors.New("线上目录属于旧工作流集合或包含已下架示范，已保留当前模板")
		}
		if stale(local) {
			return nil, older
		}
		if err = t.checkpoint(); err != nil {
			return nil, err
		}
		return incoming, writeFile(filepath.Join(m.cache, "workflows.json"), raw)
	}
	old, err := m.gallery()
	if err != nil {
		// A malformed index can be repaired by a complete verified installation.
		if _, e := os.Lstat(filepath.Join(m.cache, galleryIndex)); e != nil {
			return nil, err
		}
		old = gallery{}
	}
	if stale(old.Catalog) {
		return nil, older
	}
	return incoming, m.installGallery(t, incoming, old, len(raw), report)
}

func (m *Manager) installGallery(t *transfer, doc object, old gallery, received int, report progress) error {
	ready := m.readyCovers(old)
	before, desired := entries(old.Catalog), entries(doc)
	assets := obj(doc["assets"])
	covers := map[string]string{}
	groups := map[string][]string{}
	for id, def := range desired {
		if d := ready[id]; d != "" && reflect.DeepEqual(def, before[id]) {
			covers[id] = d
			continue
		}
		key := str(def["asset"])
		groups[key] = append(groups[key], id)
	}
	total := received
	keys := []string{}
	for key := range groups {
		keys = append(keys, key)
		total += integer(obj(assets[key])["bytes"])
	}
	slices.Sort(keys)
	if len(keys) > 1 {
		smallest := 0
		for i, k := range keys {
			if integer(obj(assets[k])["bytes"]) < integer(obj(assets[keys[smallest]])["bytes"]) {
				smallest = i
			}
		}
		keys[0], keys[smallest] = keys[smallest], keys[0]
	}
	notify := func() error {
		return report(received, total, object{"images": len(covers), "count": len(desired), "stage": "下载原图封面"})
	}
	if err := notify(); err != nil {
		return err
	}
	// Limit concurrent network requests. Decode one asset at a time to bound memory.
	type result struct {
		data []byte
		err  error
	}
	ctx, cancel := context.WithCancel(t.ctx)
	defer cancel()
	routes := mirror.NewRoutes()
	for len(keys) > 0 {
		if err := t.checkpoint(); err != nil {
			return err
		}
		n := min(len(keys), 5)
		if !routes.Ready() {
			n = 1
		}
		batch := keys[:n]
		keys = keys[n:]
		results := make([]chan result, n)
		for i, key := range batch {
			results[i] = make(chan result, 1)
			go func() { data, err := m.asset(ctx, routes, key, obj(assets[key])); results[i] <- result{data, err} }()
		}
		for i, key := range batch {
			if err := t.checkpoint(); err != nil {
				return err
			}
			got := <-results[i]
			if got.err != nil {
				return fmt.Errorf("原图未下载完整，未更换风格库：%w", got.err)
			}
			frames, err := decodeAsset(got.data, obj(assets[key]))
			if err != nil {
				return fmt.Errorf("原图解码失败，未更换风格库：%w", err)
			}
			for _, id := range groups[key] {
				if err = t.checkpoint(); err != nil {
					return err
				}
				data, err := frames.render(desired[id])
				if err != nil {
					return err
				}
				if !webp(data) || len(data) > maxCover {
					return errors.New("原图封面编码错误，未更换风格库")
				}
				d := digest(data)
				if err = writeFile(filepath.Join(m.cache, "style-covers-v1", d+".webp"), data); err != nil {
					return err
				}
				covers[id] = d
			}
			received += len(got.data)
			if err = notify(); err != nil {
				return err
			}
		}
	}
	if err := t.checkpoint(); err != nil {
		return err
	}
	raw, err := json.Marshal(gallery{doc, covers})
	if err != nil {
		return err
	}
	return writeFile(filepath.Join(m.cache, galleryIndex), raw)
}
func (m *Manager) asset(ctx context.Context, routes *mirror.Routes, key string, asset object) ([]byte, error) {
	addr, err := origin(asset)
	if err != nil {
		return nil, err
	}
	urls := mirror.Covers(addr)
	var last error
	for attempt := 0; attempt < 3; attempt++ {
		if attempt > 0 {
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-time.After(time.Duration(attempt) * time.Second):
			}
		}
		b, e := m.verified(ctx, routes, urls, key, integer(asset["bytes"]))
		if e == nil {
			return b, nil
		}
		last = e
	}
	return nil, fmt.Errorf("%s: %w", str(asset["path"]), last)
}
