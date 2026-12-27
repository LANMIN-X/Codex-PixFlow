// Command uninstall runs only from the NSIS uninstaller's private temporary
// directory. Never use a path from a job or a user preference as a deletion root.
package main

import (
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

func main() {
	if len(os.Args) != 4 || !filepath.IsAbs(os.Args[1]) {
		os.Exit(2)
	}
	for _, value := range os.Args[2:] {
		if value != "0" && value != "1" {
			os.Exit(2)
		}
	}
	if err := clean(os.Args[1], os.Args[2] == "1", os.Args[3] == "1"); err != nil {
		os.Exit(1)
	}
}

var jobName = regexp.MustCompile(`^[0-9a-f]{32}\.json$`)
var imageName = regexp.MustCompile(`^([0-9]{8}\+?[0-9]{13}|[a-f0-9]{32})\.(png|jpg|webp|gif)$`)

func clean(install string, images, libs bool) error {
	base, err := os.OpenRoot(install)
	if err != nil {
		return err
	}
	defer base.Close()
	info, err := base.Lstat("Data")
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	if !info.IsDir() || info.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 {
		return os.ErrInvalid
	}
	data, err := base.OpenRoot("Data")
	if err != nil {
		return err
	}
	defer data.Close()
	actual, err := data.Stat(".")
	if err != nil || !os.SameFile(info, actual) {
		return os.ErrInvalid
	}
	files, err := fs.ReadDir(data.FS(), ".")
	if err != nil {
		return err
	}
	// These are private runtime directories. Never recursively delete Data,
	// which also serves as the user's default output folder.
	paths := []string{"Cache", "Logs", "Temp", "psd.log", "Microsoft/Windows/Caches"}
	if libs {
		paths = append(paths, "models", "presets", "Vane Local Previews", "Community Style Previews")
	}
	if images {
		paths = append(paths, "resolution-checkpoints", "preparations")
	}
	if images && libs {
		paths = append(paths, "Codex PixFlow/WebView2", "desktop-port", "storage.json", "images-api.json")
	}
	for _, name := range paths {
		if err := removeTree(data, filepath.FromSlash(name)); err != nil {
			return err
		}
	}
	for _, parent := range []string{"Microsoft/Windows", "Microsoft"} {
		if err := emptyDir(data, parent); err != nil {
			return err
		}
	}
	if images {
		for _, file := range files {
			if !file.Type().IsRegular() || !jobName.MatchString(file.Name()) {
				continue
			}
			if err := removeJob(data, file.Name(), filepath.Join(install, "Data"), libs); err != nil {
				return err
			}
		}
		if err := emptyDir(data, "重构原片"); err != nil {
			return err
		}
	}
	if images && libs {
		if err := emptyDir(data, "Codex PixFlow"); err != nil {
			return err
		}
	}
	if err := data.Close(); err != nil {
		return err
	}
	return emptyDir(base, "Data")
}

// Refuse links even when their targets happen to be inside Data.
func removeTree(root *os.Root, name string) error {
	current := ""
	for _, part := range strings.Split(name, string(filepath.Separator)) {
		current = filepath.Join(current, part)
		info, err := root.Lstat(current)
		if os.IsNotExist(err) {
			return nil
		}
		if err != nil {
			return err
		}
		if info.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 {
			return os.ErrInvalid
		}
	}
	return root.RemoveAll(name)
}

func emptyDir(root *os.Root, name string) error {
	info, err := root.Lstat(name)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	if !info.IsDir() {
		return os.ErrInvalid
	}
	entries, err := fs.ReadDir(root.FS(), name)
	if err != nil || len(entries) != 0 {
		return err
	}
	return root.Remove(name)
}

func removeJob(data *os.Root, name, dir string, all bool) error {
	var j struct{ ID, State, Folder, Image string }
	st, err := data.Lstat(name)
	if err != nil {
		return err
	}
	if !st.Mode().IsRegular() || st.Size() > 32<<20 {
		return nil
	}
	b, err := data.ReadFile(name)
	if err != nil {
		return err
	}
	if json.Unmarshal(b, &j) != nil || j.ID+".json" != name || j.State == "" {
		return nil
	}
	local := j.Folder == "" || j.Folder == "." || strings.EqualFold(filepath.Clean(j.Folder), dir)
	if !local && !all {
		return nil
	}
	if local {
		if match := imageName.FindStringSubmatch(j.Image); match != nil && (len(match[1]) != 32 || match[1] == j.ID) {
			info, e := data.Lstat(j.Image)
			if e == nil && info.Mode().IsRegular() {
				e = data.Remove(j.Image)
			}
			if e != nil && !errors.Is(e, fs.ErrNotExist) {
				return e
			}
		}
		if err := removeTree(data, filepath.Join("重构原片", j.ID)); err != nil {
			return err
		}
	}
	return data.Remove(name)
}
