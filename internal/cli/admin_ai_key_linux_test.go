//go:build linux

package cli

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/gateway"
)

// viaGatewayWithKey is viaGateway with the site AI key file beside the state.
func viaGatewayWithKey(t *testing.T, scopeProbe func(context.Context, string) bool) string {
	t.Helper()
	dir := t.TempDir()
	keyFile := filepath.Join(dir, "site-ai-key.json")
	a, e := gateway.NewAuth(gateway.OAuthConfig{ClientID: "test", ClientSecret: "test", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback"}, gateway.AuthOptions{Provider: gateway.GitHubProvider{}, Sink: revokeTestSink{}, Broker: adminTestBroker{bound: true}, AdminFile: filepath.Join(dir, "administration.json"), SiteKeyFile: keyFile, SiteKeyScopeProbe: scopeProbe})
	if e != nil {
		t.Fatal(e)
	}
	adminRoundTrip = func(payload []byte) ([]byte, error) {
		b, e := a.AdminControl(context.Background(), payload)
		if e != nil {
			return []byte("ERROR " + gateway.AdminControlError(e) + "\n"), nil
		}
		return append(b, '\n'), nil
	}
	t.Cleanup(func() { adminRoundTrip = socketRoundTrip })
	return keyFile
}

// set reads the key from stdin or a file, never argv; show, set and delete
// print only provider and suffix; dry runs send the gateway's checks and
// write nothing; delete needs the replacement offer; and no output or refusal
// echoes the key.
func TestAdminAIKeyCommands(t *testing.T) {
	keyFile := viaGatewayWithKey(t, nil)
	key := "sk-ant-api03-" + strings.Repeat("Q", 30) + "Zz9_"
	stdin := func(s string) {
		r, w, _ := os.Pipe()
		_, _ = w.WriteString(s)
		_ = w.Close()
		old := os.Stdin
		os.Stdin = r
		t.Cleanup(func() { os.Stdin = old })
	}
	noKey := func(where string, texts ...string) {
		t.Helper()
		for _, s := range texts {
			if strings.Contains(s, key) || strings.Contains(s, key[:16]) {
				t.Fatalf("%s echoed the key", where)
			}
		}
	}
	code, out, stderr := call(t, "--json", "admin", "ai-key", "show")
	if code != 0 || out["data"].(map[string]any)["stored"] != false || out["data"].(map[string]any)["offer"] != "all" {
		t.Fatalf("show: %d %v %s", code, out, stderr)
	}

	// Usage errors: argv has no key flag, the provider and shape are checked
	// locally, and the rejection names neither value.
	for _, args := range [][]string{
		{"set", "--provider", "anthropic", "--key", key},
		{"set", "--provider", "mistral", "--key-file", "-"},
		{"set", "--provider", "openai", "--key-file", "-"},
		{"delete"},
		{"delete", "--offer", "site_key"},
		{"show", "--dry-run"},
	} {
		stdin(key + "\n")
		code, _, stderr = call(t, append([]string{"--json", "admin", "ai-key"}, args...)...)
		if code != 1 || !strings.Contains(stderr, "invalid_arguments") {
			t.Fatalf("%v: %d %s", args, code, stderr)
		}
		noKey("refusal", stderr)
	}

	stdin(key + "\n")
	code, out, stderr = call(t, "--json", "admin", "ai-key", "set", "--provider", "anthropic", "--key-file", "-", "--dry-run")
	would := out["data"].(map[string]any)["would"].([]any)[0].(map[string]any)
	if code != 0 || would["input"].(map[string]any)["key_suffix"] != "Zz9_" {
		t.Fatalf("dry set: %d %v %s", code, out, stderr)
	}
	if _, e := os.Stat(keyFile); !os.IsNotExist(e) {
		t.Fatal("dry run stored the key")
	}
	file := filepath.Join(t.TempDir(), "key")
	if e := os.WriteFile(file, []byte(key+"\n"), 0600); e != nil {
		t.Fatal(e)
	}
	code, out, stderr = call(t, "--json", "admin", "ai-key", "set", "--provider", "anthropic", "--key-file", file)
	data := out["data"].(map[string]any)
	if code != 0 || data["offer"] != "site_key" || data["site_key"].(map[string]any)["suffix"] != "Zz9_" {
		t.Fatalf("set: %d %v %s", code, out, stderr)
	}
	stored, _ := os.ReadFile(keyFile)
	if !strings.Contains(string(stored), `"key_anthropic":"`+key+`"`) {
		t.Fatal("the stored key is not the file's, without its newline")
	}
	code, out, stderr = call(t, "--json", "admin", "ai-key", "show")
	shown := out["data"].(map[string]any)
	if code != 0 || shown["stored"] != true || shown["site_key"].(map[string]any)["provider"] != "anthropic" {
		t.Fatal("show after set", code, out)
	}
	// The onboarding document now keeps site_key; changing it is refused.
	doc := writeDoc(t, `{"repositories":{"mode":"preselected","defaults":[]},"integrations":[],"ai_account":{"offer":"claude"},"instructions":{"text":"","hidden":[]}}`)
	if code, _, stderr = call(t, "--json", "admin", "onboarding", "update", "--file", doc, "--expected-version", "1"); code != 1 || !strings.Contains(stderr, "site_key_stored") {
		t.Fatalf("offer moved with a stored key: %d %s", code, stderr)
	}

	if code, out, _ = call(t, "--json", "admin", "ai-key", "delete", "--offer", "openai-codex", "--dry-run"); code != 0 {
		t.Fatal("dry delete", code)
	}
	if _, e := os.Stat(keyFile); e != nil {
		t.Fatal("dry delete removed the key")
	}
	code, out, stderr = call(t, "--json", "admin", "ai-key", "delete", "--offer", "openai-codex")
	if code != 0 || out["data"].(map[string]any)["offer"] != "openai-codex" || out["data"].(map[string]any)["stored"] != false {
		t.Fatalf("delete: %d %v %s", code, out, stderr)
	}
	if _, e := os.Stat(keyFile); !os.IsNotExist(e) {
		t.Fatal("delete left the key")
	}
	if code, _, stderr = call(t, "--json", "admin", "ai-key", "delete", "--offer", "all"); code != 1 || !strings.Contains(stderr, "site_key_unavailable") {
		t.Fatalf("delete twice: %d %s", code, stderr)
	}
}

func TestAdminAIKeyReportsAnthropicWorkspaceScope(t *testing.T) {
	key := "sk-ant-api03-" + strings.Repeat("S", 30) + "scope"
	keyFile := viaGatewayWithKey(t, func(_ context.Context, candidate string) bool { return candidate == key })
	file := filepath.Join(t.TempDir(), "candidate")
	if err := os.WriteFile(file, []byte(key), 0600); err != nil {
		t.Fatal(err)
	}
	base := []string{"--json", "admin", "ai-key", "set", "--provider", "anthropic", "--key-file", file}
	for _, flags := range [][]string{nil, {"--dry-run"}} {
		code, _, stderr := call(t, append(base, flags...)...)
		if code != 1 || !strings.Contains(stderr, "anthropic_workspace_key_required") || !strings.Contains(stderr, "organization-scoped") || !strings.Contains(stderr, "workspace-scoped key") || strings.Contains(stderr, key) {
			t.Fatalf("unsafe or unhelpful refusal: %d %s", code, stderr)
		}
	}
	if _, err := os.Stat(keyFile); !os.IsNotExist(err) {
		t.Fatalf("a refused key was stored: %v", err)
	}
}

// seed sends only the GitHub id; the dry run reports the person's daemon's
// one word as the exact effect and says root writes into another person's
// credentials; outcomes map to fixed codes, and an unanswered write is
// uncertain, never a success.
func TestAdminAIKeySeed(t *testing.T) {
	var sent []string
	reply := ""
	adminRoundTrip = func(payload []byte) ([]byte, error) {
		sent = append(sent, string(payload))
		return []byte(reply + "\n"), nil
	}
	t.Cleanup(func() { adminRoundTrip = socketRoundTrip })
	key := `"site_key":{"provider":"anthropic","suffix":"7Q2x","set_at":"2026-10-24T09:00:00Z"}`

	for _, args := range [][]string{{"seed"}, {"seed", "--github-id", "octocat"}, {"seed", "--github-id", "1", "--key-file", "-"}, {"seed", "--github-id", "1", "--dry-run", "--dry-run"}, {"copies", "--json-extra"}} {
		if code, _, stderr := call(t, append([]string{"--json", "admin", "ai-key"}, args...)...); code != 1 || !strings.Contains(stderr, "invalid_arguments") {
			t.Fatalf("%v: %d %s", args, code, stderr)
		}
	}
	if len(sent) != 0 {
		t.Fatal("a usage error reached the gateway")
	}

	reply = `{"subject":"583231","state":"earlier",` + key + `,"copy":{"provider":"anthropic","suffix":"m4Pz","at":"2026-10-20T08:00:00Z","current":false}}`
	code, out, stderr := call(t, "--json", "admin", "ai-key", "seed", "--github-id", "583231", "--dry-run")
	if code != 0 || sent[0] != `{"operation":"ai_key_seed_check","subject":"583231"}` {
		t.Fatalf("dry run: %d %s %v", code, stderr, sent)
	}
	would := out["data"].(map[string]any)["would"].([]any)[0].(map[string]any)
	effects := would["known_effects"].(map[string]any)
	if effects["check"] != "earlier" || !strings.Contains(effects["effect"].(string), "replace the copy of an earlier site key") || !strings.Contains(effects["notice"].(string), "another person's own Pi credentials") {
		t.Fatalf("dry run effects %v", effects)
	}
	for state, effect := range map[string]string{"own": "never overwritten", "current": "already holds", "absent": "where they have none", "unknown": "did not answer"} {
		reply = `{"subject":"583231","state":"` + state + `",` + key + `}`
		_, out, _ = call(t, "--json", "admin", "ai-key", "seed", "--github-id", "583231", "--dry-run")
		got := out["data"].(map[string]any)["would"].([]any)[0].(map[string]any)["known_effects"].(map[string]any)["effect"].(string)
		if !strings.Contains(got, effect) {
			t.Fatal(state, got)
		}
	}

	for outcome, want := range map[string]struct {
		code    int
		updated any
		err     string
	}{
		"seeded": {0, true, ""}, "replaced": {0, true, ""}, "kept": {0, false, ""}, "already_current": {0, false, ""},
		"not_reached": {2, nil, "not_reached"}, "unknown": {2, nil, "outcome_uncertain"},
	} {
		reply = `{"subject":"583231","outcome":"` + outcome + `",` + key + `}`
		code, out, stderr = call(t, "--json", "admin", "ai-key", "seed", "--github-id", "583231")
		if code != want.code || want.err != "" && !strings.Contains(stderr, want.err) || want.err == "" && (out["data"].(map[string]any)["updated"] != want.updated || out["data"].(map[string]any)["outcome"] != outcome) {
			t.Fatalf("%s: %d %v %s", outcome, code, out, stderr)
		}
	}
	if sent[len(sent)-1] != `{"operation":"ai_key_seed","subject":"583231"}` {
		t.Fatal(sent[len(sent)-1])
	}
	for gatewayCode, exit := range map[string]int{"subject_unavailable": 1, "site_key_unavailable": 1, "site_key_busy": 1} {
		reply = "ERROR " + gatewayCode
		if code, _, stderr = call(t, "--json", "admin", "ai-key", "seed", "--github-id", "583231"); code != exit || !strings.Contains(stderr, gatewayCode) {
			t.Fatalf("%s: %d %s", gatewayCode, code, stderr)
		}
	}
	// A reply that does not answer the request is never reported as done.
	reply = `{"subject":"1","outcome":"seeded",` + key + `}`
	if code, _, _ = call(t, "--json", "admin", "ai-key", "seed", "--github-id", "583231"); code != 2 {
		t.Fatal("accepted another subject's answer", code)
	}

	reply = `{"schema_version":1,` + key + `,"people":[{"id":"583231","login_hint":"aino-v","username":"aino","copy":{"provider":"anthropic","suffix":"m4Pz","at":"2026-10-20T08:00:00Z","current":false}}],"waiting":2}`
	code, out, _ = call(t, "--json", "admin", "ai-key", "copies")
	if code != 0 || out["data"].(map[string]any)["waiting"] != float64(2) || len(out["data"].(map[string]any)["people"].([]any)) != 1 {
		t.Fatal("copies", code, out)
	}
}
