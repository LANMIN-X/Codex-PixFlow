//go:build !windows

package library

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

func compileCore(ctx context.Context, tool, pkg, out string) error {
	ctx, cancel := context.WithTimeout(ctx, 120*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, tool, "--compile", pkg, out)
	cmd.Env = append(os.Environ(), "TMPDIR="+filepath.Dir(pkg))
	output, err := cmd.CombinedOutput()
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if err != nil {
		return fmt.Errorf("深度模型编译失败 %w %s", err, strings.TrimSpace(string(output[:min(500, len(output))])))
	}
	files, err := os.ReadDir(out)
	if err != nil || len(files) == 0 {
		return errors.New("深度模型编译未生成有效文件")
	}
	return nil
}

func (m *Manager) estimate(ctx context.Context, scene *image.NRGBA) ([]byte, error) {
	dir, err := os.MkdirTemp(m.models, ".scene-*")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	path := filepath.Join(dir, "scene.png")
	var buf bytes.Buffer
	if err = png.Encode(&buf, scene); err != nil {
		return nil, err
	}
	if err = os.WriteFile(path, buf.Bytes(), 0600); err != nil {
		return nil, err
	}
	cmd := exec.CommandContext(ctx, m.tool(), path, m.modelPath())
	cmd.Env = append(os.Environ(), "TMPDIR="+dir)
	data, err := cmd.Output()
	if e, ok := err.(*exec.ExitError); ok {
		return nil, fmt.Errorf("%w %s", err, strings.TrimSpace(string(e.Stderr[:min(500, len(e.Stderr))])))
	}
	return data, err
}
