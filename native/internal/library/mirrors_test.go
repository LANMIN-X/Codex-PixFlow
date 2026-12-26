package library

import (
	"context"
	"encoding/json"
	"errors"
	"imageflow/internal/mirror"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestMirrorVerifiedFallback(t *testing.T) {
	m := fixture(t)
	m.root = t.TempDir()
	b := marshal(t, fixtureCatalog(samplePNG(t)))
	lock := object{"resourcesCommit": strings.Repeat("a", 40), "sha256": object{styleFile: digest(b)}}
	if err := os.WriteFile(filepath.Join(m.root, "resources-lock.json"), marshal(t, lock), 0600); err != nil {
		t.Fatal(err)
	}
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.String() == remote+styleFile {
			return nil, errors.New("offline")
		}
		if !strings.Contains(r.URL.String(), strings.Repeat("a", 40)) {
			return nil, errors.New("wrong commit")
		}
		if r.URL.Host == "cdn.jsdmirror.com" {
			return fakeResponse(b), nil
		}
		return fakeResponse([]byte("corrupt")), nil
	})
	data, pinned, err := m.releaseCatalog(t.Context(), "catalog")
	if err != nil || !pinned || digest(data) != digest(b) {
		t.Fatal(err, pinned)
	}
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host == "raw.githubusercontent.com" || r.URL.Host == "api.github.com" {
			return nil, errors.New("offline")
		}
		return fakeResponse(append(b[:len(b):len(b)], ' ')), nil
	})
	if _, _, err = m.releaseCatalog(t.Context(), "catalog"); err == nil {
		t.Fatal("untrusted manifest")
	}
}

func TestCoverMirrorTamper(t *testing.T) {
	m := fixture(t)
	b := samplePNG(t)
	asset := object{"bytes": json.Number(strconv.Itoa(len(b))), "source": "vane", "path": "previews/测试 file.png"}
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host == "cdn.jsdelivr.net" && strings.Contains(r.URL.EscapedPath(), "%E6%B5%8B%E8%AF%95%20file.png") {
			return fakeResponse(b), nil
		}
		return fakeResponse(make([]byte, len(b))), nil
	})
	got, err := m.asset(context.Background(), mirror.NewRoutes(), digest(b), asset)
	if err != nil || digest(got) != digest(b) {
		t.Fatal(err)
	}
}

// Explicit opt-in for real, public downloads. Never use the user's cache.
func TestOnlineLibraryInstall(t *testing.T) {
	root := os.Getenv("PIXF_TEST_DOWNLOAD_ROOT")
	if root == "" {
		t.Skip("requires a packaged Resources directory and network opt-in")
	}
	for _, name := range []string{"catalog", "depth"} {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			t.Setenv("FLOW_DATA", dir)
			m := New(root, dir)
			if name == "depth" {
				logModelHosts(m, t)
			}
			start := time.Now()
			ctx, cancel := context.WithTimeout(t.Context(), 8*time.Minute)
			defer cancel()
			_, err := m.update(ctx, name, transferKey, func(object) error { return nil })
			if err != nil {
				t.Fatal(err)
			}
			t.Log(name, "install", time.Since(start))
			if name == "depth" {
				if err := m.Ready(); err != nil {
					t.Fatal(err)
				}
				return
			}
			g, err := m.gallery()
			if err != nil {
				t.Fatal(err)
			}
			count := len(m.readyCovers(g))
			t.Log("version", g.Catalog["version"], "covers", count, "assets", len(obj(g.Catalog["assets"])))
			if count == 0 || count != len(g.Covers) {
				t.Fatal("incomplete gallery")
			}
		})
	}
}

func TestUpdateRequiresCheckedCatalog(t *testing.T) {
	m := fixture(t)
	b := marshal(t, fixtureCatalog(samplePNG(t)))
	m.rememberCatalog("catalog", b)
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host == "raw.githubusercontent.com" {
			return nil, errors.New("offline")
		}
		if r.URL.Host == "gh-proxy.com" {
			return fakeResponse(b), nil
		}
		return fakeResponse(make([]byte, len(b))), nil
	})
	got, pinned, err := m.releaseCatalog(t.Context(), "catalog")
	if err != nil || pinned || digest(got) != digest(b) {
		t.Fatal("checked catalog lost", err)
	}
}

// Exercise Mac-hosted files from another network without invoking Core ML.
func TestOnlineCoreMLParts(t *testing.T) {
	root := os.Getenv("PIXF_TEST_DOWNLOAD_ROOT")
	if root == "" {
		t.Skip("requires explicit public network download opt-in")
	}
	dir := t.TempDir()
	t.Setenv("FLOW_DATA", dir)
	m := New(root, dir)
	logModelHosts(m, t)
	ctx, stop := context.WithTimeout(t.Context(), 8*time.Minute)
	defer stop()
	tx := &transfer{ctx: ctx, cancel: stop}
	for _, p := range coreParts {
		start := time.Now()
		path := filepath.Join(dir, filepath.Base(p.name))
		if err := m.downloadModel(tx, coreURLs(p), path, p, 0, func(int, int, object) error { return nil }, false); err != nil {
			t.Fatal(p.name, err)
		}
		if !p.valid(path) {
			t.Fatal("invalid file", p.name)
		}
		t.Log(p.name, p.size, time.Since(start))
	}
}
func logModelHosts(m *Manager, t *testing.T) {
	m.client.Transport = roundTrip(func(req *http.Request) (*http.Response, error) {
		resp, err := http.DefaultTransport.RoundTrip(req)
		if err == nil && resp.StatusCode/100 == 2 && req.Header.Get("Range") != "bytes=0-65535" {
			t.Log("download", req.URL.Hostname(), resp.StatusCode, resp.ContentLength)
		}
		return resp, err
	})
}

func TestOfficialCatalogAPI(t *testing.T) {
	m := fixture(t)
	m.client.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host == "raw.githubusercontent.com" {
			return nil, errors.New("offline")
		}
		if r.URL.Host != "api.github.com" || r.URL.Path != "/repos/LANMIN-X/Codex-PixFlow/contents/"+styleFile || r.URL.Query().Get("ref") != "resources" || r.Header.Get("Accept") != "application/vnd.github.raw+json" {
			return nil, errors.New("unexpected source")
		}
		return fakeResponse([]byte("official")), nil
	})
	b, pinned, err := m.releaseCatalog(t.Context(), "catalog")
	if err != nil || pinned || string(b) != "official" {
		t.Fatal(err, pinned, string(b))
	}
}
