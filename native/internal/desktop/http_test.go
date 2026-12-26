package desktop

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSignedModuleMatchesBuiltin(t *testing.T) {
	root := filepath.Join("..", "..", "..")
	raw, err := os.ReadFile(filepath.Join(root, "native", "resources", "nodes-pixflow-3.json"))
	if err != nil {
		t.Fatal(err)
	}
	var pack struct {
		Channel, Version, Source string
		API                      int
	}
	if err = json.Unmarshal(raw, &pack); err != nil {
		t.Fatal(err)
	}
	version, source, err := Bundle(root, "pixflow-3")
	if err != nil {
		t.Fatal(err)
	}
	if version == pack.Version && (pack.API != NodeAPI || pack.Channel != "pixflow-3" || pack.Source != "export default "+source) {
		t.Fatal("node definitions changed without a version bump")
	}
}

func TestOnlyPublicAssets(t *testing.T) {
	s := Service{Root: filepath.Join("..", "..", "..")}
	for _, path := range []string{"/", "/app.js", "/analysis-rules.js", "/bundled-nodes.js", "/native/brand/mark.svg"} {
		w := httptest.NewRecorder()
		if !s.Handle(w, httptest.NewRequest("GET", path, nil)) || w.Code != 200 || w.Body.Len() == 0 || w.Header().Get("X-Frame-Options") != "DENY" {
			t.Error(path, w.Code)
		}
	}
	for _, path := range []string{"/../VERSION", "/images-api.json", "/native/update.pub", "/nodes/library.json", "/example-inputs/../app.js"} {
		if asset(path) != "" {
			t.Error(path)
		}
	}
}
func TestStorageIsolation(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("FLOW_DATA", dir)
	t.Setenv("CODEX_HOME", filepath.Join(dir, "codex"))
	for _, folder := range []string{"codex", "中文 空格"} {
		if err := os.Mkdir(filepath.Join(dir, folder), 0700); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := setFolder(dir, filepath.Join(dir, "codex")); err == nil {
		t.Fatal("accepted Codex directory")
	}
	loc, err := setFolder(dir, filepath.Join(dir, "中文 空格"))
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range []string{"x.WEBP", ".hidden.png", "readme.txt"} {
		if err = os.WriteFile(filepath.Join(loc.Folder, file), []byte("123"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	u, err := usage(loc.Folder)
	if err != nil || u["count"] != 2 || u["bytes"] != int64(3) {
		t.Fatal(u, err)
	}
	req := httptest.NewRequest("POST", "/storage/open", strings.NewReader(`{"folder":"wrong"}`))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	storage(w, req)
	if w.Code != 400 {
		t.Fatal("accepted folder override")
	}
}
