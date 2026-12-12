//go:build linux

package gateway

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The gateway relays a view only for an authenticated session, never
// interprets the path, and never forwards the browser's routing claims.
func TestFileViewRelayIsSessionBoundAndShaped(t *testing.T) {
	calls := 0
	host, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.Header.Get("X-Unix-User") != "" || r.Header.Get("Cookie") != "" {
			t.Error("browser routing authority forwarded")
		}
		if strings.HasSuffix(r.URL.Path, "/image") {
			w.Header().Set("Content-Type", "image/png")
		} else {
			w.Header().Set("Content-Type", "application/json")
		}
		w.Write([]byte(`{}`))
	}))
	call := func(method, target string, cookie bool) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "https://host.test"+target, nil)
		r.RequestURI = target
		if cookie {
			r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		}
		r.Header.Set("X-Unix-User", "other")
		w := httptest.NewRecorder()
		host.ServeHTTP(w, r)
		return w
	}
	for _, target := range []string{fileViewPrefix + "view?path=%2Fetc%2Fapp.conf", fileViewPrefix + "view?path=~%2Fnotes.md", fileViewPrefix + "list?path=~%2Fnotes"} {
		if w := call("GET", target, true); w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal(target, w.Code)
		}
	}
	w := call("GET", fileViewPrefix+"image?path=%2Fsrv%2Fpicture.png", true)
	if w.Code != 200 || w.Header().Get("Content-Security-Policy") != "default-src 'none'; sandbox" {
		t.Fatal("image relay", w.Code, w.Header())
	}
	for _, target := range []string{
		fileViewPrefix + "view?path=a&path=b",
		fileViewPrefix + "view?path=%2Fa&uid=2",
		fileViewPrefix + "view",
		fileViewPrefix + "list?path=%2Fa&path=%2Fb",
		fileViewPrefix + "list?path=%2Fa&workspace_id=x",
		fileViewPrefix + "view/extra?path=%2Fa",
	} {
		if w := call("GET", target, true); w.Code != 400 {
			t.Fatal(target, w.Code)
		}
	}
	if w := call("PUT", fileViewPrefix+"view?path=%2Fa", true); w.Code != 400 {
		t.Fatal("write accepted", w.Code)
	}
	if w := call("GET", fileViewPrefix+"list?path=%2Fa", false); w.Code != 401 {
		t.Fatal("unauthenticated list", w.Code)
	}
	if calls != 4 {
		t.Fatal("rejected request reached daemon", calls)
	}
}
