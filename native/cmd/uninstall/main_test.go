package main

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

func TestOptions(t *testing.T) {
	for mask := 0; mask < 4; mask++ {
		t.Run(fmt.Sprint(mask), func(t *testing.T) {
			base := t.TempDir()
			dir := filepath.Join(base, "Data")
			const id = "1234567890abcdef1234567890abcdef"
			const pic = "202612271798350847527.png"
			put := func(name, content string) {
				t.Helper()
				p := filepath.Join(dir, name)
				if err := os.MkdirAll(filepath.Dir(p), 0700); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(p, []byte(content), 0600); err != nil {
					t.Fatal(err)
				}
			}
			images, libs := mask&1 != 0, mask&2 != 0
			keep := map[string]bool{pic: !images, id + ".json": !images, "重构原片/" + id + "/原图.png": !images, "resolution-checkpoints/" + id + "/manifest.json": !images, "models/onnx": !libs, "presets/styles": !libs, "Codex PixFlow/WebView2/drafts": mask != 3, "images-api.json": mask != 3, "storage.json": mask != 3, "Logs/crash.log": false, "personal.png": true, "202612271798350847529.png": true, "manual/file.txt": true, "../outside.png": true}
			for name := range keep {
				put(name, "fixture")
			}
			put(id+".json", fmt.Sprintf(`{"id":"%s","state":"done","folder":".","image":"%s"}`, id, pic))
			put("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.json", `{"id":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","state":"done","folder":".","image":"../outside.png"}`)
			for i := 0; i < 2; i++ {
				if err := clean(base, images, libs); err != nil {
					t.Fatal(err)
				}
			}
			for name, want := range keep {
				if _, err := os.Stat(filepath.Join(dir, name)); (err == nil) != want {
					t.Errorf("%s want keep %t: %v", name, want, err)
				}
			}
		})
	}
}
func TestRedirectedData(t *testing.T) {
	base, other := t.TempDir(), t.TempDir()
	if err := os.Symlink(other, filepath.Join(base, "Data")); err != nil {
		t.Skip(err)
	}
	if err := clean(base, true, true); err == nil {
		t.Fatal("accepted linked data root")
	}
}
