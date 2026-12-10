//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/user"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestPiAttemptSessionOwnershipAndRestart(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires unprivileged UID")
	}
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	home := t.TempDir()
	t.Setenv("HOME", home)
	node := filepath.Join(home, "fake-node")
	script := `#!/bin/sh
case "$6" in
 status) sleep 1; printf '%s\n' '{"type":"status","state":"missing"}' ;;
 login) printf '%s\n' '{"type":"device_code","verificationUri":"https://auth.openai.com/codex/device","userCode":"ABCD-1234"}'; sleep 1; printf '%s\n' '{"type":"unknown"}' ;;
esac
`
	if err := os.WriteFile(node, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	p := &PiDevice{Home: home, Node: node, Entry: "/synthetic/entry", Manifest: "/synthetic/manifest"}
	cfg := transport.Config{GatewayUID: os.Geteuid(), UID: os.Geteuid(), Username: u.Username, Home: u.HomeDir, Provider: "github", Subject: "123", Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock"}
	if err := transport.ValidateConfig(cfg); err != nil {
		t.Fatalf("invalid synthetic route: %v (%+v)", err, cfg)
	}
	a := &piAttempt{device: p}
	request := func(h http.Handler, method, token string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://unix/api/v1/onboarding/pi/attempt", nil)
		r.RequestURI = "/api/v1/onboarding/pi/attempt"
		r.Header.Set("X-Agent-Host-Identity", opaque("wid_", "github:123"))
		r.Header.Set("X-Agent-Host-Display-Name", "GitHub user 123")
		r.Header.Set("X-Agent-Host-Session", token)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	token := strings.Repeat("A", 43)
	other := strings.Repeat("B", 43)
	h := a.handler(cfg, func(*http.Request) bool { return true }, nil)
	started := time.Now()
	if w := request(h, "POST", token); w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("start: %d %s", w.Code, w.Body.String())
	} else {
		var reply struct {
			Attempt struct {
				State   string `json:"state"`
				PiState string `json:"pi_state"`
			} `json:"attempt"`
		}
		// The device-code goroutine can publish before the POST is encoded.
		// Neither state requires a native status read; elapsed time below
		// checks that the response did not wait for one.
		if json.Unmarshal(w.Body.Bytes(), &reply) != nil || (reply.Attempt.State != "pending" && reply.Attempt.State != "device_code") || reply.Attempt.PiState != "unknown" {
			t.Fatalf("start must not wait for a native status read: %s", w.Body.String())
		}
	}
	if time.Since(started) > 500*time.Millisecond {
		t.Fatal("start blocked on native status")
	}
	if w := request(h, "GET", other); w.Code != 404 {
		t.Fatalf("foreign status: %d", w.Code)
	}
	if w := request(h, "DELETE", other); w.Code != 404 {
		t.Fatalf("foreign cancel: %d", w.Code)
	}
	if w := request(h, "POST", other); w.Code != 409 {
		t.Fatalf("foreign start: %d", w.Code)
	}
	if w := request(h, "GET", token); w.Code != 200 || strings.Contains(w.Body.String(), "SYNTHETIC-REFRESH-SECRET") {
		t.Fatalf("owner status: %d %s", w.Code, w.Body.String())
	}
	if w := request((&piAttempt{device: p}).handler(cfg, func(*http.Request) bool { return true }, nil), "GET", token); w.Code != 404 {
		t.Fatalf("restart: %d", w.Code)
	}
	if w := request(h, "DELETE", token); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"unknown"`) {
		t.Fatalf("cancel: %d %s", w.Code, w.Body.String())
	}
	deadline := time.Now().Add(2 * time.Second)
	for {
		a.mu.Lock()
		done := a.done
		a.mu.Unlock()
		if done {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("native child did not terminate")
		}
		time.Sleep(time.Millisecond)
	}
	if w := request(h, "POST", other); w.Code != 409 {
		t.Fatalf("foreign clobber after reaping: %d %s", w.Code, w.Body.String())
	}
	if w := request(h, "GET", token); w.Code != 200 {
		t.Fatalf("owner result lost after reaping: %d", w.Code)
	}
	if w := request(h, "POST", token); w.Code != 200 {
		t.Fatalf("owner retry after reaping: %d %s", w.Code, w.Body.String())
	}
}

// A refused device code ends the helper with a non-zero exit; the attempt must
// still carry the helper's fixed reason, and nothing else the helper says.
func TestPiAttemptCarriesOnlyFixedRefusalReason(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires unprivileged UID")
	}
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ frame, want string }{
		{`{"type":"unknown","reason":"device_code_disabled"}`, "device_code_disabled"},
		{`{"type":"unknown"}`, ""},
	} {
		home := t.TempDir()
		t.Setenv("HOME", home)
		node := filepath.Join(home, "fake-node")
		script := "#!/bin/sh\ncase \"$6\" in\n status) printf '%s\\n' '{\"type\":\"status\",\"state\":\"missing\"}' ;;\n login) printf '%s\\n' '" + tc.frame + "'; exit 1 ;;\nesac\n"
		if err := os.WriteFile(node, []byte(script), 0700); err != nil {
			t.Fatal(err)
		}
		p := &PiDevice{Home: home, Node: node, Entry: "/synthetic/entry", Manifest: "/synthetic/manifest"}
		cfg := transport.Config{GatewayUID: os.Geteuid(), UID: os.Geteuid(), Username: u.Username, Home: u.HomeDir, Provider: "github", Subject: "123", Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock"}
		a := &piAttempt{device: p}
		h := a.handler(cfg, func(*http.Request) bool { return true }, nil)
		token := strings.Repeat("A", 43)
		request := func(method string) *httptest.ResponseRecorder {
			r := httptest.NewRequest(method, "http://unix/api/v1/onboarding/pi/attempt", nil)
			r.RequestURI = "/api/v1/onboarding/pi/attempt"
			r.Header.Set("X-Agent-Host-Identity", opaque("wid_", "github:123"))
			r.Header.Set("X-Agent-Host-Display-Name", "GitHub user 123")
			r.Header.Set("X-Agent-Host-Session", token)
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			return w
		}
		if w := request("POST"); w.Code != 200 {
			t.Fatalf("start: %d %s", w.Code, w.Body.String())
		}
		deadline := time.Now().Add(3 * time.Second)
		for {
			a.mu.Lock()
			done := a.done
			a.mu.Unlock()
			if done {
				break
			}
			if time.Now().After(deadline) {
				t.Fatal("attempt did not end")
			}
			time.Sleep(time.Millisecond)
		}
		w := request("GET")
		var reply struct {
			Attempt struct {
				State  string `json:"state"`
				Reason string `json:"reason"`
			} `json:"attempt"`
		}
		if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.Attempt.State != "unknown" || reply.Attempt.Reason != tc.want {
			t.Fatalf("frame %s: %s", tc.frame, w.Body.String())
		}
	}
}
