//go:build !windows

package resolution

import (
	"golang.org/x/sys/unix"
	"os"
	"syscall"
)

func available(dir string) (int64, error) {
	var d unix.Statfs_t
	err := unix.Statfs(dir, &d)
	return int64(d.Bavail) * int64(d.Bsize), err
}
func private(info os.FileInfo) bool {
	st, ok := info.Sys().(*syscall.Stat_t)
	return ok && int(st.Uid) == os.Getuid() && info.Mode().Perm()&0077 == 0
}
func keyData(data []byte, encrypt bool) ([]byte, error) { return data, nil }
func flushDir(root *os.Root) error {
	d, err := root.Open(".")
	if err != nil {
		return err
	}
	defer d.Close()
	return d.Sync()
}
func safeDir(info os.FileInfo) bool { return info.Mode()&os.ModeSymlink == 0 }
