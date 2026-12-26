package agent

import (
	"crypto/sha256"
	"fmt"
	"github.com/Microsoft/go-winio"
	"net"
	"os"
	"time"
)

func Address(candidate bool) (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	if candidate {
		home += "-runtime-candidate"
	}
	return fmt.Sprintf(`\\.\pipe\PixFlow-%x`, sha256.Sum256([]byte(home))), nil
}
func dial(addr string) (net.Conn, error) {
	timeout := 5 * time.Second
	return winio.DialPipe(addr, &timeout)
}
