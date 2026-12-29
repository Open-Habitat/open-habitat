//go:build linux

package gateway

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSubscriptionRelay(t *testing.T) {
	calls := 0
	host, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.Header.Get("Cookie") != "" || r.Header.Get("X-Unix-User") != "" {
			t.Error("propagated browser-supplied identity")
		}
		w.WriteHeader(204)
	}))
	const login = "/login"
	const attempt = login + "/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	for _, tc := range []struct {
		method, suffix, cookie, csrf, body string
		status                             int
	}{
		{"GET", "", "browser", "", "", 204},
		{"GET", "", "", "", "", 401},
		{"PUT", "", "browser", "token", `{}`, 204},
		{"PUT", "", "browser", "", `{}`, 403},
		{"POST", login, "browser", "token", `{}`, 204},
		{"POST", login, "browser", "", `{}`, 403},
		{"GET", attempt, "browser", "", "", 204},
		{"DELETE", attempt, "browser", "", "", 403},
		{"DELETE", attempt, "browser", "token", "", 204},
		{"GET", login + "/typo", "browser", "", "", 400},
		{"GET", attempt + "?workspace_id=other", "browser", "", "", 400},
	} {
		r := httptest.NewRequest(tc.method, "https://host.test"+workspaceSubscriptionsPath+tc.suffix, strings.NewReader(tc.body))
		if tc.cookie != "" {
			r.AddCookie(&http.Cookie{Name: cookieName, Value: tc.cookie})
		}
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Unix-User", "fixture-other")
		r.Header.Set("X-Agent-Host-CSRF", tc.csrf)
		w := httptest.NewRecorder()
		host.ServeHTTP(w, r)
		if w.Code != tc.status || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s %s: %d %v", tc.method, tc.suffix, w.Code, w.Header())
		}
	}
	if calls != 5 {
		t.Fatalf("unexpected number of relays: %d", calls)
	}
}
