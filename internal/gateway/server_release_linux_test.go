package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/testpython"
)

const sampleRelease = `{"tag_name":"v9.8.4-rc.2","draft":false,"prerelease":true,"published_at":"2026-12-13T10:00:00Z","body":"untrusted notes","html_url":"https://example.invalid/"}`

func releaseResponse(status int, body string) *http.Response {
	return &http.Response{StatusCode: status, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(body))}
}

func TestServerReleaseHTTP(t *testing.T) {
	var enabled atomic.Bool
	var reads, upstream atomic.Int32
	h, a := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reads.Add(1)
		if r.Method != "GET" || r.RequestURI != accountPreferencesPath || r.Header.Get("Cookie") != "" {
			t.Errorf("unexpected preference read: %s %s", r.Method, r.RequestURI)
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "experimental": map[string]bool{"server-update-bell": enabled.Load()}})
	}))
	a.settings = emptySettings()
	a.version = "9.8.3"
	a.serverReleases.client = &http.Client{Transport: providerRoundTrip(func(r *http.Request) (*http.Response, error) {
		upstream.Add(1)
		if r.URL.String() != releaseList+"?per_page=100&page=1" || r.Header.Get("Authorization") != "" || r.Header.Get("Cookie") != "" || r.Referer() != "" {
			t.Error("unexpected release request")
		}
		return releaseResponse(http.StatusOK, "["+sampleRelease+"]"), nil
	})}
	call := func(method, path, body string, signed bool) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
		r.RequestURI = path
		if signed {
			r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	expect := func(w *httptest.ResponseRecorder, code int) {
		t.Helper()
		if w.Code != code || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("got %d %q, wanted %d and no-store", w.Code, w.Body.String(), code)
		}
	}
	expect(call("GET", serverReleasePath, "", false), 401)
	expect(call("GET", serverReleasePath, "", true), 403)
	if reads.Load() != 0 {
		t.Fatal("unauthorized preference read")
	}
	a.settings.Administrators = []string{"42"}
	expect(call("GET", serverReleasePath+"?other=x", "", true), 400)
	expect(call("GET", serverReleasePath+"?", "", true), 400)
	expect(call("GET", serverReleasePath, "{}", true), 400)
	expect(call("POST", serverReleasePath, "", true), 400)
	expect(call("GET", serverReleasePath, "", true), 403)
	if reads.Load() != 1 || upstream.Load() != 0 {
		t.Fatal("off or malformed request checked releases")
	}
	enabled.Store(true)
	var replies []json.RawMessage
	for _, v := range []struct{ installed, status string }{{"9.8.3", "newer"}, {"v9.8.4-rc.2", "no_newer"}, {"9.8.4", "no_newer"}, {"0.0.0-dev", "unknown_version"}} {
		a.version = v.installed
		w := call("GET", serverReleasePath, "", true)
		expect(w, 200)
		var reply serverReleaseReply
		if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.Status != v.status || (v.status == "newer" && (reply.Release == nil || reply.Release.Tag != "v9.8.4-rc.2" || !reply.Release.Prerelease)) {
			t.Fatalf("installed %s: %s", v.installed, w.Body.String())
		}
		replies = append(replies, append(json.RawMessage(nil), w.Body.Bytes()...))
	}
	if upstream.Load() != 1 {
		t.Fatal("success did not share the gateway cache")
	}
	enabled.Store(false)
	expect(call("GET", serverReleasePath, "", true), 403)
	enabled.Store(true)
	a.settings.Administrators = nil
	expect(call("GET", serverReleasePath, "", true), 403)
	if upstream.Load() != 1 {
		t.Fatal("disabled or removed administrator checked the source")
	}

	cmd := exec.Command(testpython.Validator(t), "-c", `import sys,json,jsonschema
schema=json.load(open('../../contracts/v1/server-release.schema.json'))
for reply in json.load(sys.stdin):
    jsonschema.Draft202012Validator(schema,format_checker=jsonschema.Draft202012Validator.FORMAT_CHECKER).validate(reply)`)
	body, err := json.Marshal(replies)
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stdin = strings.NewReader(string(body))
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("HTTP contract: %v\n%s", err, out)
	}
}

func TestServerReleaseSharedCacheAndFailureBackoff(t *testing.T) {
	var draws atomic.Int32
	now := time.Date(2026, 12, 14, 14, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	first := make(chan struct{})
	proceed := make(chan struct{})
	c := serverReleaseCache{client: &http.Client{Transport: providerRoundTrip(func(r *http.Request) (*http.Response, error) {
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
	})}}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go c.compare(ctx, "9.8.3", clock)
	<-first
	cancel() // the initiating browser can leave before the other requests finish
	var wait sync.WaitGroup
	for range 12 {
		wait.Go(func() {
			if result := c.compare(context.Background(), "9.8.3", clock); result.Status != "newer" {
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
		if result := c.compare(context.Background(), "9.8.3", clock); result.Status != "unavailable" || result.Release != nil || result.CheckedAt != nil {
			t.Fatalf("stale data survived a failed check: %+v", result)
		}
	}
	if draws.Load() != 2 {
		t.Fatal("the failure did not back off")
	}
	now = now.Add(5 * time.Minute)
	_ = c.compare(context.Background(), "9.8.3", clock)
	if draws.Load() != 3 {
		t.Fatal("the cache did not retry after backoff")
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
