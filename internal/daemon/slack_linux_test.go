//go:build linux

package daemon

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/slackread"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestSlackDaemonKeepsOnlySentinel(t *testing.T) {
	const sentinel = "ohp_0123456789ABCDEF0123456789ABCDEF"
	home := t.TempDir()
	cfg := transport.Config{Home: home}
	trusted := func(r *http.Request) bool { return r.Header.Get("Fixture-Peer") == "gateway" }
	handoff := slackHandoff(cfg, trusted)
	run := slackAgentRead(cfg, func(*http.Request) bool { return true }, t.TempDir())
	call := func(h http.Handler, path, body, peer string, want int) {
		t.Helper()
		r := httptest.NewRequest("POST", "http://unix"+path, strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("Fixture-Peer", peer)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != want || strings.Contains(w.Body.String(), "xoxp-") || strings.Contains(w.Body.String(), sentinel) {
			t.Fatalf("invalid Slack daemon response: got %d want %d", w.Code, want)
		}
	}
	gift := `{"team_id":"TDEMO","binding":{"sentinel":"` + sentinel + `","scopes":["channels:read"]}}`
	call(handoff, slackread.HandoffPath, gift, "agent", 403)
	call(handoff, slackread.HandoffPath, strings.Replace(gift, sentinel, "xoxp-SYNTHETIC-DEMO", 1), "gateway", 400)
	call(handoff, slackread.HandoffPath, strings.Replace(gift, "channels:read", "chat:write", 1), "gateway", 400)
	call(handoff, slackread.HandoffPath, gift, "gateway", 200)
	path := filepath.Join(home, ".local", "state", "open-habitat", "slack-TDEMO.sentinel")
	b, err := os.ReadFile(path)
	var binding slackread.Binding
	if err != nil || json.Unmarshal(b, &binding) != nil || binding.Sentinel != sentinel || !binding.Valid() {
		t.Fatal("workspace sentinel not persisted")
	}
	st, err := os.Stat(path)
	if err != nil || st.Mode().Perm() != 0600 {
		t.Fatal("sentinel file is not private")
	}
	// New Pi launches get only typed read tools and the workspace ID.
	pi, err := installSlackExtension(home, t.TempDir())
	if err != nil || pi == "" {
		t.Fatal("no native Slack tools for connected workspace", err)
	}
	data, err := os.ReadFile(pi)
	if err != nil || !strings.Contains(string(data), "TDEMO") || strings.Contains(string(data), sentinel) || strings.Contains(string(data), "xoxp-") {
		t.Fatal("Pi launch contains a credential or has no workspace")
	}
	if err := filepath.WalkDir(home, func(path string, d os.DirEntry, e error) error {
		if e != nil || !d.Type().IsRegular() {
			return e
		}
		f, e := os.Open(path)
		if e != nil {
			return e
		}
		defer f.Close()
		raw, e := io.ReadAll(f)
		if strings.Contains(string(raw), "xoxp-") {
			t.Error("Slack provider token reached the home")
		}
		return e
	}); err != nil {
		t.Fatal(err)
	}
	// The absence of iron is an error even with the workspace sentinel present.
	read := `{"team_id":"TDEMO","operation":"channels"}`
	call(run, slackread.AgentPath, read, "agent", 503)
	call(run, slackread.AgentPath, `{"team_id":"TDEMO","operation":"send","channel":"CDEMO"}`, "agent", 400)
	call(handoff, slackread.HandoffPath, `{"team_id":"TDEMO"}`, "gateway", 200)
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("sentinel left after disconnect")
	}
	call(run, slackread.AgentPath, read, "agent", 503)
}
