//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/user"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestClaudeCredentialShapes(t *testing.T) {
	for _, tc := range []struct {
		name, data, usageState, loginState string
		probe                              bool
	}{
		{"removed", "", usageAbsent, "missing", false},
		{"metadata only", `{"claudeAiOauth":{"scopes":["user:inference"],"subscriptionType":"pro","refreshTokenExpiresAt":1}}`, "signed_out", "missing", false},
		{"null and empty", `{"claudeAiOauth":{"accessToken":null,"refreshToken":""}}`, "signed_out", "missing", false},
		{"blank", `{"claudeAiOauth":{"accessToken":"  ","refreshToken":null}}`, "signed_out", "missing", false},
		{"access only", `{"claudeAiOauth":{"accessToken":"SYNTHETIC-ACCESS","expiresAt":1}}`, "unknown", "completed", true},
		{"refresh only", `{"claudeAiOauth":{"refreshToken":"SYNTHETIC-REFRESH"}}`, "unknown", "completed", true},
		{"expired access and refresh", `{"claudeAiOauth":{"accessToken":"SYNTHETIC-ACCESS","refreshToken":"SYNTHETIC-REFRESH","expiresAt":1}}`, "unknown", "completed", true},
		{"unknown store", `{}`, usageUnreadable, "unknown", false},
		{"null oauth", `{"claudeAiOauth":null}`, usageUnreadable, "unknown", false},
		{"wrong token type", `{"claudeAiOauth":{"accessToken":42}}`, usageUnreadable, "unknown", false},
		{"truncated", `{"claudeAiOauth":{}`, usageUnreadable, "unknown", false},
		{"oversized", `{"claudeAiOauth":{}}` + strings.Repeat(" ", 1<<20), usageUnreadable, "unknown", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p, home := piFixture(t)
			p.FixtureHome = true
			a := &claudeLogin{device: p}
			credential := filepath.Join(home, ".claude", ".credentials.json")
			for _, dir := range []string{filepath.Dir(credential), filepath.Dir(a.binary())} {
				if err := os.MkdirAll(dir, 0700); err != nil {
					t.Fatal(err)
				}
			}
			// Simulate the native status false positive for a tokenless record.
			out := `{"loggedIn":true,"authMethod":"claude.ai"}`
			if tc.usageState == usageUnreadable {
				out = `not-json`
			} else if tc.usageState == usageAbsent {
				out = `{"loggedIn":false,"authMethod":"none"}`
			}
			if err := os.WriteFile(a.binary(), []byte("#!/bin/sh\nprintf '%s' '"+out+"'\n"), 0700); err != nil {
				t.Fatal(err)
			}
			if tc.data != "" {
				if err := os.WriteFile(credential, []byte(tc.data), 0600); err != nil {
					t.Fatal(err)
				}
			}
			u := newClaudeUsage(p)
			called := false
			u.read = func(context.Context) []subscriptionMeter { called = true; return nil }
			ctx := context.Background()
			got := u.snapshot(ctx)
			if got.State != tc.usageState || called != tc.probe || len(got.Meters) != 0 {
				t.Fatalf("usage = %+v, probed = %t; want %s, probed = %t", got, called, tc.usageState, tc.probe)
			}
			state, reason := a.statusWithReason(ctx)
			if state != tc.loginState || (reason == "login_ended") != (tc.usageState == "signed_out") {
				t.Fatalf("login = %s (%s); want %s", state, reason, tc.loginState)
			}
			if tc.data != "" {
				if after, err := os.ReadFile(credential); err != nil || string(after) != tc.data {
					t.Fatal("observation changed the native file")
				}
			}
		})
	}
}

func TestClaudeCredentialUnsafeStore(t *testing.T) {
	for name, create := range map[string]func(string) error{
		"public file": func(path string) error {
			if err := os.WriteFile(path, []byte(`{"claudeAiOauth":{}}`), 0600); err != nil {
				return err
			}
			return os.Chmod(path, 0644)
		},
		"symlink": func(path string) error {
			if err := os.WriteFile(path+".target", []byte(`{"claudeAiOauth":{}}`), 0600); err != nil {
				return err
			}
			return os.Symlink(path+".target", path)
		},
		"directory": func(path string) error { return os.Mkdir(path, 0700) },
		"fifo":      func(path string) error { return syscall.Mkfifo(path, 0600) },
	} {
		t.Run(name, func(t *testing.T) {
			home := t.TempDir()
			path := filepath.Join(home, ".claude", ".credentials.json")
			if err := os.Mkdir(filepath.Dir(path), 0700); err != nil {
				t.Fatal(err)
			}
			if err := create(path); err != nil {
				t.Fatal(err)
			}
			if _, state := observeClaudeCredential(home); state != usageUnreadable {
				t.Fatalf("unsafe credential state = %s", state)
			}
		})
	}
}

// Use a freshly built core to catch changes in the real CLI's stdout. The
// browser never opens and the test stops before submitting a sign-in code.
func TestClaudePinnedLoginPrompt(t *testing.T) {
	runtime := os.Getenv("OH_TEST_CLAUDE_RUNTIME")
	if runtime == "" {
		t.Skip("OH_TEST_CLAUDE_RUNTIME not set")
	}
	p, _ := piFixture(t)
	p.FixtureHome = true
	a := &claudeLogin{device: p, executable: filepath.Join(claudeCodeDir(runtime), "claude")}
	if got := a.status(context.Background()); got != "missing" {
		t.Fatalf("clean-home auth status = %s, want missing", got)
	}
	if err := a.start("fixture"); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		a.mu.Lock()
		a.stop()
		a.mu.Unlock()
		select {
		case <-a.done:
		case <-time.After(5 * time.Second):
			t.Error("Claude sign-in process did not stop")
		}
	})
	deadline := time.Now().Add(20 * time.Second)
	for time.Now().Before(deadline) {
		a.mu.Lock()
		state := a.state
		a.mu.Unlock()
		if state == "code" {
			return
		}
		if state != "pending" {
			t.Fatalf("CLI exited before emitting an accepted authorization link (state %s)", state)
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("CLI did not emit an accepted authorization link")
}

func TestClaudeNativeLoginLeaseAndStore(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("mapped nonroot UID required")
	}
	p, home := piFixture(t)
	binary := filepath.Join(home, "native-claude")
	const link = "https://claude.ai/oauth/authorize?synthetic_Short-Link_Token_0123456789abcdef"
	// The fake native CLI alone writes synthetic credentials; neither handler nor
	// test sees a real login. Any inherited token variable would fail the fixture.
	script := `#!/bin/sh
[ -z "$ANTHROPIC_API_KEY$ANTHROPIC_AUTH_TOKEN$NODE_OPTIONS" ] || exit 7
[ "$DISABLE_TELEMETRY" = 1 ] && [ "$CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC" = 1 ] || exit 8
case "$2" in
status)
if [ ! -f "$HOME/.claude/.credentials.json" ]; then
  printf '%s\n' '{"loggedIn":false,"authMethod":"none"}'; exit 1
fi
case "$3" in
--text) printf '%s\n' 'Sign-in ends: between 2027-01-26 and 2027-01-29 (2027-01-29T15:00:00.000Z)' ;;
--json) printf '%s\n' '{"loggedIn":true,"authMethod":"claude.ai"}' ;;
*) exit 7 ;;
esac
;;
login) printf '%s\n' 'If the browser did not open, visit: ` + link + `'
read -r code
[ "$code" = 'synthetic-code#state' ] || exit 9
mkdir -m 700 -p "$HOME/.claude"
umask 077
printf '%s' '{"claudeAiOauth":{"accessToken":"SYNTHETIC-ONLY"}}' > "$HOME/.claude/.credentials.json"
printf '%s' '{"userID":"synthetic","hasCompletedOnboarding":false}' > "$HOME/.claude.json"
;;
esac
`
	if err := os.WriteFile(binary, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("ANTHROPIC_API_KEY", "must-not-inherit")
	p.FixtureHome = true
	a := &claudeLogin{device: p, executable: binary}
	renewed := make(chan claudeEnd, 1)
	a.onSignedIn = func() { renewed <- a.signInEnd(t.Context(), claudeEndTimeout) }
	u, _ := user.Current()
	cfg := transport.Config{GatewayUID: os.Geteuid(), UID: os.Geteuid(), Username: u.Username, Home: u.HomeDir, Provider: "github", Subject: "123", Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock"}
	h := a.handler(cfg, func(*http.Request) bool { return true })
	request := func(handler http.Handler, method, token, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://unix"+claudeLoginPath, strings.NewReader(body))
		r.RequestURI = claudeLoginPath
		r.Header.Set("X-Agent-Host-Identity", opaque("wid_", "github:123"))
		r.Header.Set("X-Agent-Host-Display-Name", "GitHub user 123")
		r.Header.Set("X-Agent-Host-Session", token)
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	token, other := strings.Repeat("A", 43), strings.Repeat("B", 43)
	if w := request(h, "GET", token, ""); w.Code != 200 || !strings.Contains(w.Body.String(), `"missing"`) {
		t.Fatal(w.Code, w.Body)
	}
	w := request(h, "POST", token, "")
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	var started claudeLoginResponse
	_ = json.Unmarshal(w.Body.Bytes(), &started)
	defer func() { a.mu.Lock(); a.stop(); a.mu.Unlock() }()
	deadline := time.Now().Add(3 * time.Second)
	for {
		w = request(h, "GET", token, "")
		var out claudeLoginResponse
		_ = json.Unmarshal(w.Body.Bytes(), &out)
		if out.State == "code" {
			if out.VerificationURI != link {
				t.Fatal("short native URL not relayed unchanged")
			}
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("no native URL", w.Body)
		}
		time.Sleep(time.Millisecond)
	}
	if w = request(h, "GET", other, ""); strings.Contains(w.Body.String(), "verification_uri") || strings.Contains(w.Body.String(), started.AttemptID) {
		t.Fatal("foreign lease leaked", w.Body)
	}
	oldID := started.AttemptID
	if w = request(h, "DELETE", token, `{"attempt_id":"`+oldID+`"}`); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"unknown"`) {
		t.Fatal("cancel", w.Code, w.Body)
	}
	deadline = time.Now().Add(3 * time.Second)
	for {
		w = request(h, "POST", token, "")
		if w.Code == 200 {
			break
		}
		if w.Code != 409 || time.Now().After(deadline) {
			t.Fatal("replacement", w.Code, w.Body)
		}
		time.Sleep(time.Millisecond)
	}
	_ = json.Unmarshal(w.Body.Bytes(), &started)
	if started.AttemptID == oldID {
		t.Fatal("attempt generation reused")
	}
	deadline = time.Now().Add(3 * time.Second)
	for {
		w = request(h, "GET", token, "")
		if strings.Contains(w.Body.String(), `"state":"code"`) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("no replacement URL", w.Body)
		}
		time.Sleep(time.Millisecond)
	}
	if w = request(h, "PUT", token, `{"attempt_id":"`+oldID+`","code":"synthetic-code#state"}`); w.Code != 404 {
		t.Fatal("cancelled generation accepted", w.Code)
	}
	body := `{"attempt_id":"` + started.AttemptID + `","code":"synthetic-code#state"}`
	if w = request(h, "PUT", other, body); w.Code != 404 {
		t.Fatal("foreign submission", w.Code)
	}
	if w = request(h, "PUT", token, strings.Replace(body, started.AttemptID, "stale", 1)); w.Code != 404 {
		t.Fatal("stale submission", w.Code)
	}
	if w = request(h, "PUT", token, strings.Replace(body, "synthetic-code#state", "synthetic-code\\nsecond", 1)); w.Code != 400 {
		t.Fatal("newline accepted", w.Code)
	}
	if w = request(h, "PUT", token, body); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	if strings.Contains(w.Body.String(), "synthetic-code") {
		t.Fatal("code returned")
	}
	deadline = time.Now().Add(15 * time.Second)
	for {
		w = request(h, "GET", token, "")
		if strings.Contains(w.Body.String(), `"state":"completed"`) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("native login incomplete", w.Body)
		}
		time.Sleep(time.Millisecond)
	}
	select {
	case got := <-renewed:
		if got != (claudeEnd{"dated", "2027-01-25"}) {
			t.Fatalf("completed sign-in did not establish the next observation: %+v", got)
		}
	default:
		t.Fatal("completion escaped before the sign-in observer")
	}
	if strings.Contains(w.Body.String(), "SYNTHETIC-ONLY") {
		t.Fatal("credential exposed")
	}
	// A Claude Code started after this sign-in skips its first-run screen.
	var config map[string]any
	if raw, err := os.ReadFile(filepath.Join(home, ".claude.json")); err != nil || json.Unmarshal(raw, &config) != nil || config["hasCompletedOnboarding"] != true || config["userID"] != "synthetic" {
		t.Fatalf("onboarding not recorded: %v %v", config, err)
	}
	settings, err := p.catalog(t.Context(), "")
	if err != nil || settings.DefaultProvider == nil || *settings.DefaultProvider != "claude-bridge" || settings.DefaultModel == nil || *settings.DefaultModel != "claude-opus-5-6" || settings.DefaultThinking != "medium" {
		t.Fatalf("first Claude login default: %+v %v", settings, err)
	}
	// ModelRuntime may create an empty Pi auth store, never a Claude token copy.
	if raw, err := os.ReadFile(filepath.Join(home, ".pi", "agent", "auth.json")); err == nil {
		var credentials map[string]any
		if json.Unmarshal(raw, &credentials) != nil || len(credentials) != 0 {
			t.Fatal("host/Pi credential copy")
		}
	} else if !os.IsNotExist(err) {
		t.Fatal(err)
	}
	credential := filepath.Join(home, ".claude", ".credentials.json")
	if err := os.Rename(credential, credential+".working"); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(credential, []byte(`{"claudeAiOauth":{"subscriptionType":"pro","scopes":["user:inference"]}}`), 0600); err != nil {
		t.Fatal(err)
	}
	for _, session := range []string{token, other} {
		var ended claudeLoginResponse
		w = request(h, "GET", session, "")
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &ended) != nil || ended.State != "missing" || ended.Reason != "login_ended" || ended.VerificationURI != "" || (session == other && ended.AttemptID != "") {
			t.Fatal("ended login response violated the expected state or lease ownership")
		}
	}
	if err := os.Remove(credential); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(credential+".working", credential); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(credential, credential+".logout"); err != nil {
		t.Fatal(err)
	}
	if w = request(h, "GET", token, ""); !strings.Contains(w.Body.String(), `"state":"missing"`) {
		t.Fatal("cached a completed login after native logout", w.Body)
	}
	if err := os.Rename(credential+".logout", credential); err != nil {
		t.Fatal(err)
	}
	restarted := (&claudeLogin{device: p, executable: binary}).handler(cfg, func(*http.Request) bool { return true })
	if w = request(restarted, "GET", token, ""); !strings.Contains(w.Body.String(), `"state":"completed"`) {
		t.Fatal("native login lost on restart", w.Body)
	}
	if err := os.Rename(filepath.Join(home, ".claude"), filepath.Join(home, "elsewhere")); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(home, "elsewhere"), filepath.Join(home, ".claude")); err != nil {
		t.Fatal(err)
	}
	if w = request(restarted, "POST", token, ""); w.Code != 503 {
		t.Fatal("symlink accepted", w.Code)
	}
}
func TestClaudeAuthorizationURLRejectsRedirects(t *testing.T) {
	good := "https://claude.com/cai/oauth/authorize?code=true&response_type=code&redirect_uri=https%3A%2F%2Fplatform.claude.com%2Foauth%2Fcode%2Fcallback&code_challenge_method=S256&state=synthetic&code_challenge=synthetic"
	if !claudeAuthorizationURI(good) {
		t.Fatal("native URL rejected")
	}
	for _, bad := range []string{strings.Replace(good, "https://claude.com", "https://claude.com.evil.invalid", 1), strings.Replace(good, "https://claude.com", "http://claude.com", 1), strings.Replace(good, "platform.claude.com", "evil.invalid", 1), good + "#fragment", strings.Replace(good, "S256", "plain", 1)} {
		if claudeAuthorizationURI(bad) {
			t.Fatal("unsafe URL", bad)
		}
	}
}

func TestClaudeShortAuthorizationURL(t *testing.T) {
	const prefix = "https://claude.ai/oauth/authorize?"
	const token = "synthetic_Short-Link_Token_0123456789abcdef"
	for _, query := range []string{token, strings.Repeat("a", 16), strings.Repeat("a", 256)} {
		if !claudeAuthorizationURI(prefix + query) {
			t.Fatalf("short native URL rejected (token length %d)", len(query))
		}
	}
	for name, bad := range map[string]string{
		"subdomain":     "https://claude.ai.example.invalid/oauth/authorize?" + token,
		"scheme":        "http://claude.ai/oauth/authorize?" + token,
		"port":          "https://claude.ai:443/oauth/authorize?" + token,
		"userinfo":      "https://user@claude.ai/oauth/authorize?" + token,
		"path":          "https://claude.ai/oauth/elsewhere?" + token,
		"escaped path":  "https://claude.ai/oauth%2Fauthorize?" + token,
		"fragment":      prefix + token + "#fragment",
		"bare hash":     prefix + token + "#",
		"parameter":     prefix + token + "&redirect_uri=https%3A%2F%2Fexample.invalid",
		"key-value":     prefix + "token=" + token,
		"escaped token": prefix + "%61" + token,
		"too short":     prefix + strings.Repeat("a", 15),
		"too long":      prefix + strings.Repeat("a", 257),
		"no query":      "https://claude.ai/oauth/authorize",
		"empty query":   prefix,
	} {
		if claudeAuthorizationURI(bad) {
			t.Errorf("accepted short URL with %s", name)
		}
	}
}
func TestClaudeModelFamilyGrouping(t *testing.T) {
	models := []piModel{
		{Provider: "claude-bridge", ID: "claude-fable-5"},
		{Provider: "claude-bridge", ID: "claude-fable-5-1"},
		{Provider: "claude-bridge", ID: "claude-opus-5-5"},
		{Provider: "claude-bridge", ID: "claude-haiku-4-5"},
		{Provider: "claude-bridge", ID: "claude-opus-5-6"},
	}
	groupModels(models)
	if !models[0].Older || models[1].Older || !models[2].Older || models[3].Older || models[4].Older {
		t.Fatal(models)
	}
}
