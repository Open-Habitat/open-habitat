//go:build linux

package integrations

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestMicrosoftProtectedCalendarSkill(t *testing.T) {
	c := &Catalog{env: Env{MicrosoftProtected: func() bool { return true }}}
	accounts := c.skillAccounts(nil)
	if len(accounts) != 1 || string(renderSkill(accounts)) == "" {
		t.Fatal("missing guidance for protected-only accounts")
	}
	native := SkillAccount{Address: "calendar@example.test", Label: "Microsoft 365", Kinds: []string{"calendar"}, Body: "Use the older Microsoft calendar tools."}
	skill := string(renderSkill(append(accounts, native)))
	for _, hint := range []string{"ms-protected", "calendar_read", "matching protected connection even if the same account has an older Microsoft", "report missing Microsoft consent", "Do not use the older", native.Body} {
		if !strings.Contains(skill, hint) {
			t.Errorf("missing route %q", hint)
		}
	}
	c.env.MicrosoftProtected = func() bool { return false }
	if len(c.skillAccounts(nil)) != 0 {
		t.Fatal("disabled experiment should not be advertised")
	}
}

func TestSyncMicrosoftProtectedOwnsOnlyItsEntry(t *testing.T) {
	env := Env{Home: newHome(t), Relay: "/opt/open-habitat/current/open-habitat"}
	path := filepath.Join(env.Home, ".pi", "agent", "mcp.json")
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal(err)
	}
	write := func(s string) {
		if err := os.WriteFile(path, []byte(s), 0600); err != nil {
			t.Fatal(err)
		}
	}
	sync := func(on bool) (string, error) {
		err := SyncMicrosoftProtected(context.Background(), env, on)
		b, _ := os.ReadFile(path)
		return string(b), err
	}
	own := `{"keep":1,"mcpServers":{"mine":{"command":"mine"}}}`
	write(own)
	if got, err := sync(false); err != nil || got != own {
		t.Fatalf("off rewrote the person's file: %v %s", err, got)
	}
	on, err := sync(true)
	if err != nil || !strings.Contains(on, `"microsoft-protected"`) || !strings.Contains(on, `"mine"`) || !strings.Contains(on, `"keep"`) {
		t.Fatalf("on: %v %s", err, on)
	}
	if again, err := sync(true); err != nil || again != on {
		t.Fatal("a repeated sync rewrote mcp.json", err)
	}
	env.Relay = "/opt/open-habitat/other/open-habitat"
	if moved, err := sync(true); err != nil || strings.Contains(moved, "/current/") || strings.Count(moved, "microsoft-protected") != 1 {
		t.Fatalf("a moved relay: %v %s", err, moved)
	}
	if off, err := sync(false); err != nil || strings.Contains(off, "microsoft-protected") || !strings.Contains(off, `"mine"`) {
		t.Fatalf("off: %v %s", err, off)
	}
	taken := `{"mcpServers":{"ms_protected":{"command":"mine"}}}`
	write(taken)
	if got, err := sync(true); err == nil || got != taken {
		t.Fatal("took a name the person uses")
	}
}
