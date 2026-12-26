//go:build linux

package gateway

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestReadPositionsRelayRequiresSessionAndCSRF(t *testing.T) {
	calls := 0
	host, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.Header.Get("Cookie") != "" || r.Header.Get("X-Unix-User") != "" {
			t.Error("forwarded browser authority")
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"schema_version":1,"positions":[]}`))
	}))
	id := "2f1a7c3e-0d4b-4e5f-9a6b-7c8d9e0f1a2b"
	valid := `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0001"}`
	for _, tc := range []struct {
		method, path, csrf, origin, cookie, body string
		status                                   int
	}{
		{"GET", readPositionsPath, "", "", "browser", "", 200},
		{"GET", readPositionsPath, "", "", "", "", 401},
		{"GET", readPositionsPath + "?uid=2", "", "", "browser", "", 400},
		{"POST", readPositionsPath, "token", "https://host.test", "browser", valid, 400},
		{"GET", readPositionsPath + "/" + id, "", "", "browser", "", 400},
		{"PUT", readPositionsPath + "/" + id, "token", "https://host.test", "browser", valid, 200},
		{"PUT", readPositionsPath + "/" + id, "", "https://host.test", "browser", valid, 403},
		{"PUT", readPositionsPath + "/" + id, "token", "https://other.test", "browser", valid, 403},
		{"PUT", readPositionsPath + "/" + id, "token", "https://host.test", "browser", `{}`, 200},
		{"PUT", readPositionsPath + "/" + id, "token", "https://host.test", "browser", ``, 400},
		{"PUT", readPositionsPath + "/" + id, "token", "https://host.test", "browser", strings.Repeat("x", maxReadPositionWrite+1), 400},
		{"PUT", readPositionsPath + "/not-a-uuid", "token", "https://host.test", "browser", valid, 400},
		{"PUT", readPositionsPath + "/" + id + "/extra", "token", "https://host.test", "browser", valid, 400},
		{"PUT", readPositionsPath, "token", "https://host.test", "browser", valid, 400},
	} {
		r := httptest.NewRequest(tc.method, "https://host.test"+tc.path, strings.NewReader(tc.body))
		if tc.cookie != "" {
			r.AddCookie(&http.Cookie{Name: cookieName, Value: tc.cookie})
		}
		if tc.method == "PUT" {
			r.Header.Set("Content-Type", "application/json")
		}
		r.Header.Set("Origin", tc.origin)
		r.Header.Set("X-Agent-Host-CSRF", tc.csrf)
		r.Header.Set("X-Unix-User", "other")
		w := httptest.NewRecorder()
		host.ServeHTTP(w, r)
		if w.Code != tc.status {
			t.Fatalf("%+v: %d %s", tc, w.Code, w.Body.String())
		}
	}
	if calls != 3 {
		t.Fatalf("refused request reached daemon: %d", calls)
	}
}
