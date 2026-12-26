package resolution

import (
	"os/exec"
	"path/filepath"
	"testing"
)

func TestJunctionIsRejected(t *testing.T) {
	dir, outside := tempDir(t), tempDir(t)
	cmd := exec.Command("cmd.exe", "/d", "/c", "mklink", "/J", filepath.Join(dir, rawFolder), outside)
	if b, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("cannot create test junction: %v: %s", err, b)
	}
	if _, err := archiveDir(dir, token(), true); err == nil {
		t.Fatal("archive followed junction")
	}
}
