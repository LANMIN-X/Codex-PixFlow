// Command packageapp stages the shared WebView, signs resources, and builds
// Windows distributions. Run on the build host from native/, never in the app.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const (
	appName    = "Codex PixFlow"
	winRev     = "18"
	previewRev = "2"
	macChannel = "pixflow-3"
	winChannel = "pixflow-windows-1"
)

var (
	native, root, dist, work, version, winName string
	semver                                     = regexp.MustCompile(`^[0-9]+\.[0-9]+\.[0-9]+$`)
	commitID                                   = regexp.MustCompile(`^[a-f0-9]{40}$`)
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "打包失败，", err)
		os.Exit(1)
	}
}
func run() (err error) {
	// All subprocesses run on the host unless an explicit target is supplied.
	if len(os.Args) < 2 {
		return errors.New("缺少打包目标")
	}
	native, err = os.Getwd()
	if err != nil {
		return err
	}
	root = filepath.Dir(native)
	dist = filepath.Join(root, "dist")
	if !regular(filepath.Join(native, "go.mod")) || !regular(filepath.Join(root, "VERSION")) {
		return errors.New("请在 native 目录运行打包命令")
	}
	version = strings.TrimSpace(string(read(filepath.Join(root, "VERSION"))))
	if !semver.MatchString(version) {
		return errors.New("应用版本号无效")
	}
	winName = "Codex-PixFlow-" + version + "-windows-x64"
	base := filepath.Join(dist, "qa", "packaging")
	if err = os.MkdirAll(base, 0700); err != nil {
		return err
	}
	work, err = os.MkdirTemp(base, "stage-")
	if err != nil {
		return err
	}
	defer func() {
		if v := recover(); v != nil {
			if failure, ok := v.(error); ok {
				err = failure
			} else {
				panic(v)
			}
		}
		if e := os.RemoveAll(work); e != nil {
			err = errors.Join(err, e)
		}
	}()
	for _, key := range []string{"TMPDIR", "TMP", "TEMP"} {
		must(os.Setenv(key, work))
	}
	must(os.Setenv("FLOW_DATA", filepath.Join(work, "data")))
	must(os.Unsetenv("GOARCH"))
	must(os.Unsetenv("GOOS"))
	args := os.Args[2:]
	switch os.Args[1] {
	case "stage-mac":
		require(len(args) == 1, "stage-mac 需要目标资源目录")
		dest := absolute(args[0])
		stage(dest, true)
		snapshot := filepath.Join(work, "mac-resources")
		snapshotResources(dest, snapshot, true, false)
		verifyResources(dest, true, false)
		replaceDir(snapshot, filepath.Join(dist, "mac-resources"))
	case "windows":
		flags := flag.NewFlagSet("windows", flag.ContinueOnError)
		release := flags.Bool("release", false, "构建 Windows 正式版和安装程序")
		candidate := flags.Bool("candidate-setup", false, "构建隔离候选安装程序")
		desktop := flags.Bool("desktop-only", false, "仅构建开发目录")
		archive := flags.String("archive", "", "重新封装已核对的隔离候选 ZIP")
		checksum := flags.String("sha256", "", "已核对的候选 ZIP SHA-256")
		if err := flags.Parse(args); err != nil {
			return err
		}
		n := 0
		for _, on := range []bool{*release, *candidate, *desktop, *archive != ""} {
			if on {
				n++
			}
		}
		require(n <= 1 && flags.NArg() == 0 && (*archive == "") == (*checksum == ""), "构建模式冲突，--archive 和 --sha256 必须同时指定")
		if *archive != "" {
			installer(absolute(*archive), *checksum, filepath.Join(dist, winName+"-candidate-Setup.exe"), false)
			return nil
		}
		buildWindows(*release, *candidate, *desktop)
	case "verify":
		require(len(args) == 0, "verify 不接受额外参数")
		verifyDesktop()
	case "nodes", "workflows", "styles", "resources":
		flags := flag.NewFlagSet("resources", flag.ContinueOnError)
		styles := flags.String("styles", "", "自定义风格目录")
		if err := flags.Parse(args); err != nil {
			return err
		}
		require(flags.NArg() == 0 && (*styles == "" || os.Args[1] == "styles" || os.Args[1] == "resources"), "资源打包参数无效")
		resourceRelease(os.Args[1], *styles)
	default:
		return fmt.Errorf("未知目标 %s", os.Args[1])
	}
	return nil
}

// Failures abort this one-shot build. Unwinding preserves deferred cleanup of
// temporary files and the linker resource. No failed artifact is published.
func must(err error) {
	if err != nil {
		panic(err)
	}
}
func require(ok bool, format string, args ...any) {
	if !ok {
		panic(fmt.Errorf(format, args...))
	}
}
func absolute(path string) string { p, err := filepath.Abs(path); must(err); return p }
func regular(path string) bool {
	info, err := os.Lstat(path)
	return err == nil && info.Mode().IsRegular()
}
func mkdir(path string)             { must(os.MkdirAll(path, 0755)) }
func read(path string) []byte       { data, err := os.ReadFile(path); must(err); return data }
func save(path string, data []byte) { mkdir(filepath.Dir(path)); must(os.WriteFile(path, data, 0644)) }
func copyFile(source, dest string) {
	info, err := os.Lstat(source)
	must(err)
	require(info.Mode().IsRegular(), "资源不是普通文件 %s", source)
	save(dest, read(source))
	must(os.Chmod(dest, info.Mode().Perm()))
}
func jsonData(value any) []byte {
	data, err := json.MarshalIndent(value, "", "  ")
	must(err)
	return append(data, '\n')
}
func loadJSON(path string, value any) { must(json.Unmarshal(read(path), value)) }
func sha(b []byte) string             { return fmt.Sprintf("%x", sha256.Sum256(b)) }
func digest(path string) string {
	f, err := os.Open(path)
	must(err)
	defer f.Close()
	h := sha256.New()
	_, err = io.Copy(h, f)
	must(err)
	return hex.EncodeToString(h.Sum(nil))
}
func command(dir string, env []string, stdin []byte, program string, args ...string) []byte {
	cmd := exec.Command(program, args...)
	cmd.Dir = dir
	cmd.Stderr = os.Stderr
	if env != nil {
		cmd.Env = append(os.Environ(), env...)
	}
	if stdin != nil {
		cmd.Stdin = bytes.NewReader(stdin)
	}
	data, err := cmd.Output()
	if err != nil {
		panic(fmt.Errorf("%s %s: %w", program, strings.Join(args, " "), err))
	}
	return data
}
func git(args ...string) string {
	return strings.TrimSpace(string(command(root, nil, nil, "git", args...)))
}
func head() string { return git("rev-parse", "HEAD") }
func cleanCommit() string {
	require(git("status", "--porcelain", "--untracked-files=no") == "", "请先提交已审阅的源码改动，再打包")
	return head()
}
func stamp() string { return time.Now().Format("20060102-150405.000000") }
func replaceDir(from, to string) {
	mkdir(filepath.Dir(to))
	_, err := os.Lstat(to)
	if os.IsNotExist(err) {
		must(os.Rename(from, to))
		return
	}
	must(err)
	backup := to + ".previous-" + stamp()
	must(os.Rename(to, backup))
	if err = os.Rename(from, to); err != nil {
		panic(errors.Join(err, os.Rename(backup, to)))
	}
	fmt.Println("原构建保留在", backup)
}
func filesUnder(dir string) []string {
	var names []string
	must(filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			return nil
		}
		if !d.Type().IsRegular() {
			return fmt.Errorf("拒绝非普通文件 %s", path)
		}
		name, err := filepath.Rel(dir, path)
		if err != nil {
			return err
		}
		names = append(names, filepath.ToSlash(name))
		return nil
	}))
	return names
}
func checksums(dir string, names []string) {
	var text strings.Builder
	for _, name := range names {
		fmt.Fprintf(&text, "%s  %s\n", digest(filepath.Join(dir, name)), name)
	}
	save(filepath.Join(dir, "SHA256SUMS.txt"), []byte(text.String()))
}
