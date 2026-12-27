package main

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

// Publish only a complete import. Never merge over an existing installation.
func migrateProfile(dst string) error {
	if _, err := os.Lstat(dst); !os.IsNotExist(err) {
		return err
	}
	local := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(local) {
		return nil
	}
	old := filepath.Join(local, desktopProfile(), "Data")
	if _, err := os.Stat(old); os.IsNotExist(err) {
		return nil
	} else if err != nil {
		return err
	}
	stage, err := os.MkdirTemp(filepath.Dir(dst), ".pixflow-import-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(stage)
	if err = copyProfileTree(old, stage); err != nil {
		return err
	}
	entries, err := os.ReadDir(stage)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || (name != "storage.json" && (len(name) != 37 || !strings.HasSuffix(name, ".json"))) {
			continue
		}
		path := filepath.Join(stage, name)
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		var fields map[string]json.RawMessage
		var folder string
		if json.Unmarshal(data, &fields) != nil || json.Unmarshal(fields["folder"], &folder) != nil || !strings.EqualFold(filepath.Clean(folder), old) {
			continue
		}
		if name == "storage.json" {
			if err = os.Remove(path); err != nil {
				return err
			}
			continue
		}
		fields["folder"] = json.RawMessage(`"."`)
		data, err = json.Marshal(fields)
		if err != nil {
			return err
		}
		if err = os.WriteFile(path, data, 0600); err != nil {
			return err
		}
	}
	// The old browser profile was shared by release and candidate. Import only
	// this channel's IndexedDB origins, never another channel's profile or cookies.
	ports := []string{port}
	portFile := filepath.Join(stage, "desktop-port")
	b, err := os.ReadFile(portFile)
	if os.IsNotExist(err) && candidate != "1" && filepath.IsAbs(os.Getenv("APPDATA")) {
		b, err = os.ReadFile(filepath.Join(os.Getenv("APPDATA"), desktopProfile(), "desktop-port"))
		if err == nil {
			err = os.WriteFile(portFile, b, 0600)
		}
	}
	if err != nil && !os.IsNotExist(err) {
		return err
	}
	if len(strings.Fields(string(b))) > 0 {
		ports = strings.Fields(string(b))
	}
	for _, p := range ports {
		if n, err := strconv.ParseUint(p, 10, 16); err != nil || n < 1024 {
			continue
		}
		for _, suffix := range []string{".leveldb", ".blob"} {
			rel := filepath.Join("EBWebView", "Default", "IndexedDB", "http_127.0.0.1_"+p+".indexeddb"+suffix)
			src := filepath.Join(webProfile(local), rel)
			if _, err := os.Stat(src); os.IsNotExist(err) {
				continue
			} else if err != nil {
				return err
			}
			if err = copyProfileTree(src, filepath.Join(webProfile(stage), rel)); err != nil {
				return err
			}
		}
	}
	return os.Rename(stage, dst)
}

func copyProfileTree(src, dst string) error {
	if rel, err := filepath.Rel(src, dst); err == nil && filepath.IsLocal(rel) {
		return fmt.Errorf("安装目录不能位于旧数据目录内 %s", src)
	}
	if err := filepath.WalkDir(src, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.IsDir() && !d.Type().IsRegular() {
			return fmt.Errorf("旧数据中存在链接或特殊文件 %s", path)
		}
		return nil
	}); err != nil {
		return err
	}
	return os.CopyFS(dst, os.DirFS(src))
}
