package mirror

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const feedURL = "https://github.com/" + AppRepository + "/releases/latest/download/update-darwin-arm64.json"
const releaseURL = "https://github.com/" + AppRepository + "/releases/download/v1.1.3/Codex-PixFlow-1.1.3-darwin-arm64.tar.gz"

type testReleaseRoute func(*http.Request) (*http.Response, error)

func (f testReleaseRoute) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func releaseResponse(code int, body string) *http.Response {
	return &http.Response{StatusCode: code, Status: http.StatusText(code), Header: http.Header{}, Body: io.NopCloser(strings.NewReader(body)), ContentLength: int64(len(body))}
}
func readRelease(t *testing.T, c *http.Client, address string) (string, int) {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 3*time.Second)
	defer cancel()
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	req.Header.Set("Authorization", "private")
	req.Header.Set("Cookie", "session=private")
	resp, err := c.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	return string(data), resp.StatusCode
}
func TestReleaseManifestFreshness(t *testing.T) {
	const latest = "  {\"version\":\"2\"}\n"
	const mirrorCopy = "{\"version\":\"1\"}"
	for _, tc := range []struct {
		mode          string
		want          string
		status, calls int
	}{
		{"official", latest, 200, 1}, {"removed", "", 404, 1}, {"offline", mirrorCopy, 200, 2},
		{"overloaded", mirrorCopy, 200, 2}, {"timeout", mirrorCopy, 200, 2}, {"html", mirrorCopy, 200, 2},
	} {
		t.Run(tc.mode, func(t *testing.T) {
			var seen []string
			client := ReleaseClient(testReleaseRoute(func(r *http.Request) (*http.Response, error) {
				if r.Header.Get("Cache-Control") != "no-cache" || r.Header.Get("Authorization") != "" || r.Header.Get("Cookie") != "" {
					t.Fatal("request privacy or freshness lost")
				}
				seen = append(seen, r.URL.String())
				if r.URL.String() == releaseProxy+feedURL {
					return releaseResponse(200, mirrorCopy), nil
				}
				switch tc.mode {
				case "official":
					return releaseResponse(200, latest), nil
				case "removed":
					return releaseResponse(404, "removed"), nil
				case "offline":
					return nil, errors.New("offline")
				case "overloaded":
					return releaseResponse(503, "try again"), nil
				case "timeout":
					<-r.Context().Done()
					return nil, r.Context().Err()
				default:
					return releaseResponse(200, "<html>challenge</html>"), nil
				}
			}), AppRepository)
			client.Transport.(*releaseTransport).primaryTimeout = 30 * time.Millisecond
			body, status := readRelease(t, client, feedURL)
			if body != tc.want || status != tc.status || len(seen) != tc.calls || seen[0] != feedURL {
				t.Fatal(body, status, seen)
			}
		})
	}
}

type waitingBody struct {
	ctx             context.Context
	reading, closed chan struct{}
}

func (b *waitingBody) Read([]byte) (int, error) {
	close(b.reading)
	<-b.ctx.Done()
	return 0, b.ctx.Err()
}
func (b *waitingBody) Close() error { close(b.closed); return nil }
func TestReleaseRaceReadsBytesAndClosesLoser(t *testing.T) {
	for _, fast := range []string{releaseURL, releaseProxy + releaseURL, archiveProxy + releaseURL} {
		t.Run(fast, func(t *testing.T) {
			slow := [2]*waitingBody{{reading: make(chan struct{}), closed: make(chan struct{})}, {reading: make(chan struct{}), closed: make(chan struct{})}}
			var losers atomic.Int32
			payload := "\x1f\x8b" + strings.Repeat("untouched", sampleSize)
			var attempts atomic.Int32
			client := ReleaseClient(testReleaseRoute(func(req *http.Request) (*http.Response, error) {
				attempts.Add(1)
				if req.Header.Get("Authorization") != "" || req.Header.Get("Cookie") != "" || req.Header.Get("Range") != "" {
					return nil, errors.New("unexpected headers")
				}
				if req.URL.String() != releaseURL && req.URL.String() != releaseProxy+releaseURL && req.URL.String() != archiveProxy+releaseURL {
					return nil, errors.New("unknown route")
				}
				if req.URL.String() == fast {
					select {
					case <-slow[0].reading:
						select {
						case <-slow[1].reading:
						case <-req.Context().Done():
							return nil, req.Context().Err()
						}
					case <-req.Context().Done():
						return nil, req.Context().Err()
					}
					return releaseResponse(200, payload), nil
				}
				body := slow[losers.Add(1)-1]
				body.ctx = req.Context()
				return &http.Response{StatusCode: 200, Body: body, ContentLength: -1}, nil
			}), AppRepository)
			body, status := readRelease(t, client, releaseURL)
			if status != 200 || body != payload || attempts.Load() != 3 {
				t.Fatal("changed bytes or duplicate transfer", len(body), attempts.Load())
			}
			for _, loser := range slow {
				select {
				case <-loser.closed:
				case <-time.After(time.Second):
					t.Fatal("losing connection still running")
				}
			}
		})
	}
}
func TestReleaseRouteIsolationAndRedirects(t *testing.T) {
	var sent atomic.Int32
	invalid := []string{
		"http://github.com/" + AppRepository + "/releases/download/v1/app.exe",
		"https://github.com.evil.test/" + AppRepository + "/releases/download/v1/app.exe",
		"https://user:password@github.com/" + AppRepository + "/releases/download/v1/app.exe",
		"https://github.com:443/" + AppRepository + "/releases/download/v1/app.exe",
		"https://github.com/" + AppRepository + "/releases/download/../app.exe",
		"https://github.com/" + AppRepository + "/releases/download/v1/a%2Fb.exe",
		"https://github.com/microsoft/onnxruntime/releases/download/v1/file.zip",
		"https://raw.githubusercontent.com/" + AppRepository + "/resources/index.json",
		releaseProxy + releaseURL, releaseURL + "?token=secret", releaseURL + "#suffix",
	}
	blocked := ReleaseClient(testReleaseRoute(func(req *http.Request) (*http.Response, error) { sent.Add(1); return releaseResponse(200, "{}"), nil }), AppRepository)
	for _, address := range invalid {
		if _, err := blocked.Get(address); err == nil {
			t.Fatal("unsafe input", address)
		}
	}
	if sent.Load() != 0 {
		t.Fatal("dispatched an unsafe request")
	}
	for _, address := range append(invalid, "https://attacker.githubusercontent.com/test", "https://release-assets.githubusercontent.com:8888/a", "http://release-assets.githubusercontent.com/a", "https://127.0.0.1/") {
		client := ReleaseClient(testReleaseRoute(func(req *http.Request) (*http.Response, error) {
			if req.URL.String() != feedURL && req.URL.String() != releaseProxy+feedURL {
				t.Fatalf("unsafe redirect %q", req.URL)
			}
			resp := releaseResponse(302, "")
			resp.Header.Set("Location", address)
			return resp, nil
		}), AppRepository)
		if _, err := client.Get(feedURL); err == nil {
			t.Fatal("accepted redirect", address)
		}
	}
	const signed = "https://release-assets.githubusercontent.com/github-production-release-asset/123?v=public"
	client := ReleaseClient(testReleaseRoute(func(req *http.Request) (*http.Response, error) {
		if req.URL.String() == signed {
			if req.Header.Get("Referer") != "" || req.Header.Get("Authorization") != "" {
				t.Fatal("forwarded sensitive headers")
			}
			return releaseResponse(200, "{}"), nil
		}
		resp := releaseResponse(302, "")
		resp.Header.Set("Location", signed)
		return resp, nil
	}), AppRepository)
	if body, _ := readRelease(t, client, feedURL); body != "{}" {
		t.Fatal(body)
	}
}
func TestReleaseBadHeadersAndCancellation(t *testing.T) {
	for _, url := range []string{releaseURL, strings.TrimSuffix(releaseURL, ".tar.gz") + ".exe", strings.TrimSuffix(releaseURL, ".tar.gz") + ".zip"} {
		client := ReleaseClient(testReleaseRoute(func(req *http.Request) (*http.Response, error) {
			if req.URL.Host == "github.com" {
				return releaseResponse(200, "<html>not a file</html>"), nil
			}
			return releaseResponse(206, "wrong status"), nil
		}), AppRepository)
		if _, err := client.Get(url); err == nil {
			t.Fatal("bad binary accepted")
		}
	}
	ctx, cancel := context.WithCancel(t.Context())
	var count atomic.Int32
	stopped := make(chan struct{}, 3)
	client := ReleaseClient(testReleaseRoute(func(req *http.Request) (*http.Response, error) {
		if count.Add(1) == 3 {
			cancel()
		}
		<-req.Context().Done()
		stopped <- struct{}{}
		return nil, req.Context().Err()
	}), AppRepository)
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, releaseURL, nil)
	if _, err := client.Do(req); !errors.Is(err, context.Canceled) {
		t.Fatal("not cancelled", err)
	}
	for range 3 {
		select {
		case <-stopped:
		case <-time.After(time.Second):
			t.Fatal("request left running")
		}
	}
}
func TestReleaseSimultaneousSuccessClosesAll(t *testing.T) {
	closed := make(chan struct{}, 3)
	var count atomic.Int32
	ready := make(chan struct{})
	client := ReleaseClient(testReleaseRoute(func(req *http.Request) (*http.Response, error) {
		if count.Add(1) == 3 {
			close(ready)
		}
		<-ready
		return &http.Response{StatusCode: 200, Body: &releasingBody{bytes.NewBufferString("\x1f\x8bpayload"), closed}, ContentLength: -1}, nil
	}), AppRepository)
	readRelease(t, client, releaseURL)
	for range 3 {
		select {
		case <-closed:
		case <-time.After(time.Second):
			t.Fatal("unclosed simultaneous success")
		}
	}
}

type releasingBody struct {
	*bytes.Buffer
	done chan struct{}
}

func (b *releasingBody) Close() error { b.done <- struct{}{}; return nil }
