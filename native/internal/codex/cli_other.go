//go:build !windows

package codex

import (
	"os"
	"os/exec"
)

func platform(cmd *exec.Cmd) {}
func candidates(dir string) ([]string, error) {
	paths := []string{"codex"}
	const bundled = "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"
	if f, err := os.Stat(bundled); err == nil && f.Mode().IsRegular() {
		paths = append(paths, bundled)
	}
	return paths, nil
}
