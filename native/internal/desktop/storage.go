package desktop

import (
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
)

func DataDir() (string, error) {
	dir := os.Getenv("FLOW_DATA")
	if dir == "" {
		var err error
		dir, err = defaultDir()
		if err != nil {
			return "", err
		}
	}
	dir, err := filepath.Abs(dir)
	if err != nil {
		return "", err
	}
	if err = os.MkdirAll(dir, 0700); err != nil {
		return "", err
	}
	return filepath.EvalSymlinks(dir)
}

func atomicWrite(path string, data []byte) error {
	f, err := os.CreateTemp(filepath.Dir(path), ".pixflow-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(data)
	if err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}

type location struct {
	Folder  string `json:"folder"`
	Default string `json:"default,omitempty"`
}

func current(dir string) (location, error) {
	data, err := os.ReadFile(filepath.Join(dir, "storage.json"))
	if os.IsNotExist(err) {
		return location{dir, dir}, nil
	}
	var loc location
	if err != nil || json.Unmarshal(data, &loc) != nil || !filepath.IsAbs(loc.Folder) {
		return location{}, errors.New("无法读取保存目录设置")
	}
	loc.Default = dir
	return loc, nil
}

func checkedFolder(folder string) (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	if folder == "~" || strings.HasPrefix(folder, "~/") {
		folder = filepath.Join(home, strings.TrimPrefix(folder[1:], "/"))
	}
	if !filepath.IsAbs(folder) {
		return "", errors.New("请选择保存文件夹")
	}
	folder, err = filepath.EvalSymlinks(folder)
	if err != nil {
		return "", errors.New("保存文件夹不可用，请重新选择")
	}
	codex := os.Getenv("CODEX_HOME")
	if codex == "" {
		codex = filepath.Join(home, ".codex")
	}
	codex, err = filepath.Abs(codex)
	if err != nil {
		return "", err
	}
	if resolved, e := filepath.EvalSymlinks(codex); e == nil {
		codex = resolved
	} else if !os.IsNotExist(e) {
		return "", e
	}
	if rel, e := filepath.Rel(codex, folder); e == nil && filepath.IsLocal(rel) {
		return "", errors.New("请使用 Codex 目录以外的文件夹")
	}
	f, err := os.CreateTemp(folder, ".pixflow-write-*")
	if err != nil {
		return "", errors.New("无法写入保存文件夹，请重新选择")
	}
	if err = errors.Join(f.Close(), os.Remove(f.Name())); err != nil {
		return "", err
	}
	return folder, nil
}
func setFolder(dir, folder string) (location, error) {
	folder, err := checkedFolder(folder)
	if err != nil {
		return location{}, err
	}
	if runtime.GOOS == "windows" && strings.EqualFold(folder, dir) {
		if err := os.Remove(filepath.Join(dir, "storage.json")); err != nil && !os.IsNotExist(err) {
			return location{}, err
		}
		return location{dir, dir}, nil
	}
	data, err := json.Marshal(location{Folder: folder})
	if err != nil {
		return location{}, err
	}
	if err = atomicWrite(filepath.Join(dir, "storage.json"), data); err != nil {
		return location{}, err
	}
	return location{folder, dir}, nil
}

var imageSuffix = regexp.MustCompile(`(?i)\.(png|apng|jpg|jpeg|gif|webp|avif|heic|heif|tif|tiff|bmp|svg)$`)

func usage(folder string) (map[string]any, error) {
	entries, err := os.ReadDir(folder)
	if err != nil {
		return nil, err
	}
	count, total := 0, int64(0)
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), ".") || !entry.Type().IsRegular() {
			continue
		}
		info, err := entry.Info()
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if !info.Mode().IsRegular() {
			continue
		}
		count++
		if imageSuffix.MatchString(entry.Name()) {
			total += info.Size()
		}
	}
	return map[string]any{"folder": folder, "count": count, "bytes": total}, nil
}

var storageMu sync.Mutex

func storage(w http.ResponseWriter, r *http.Request) {
	dir, err := DataDir()
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	if r.Method == "POST" {
		data, ok := body(w, r, 65536)
		if !ok {
			return
		}
		var input map[string]string
		if json.Unmarshal(data, &input) != nil || input == nil {
			fail(w, 400, "目录参数无效")
			return
		}
		if r.URL.Path == "/storage" {
			storageMu.Lock()
			loc, err := setFolder(dir, input["folder"])
			storageMu.Unlock()
			if err != nil {
				fail(w, 400, err.Error())
				return
			}
			reply(w, 200, loc)
			return
		}
		if len(input) != 0 {
			fail(w, 400, "只能打开当前保存目录")
			return
		}
	}
	loc, err := current(dir)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	switch r.URL.Path {
	case "/storage/usage":
		result, err := usage(loc.Folder)
		if err != nil {
			fail(w, 500, err.Error())
			return
		}
		reply(w, 200, result)
	case "/storage/open":
		if info, err := os.Stat(loc.Folder); err != nil || !info.IsDir() {
			fail(w, 400, "保存目录不存在或无法访问，请重新选择目录")
			return
		}
		if err = openDirectory(loc.Folder); err != nil {
			fail(w, 500, "无法打开保存目录，请检查目录和访问权限")
			return
		}
		reply(w, 200, loc)
	default:
		reply(w, 200, loc)
	}
}
