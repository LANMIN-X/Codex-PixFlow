// Windows has no executable shebang support. Only used by the offline test suite.
package main

import (
	"os"
	"os/exec"
	"strings"
)

func main() {
	exe, err := os.Executable()
	if err != nil {
		panic(err)
	}
	script := strings.TrimSuffix(exe, ".exe")
	args := append([]string{"-I", "-X", "utf8", "-B", script}, os.Args[1:]...)
	cmd := exec.Command(os.Getenv("PIXFLOW_FIXTURE_PYTHON"), args...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		os.Exit(1)
	}
}
