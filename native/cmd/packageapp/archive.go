package main

import (
	"archive/zip"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"maps"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"
)

func pack(dir, archive string) string {
	f, err := os.OpenFile(archive, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	must(err)
	defer f.Close()
	z := zip.NewWriter(f)
	for _, name := range filesUnder(dir) {
		path := filepath.Join(dir, name)
		info, err := os.Stat(path)
		must(err)
		h, err := zip.FileInfoHeader(info)
		must(err)
		h.Name = appName + "/" + name
		h.Method = zip.Deflate
		w, err := z.CreateHeader(h)
		must(err)
		src, err := os.Open(path)
		must(err)
		_, err = io.Copy(w, src)
		must(errors.Join(err, src.Close()))
	}
	must(z.Close())
	must(f.Close())
	checksum := digest(archive)
	save(strings.TrimSuffix(archive, ".zip")+".sha256", []byte(checksum+"  "+filepath.Base(archive)+"\n"))
	return checksum
}

var reserved = regexp.MustCompile(`(?i)^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(\.|$)`)

func safeName(name string) bool {
	if !utf8.ValidString(name) || !fs.ValidPath(name) || name == "." || strings.ContainsAny(name, "\\:$!*\"<>?|\x00\r\n") {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if strings.HasSuffix(part, ".") || strings.HasSuffix(part, " ") || reserved.MatchString(part) {
			return false
		}
		for _, r := range part {
			if r < 32 {
				return false
			}
		}
	}
	return true
}

// The destination must be private and initially absent. Validate the whole
// archive before writing its first entry. Do not follow links or aliases.
func unpack(archive, expected, dest string) []string {
	require(digest(archive) == expected, "Windows ZIP checksum mismatch")
	z, err := zip.OpenReader(archive)
	must(err)
	defer z.Close()
	seen := map[string]bool{}
	names := make([]string, 0, len(z.File))
	var size uint64
	for _, f := range z.File {
		name, ok := strings.CutPrefix(f.Name, appName+"/")
		key := strings.ToLower(name)
		require(ok && safeName(name) && f.Mode().IsRegular() && !seen[key] && !legacy(strings.TrimPrefix(key, "resources/")), "不允许的安装路径 %s", f.Name)
		require(f.UncompressedSize64 <= 512<<20 && size+f.UncompressedSize64 <= 2<<30, "安装包解压体积超出限制")
		seen[key] = true
		size += f.UncompressedSize64
		names = append(names, name)
	}
	must(os.Mkdir(dest, 0700))
	for i, f := range z.File {
		target := filepath.Join(dest, names[i])
		mkdir(filepath.Dir(target))
		source, err := f.Open()
		must(err)
		file, err := os.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0644)
		if err != nil {
			source.Close()
			must(err)
		}
		_, err = io.Copy(file, source)
		must(errors.Join(err, file.Close(), source.Close()))
	}
	slices.Sort(names)
	return names
}

func removalScript(files []string) string {
	var b strings.Builder
	directories := map[string]bool{}
	for _, file := range files {
		require(safeName(file), "不安全的卸载文件名 %s", file)
		for d := filepath.Dir(file); d != "."; d = filepath.Dir(d) {
			directories[d] = true
		}
	}
	dirs := slices.Sorted(maps.Keys(directories))
	windowsPath := func(name string) string { return strings.ReplaceAll(name, "/", "\\") }
	b.WriteString("!macro CheckTree BASE\n  !insertmacro CheckFolder \"${BASE}\"\n")
	for _, d := range dirs {
		fmt.Fprintf(&b, "  !insertmacro CheckFolder \"${BASE}\\%s\"\n", windowsPath(d))
	}
	b.WriteString("!macroend\n!macro RemoveFiles BASE\n")
	for _, file := range files {
		fmt.Fprintf(&b, "  Delete \"${BASE}\\%s\"\n", windowsPath(file))
	}
	slices.Reverse(dirs)
	for _, d := range dirs {
		fmt.Fprintf(&b, "  RMDir \"${BASE}\\%s\"\n", windowsPath(d))
	}
	b.WriteString("  Delete \"${BASE}\\Uninstall.exe\"\n  RMDir \"${BASE}\"\n!macroend\n")
	return b.String()
}
