package desktop

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

func defaultDir() (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return ProgramData(exe)
}

// Setup replaces the app subtree on upgrade. A portable ZIP has no uninstaller.
func ProgramData(exe string) (string, error) {
	dir := filepath.Dir(exe)
	if strings.EqualFold(filepath.Base(dir), "app") {
		info, err := os.Stat(filepath.Join(dir, "Uninstall.exe"))
		if err != nil && !os.IsNotExist(err) {
			return "", err
		}
		if err == nil && info.Mode().IsRegular() {
			dir = filepath.Dir(dir)
		}
	}
	return filepath.Join(dir, "Data"), nil
}
func openDirectory(path string) error {
	target, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	return windows.ShellExecute(0, windows.StringToUTF16Ptr("open"), target, nil, nil, windows.SW_SHOWNORMAL)
}
func privateData(data []byte) ([]byte, error) {
	if len(data) == 0 {
		return nil, errors.New("API 配置为空")
	}
	in := windows.DataBlob{Size: uint32(len(data)), Data: &data[0]}
	var out windows.DataBlob
	if err := windows.CryptUnprotectData(&in, nil, nil, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out); err != nil {
		return nil, err
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(out.Data)))
	raw := unsafe.Slice(out.Data, out.Size)
	defer clear(raw)
	return append([]byte(nil), raw...), nil
}
func protect(data []byte) ([]byte, error) {
	in := windows.DataBlob{Size: uint32(len(data)), Data: &data[0]}
	var out windows.DataBlob
	if err := windows.CryptProtectData(&in, nil, nil, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out); err != nil {
		return nil, err
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(out.Data)))
	return append([]byte(nil), unsafe.Slice(out.Data, out.Size)...), nil
}
