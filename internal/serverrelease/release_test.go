package serverrelease

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const sampleRelease = `{"tag_name":"v9.8.4-rc.2","draft":false,"prerelease":true,"published_at":"2026-12-13T10:00:00Z","body":"untrusted notes","html_url":"https://example.invalid/"}`

func releaseResponse(status int, body string) *http.Response {
	return &http.Response{StatusCode: status, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(body))}
}

type providerRoundTrip func(*http.Request) (*http.Response, error)

func (f providerRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestServerReleaseSharedCacheAndFailureBackoff(t *testing.T) {
	var draws atomic.Int32
	now := time.Date(2026, 12, 14, 14, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	first := make(chan struct{})
	proceed := make(chan struct{})
	c := NewCache(providerRoundTrip(func(r *http.Request) (*http.Response, error) {
		if draws.Add(1) == 1 {
			close(first)
			select {
			case <-proceed:
			case <-r.Context().Done():
				return nil, r.Context().Err()
			}
			return releaseResponse(200, "["+sampleRelease+"]"), nil
		}
		return nil, errors.New("synthetic offline")
	}))
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go c.Compare(ctx, "9.8.3", clock)
	<-first
	cancel() // the initiating browser can leave before the other requests finish
	var wait sync.WaitGroup
	for range 12 {
		wait.Go(func() {
			if result := c.Compare(context.Background(), "9.8.3", clock); result.Status != "newer" {
				t.Error(result.Status)
			}
		})
	}
	close(proceed)
	wait.Wait()
	if draws.Load() != 1 {
		t.Fatal("concurrent requests did not coalesce")
	}
	now = now.Add(time.Hour)
	for range 3 {
		if result := c.Compare(context.Background(), "9.8.3", clock); result.Status != "unavailable" || result.Release != nil || result.CheckedAt != nil {
			t.Fatalf("stale data survived a failed check: %+v", result)
		}
	}
	if draws.Load() != 2 {
		t.Fatal("the failure did not back off")
	}
	now = now.Add(5 * time.Minute)
	_ = c.Compare(context.Background(), "9.8.3", clock)
	if draws.Load() != 3 {
		t.Fatal("the cache did not retry after backoff")
	}
}

func TestCompareDoesNotExposeCachedRelease(t *testing.T) {
	c := NewCache(providerRoundTrip(func(*http.Request) (*http.Response, error) {
		return releaseResponse(http.StatusOK, "["+sampleRelease+"]"), nil
	}))
	got := c.Compare(t.Context(), "9.8.3", time.Now)
	if got.Release == nil {
		t.Fatalf("expected a newer release: %+v", got)
	}
	got.Release.Tag = "v0.0.0"
	got = c.Compare(t.Context(), "9.8.3", time.Now)
	if got.Release == nil || got.Release.Tag != "v9.8.4-rc.2" {
		t.Fatalf("caller changed cached release: %+v", got)
	}
}

func TestCompareDoesNotFollowRedirects(t *testing.T) {
	calls := 0
	c := NewCache(providerRoundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		res := releaseResponse(http.StatusFound, "")
		res.Header.Set("Location", "https://example.invalid/elsewhere")
		return res, nil
	}))
	if got := c.Compare(t.Context(), "9.8.3", time.Now); got.Status != "unavailable" || calls != 1 {
		t.Fatalf("redirect was followed or accepted: %+v after %d calls", got, calls)
	}
}

func TestServerReleaseSourceValidation(t *testing.T) {
	for _, test := range []struct{ name, meta string }{
		{"null", `null`}, {"truncated", `[{} `}, {"extra document", `[] []`}, {"oversize", `[]` + strings.Repeat(" ", releasePageBytes)},
		{"bad tag", strings.ReplaceAll("["+sampleRelease+"]", "v9.8.4-rc.2", "file/path")},
		{"missing date", `[{"tag_name":"v9.8.4","draft":false,"prerelease":true}]`},
		{"duplicate", "[" + sampleRelease + "," + sampleRelease + "]"},
	} {
		t.Run(test.name, func(t *testing.T) {
			client := &http.Client{Transport: providerRoundTrip(func(*http.Request) (*http.Response, error) {
				return releaseResponse(200, test.meta), nil
			})}
			if _, err := readReleaseList(context.Background(), client); err == nil {
				t.Fatal("accepted invalid metadata")
			}
		})
	}
	t.Run("fixed pagination and semantic ordering", func(t *testing.T) {
		calls := 0
		client := &http.Client{Transport: providerRoundTrip(func(r *http.Request) (*http.Response, error) {
			calls++
			if calls == 1 {
				res := releaseResponse(200, `[{"tag_name":"v9.8.50","draft":true},`+sampleRelease+`]`)
				res.Header.Set("Link", `<https://example.invalid/not-followed>; rel="next"`)
				return res, nil
			}
			if r.URL.String() != releaseList+"?per_page=100&page=2" {
				t.Fatal("followed an arbitrary link")
			}
			return releaseResponse(200, `[`+strings.ReplaceAll(sampleRelease, "v9.8.4-rc.2", "v9.8.12-rc.10")+`]`), nil
		})}
		if latest, err := readReleaseList(context.Background(), client); err != nil || latest == nil || latest.Tag != "v9.8.12-rc.10" || calls != 2 {
			t.Fatalf("latest: %+v: %v", latest, err)
		}
	})
	t.Run("bounded history", func(t *testing.T) {
		calls := 0
		client := &http.Client{Transport: providerRoundTrip(func(*http.Request) (*http.Response, error) {
			calls++
			res := releaseResponse(200, "["+strings.ReplaceAll(sampleRelease, "rc.2", "rc."+string(rune('0'+calls)))+"]")
			res.Header.Set("Link", `<https://example.invalid/not-followed>; rel="next"`)
			return res, nil
		})}
		if _, err := readReleaseList(context.Background(), client); err == nil || calls != releasePages {
			t.Fatalf("incomplete history: %d %v", calls, err)
		}
	})
}
