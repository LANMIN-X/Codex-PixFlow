//go:build !windows

package agent

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestOwnedLinks(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	root := filepath.Join(home, "测试 程序", "Resources")
	ls, e := links(root)
	if e != nil {
		t.Fatal(e)
	}
	for _, p := range []string{Command(root), filepath.Join(root, "skills", "pixflow", "SKILL.md"), ls[1].path} {
		if e = os.MkdirAll(filepath.Dir(p), 0700); e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(p, []byte("owned"), 0700); e != nil {
			t.Fatal(e)
		}
	}
	if _, e = Manage(root, true); e == nil {
		t.Fatal("overwrote unrelated file")
	}
	if _, e = os.Lstat(ls[0].path); !os.IsNotExist(e) {
		t.Fatal("partial install")
	}
	if e = os.Remove(ls[1].path); e != nil {
		t.Fatal(e)
	}
	if runtime.GOOS == "darwin" {
		if e = os.MkdirAll(filepath.Dir(ls[0].path), 0700); e != nil {
			t.Fatal(e)
		}
		if e = os.Symlink(filepath.Join(root, "backend", "pixflow_mcp.py"), ls[0].path); e != nil {
			t.Fatal(e)
		}
	}
	if _, e = Manage(root, true); e != nil || !Installed(root) {
		t.Fatal("install", e)
	}
	if _, e = Manage(root, false); e != nil || Installed(root) {
		t.Fatal("uninstall", e)
	}
}
