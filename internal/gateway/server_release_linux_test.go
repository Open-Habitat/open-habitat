package gateway

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/open-habitat/open-habitat/internal/serverrelease"
	"github.com/open-habitat/open-habitat/internal/testpython"
)

const sampleRelease = `{"tag_name":"v9.8.4-rc.2","draft":false,"prerelease":true,"published_at":"2026-12-13T10:00:00Z","body":"untrusted notes","html_url":"https://example.invalid/"}`

func releaseResponse(status int, body string) *http.Response {
	return &http.Response{StatusCode: status, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(body))}
}

func TestServerReleaseHTTP(t *testing.T) {
	var upstream atomic.Int32
	h, a := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.Errorf("release lookup reached daemon: %s %s", r.Method, r.RequestURI)
		w.WriteHeader(503)
	}))
	a.settings = emptySettings()
	a.version = "9.8.3"
	a.serverReleases = serverrelease.NewCache(providerRoundTrip(func(r *http.Request) (*http.Response, error) {
		upstream.Add(1)
		if r.URL.String() != "https://api.github.com/repos/Open-Habitat/open-habitat/releases?per_page=100&page=1" || r.Header.Get("Authorization") != "" || r.Header.Get("Cookie") != "" || r.Referer() != "" {
			t.Error("unexpected release request")
		}
		return releaseResponse(http.StatusOK, "["+sampleRelease+"]"), nil
	}))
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
	a.settings.Administrators = []string{"42"}
	expect(call("GET", serverReleasePath+"?other=x", "", true), 400)
	expect(call("GET", serverReleasePath+"?", "", true), 400)
	expect(call("GET", serverReleasePath, "{}", true), 400)
	expect(call("POST", serverReleasePath, "", true), 400)
	var replies []json.RawMessage
	for _, v := range []struct{ installed, status string }{{"9.8.3", "newer"}, {"v9.8.4-rc.2", "no_newer"}, {"9.8.4", "no_newer"}, {"0.0.0-dev", "unknown_version"}} {
		a.version = v.installed
		w := call("GET", serverReleasePath, "", true)
		expect(w, 200)
		var reply serverrelease.Result
		if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.Status != v.status || (v.status == "newer" && (reply.Release == nil || reply.Release.Tag != "v9.8.4-rc.2" || !reply.Release.Prerelease)) {
			t.Fatalf("installed %s: %s", v.installed, w.Body.String())
		}
		replies = append(replies, append(json.RawMessage(nil), w.Body.Bytes()...))
	}
	if upstream.Load() != 1 {
		t.Fatal("success did not share the gateway cache")
	}
	a.settings.Administrators = nil
	expect(call("GET", serverReleasePath, "", true), 403)
	if upstream.Load() != 1 {
		t.Fatal("removed administrator checked the source")
	}
	// The administrator may lose the role while the public lookup waits.
	a.settings.Administrators = []string{"42"}
	a.version = "9.8.3"
	a.serverReleases = serverrelease.NewCache(providerRoundTrip(func(*http.Request) (*http.Response, error) {
		a.mu.Lock()
		a.settings.Administrators = nil
		a.mu.Unlock()
		return releaseResponse(http.StatusOK, "["+sampleRelease+"]"), nil
	}))
	expect(call("GET", serverReleasePath, "", true), 403)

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
