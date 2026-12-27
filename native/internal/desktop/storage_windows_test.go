package desktop

import (
	"os"
	"path/filepath"
	"testing"
)

func TestMoveProgramData(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "Data")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	s := &Service{dir: dir, jobs: map[string]M{}}
	custom := t.TempDir()
	if loc, e := setFolder(dir, custom); e != nil || loc.Folder != custom {
		t.Fatal(loc, e)
	}
	if _, e := setFolder(dir, dir); e != nil {
		t.Fatal(e)
	}
	id := "11111111111111111111111111111111"
	j := M{"id": id, "folder": dir, "state": "done"}
	name, e := s.saveFile(j, []byte("pixels"), "png")
	if e != nil {
		t.Fatal(e)
	}
	j["image"] = name
	if e = s.persist(j); e != nil {
		t.Fatal(e)
	}
	moved := filepath.Join(filepath.Dir(dir), "移动 后")
	if e = os.Rename(dir, moved); e != nil {
		t.Fatal(e)
	}
	s.dir = moved
	if e = s.restore(); e != nil {
		t.Fatal(e)
	}
	if path, e := s.imagePath(s.jobs[id]); e != nil || path != filepath.Join(moved, name) {
		t.Fatal(path, e)
	}
	if loc, e := current(moved); e != nil || loc.Folder != moved {
		t.Fatal(loc, e)
	}
}
