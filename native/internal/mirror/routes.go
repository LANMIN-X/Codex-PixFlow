package mirror

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// One selection per installation. The first small cover measures actual delivery,
// not DNS or HEAD latency. Reserve two extra slots for slow downloads.
type Routes struct {
	slots     chan struct{}
	preferred atomic.Int32 // one-based, zero until the first verified response
	delay     time.Duration
}

func NewRoutes() *Routes {
	return &Routes{slots: make(chan struct{}, 7), delay: 1500 * time.Millisecond}
}

func (r *Routes) Fetch(ctx context.Context, urls []string, get func(context.Context, string) ([]byte, error)) ([]byte, error) {
	ctx, cancel := context.WithCancel(ctx)
	var wg sync.WaitGroup
	defer func() { cancel(); wg.Wait() }()
	type result struct {
		index int
		data  []byte
		err   error
	}
	results := make(chan result, len(urls))
	start := func(i int) {
		wg.Go(func() {
			select {
			case r.slots <- struct{}{}:
			case <-ctx.Done():
				return
			}
			defer func() { <-r.slots }()
			if ctx.Err() != nil {
				return
			}
			b, err := get(ctx, urls[i])
			results <- result{i, b, err}
		})
	}
	if len(urls) == 0 {
		return nil, errors.New("没有可用的下载地址")
	}
	first := int(r.preferred.Load()) - 1
	if first >= len(urls) {
		first = -1
	}
	var slow <-chan time.Time
	if first >= 0 {
		start(first)
		timer := time.NewTimer(r.delay)
		defer timer.Stop()
		slow = timer.C
	}
	others := func() {
		for i := range urls {
			if i != first {
				start(i)
			}
		}
		slow = nil
	}
	if first < 0 {
		others()
	}
	var failures []error
	for len(failures) < len(urls) {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-slow:
			others()
		case got := <-results:
			if got.err == nil {
				if !strings.HasPrefix(urls[got.index], "https://api.github.com/") {
					r.preferred.Store(int32(got.index + 1))
				}
				return got.data, nil
			}
			failures = append(failures, got.err)
			if slow != nil {
				others()
			}
		}
	}
	return nil, fmt.Errorf("所有下载线路均失败：%w", errors.Join(failures...))
}

func (r *Routes) Ready() bool { return r.preferred.Load() != 0 }
