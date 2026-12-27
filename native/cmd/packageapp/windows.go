package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func windowsDesktop(app, snapshot string, release bool) {
	const pkg = "github.com/egoist/mygo"
	candidate := os.Getenv("PIXF_CANDIDATE") == "1"
	identifier, rev := "local.pixflow.windows", winRev
	desc := appName
	if !release {
		rev = previewRev
		desc += " Windows Preview"
		if candidate {
			identifier += ".runtime-candidate"
		} else {
			identifier += ".preview"
		}
	}
	fileVersion := version + "." + rev
	ldflags := fmt.Sprintf("-H=windowsgui -s -w -X %s.production=1 -X %s.packageIdentifier=%s -X %s.packageVersion=%s", pkg, pkg, identifier, pkg, version)
	if candidate {
		ldflags += " -X main.candidate=1"
	}
	if release {
		ldflags += " -X main.windowsVersion=" + fileVersion
	}
	env := []string{"GOOS=windows", "GOARCH=amd64", "CGO_ENABLED=0"}
	res := filepath.Join(app, "Resources")
	mkdir(filepath.Join(res, "bin"))
	func() {
		// go-winres writes its generated .syso next to the application package.
		// Never overwrite or remove a resource that belonged to a previous build.
		icon := filepath.Join(native, "pixflow_windows_amd64.syso")
		_, err := os.Lstat(icon)
		require(os.IsNotExist(err), "已有 Windows 图标资源 %s", icon)
		defer func() {
			if e := os.Remove(icon); e != nil && !os.IsNotExist(e) {
				must(e)
			}
		}()
		command(native, nil, nil, "go", "run", "github.com/tc-hib/go-winres@v0.3.3", "simply", "--arch", "amd64", "--manifest", "gui", "--icon", "windows/icon.png", "--out", "pixflow", "--product-name", appName, "--file-description", desc, "--product-version", fileVersion, "--file-version", fileVersion)
		command(native, env, nil, "go", "build", "-trimpath", "-ldflags", ldflags, "-o", filepath.Join(app, appName+".exe"), ".")
	}()
	command(native, env, nil, "go", "build", "-trimpath", "-ldflags", "-s -w", "-o", filepath.Join(res, "bin", "pixflow.exe"), "./cmd/pixflow")
	for module, file := range map[string]string{pkg: "MyGo-LICENSE", "github.com/Microsoft/go-winio": "go-winio-LICENSE"} {
		dir := strings.TrimSpace(string(command(native, env, nil, "go", "list", "-m", "-f", "{{.Dir}}", module)))
		copyFile(filepath.Join(dir, "LICENSE"), filepath.Join(res, file))
	}
	for _, d := range dependencies {
		stageDependency(res, d)
	}
	stage(res, false)
	if release {
		save(filepath.Join(res, "windows-release"), []byte(winRev+"\n"))
	}
	save(filepath.Join(app, "Windows 使用说明.txt"), append([]byte("\ufeff"), read(filepath.Join(root, "docs", "WINDOWS.md"))...))
	snapshotResources(res, snapshot, false, release)
	verifyResources(res, false, release)
}
func sizeOf(path string) int64 { f, err := os.Stat(path); must(err); return f.Size() }
func buildWindows(release, candidate, desktopOnly bool) {
	commit := head()
	if !desktopOnly {
		commit = cleanCommit()
	}
	if release {
		must(os.Unsetenv("PIXF_CANDIDATE"))
	} else if candidate {
		must(os.Setenv("PIXF_CANDIDATE", "1"))
	}
	app := filepath.Join(work, appName)
	result := filepath.Join(work, "result")
	snapshot := filepath.Join(result, "resources")
	windowsDesktop(app, snapshot, release)
	if !desktopOnly {
		require(cleanCommit() == commit, "打包时源码发生了变化")
	}
	if release {
		archive := filepath.Join(result, winName+".zip")
		setup := filepath.Join(result, winName+"-Setup.exe")
		checksum := pack(app, archive)
		installer(archive, checksum, setup, true)
		manifest := filepath.Join(result, "windows-x64.json")
		input := map[string]any{"version": version + "." + winRev, "size": sizeOf(setup), "sha256": digest(setup)}
		command(native, nil, jsonData(input), "node", "windows/sign-nodes.cjs", manifest, "-", "application")
		checksums(result, []string{filepath.Base(setup), filepath.Base(archive), filepath.Base(manifest)})
		require(cleanCommit() == commit, "正式构建期间源码发生了变化")
		destination := filepath.Join(dist, "windows-release", version+"-"+commit[:7]+"-"+stamp())
		mkdir(filepath.Dir(destination))
		must(os.Rename(result, destination))
		fmt.Println("Windows 本地正式包", destination)
		return
	}
	if !desktopOnly {
		archive := filepath.Join(result, winName+"-preview.zip")
		checksum := pack(app, archive)
		if candidate {
			installer(archive, checksum, filepath.Join(result, winName+"-candidate-Setup.exe"), false)
		}
		require(cleanCommit() == commit, "构建期间源码发生了变化")
		fmt.Println(filepath.Join(dist, filepath.Base(archive)), checksum)
	}
	replaceDir(app, filepath.Join(dist, "windows", appName))
	replaceDir(snapshot, filepath.Join(dist, "windows-resources"))
	for _, file := range filesUnder(result) {
		must(os.Rename(filepath.Join(result, file), filepath.Join(dist, file)))
	}
}

func tool(key, local, fallback string) string {
	if configured := os.Getenv(key); configured != "" {
		return configured
	}
	home, err := os.UserHomeDir()
	must(err)
	path := filepath.Join(home, "Library", "Application Support", "Codex PixFlow Build Tools", local)
	if regular(path) {
		return path
	}
	return fallback
}
func buildUI(dir string, release bool) (string, string) {
	compiler, err := exec.LookPath(tool("MAKENSIS", "nsis/bin/makensis", "makensis"))
	must(err)
	compiler, err = filepath.EvalSymlinks(absolute(compiler))
	must(err)
	nsis := os.Getenv("NSISDIR")
	if nsis == "" {
		nsis = filepath.Join(filepath.Dir(filepath.Dir(compiler)), "share", "nsis")
	}
	sdk := filepath.Join(absolute(nsis), "Examples", "Plugin")
	require(regular(filepath.Join(sdk, "nsis", "pluginapi.h")), "请通过 NSISDIR 指定含 Plugin SDK 的 share/nsis")
	args := []string{"cc", "-target", "x86-windows-gnu"}
	if release {
		args = append(args, "-DRELEASE")
	}
	args = append(args, "-shared", "-Os", "-s", "-DUNICODE", "-D_UNICODE", "-isystem", sdk, filepath.Join(native, "windows", "setup_ui.c"), "-lwindowscodecs", "-ld2d1", "-ldwrite", "-ldwmapi", "-luxtheme", "-luser32", "-lgdi32", "-lcomctl32", "-lshell32", "-lole32", "-o", "PixFlowUI.dll")
	command(dir, nil, nil, tool("ZIG", "ziglang/zig", "zig"), args...)
	for name, width := range map[string]string{"mark": "126", "wordmark": "654"} {
		command(dir, nil, nil, "rsvg-convert", "-w", width, "-o", name+".png", filepath.Join(native, "brand", name+".svg"))
	}
	command(dir, nil, nil, "magick", "-size", "807x93", "xc:#171717", "mark.png", "-geometry", "+0+1", "-composite", "wordmark.png", "-geometry", "+153+11", "-composite", "-alpha", "off", "-depth", "8", "BMP3:brand.bmp")
	command(dir, nil, nil, "magick", filepath.Join(native, "windows", "icon.png"), "-define", "icon:auto-resize=256,64,48,32,24,16", "pixflow.ico")
	return compiler, absolute(nsis)
}
func installer(archive, expected, output string, release bool) {
	dir := filepath.Join(work, "nsis")
	mkdir(dir)
	payload := filepath.Join(dir, "payload")
	files := unpack(archive, expected, payload)
	res := filepath.Join(payload, "Resources")
	require(regular(filepath.Join(payload, appName+".exe")), "安装包缺少应用程序")
	if !release {
		require(regular(filepath.Join(res, "runtime-candidate")), "只允许重新封装隔离候选 ZIP")
	}
	share := verifyResources(res, false, release)
	compiler, nsis := buildUI(dir, release)
	command(native, []string{"GOOS=windows", "GOARCH=amd64", "CGO_ENABLED=0"}, nil, "go", "build", "-trimpath", "-ldflags=-H=windowsgui -s -w", "-o", filepath.Join(dir, "PixFlowCleanup.exe"), "./cmd/uninstall")
	var total int64
	var manifest []map[string]string
	for _, name := range files {
		path := filepath.Join(payload, name)
		total += sizeOf(path)
		if release {
			manifest = append(manifest, map[string]string{"name": name, "sha256": digest(path)})
		}
	}
	if release {
		save(filepath.Join(filepath.Dir(output), "payload.json"), jsonData(manifest))
	}
	save(filepath.Join(dir, "remove.nsh"), []byte("\ufeff"+removalScript(files)))
	copyFile(filepath.Join(native, "windows", "setup.nsi"), filepath.Join(dir, "setup.nsi"))
	flags := []string{"-WX", "-INPUTCHARSET", "UTF8"}
	rev := previewRev
	if release {
		flags = append(flags, "-DRELEASE")
		rev = winRev
	}
	flags = append(flags, "-DWINREV="+rev, "-DVERSION="+version, fmt.Sprintf("-DSIZE=%d", (total+1023)/1024), "-DREV="+share.SourceCommit[:7], "setup.nsi")
	command(dir, []string{"NSISDIR=" + nsis}, nil, compiler, flags...)
	must(os.Rename(filepath.Join(dir, "PixFlowInstaller.exe"), output))
	checksum := digest(output)
	save(output+".sha256", []byte(checksum+"  "+filepath.Base(output)+"\n"))
	fmt.Printf("已生成 %s，%d 个文件，%d 字节，源码 %s，ZIP %s\n", filepath.Base(output), len(files), total, share.SourceCommit, expected)
}
