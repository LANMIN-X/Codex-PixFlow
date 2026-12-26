package main

import (
	"archive/zip"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func rejected(t *testing.T, sub string, f func()) {
	t.Helper()
	defer func() {
		got := recover()
		if got == nil || !strings.Contains(fmt.Sprint(got), sub) {
			t.Fatalf("want failure containing %q, got %v", sub, got)
		}
	}()
	f()
}
func TestSafeExtractionAndRemoval(t *testing.T) {
	dir := t.TempDir()
	source := filepath.Join(dir, "app")
	archive := filepath.Join(dir, "candidate.zip")
	save(filepath.Join(source, "Resources", "bin", "pixflow.exe"), []byte("fixture"))
	save(filepath.Join(source, "Resources", "使用 说明.txt"), []byte("fixture"))
	sum := pack(source, archive)
	dest := filepath.Join(dir, "out")
	rejected(t, "checksum", func() { unpack(archive, strings.Repeat("0", 64), dest) })
	if _, err := os.Stat(dest); !os.IsNotExist(err) {
		t.Fatal("created destination before checking digest")
	}
	names := unpack(archive, sum, dest)
	if len(names) != 2 || string(read(filepath.Join(dest, "Resources", "使用 说明.txt"))) != "fixture" {
		t.Fatal("lost payload")
	}
	script := removalScript(names)
	for _, forbidden := range []string{"RMDir /r", "$LOCALAPPDATA", "*"} {
		if strings.Contains(script, forbidden) {
			t.Fatalf("overbroad removal: %s", script)
		}
	}
	checked := strings.Index(script, `CheckFolder "${BASE}\Resources\bin"`)
	deleted := strings.Index(script, `Delete "${BASE}\Resources\bin\pixflow.exe"`)
	removed := strings.Index(script, `RMDir "${BASE}\Resources\bin"`)
	if checked < 0 || checked >= deleted || deleted >= removed {
		t.Fatal(script)
	}
}
func TestInvalidInstallerEntries(t *testing.T) {
	cases := []string{"../outside", "elsewhere.exe", "Codex PixFlow/../outside", "Codex PixFlow//file", "Codex PixFlow/CON.txt", "Codex PixFlow/Folder./file", "Codex PixFlow/dir /file", "Codex PixFlow/$INSTDIR", "Codex PixFlow/foo:bar", "Codex PixFlow/wild*.txt", "Codex PixFlow/Resources/bin/PIXFLOW.exe", "Codex PixFlow/Resources/runtime/site", "Codex PixFlow/Resources/backend/job.py", `Codex PixFlow/a\b`}
	for _, bad := range cases {
		t.Run(bad, func(t *testing.T) {
			dir := t.TempDir()
			archive := filepath.Join(dir, "in.zip")
			f, err := os.Create(archive)
			must(err)
			z := zip.NewWriter(f)
			for _, name := range []string{"Codex PixFlow/Resources/bin/pixflow.exe", bad} {
				w, err := z.Create(name)
				must(err)
				_, err = w.Write([]byte("fixture"))
				must(err)
			}
			must(z.Close())
			must(f.Close())
			dest := filepath.Join(dir, "dest")
			rejected(t, "不允许的安装路径", func() { unpack(archive, digest(archive), dest) })
			if _, err := os.Stat(dest); !os.IsNotExist(err) {
				t.Fatal("extracted unsafe archive")
			}
		})
	}
}
