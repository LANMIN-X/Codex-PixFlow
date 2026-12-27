package main

import (
	"encoding/json"
	"imageflow/internal/desktop"
	"os"
	"path/filepath"
	"testing"
)

func TestProgramProfile(t *testing.T) {
	root := t.TempDir()
	put := func(path, data string) {
		t.Helper()
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	exe := filepath.Join(root, "app", "Codex PixFlow.exe")
	if got, e := desktop.ProgramData(exe); e != nil || got != filepath.Join(root, "app", "Data") {
		t.Fatal(got, e)
	}
	put(filepath.Join(root, "app", "Uninstall.exe"), "setup")
	dst, e := desktop.ProgramData(exe)
	if e != nil || dst != filepath.Join(root, "Data") {
		t.Fatal(dst, e)
	}
	local := filepath.Join(root, "legacy")
	t.Setenv("LOCALAPPDATA", local)
	t.Setenv("APPDATA", filepath.Join(root, "roaming"))
	old := filepath.Join(local, desktopProfile(), "Data")
	record, _ := json.Marshal(map[string]string{"folder": old})
	const name = "11111111111111111111111111111111.json"
	put(filepath.Join(old, name), string(record))
	put(filepath.Join(old, "storage.json"), string(record))
	put(filepath.Join(old, "models", "test"), "model")
	put(filepath.Join(old, "desktop-port"), "18333")
	draft := func(port string) string {
		return filepath.Join("EBWebView", "Default", "IndexedDB", "http_127.0.0.1_"+port+".indexeddb.leveldb", "draft")
	}
	for _, p := range []string{"18333", "17865"} {
		put(filepath.Join(webProfile(local), draft(p)), p)
	}
	if err := migrateProfile(dst); err != nil {
		t.Fatal(err)
	}
	put(filepath.Join(dst, "models", "test"), "new")
	if err := migrateProfile(dst); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{filepath.Join(dst, name): `{"folder":"."}`, filepath.Join(old, name): string(record), filepath.Join(dst, "models", "test"): "new", filepath.Join(webProfile(dst), draft("18333")): "18333"} {
		if got, err := os.ReadFile(path); err != nil || string(got) != want {
			t.Fatal(path, string(got), err)
		}
	}
	for _, path := range []string{filepath.Join(dst, "storage.json"), filepath.Join(webProfile(dst), draft("17865"))} {
		if _, err := os.Stat(path); !os.IsNotExist(err) {
			t.Fatal(path, err)
		}
	}
}
