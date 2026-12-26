package desktop

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"imageflow/internal/mirror"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

const NodeAPI = 1

const resourceURL = "https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/resources/"

func exists(path string) bool { f, err := os.Stat(path); return err == nil && f.Mode().IsRegular() }

func channel(root string) string {
	if runtime.GOOS == "windows" {
		return "pixflow-windows-1"
	}
	if exists(filepath.Join(root, "nodes-pixflow-3.json")) {
		return "pixflow-3"
	}
	return "pixflow-2"
}

func updates(root string) bool {
	return runtime.GOOS != "windows" || exists(filepath.Join(root, "windows-release"))
}

// The signed module includes the whitespace in the metadata and node bodies.
func quoted(s string) string {
	var out bytes.Buffer
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(s)
	return strings.TrimSuffix(out.String(), "\n")
}

var nodeID = regexp.MustCompile(`^[a-z][A-Za-z0-9]*$`)
var versionPattern = regexp.MustCompile(`^[0-9]+\.[0-9]+\.[0-9]+$`)

func Bundle(root, channel string) (version, source string, err error) {
	dir := filepath.Join(root, "frontend", "nodes")
	data, err := os.ReadFile(filepath.Join(dir, "library.json"))
	if err != nil {
		return "", "", err
	}
	var manifest struct {
		Version string
		Groups  [][]json.RawMessage
	}
	if err = json.Unmarshal(data, &manifest); err != nil {
		return "", "", err
	}
	if !versionPattern.MatchString(manifest.Version) {
		return "", "", errors.New("节点库版本无效")
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return "", "", err
	}
	remaining := map[string]bool{}
	for _, entry := range entries {
		if strings.HasSuffix(entry.Name(), ".js") && entry.Type().IsRegular() {
			remaining[strings.TrimSuffix(entry.Name(), ".js")] = true
		}
	}
	mismatch := errors.New("节点文件与分组清单不一致")
	var groups, definitions []string
	for _, group := range manifest.Groups {
		var label, icon string
		var ids []string
		if len(group) != 3 || json.Unmarshal(group[0], &label) != nil || json.Unmarshal(group[1], &icon) != nil || json.Unmarshal(group[2], &ids) != nil || len(ids) == 0 {
			return "", "", mismatch
		}
		var keys []string
		for _, id := range ids {
			if !nodeID.MatchString(id) || !remaining[id] {
				return "", "", mismatch
			}
			delete(remaining, id)
			raw, err := os.ReadFile(filepath.Join(dir, id+".js"))
			if err != nil {
				return "", "", err
			}
			js := strings.ReplaceAll(strings.ReplaceAll(string(raw), "\r\n", "\n"), "\r", "\n")
			definitions = append(definitions, id+":"+strings.TrimSpace(js))
			keys = append(keys, quoted(id))
		}
		groups = append(groups, "["+quoted(label)+", "+quoted(icon)+", ["+strings.Join(keys, ", ")+"]]")
	}
	if len(remaining) > 0 || len(groups) == 0 {
		return "", "", mismatch
	}
	metadata := fmt.Sprintf(`{"version": %s, "groups": [%s], "api": %d, "channel": %s}`, quoted(manifest.Version), strings.Join(groups, ", "), NodeAPI, quoted(channel))
	return manifest.Version, "({..." + metadata + ",nodes:{\n" + strings.Join(definitions, ",\n") + "\n}})", nil
}

func builtin(root string) ([]byte, error) {
	key, err := os.ReadFile(filepath.Join(root, "native", "update.pub"))
	if err != nil {
		return nil, err
	}
	_, module, err := Bundle(root, channel(root))
	if err != nil {
		return nil, err
	}
	return fmt.Appendf(nil, "const nodeUpdatesEnabled=%t,nodePublicKey=%s,bundledNodes=%s;", updates(root), quoted(strings.TrimSpace(string(key))), module), nil
}

func remoteNodes(ctx context.Context, root string) (map[string]any, error) {
	if !updates(root) {
		return nil, errors.New("Windows 版仅使用内置节点库")
	}
	ch := channel(root)
	name := "nodes-" + ch + ".json"
	local := filepath.Join(root, name)
	candidate := exists(filepath.Join(root, "runtime-candidate"))
	var raw []byte
	var err error
	fallback := false
	if !candidate {
		ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
		defer cancel()
		raw, err = downloadNodes(ctx, root, ch, resourceURL+name)
		if err != nil {
			if !errors.Is(err, errMissingNodes) || ch == "pixflow-2" || !exists(local) {
				return nil, err
			}
			fallback = true
		}
	}
	if candidate || fallback {
		raw, err = os.ReadFile(local)
		if err != nil {
			return nil, err
		}
	}
	var pack map[string]any
	if len(raw) > 1<<20 || json.Unmarshal(raw, &pack) != nil || pack == nil {
		return nil, errors.New("节点库格式无效")
	}
	delete(pack, "localSnapshot")
	if fallback {
		version, source, err := Bundle(root, ch)
		if err != nil {
			return nil, err
		}
		if pack["version"] != version || pack["source"] != "export default "+source {
			return nil, errors.New("节点快照与当前内置库不一致")
		}
		pack["localSnapshot"] = true
	}
	return pack, nil
}

var errMissingNodes = errors.New("找不到当前频道的节点库")

func downloadNodes(ctx context.Context, root, ch, addr string) ([]byte, error) {
	key, err := os.ReadFile(filepath.Join(root, "native", "update.pub"))
	if err != nil {
		return nil, err
	}
	pub, err := base64.StdEncoding.DecodeString(strings.TrimSpace(string(key)))
	if err != nil || len(pub) != ed25519.PublicKeySize {
		return nil, errors.New("节点库公钥无效")
	}
	client := http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	get := func(ctx context.Context, url string) ([]byte, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			return nil, err
		}
		resp, err := client.Do(req)
		if err != nil {
			return nil, err
		}
		defer resp.Body.Close()
		if resp.StatusCode == 404 {
			return nil, errMissingNodes
		}
		if resp.StatusCode != 200 {
			return nil, fmt.Errorf("读取节点库失败 HTTP %d", resp.StatusCode)
		}
		b, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20+1))
		if err != nil {
			return nil, err
		}
		var p struct {
			Channel, Version, Source, Signature string
			API                                 int
		}
		if len(b) > 1<<20 || json.Unmarshal(b, &p) != nil || p.Channel != ch || p.API != NodeAPI || !versionPattern.MatchString(p.Version) {
			return nil, errors.New("节点库格式或频道无效")
		}
		sig, err := base64.StdEncoding.DecodeString(p.Signature)
		msg := fmt.Sprintf("Codex PixFlow nodes\n%s\n%d\n%s\n%s", ch, p.API, p.Version, p.Source)
		if err != nil || !ed25519.Verify(pub, []byte(msg), sig) {
			return nil, errors.New("节点库签名校验失败")
		}
		return b, nil
	}
	primary, stop := context.WithTimeout(ctx, 5*time.Second)
	data, err := get(primary, addr)
	stop()
	if err == nil || errors.Is(err, errMissingNodes) || ctx.Err() != nil {
		return data, err
	}
	urls := mirror.Raw(addr)
	if len(urls) < 2 {
		return nil, err
	}
	data, e := mirror.NewRoutes().Fetch(ctx, urls[1:], get)
	if e != nil {
		return nil, fmt.Errorf("官方源读取失败（%v），备用线路不可用：%v", err, e)
	}
	return data, nil
}
