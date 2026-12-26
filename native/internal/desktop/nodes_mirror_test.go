package desktop

import (
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"testing"
)

func TestNodeMirrorNeedsChannelAndSignature(t *testing.T) {
	root := t.TempDir()
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(root, "native"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "native", "update.pub"), []byte(base64.StdEncoding.EncodeToString(pub)), 0600); err != nil {
		t.Fatal(err)
	}
	const ch = "pixflow-3"
	const source = "export default {}"
	sig := ed25519.Sign(priv, fmt.Appendf(nil, "Codex PixFlow nodes\n%s\n1\n1.0.17\n%s", ch, source))
	valid, _ := json.Marshal(M{"channel": ch, "api": 1, "source": source, "version": "1.0.17", "signature": base64.StdEncoding.EncodeToString(sig)})
	original := http.DefaultTransport
	defer func() { http.DefaultTransport = original }()
	allow := true
	http.DefaultTransport = apiRoundTrip(func(r *http.Request) (*http.Response, error) {
		var b []byte
		switch r.URL.Host {
		case "raw.githubusercontent.com":
			return nil, errors.New("offline")
		case "gh-proxy.com":
			b = bytes.Replace(valid, []byte(ch), []byte("pixflow-2"), 1)
		case "cdn.jsdmirror.com":
			if allow {
				b = valid
			}
		case "cdn.jsdelivr.net":
			b = bytes.Replace(valid, []byte("default"), []byte("tampered"), 1)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(bytes.NewReader(b)), Header: make(http.Header)}, nil
	})
	addr := resourceURL + "nodes-" + ch + ".json"
	got, err := downloadNodes(t.Context(), root, ch, addr)
	if err != nil || !bytes.Equal(got, valid) {
		t.Fatal(err)
	}
	allow = false
	if _, err := downloadNodes(t.Context(), root, ch, addr); err == nil {
		t.Fatal("accepted modified or cross-channel node library")
	}
}
