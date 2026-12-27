package winprofile

import (
	"os"
	"os/exec"
	"strings"
)

// MyGo creates its own WebView2 directory under LOCALAPPDATA even when
// WEBVIEW2_USER_DATA_FOLDER is set. Keep this override out of external apps.
var local = os.Getenv("LOCALAPPDATA")

func External(cmd *exec.Cmd) {
	if cmd.Env == nil {
		cmd.Env = os.Environ()
	}
	out := cmd.Env[:0]
	for _, entry := range cmd.Env {
		key, _, _ := strings.Cut(entry, "=")
		if !strings.EqualFold(key, "WEBVIEW2_USER_DATA_FOLDER") && !strings.EqualFold(key, "LOCALAPPDATA") {
			out = append(out, entry)
		}
	}
	cmd.Env = append(out, "LOCALAPPDATA="+local)
}
