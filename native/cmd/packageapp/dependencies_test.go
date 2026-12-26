package main

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"imageflow/internal/mirror"
)

type dependencyRoute func(*http.Request) (*http.Response, error)

func (f dependencyRoute) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestReleaseDependencyChecksPinnedDigest(t *testing.T) {
	d := dependencies[0]
	payload := "PK\x03\x04" + strings.Repeat("offline", 16000)
	d.SHA256 = sha([]byte(payload))
	tmp := filepath.Join(t.TempDir(), "onnx.zip")
	client := mirror.ReleaseClient(dependencyRoute(func(req *http.Request) (*http.Response, error) {
		switch req.URL.String() {
		case d.URL:
			return &http.Response{StatusCode: 503, Body: http.NoBody}, nil
		case "https://gh.404cafe.fun/" + d.URL:
			return &http.Response{StatusCode: 503, Body: http.NoBody}, nil
		case "https://gh-proxy.com/" + d.URL:
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(payload)), ContentLength: int64(len(payload))}, nil
		default:
			t.Errorf("unexpected dependency route %s", req.URL)
			return nil, os.ErrInvalid
		}
	}), "microsoft/onnxruntime")
	bad := d
	bad.SHA256 = strings.Repeat("0", 64)
	if err := downloadReleaseDependency(t.Context(), client, bad, tmp); err == nil {
		t.Fatal("accepted changed archive")
	}
	if _, err := os.Stat(tmp); !os.IsNotExist(err) {
		t.Fatal("retained failed archive", err)
	}
	if err := downloadReleaseDependency(t.Context(), client, d, tmp); err != nil {
		t.Fatal(err)
	}
	if digest(tmp) != d.SHA256 || string(read(tmp)) != payload {
		t.Fatal("archive changed")
	}
	if err := downloadReleaseDependency(t.Context(), client, d, tmp); err == nil {
		t.Fatal("existing file overwritten")
	}
	if _, err := client.Get(dependencies[1].URL); err == nil {
		t.Fatal("non-GitHub download reached GitHub mirror")
	}
}
