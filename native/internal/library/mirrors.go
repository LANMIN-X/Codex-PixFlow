package library

import (
	"context"
	"encoding/json"
	"errors"
	"path/filepath"
	"strings"
	"time"

	"imageflow/internal/mirror"
)

func (m *Manager) verified(ctx context.Context, r *mirror.Routes, urls []string, key string, size int) ([]byte, error) {
	return r.Fetch(ctx, urls, func(ctx context.Context, url string) ([]byte, error) {
		limit := size
		if limit == 0 {
			limit = maxCatalog
		}
		b, err := m.download(ctx, url, limit, nil)
		if err != nil {
			return nil, err
		}
		if (size != 0 && len(b) != size) || digest(b) != key {
			return nil, errors.New("资源校验失败")
		}
		return b, nil
	})
}

type catalogReceipt struct {
	digest string
	size   int
}

func (m *Manager) receipt(name string) catalogReceipt {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.checked[name]
}
func (m *Manager) rememberCatalog(name string, b []byte) {
	receipt := catalogReceipt{digest(b), len(b)}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.checked == nil {
		m.checked = make(map[string]catalogReceipt)
	}
	m.checked[name] = receipt
}

// Only GitHub can supply new, unsigned catalog versions.
func (m *Manager) officialCatalog(ctx context.Context, file string) ([]byte, error) {
	primary, stop := context.WithTimeout(ctx, 5*time.Second)
	raw, err := m.download(primary, remote+file, maxCatalog, nil)
	stop()
	if err == nil || ctx.Err() != nil {
		return raw, err
	}
	fallback, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	return m.download(fallback, "https://api.github.com/repos/LANMIN-X/Codex-PixFlow/contents/"+file+"?ref=resources", maxCatalog, nil)
}

// A mirror cannot authorize a new catalog or choose its own asset hashes.
// If GitHub is unreachable, only the exact release snapshot is eligible.
func (m *Manager) releaseCatalog(ctx context.Context, name string) ([]byte, bool, error) {
	file := versions[name]
	checked := m.receipt(name)
	if checked.size > 0 {
		// The official update check already authenticated these exact bytes.
		b, err := m.verified(ctx, mirror.NewRoutes(), mirror.Raw(remote+file), checked.digest, checked.size)
		if err == nil || ctx.Err() != nil {
			return b, false, err
		}
	}
	raw, err := m.officialCatalog(ctx, file)
	if err == nil || ctx.Err() != nil || checked.size > 0 {
		return raw, false, err
	}
	var lock struct {
		Commit string            `json:"resourcesCommit"`
		SHA    map[string]string `json:"sha256"`
	}
	data, e := readFile(filepath.Join(m.root, "resources-lock.json"), 1<<20)
	if e != nil || json.Unmarshal(data, &lock) != nil || len(lock.Commit) != 40 || strings.Trim(lock.Commit, "0123456789abcdef") != "" || !hashRE.MatchString(lock.SHA[file]) {
		return nil, false, err
	}
	fixed := "https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/" + lock.Commit + "/" + file
	b, e := m.verified(ctx, mirror.NewRoutes(), append(mirror.Raw(fixed)[1:], mirror.Raw(remote + file)[1:]...), lock.SHA[file], 0)
	if e != nil {
		return nil, false, errors.Join(err, e)
	}
	return b, true, nil
}
