package desktop

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"regexp"
)

var revisionID = regexp.MustCompile(`^[a-f0-9]{32}$`)
var printableKey = regexp.MustCompile(`^[!-~]{1,512}$`)

// Only the native WebView binding calls this. There is no HTTP route for keys.
func RevealKey(revision string) (string, error) {
	unavailable := errors.New("无法查看 Key，请重新打开模型面板")
	if !revisionID.MatchString(revision) {
		return "", unavailable
	}
	dir, err := DataDir()
	if err != nil {
		return "", unavailable
	}
	path := filepath.Join(dir, "images-api.json")
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() {
		return "", unavailable
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return "", unavailable
	}
	defer clear(raw)
	data, err := privateData(raw)
	if err != nil {
		return "", unavailable
	}
	defer clear(data)
	var settings struct {
		Active   *string
		Profiles map[string]struct{ Key, Revision string }
	}
	if json.Unmarshal(data, &settings) != nil || settings.Active == nil {
		return "", unavailable
	}
	profile := settings.Profiles[*settings.Active]
	if profile.Revision != revision || !printableKey.MatchString(profile.Key) {
		return "", unavailable
	}
	return profile.Key, nil
}
