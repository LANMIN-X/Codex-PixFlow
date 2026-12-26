package mirror

import (
	"context"
	"errors"
	"slices"
	"sync/atomic"
	"testing"
	"time"
)

func TestRawPaths(t *testing.T) {
	raw := "https://raw.githubusercontent.com/owner/repo/commit/img/a%20b.png"
	want := []string{raw, "https://gh-proxy.com/" + raw, "https://cdn.jsdelivr.net/gh/owner/repo@commit/img/a%20b.png", "https://cdn.jsdmirror.com/gh/owner/repo@commit/img/a%20b.png"}
	if !slices.Equal(Raw(raw), want) {
		t.Fatal(Raw(raw))
	}
	for _, v := range []string{"https://raw.githubusercontent.com/foo", raw + "?token=private", raw + "#fragment", "https://user@raw.githubusercontent.com/a/b/c/d", "https://github.com/user/repo/releases/download/test/file"} {
		if Raw(v) != nil {
			t.Fatal(v)
		}
	}
}
func TestRouteReuseAndSlowSwitch(t *testing.T) {
	routes := NewRoutes()
	routes.delay = 15 * time.Millisecond
	urls := []string{"A", "B", "C", "D"}
	var calls atomic.Int32
	var winner atomic.Value
	get := func(ctx context.Context, url string) ([]byte, error) {
		calls.Add(1)
		if url == winner.Load().(string) {
			return []byte(url), nil
		}
		if url == "A" {
			return nil, errors.New("invalid hash")
		}
		<-ctx.Done()
		return nil, ctx.Err()
	}
	ctx, stop := context.WithTimeout(t.Context(), time.Second)
	defer stop()
	for _, target := range []string{"B", "B", "D", "D"} {
		winner.Store(target)
		before := calls.Load()
		wasPreferred := routes.Ready() && urls[routes.preferred.Load()-1] == target
		b, e := routes.Fetch(ctx, urls, get)
		if e != nil || string(b) != target {
			t.Fatal(e, string(b))
		}
		if wasPreferred && calls.Load() != before+1 {
			t.Fatal("sent unnecessary duplicate requests")
		}
	}
	stop()
	if _, err := routes.Fetch(ctx, urls, get); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestCoverAPIFallback(t *testing.T) {
	urls := Covers("https://raw.githubusercontent.com/org/repo/abc/images/a%20b.jpg")
	const api = "https://api.github.com/repos/org/repo/contents/images/a%20b.jpg?ref=abc"
	if len(urls) != 6 || urls[5] != api || urls[4] != "https://gcore.jsdelivr.net/gh/org/repo@abc/images/a%20b.jpg" {
		t.Fatal(urls)
	}
	r := NewRoutes()
	_, err := r.Fetch(t.Context(), urls, func(_ context.Context, u string) ([]byte, error) {
		if u == api {
			return []byte("ok"), nil
		}
		return nil, errors.New("blocked")
	})
	if err != nil || r.Ready() {
		t.Fatal(err, "API must not become preferred")
	}
}
