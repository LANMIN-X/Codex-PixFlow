package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"testing"

	"imageflow/internal/mirror"
)

type updateRoute func(*http.Request) (*http.Response, error)

func (f updateRoute) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func TestWindowsReleaseChecksEvenWithProxy(t *testing.T) {
	t.Setenv("TMP", t.TempDir())
	oldVersion, oldKey, oldClient := windowsVersion, windowsPublicKey, windowsReleaseClient
	t.Cleanup(func() { windowsVersion, windowsPublicKey, windowsReleaseClient = oldVersion, oldKey, oldClient })
	pub, key, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	windowsPublicKey = base64.StdEncoding.EncodeToString(pub)
	fixture := "MZ" + strings.Repeat("fixture", 12000)
	m := windowsManifest{Version: "9.8.7.1", Size: int64(len(fixture)), SHA256: fmt.Sprintf("%x", sha256.Sum256([]byte(fixture)))}
	statement := fmt.Sprintf("Codex PixFlow application\nwindows-x64\n%s\n%d\n%s", m.Version, m.Size, m.SHA256)
	m.Signature = base64.StdEncoding.EncodeToString(ed25519.Sign(key, []byte(statement)))
	makeClient := func(manifest windowsManifest, exe string) *http.Client {
		data, err := json.Marshal(manifest)
		if err != nil {
			t.Fatal(err)
		}
		return mirror.ReleaseClient(updateRoute(func(r *http.Request) (*http.Response, error) {
			if r.URL.Host == "github.com" {
				return &http.Response{StatusCode: 503, Body: http.NoBody}, nil
			}
			var b string
			switch r.URL.String() {
			case "https://gh-proxy.com/" + windowsFeed + "windows-x64.json":
				b = string(data)
			case "https://gh.404cafe.fun/" + windowsFeed + "Codex-PixFlow-9.8.7-windows-x64-Setup.exe":
				return &http.Response{StatusCode: 503, Body: http.NoBody}, nil
			case "https://gh-proxy.com/" + windowsFeed + "Codex-PixFlow-9.8.7-windows-x64-Setup.exe":
				b = exe
			default:
				t.Errorf("unexpected route %s", r.URL)
				return nil, os.ErrInvalid
			}
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(b)), ContentLength: int64(len(b))}, nil
		}), mirror.AppRepository)
	}
	u := &Updates{}
	windowsVersion = ""
	windowsReleaseClient = nil
	if info, err := u.Check(t.Context()); err != nil || info.Message == "" || info.Version != "" {
		t.Fatalf("preview check: %v %v", info, err)
	}
	windowsVersion = "1.0.0.0"
	bad := m
	bad.Version = "9.8.8.1"
	windowsReleaseClient = makeClient(bad, fixture)
	if _, err := u.Check(t.Context()); err == nil || u.available.Version != "" {
		t.Fatal("accepted invalid signature")
	}
	windowsReleaseClient = makeClient(m, fixture[:len(fixture)-1]+"!")
	info, err := u.Check(t.Context())
	if err != nil || info.Version != m.Version {
		t.Fatalf("check: %v %v", info, err)
	}
	if err := u.Install(t.Context(), m.Version); err == nil || u.staged != "" {
		t.Fatal("accepted a modified installer")
	}
	windowsReleaseClient = makeClient(m, fixture)
	if err := u.Install(t.Context(), m.Version); err != nil {
		t.Fatal(err)
	}
	b, err := os.ReadFile(u.staged)
	if err != nil || string(b) != fixture {
		t.Fatal("staged content changed", err)
	}
	// Never launch the synthetic test artifact.
}
