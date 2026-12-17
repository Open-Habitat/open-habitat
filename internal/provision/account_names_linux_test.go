//go:build linux

package provision

import (
	"context"
	"errors"
	"path/filepath"
	"testing"
)

// A declared name travels from root's publication to the broker's
// alternate, and the writer then creates the account under it instead of
// the person's taken login.
func TestPublishedAccountNameNamesFirstAccount(t *testing.T) {
	w, h := writerFixture(t)
	put(t, w.Dir, "broker.json", string(marshal(initializationConfig(Initialization{GatewayUID: 31000, GatewayGID: 31000, UIDMin: 2100, UIDMax: 2102}))))
	ctx := context.Background()
	s, e := inspectInstallation(ctx, w.Dir, w.owner)
	if e != nil {
		t.Fatal(e)
	}
	n, e := publishAdmission(ctx, w.Dir, w.owner, s.Token, []string{"42", "43"}, map[string]string{"43": "bob_oh"}, false, false)
	if e != nil {
		t.Fatal(e)
	}
	if n.AccountNames["43"] != "bob_oh" || len(n.AccountNames) != 1 {
		t.Fatalf("published names: %+v", n.AccountNames)
	}
	put(t, w.Dir, "head.json", `{"version":1,"epoch":5,"generation":7}`)
	h.occupied["bob"] = true
	r := handle(w, "ensure", "43", "bob")
	if r.Route == nil || r.Route.Username != "bob_oh" {
		t.Fatal(r)
	}
	assertCalls(t, h, provisionCalls("43", "bob_oh", 2100)...)
}

// The broker-state checks: a bound person's account is never renamed by a
// declaration, and a declared name is never another person's account or
// companion. A refused publication writes nothing.
func TestPublishAccountNamesRefusals(t *testing.T) {
	p, owner, policy := installFixture(t)
	ctx := context.Background()
	if _, e := initializeBroker(ctx, p, "broker", policy, []string{"123"}, owner, nil); e != nil {
		t.Fatal(e)
	}
	dir := filepath.Join(p, "broker")
	allow := `{"version":1,"epoch":2,"ids":[{"id":"123","alternate":"carol_oh"},{"id":"456"}]}`
	put(t, dir, "allowlist.json", allow)
	put(t, dir, "bindings.json", `{"version":1,"generation":2,"bindings":[{"id":"123","uid":32000,"username":"carol_oh"},{"id":"456","uid":32001,"username":"dave"}]}`)
	put(t, dir, "head.json", `{"version":1,"epoch":2,"generation":2}`)
	s, e := inspectInstallation(ctx, dir, owner)
	if e != nil {
		t.Fatal(e)
	}
	if s.AccountNames["123"] != "carol_oh" || s.BoundAccounts["456"] != "dave" {
		t.Fatalf("state: %+v", s)
	}
	ids := []string{"123", "456", "789"}
	for _, tc := range []struct {
		name  string
		ids   []string
		names map[string]string
		want  error
	}{
		{"rename bound", ids, map[string]string{"123": "carol2"}, ErrAccountNameBound},
		{"remove bound", ids, map[string]string{}, ErrAccountNameBound},
		{"declare other name for undeclared bound", ids, map[string]string{"123": "carol_oh", "456": "dave2"}, ErrAccountNameBound},
		{"another's account", ids, map[string]string{"123": "carol_oh", "789": "dave"}, ErrAccountNameTaken},
		{"another's companion", ids, map[string]string{"123": "carol_oh", "789": "dave-secrets"}, ErrInvalid},
		{"companion of a declared name", ids, map[string]string{"123": "carol_oh", "789": "carol_oh-secrets"}, ErrInvalid},
		{"duplicate", ids, map[string]string{"123": "carol_oh", "789": "carol_oh"}, ErrInvalid},
		{"not listed", []string{"123", "456"}, map[string]string{"123": "carol_oh", "789": "erin"}, ErrInvalid},
		{"invalid name", ids, map[string]string{"123": "carol_oh", "789": "Erin"}, ErrInvalid},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if _, e := publishAdmission(ctx, dir, owner, s.Token, tc.ids, tc.names, false, false); !errors.Is(e, tc.want) {
				t.Fatal(e)
			}
			if string(mustRead(t, dir, "allowlist.json")) != allow {
				t.Fatal("refused publication wrote")
			}
		})
	}
	// Keeping a bound person's name, declaring their existing account name,
	// naming a new person and dropping a bound person from admission
	// altogether are all accepted.
	n, e := publishAdmission(ctx, dir, owner, s.Token, ids, map[string]string{"123": "carol_oh", "456": "dave", "789": "erin"}, false, false)
	if e != nil || n.AccountNames["789"] != "erin" || n.AccountNames["456"] != "dave" {
		t.Fatal(n, e)
	}
	put(t, dir, "head.json", `{"version":1,"epoch":3,"generation":2}`)
	if n, e = inspectInstallation(ctx, dir, owner); e != nil {
		t.Fatal(e)
	}
	if n, e = publishAdmission(ctx, dir, owner, n.Token, []string{"456"}, map[string]string{"456": "dave"}, false, false); e != nil || len(n.AccountNames) != 1 {
		t.Fatal(n, e)
	}
}
