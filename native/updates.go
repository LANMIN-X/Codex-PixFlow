//go:build !windows

package main

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/egoist/mygo"
	"github.com/egoist/mygo/netproxy"
	"imageflow/internal/mirror"
)

func init() {
	// Keep MyGo's system proxy, install policy and signature verification.
	mygo.Updater.SetHTTPClient(mirror.ReleaseClient(netproxy.Transport().Clone(), mirror.AppRepository))
}

// Only the native checker chooses the download and signing key. The page
// confirms the exact version it displayed, never a URL or an executable.
type Updates struct {
	mu        sync.Mutex
	available *mygo.Update
	staged    string
}

type releaseInfo struct {
	Version string `json:"version"`
	Ready   bool   `json:"ready"`
}

func (u *Updates) Check(ctx context.Context) (releaseInfo, error) {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.staged != "" {
		return releaseInfo{u.staged, true}, nil
	}
	ctx, cancel := context.WithTimeout(ctx, 25*time.Second)
	defer cancel()
	next, err := mygo.Updater.Check(ctx)
	if errors.Is(err, mygo.ErrUpdatesDisabled) {
		return releaseInfo{}, errors.New("请将应用移到可写的应用程序目录后重试")
	}
	if err != nil {
		return releaseInfo{}, err
	}
	u.available = next
	if next == nil {
		return releaseInfo{}, nil
	}
	return releaseInfo{next.Version, false}, nil
}

var updateProgress = mygo.NewEvent[int]("update-progress")

func (u *Updates) Install(ctx context.Context, version string) error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.available == nil || version != u.available.Version || u.staged != "" {
		return errors.New("请重新检查版本")
	}
	w := mygo.CallerWindow(ctx)
	last := -1
	err := u.available.Install(ctx, func(done, total int64) {
		if total > 0 && w != nil {
			percent := int(100 * done / total)
			if percent != last {
				last = percent
				updateProgress.Emit(w, percent)
			}
		}
	})
	if err == nil {
		u.staged = version
	}
	return err
}

func (u *Updates) Restart() error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.staged == "" {
		return errors.New("尚未完成更新校验")
	}
	mygo.App.Relaunch()
	return nil
}
