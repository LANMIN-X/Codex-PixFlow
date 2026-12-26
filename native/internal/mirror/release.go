package mirror

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const AppRepository = "LANMIN-X/Codex-PixFlow"
const releaseProxy = "https://gh-proxy.com/"

// 404Cafe serves versioned binaries but can reject latest/download feeds.
const archiveProxy = "https://gh.404cafe.fun/"
const sampleSize = 256 << 10

// ReleaseClient is for public GitHub release files only. The caller still
// authenticates the entire winning stream against its trusted signatures or
// pinned digest. Never use this client to check publication of resource feeds.
func ReleaseClient(base http.RoundTripper, repository string) *http.Client {
	rt := &releaseTransport{repo: repository, primaryTimeout: 8 * time.Second}
	rt.client = &http.Client{Transport: base, CheckRedirect: rt.redirect}
	return &http.Client{Transport: rt, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

type releaseTransport struct {
	repo           string
	client         *http.Client
	primaryTimeout time.Duration
}

var releasePath = regexp.MustCompile(`^(latest/download|download/[A-Za-z0-9][A-Za-z0-9._+-]*)/[A-Za-z0-9][A-Za-z0-9._+-]*$`)
var errReleaseAddress = errors.New("GitHub Release 下载地址无效")

func (rt *releaseTransport) allowed(u *url.URL) bool {
	if u.Scheme != "https" || u.Host != "github.com" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || u.Opaque != "" {
		return false
	}
	path, ok := strings.CutPrefix(u.EscapedPath(), "/"+rt.repo+"/releases/")
	return ok && releasePath.MatchString(path)
}

func (rt *releaseTransport) redirect(req *http.Request, via []*http.Request) error {
	u := req.URL
	if len(via) > 5 || u.Scheme != "https" || u.User != nil || u.Fragment != "" || u.Opaque != "" {
		return errReleaseAddress
	}
	// CDN redirects use time-limited query strings. Do not relay them to the
	// proxy or forward a Referer from a signed location on subsequent hops.
	req.Header.Del("Referer")
	switch u.Host {
	case "release-assets.githubusercontent.com", "objects.githubusercontent.com", "github-releases.githubusercontent.com":
		return nil
	case "github.com":
		if rt.allowed(u) {
			return nil
		}
	}
	return errReleaseAddress
}

func (rt *releaseTransport) get(ctx context.Context, address string) (*http.Response, error) {
	// Construct a fresh request for each route. No cookies, Authorization,
	// custom Host or other headers from the caller ever leave this boundary.
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "mygo-updater")
	req.Header.Set("Cache-Control", "no-cache")
	req.Header.Set("Accept-Encoding", "identity")
	return rt.client.Do(req)
}

func (rt *releaseTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	if req.Body != nil {
		req.Body.Close()
		return nil, errReleaseAddress
	}
	if req.Method != http.MethodGet || !rt.allowed(req.URL) {
		return nil, errReleaseAddress
	}
	raw := req.URL.String()
	if strings.HasSuffix(req.URL.Path, ".json") {
		// A valid official response always wins, including an explicit withdrawal.
		ctx, cancel := context.WithTimeout(req.Context(), rt.primaryTimeout)
		resp, err := rt.manifest(ctx, raw)
		cancel()
		if err == nil || req.Context().Err() != nil {
			return resp, err
		}
		return rt.manifest(req.Context(), releaseProxy+raw)
	}
	return rt.race(req.Context(), raw)
}

func (rt *releaseTransport) manifest(ctx context.Context, address string) (*http.Response, error) {
	resp, err := rt.get(ctx, address)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case http.StatusNotFound, http.StatusGone:
		resp.Body = http.NoBody
		resp.ContentLength = 0
		return resp, nil
	case http.StatusOK:
	default:
		return nil, errors.New("获取 GitHub 更新清单失败：" + resp.Status)
	}
	// Buffer the small manifest so a stalled body also triggers failover.
	// Preserve its exact bytes for the platform-specific verifier.
	const maxManifest = 1 << 20
	b, err := io.ReadAll(io.LimitReader(resp.Body, maxManifest+1))
	if err != nil {
		return nil, err
	}
	if len(b) > maxManifest || !json.Valid(b) || !bytes.HasPrefix(bytes.TrimSpace(b), []byte("{")) {
		return nil, errors.New("更新清单格式无效")
	}
	resp.Body = io.NopCloser(bytes.NewReader(b))
	return resp, nil
}

type releaseStream struct {
	io.Reader
	body   io.ReadCloser
	cancel context.CancelFunc
}

func (s *releaseStream) Close() error { s.cancel(); return s.body.Close() }

func (rt *releaseTransport) sample(ctx context.Context, cancel context.CancelFunc, address string) (*http.Response, error) {
	resp, err := rt.get(ctx, address)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode != http.StatusOK {
		resp.Body.Close()
		return nil, errors.New("下载 GitHub 附件失败：" + resp.Status)
	}
	// A fast header or an HTML challenge is not evidence of transfer speed.
	b, err := io.ReadAll(io.LimitReader(resp.Body, sampleSize))
	if err != nil {
		resp.Body.Close()
		return nil, err
	}
	valid := len(b) > 0 && (resp.ContentLength < 0 || int64(len(b)) == min(resp.ContentLength, int64(sampleSize)))
	switch {
	case strings.HasSuffix(address, ".tar.gz"):
		valid = valid && bytes.HasPrefix(b, []byte{0x1f, 0x8b})
	case strings.HasSuffix(address, ".zip"):
		valid = valid && bytes.HasPrefix(b, []byte("PK\x03\x04"))
	case strings.HasSuffix(address, ".exe"):
		valid = valid && bytes.HasPrefix(b, []byte("MZ"))
	default:
		valid = false
	}
	if !valid {
		resp.Body.Close()
		return nil, errors.New("GitHub 附件内容无效")
	}
	resp.Body = &releaseStream{Reader: io.MultiReader(bytes.NewReader(b), resp.Body), body: resp.Body, cancel: cancel}
	return resp, nil
}

func (rt *releaseTransport) race(ctx context.Context, raw string) (*http.Response, error) {
	type result struct {
		index int
		resp  *http.Response
		err   error
	}
	// An unbuffered handoff ensures a simultaneous second success is closed
	// by its producer as soon as the winner cancels the other route.
	results := make(chan result)
	addresses := []string{raw, releaseProxy + raw, archiveProxy + raw}
	stops := make([]context.CancelFunc, len(addresses))
	stopOthers := func(winner int) {
		for i, stop := range stops {
			if i != winner {
				stop()
			}
		}
	}
	for i, address := range addresses {
		child, cancel := context.WithCancel(ctx)
		stops[i] = cancel
		go func() {
			resp, err := rt.sample(child, cancel, address)
			select {
			case results <- result{i, resp, err}:
			case <-child.Done():
				if resp != nil {
					resp.Body.Close()
				}
			}
		}()
	}
	var failures []error
	for range stops {
		select {
		case <-ctx.Done():
			stopOthers(-1)
			return nil, ctx.Err()
		case got := <-results:
			if got.err == nil {
				stopOthers(got.index)
				return got.resp, nil
			}
			stops[got.index]()
			failures = append(failures, got.err)
		}
	}
	return nil, errors.Join(failures...)
}
