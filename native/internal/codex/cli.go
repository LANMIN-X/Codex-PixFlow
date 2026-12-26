package codex

import (
	"context"
	"os"
	"os/exec"
	"strings"
	"sync"
	"time"
)

type CLI struct {
	Path      string
	Dir       string
	Animation bool
}

func command(ctx context.Context, dir, path string, args ...string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, path, args...)
	cmd.Dir = dir
	cmd.Env = []string{}
	for _, entry := range os.Environ() {
		key, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(key) {
		case "OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL", "CODEX_ACCESS_TOKEN":
			continue
		}
		cmd.Env = append(cmd.Env, entry)
	}
	cmd.WaitDelay = time.Second
	platform(cmd)
	return cmd
}

var discovery struct {
	sync.Mutex
	cli *CLI
}

func Discover(dir string) (CLI, error) {
	discovery.Lock()
	defer discovery.Unlock()
	if discovery.cli != nil && discovery.cli.Dir == dir {
		return *discovery.cli, nil
	}
	paths := []string{os.Getenv("FLOW_CODEX")}
	if paths[0] == "" {
		var err error
		paths, err = candidates(dir)
		if err != nil {
			return CLI{}, err
		}
	}
	selected := CLI{Dir: dir, Path: paths[0]}
	for _, path := range paths {
		ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		data, err := command(ctx, dir, path, "features", "list").Output()
		cancel()
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(data), "\n") {
			fields := strings.Fields(line)
			if len(fields) > 0 && fields[0] == "image_generation_animation" {
				selected.Path = path
				selected.Animation = true
				break
			}
		}
		if selected.Animation {
			break
		}
	}
	discovery.cli = &selected
	return selected, nil
}
