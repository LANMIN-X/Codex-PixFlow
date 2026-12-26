package agent

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
)

func Command(root string) string {
	name := "pixflow"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	return filepath.Join(root, "bin", name)
}

type link struct{ path, target string }

func links(root string) ([]link, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}
	return []link{{filepath.Join(home, ".local", "bin", "pixflow"), Command(root)}, {filepath.Join(home, ".agents", "skills", "pixflow"), filepath.Join(root, "skills", "pixflow")}}, nil
}
func (l link) matches() bool {
	target, err := os.Readlink(l.path)
	if err != nil {
		return false
	}
	if !filepath.IsAbs(target) {
		target = filepath.Join(filepath.Dir(l.path), target)
	}
	return filepath.Clean(target) == filepath.Clean(l.target)
}

// Repair only a broken symlink owned by this same app after an upgrade.
func (l link) obsolete(root string) bool {
	if runtime.GOOS != "darwin" || l.target != Command(root) {
		return false
	}
	old := link{l.path, filepath.Join(root, "backend", "pixflow_mcp.py")}
	_, err := os.Lstat(old.target)
	return os.IsNotExist(err) && old.matches()
}
func ready(root string) bool {
	cli, err := os.Stat(Command(root))
	if err != nil || !cli.Mode().IsRegular() || cli.Mode().Perm()&0111 == 0 {
		return false
	}
	skill, err := os.Stat(filepath.Join(root, "skills", "pixflow", "SKILL.md"))
	return err == nil && skill.Mode().IsRegular()
}
func Installed(root string) bool {
	ls, err := links(root)
	if err != nil || !ready(root) {
		return false
	}
	for _, l := range ls {
		if !l.matches() {
			return false
		}
	}
	return true
}

func Manage(root string, install bool) (map[string][]string, error) {
	if runtime.GOOS == "windows" {
		return nil, errors.New("Windows 请复制 MCP 配置")
	}
	ls, err := links(root)
	if err != nil {
		return nil, err
	}
	if install && !ready(root) {
		return nil, errors.New("未检测到可执行的 CLI 或完整技能文件")
	}
	var work []link
	var legacy *link
	var paths []string
	for _, l := range ls {
		paths = append(paths, l.path)
		if l.matches() {
			if !install {
				work = append(work, l)
			}
			continue
		}
		if !install {
			return nil, fmt.Errorf("安装链接已变更，未卸载 %s", l.path)
		}
		if l.obsolete(root) {
			old := link{l.path, filepath.Join(root, "backend", "pixflow_mcp.py")}
			legacy = &old
			work = append(work, l)
			continue
		}
		if _, err := os.Lstat(l.path); !os.IsNotExist(err) {
			return nil, fmt.Errorf("已有同名文件，未覆盖 %s", l.path)
		}
		work = append(work, l)
	}
	for i, l := range work {
		if install {
			err = os.MkdirAll(filepath.Dir(l.path), 0755)
			if err == nil && legacy != nil && l.path == legacy.path && legacy.matches() {
				err = os.Remove(l.path)
			}
			if err == nil {
				err = os.Symlink(l.target, l.path)
			}
		} else if l.matches() {
			err = os.Remove(l.path)
		} else {
			err = fmt.Errorf("安装链接已变更 %s", l.path)
		}
		if err != nil {
			for _, prev := range work[:i] {
				if !install {
					err = errors.Join(err, os.Symlink(prev.target, prev.path))
				} else if prev.matches() {
					err = errors.Join(err, os.Remove(prev.path))
				}
			}
			if legacy != nil {
				if _, stat := os.Lstat(legacy.path); os.IsNotExist(stat) {
					err = errors.Join(err, os.Symlink(legacy.target, legacy.path))
				}
			}
			return nil, err
		}
	}
	key := "installed"
	if !install {
		key = "uninstalled"
	}
	return map[string][]string{key: paths}, nil
}
