package desktop

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"imageflow/internal/codex"
	"io"
	"log"
	"maps"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"time"
)

var imageName = regexp.MustCompile(`^(?:[0-9]{8}\+?[0-9]{13}|[a-f0-9]{32})\.(png|jpg|webp|gif)$`)
var prefixName = regexp.MustCompile(`^[\p{L}\p{N}_ -]{1,80}$`)

func busy(j M) bool { return j["state"] == "waiting" || j["state"] == "running" }
func clone(m M) M   { var out M; data, _ := json.Marshal(m); _ = json.Unmarshal(data, &out); return out }
func (s *Service) persist(j M) error {
	record := maps.Clone(j)
	delete(record, "historyError")
	if runtime.GOOS == "windows" && strings.EqualFold(str(record["folder"]), s.dir) {
		record["folder"] = "."
	}
	data, e := json.Marshal(record)
	if e == nil {
		e = atomicWrite(filepath.Join(s.dir, str(j["id"])+".json"), data)
	}
	if e != nil {
		j["historyError"] = "历史记录写入失败：" + e.Error()
		if has(j, "image") {
			j["historyError"] = "原图已保存，" + str(j["historyError"])
		}
		return e
	}
	delete(j, "historyError")
	return nil
}
func (s *Service) restore() error {
	entries, e := os.ReadDir(s.dir)
	if e != nil {
		return e
	}
	var files []os.FileInfo
	for _, entry := range entries {
		if strings.HasSuffix(entry.Name(), ".json") && revisionID.MatchString(strings.TrimSuffix(entry.Name(), ".json")) && entry.Type().IsRegular() {
			if info, e := entry.Info(); e == nil {
				files = append(files, info)
			}
		}
	}
	slices.SortStableFunc(files, func(a, b os.FileInfo) int { return a.ModTime().Compare(b.ModTime()) })
	for _, file := range files {
		id := strings.TrimSuffix(file.Name(), ".json")
		data, e := os.ReadFile(filepath.Join(s.dir, file.Name()))
		var j M
		if e != nil || json.Unmarshal(data, &j) != nil || j["id"] != id || str(j["state"]) == "" {
			log.Print("无法读取任务 ", id)
			continue
		}
		if runtime.GOOS == "windows" && j["folder"] == "." {
			j["folder"] = s.dir
		}
		s.jobs[id] = j
		s.order = append(s.order, id)
		if busy(j) {
			delete(j, "saving")
			j["state"] = "error"
			j["msg"] = "服务已重启"
			if f, e := s.original(j); e == nil {
				f.Close()
				j["state"] = "done"
				j["msg"] = "已恢复原图"
			} else if !has(j, "resolution") && str(j["image"]) == "" {
				if _, b := codex.Recover(str(j["thread"]), time.UnixMilli(int64(num(j["time"]))).Add(-time.Second), has(j, "gif") && !yes(j["localGif"])); len(b) > 0 {
					out, ext, details, e := prepareResult(j, b)
					if e == nil {
						var name string
						name, e = s.saveFile(j, out, ext)
						if e == nil {
							maps.Copy(j, details)
							j["image"] = name
							j["state"] = "done"
							j["msg"] = "已恢复原图"
						}
					}
					if e != nil {
						j["msg"] = "恢复图片失败：" + e.Error()
					}
				}
			}
			if e = s.persist(j); e != nil {
				log.Print(e)
			}
		}
	}
	return nil
}
func (s *Service) snapshots(watch string) []M {
	list := []M{}
	for i := len(s.order) - 1; i >= 0; i-- {
		j := s.jobs[s.order[i]]
		if watch != "" && !busy(j) && j["id"] != watch && j["requestId"] != watch {
			continue
		}
		item := clone(j)
		if has(item, "resolution") {
			s.engine.Snapshot(item)
		}
		delete(item, "resolutionResumeEpoch")
		list = append(list, item)
	}
	return list
}
func (s *Service) imagePath(j M) (string, error) {
	name := str(j["image"])
	dir := fallback(str(j["folder"]), s.dir)
	if !filepath.IsAbs(dir) || !imageName.MatchString(name) || len(strings.Split(name, ".")[0]) == 32 && strings.Split(name, ".")[0] != str(j["id"]) {
		return "", problem("图片记录无效")
	}
	return filepath.Join(dir, name), nil
}
func (s *Service) original(j M) (*os.File, error) {
	path, e := s.imagePath(j)
	if e != nil {
		return nil, e
	}
	info, e := os.Lstat(path)
	if e != nil || !info.Mode().IsRegular() {
		return nil, problem("找不到原图")
	}
	f, e := os.Open(path)
	if e != nil {
		return nil, e
	}
	actual, e := f.Stat()
	if e != nil || !os.SameFile(info, actual) {
		f.Close()
		return nil, problem("原图路径已变更")
	}
	return f, nil
}
func (s *Service) serveImage(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/")
	var record M
	s.mu.Lock()
	for _, j := range s.jobs {
		if j["image"] == name {
			record = maps.Clone(j)
			break
		}
	}
	s.mu.Unlock()
	f, e := s.original(record)
	if e != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	headers(w)
	typ := contentTypes[filepath.Ext(name)]
	if typ == "" {
		typ = "image/webp"
	}
	w.Header().Set("Content-Type", typ)
	http.ServeContent(w, r, name, time.Time{}, f)
}
func (s *Service) action(path, id string) (M, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	j := s.jobs[id]
	if j == nil {
		return nil, problem("未找到生成记录")
	}
	switch {
	case path == "/history/folder":
		file, e := s.imagePath(j)
		if e != nil {
			return nil, e
		}
		dir := filepath.Dir(file)
		if info, e := os.Stat(dir); e != nil || !info.IsDir() {
			return nil, problem("保存目录不存在或无法访问")
		}
		return M{"folder": dir}, openDirectory(dir)
	case path == "/cancel" && busy(j) && !yes(j["saving"]):
		j["state"] = "cancel"
		j["msg"] = "已取消"
		if cancel := s.active[id]; cancel != nil {
			cancel()
		}
		return M{}, s.persist(j)
	case path == "/history/save" && has(j, "historyError"):
		return M{}, s.persist(j)
	case path == "/delete" && !busy(j):
		if has(j, "image") {
			file, e := s.imagePath(j)
			if e != nil {
				return nil, e
			}
			if info, err := os.Lstat(file); err == nil && !info.Mode().IsRegular() {
				return nil, problem("拒绝删除非普通文件")
			}
			if e = os.Remove(file); e != nil && !os.IsNotExist(e) {
				return nil, e
			}
		}
		if has(j, "resolution") {
			if e := s.engine.Remove(id); e != nil {
				return nil, e
			}
		}
		if e := os.Remove(filepath.Join(s.dir, id+".json")); e != nil && !os.IsNotExist(e) {
			return nil, e
		}
		delete(s.jobs, id)
		s.order = slices.DeleteFunc(s.order, func(key string) bool { return key == id })
		return M{}, nil
	default:
		return nil, problem("任务状态已变化")
	}
}
func (s *Service) archive(m M) ([]byte, error) {
	prefix := fallback(strings.TrimSpace(str(m["prefix"])), "Flow")
	if !prefixName.MatchString(prefix) {
		return nil, problem("前缀只支持文字、数字、空格、横线或下划线")
	}
	ids := stringList(m["ids"])
	if len(ids) < 1 || len(ids) > 100 {
		return nil, problem("请选择 1–100 张图片")
	}
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	for i, id := range ids {
		s.mu.Lock()
		j := maps.Clone(s.jobs[id])
		s.mu.Unlock()
		if !in(str(j["state"]), "done", "error") || !has(j, "image") {
			return nil, problem("记录已移除或尚未完成")
		}
		f, e := s.original(j)
		if e != nil {
			return nil, e
		}
		h := &zip.FileHeader{Name: fmt.Sprintf("%s-%03d%s", prefix, i+1, filepath.Ext(f.Name())), Method: zip.Store}
		out, e := z.CreateHeader(h)
		if e == nil {
			_, e = io.Copy(out, io.LimitReader(f, int64(256000001-buf.Len())))
		}
		f.Close()
		if e != nil {
			return nil, e
		}
		if buf.Len() > 256000000 {
			return nil, problem("单次导出最多 256 MB")
		}
	}
	if e := z.Close(); e != nil {
		return nil, e
	}
	if buf.Len() > 256000000 {
		return nil, problem("单次导出最多 256 MB")
	}
	return buf.Bytes(), nil
}
func (s *Service) saveFile(j M, data []byte, ext string) (string, error) {
	dir := fallback(str(j["folder"]), s.dir)
	if !filepath.IsAbs(dir) {
		return "", problem("保存目录无效")
	}
	for stamp := time.Now().UnixMilli(); ; stamp++ {
		name := fmt.Sprintf("%s%d.%s", time.UnixMilli(stamp).Local().Format("20060102"), stamp, ext)
		used := false
		for _, item := range s.jobs {
			if item["image"] == name {
				used = true
				break
			}
		}
		if used {
			continue
		}
		path := filepath.Join(dir, name)
		file, e := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if os.IsExist(e) {
			continue
		}
		if e != nil {
			return "", e
		}
		_, e = file.Write(data)
		if e == nil {
			e = file.Sync()
		}
		if closeErr := file.Close(); e == nil {
			e = closeErr
		}
		if e != nil {
			os.Remove(path)
			return "", e
		}
		return name, nil
	}
}
