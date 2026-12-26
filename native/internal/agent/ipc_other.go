//go:build !windows

package agent

import (
	"net"
	"os"
	"path/filepath"
	"time"
)

func Address(candidate bool) (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	profile := "Codex PixFlow"
	if candidate {
		profile += " Candidate"
	}
	return filepath.Join(home, "Library", "Application Support", profile, "ipc", "app.sock"), nil
}
func dial(addr string) (net.Conn, error) { return net.DialTimeout("unix", addr, 5*time.Second) }
