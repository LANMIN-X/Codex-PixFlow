//go:build !windows

package desktop

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

func defaultDir() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(home, "ImageFlow"), nil
}
func openDirectory(path string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return exec.CommandContext(ctx, "/usr/bin/open", "-b", "com.apple.finder", path).Run()
}
func privateData(data []byte) ([]byte, error) { return data, nil }
func protect(data []byte) ([]byte, error)     { return data, nil }
