//go:build linux

package nativegh

import (
	"context"
	"testing"
)

const localSubject = "local:abcdefghijklmnopqrstuvwxyz"

// commandless fails the test when the adapter runs anything.
type commandless struct{ t *testing.T }

func (c commandless) Run(_ context.Context, cmd Command) ([]byte, error) {
	c.t.Errorf("ran %s %v", cmd.Program, cmd.Args)
	return nil, denied
}

func TestSubjectForms(t *testing.T) {
	home := t.TempDir()
	for subject, ok := range map[string]bool{
		"42":                               true,
		"18446744073709551615":             true,
		localSubject:                       true,
		"":                                 false,
		"0":                                false,
		"042":                              false,
		"github:42":                        false,
		"18446744073709551616":             false,
		"local:":                           false,
		"local:ABCDEFGHIJKLMNOPQRSTUVWXYZ": false,
		"abcdefghijklmnopqrstuvwxyz":       false,
		"oidc:abcdefghijklmnopqrstuvwxyz":  false,
	} {
		a, err := New(home, subject, commandless{t}, nil)
		if (err == nil) != ok {
			t.Errorf("subject %q: accepted %v, want %v", subject, err == nil, ok)
		}
		if err == nil {
			stopAdapter(a)
		}
	}
}

// A person who did not sign in through GitHub (ADR 0041) has no GitHub
// account the host could tell is theirs. Their adapter runs no gh or git
// command, so a login they made in their own terminal is neither read,
// replaced nor removed, and no token is installed for them.
func TestNonGitHubSubjectHasNoGitHubConnection(t *testing.T) {
	// The home holds a gh login, as after the person's own gh auth login.
	_, _, home := fixture(t, false)
	a, err := New(home, localSubject, commandless{t}, attest(true))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { stopAdapter(a) })
	changed := 0
	a.OnChange(func() { changed++ })
	a.OnReconnected(func([]string) { t.Error("a reconnect was told") })
	ctx := context.Background()
	if got := a.Status(ctx); got != "disconnected" {
		t.Errorf("status %q", got)
	}
	if got := a.ObservedStatus(ctx); got != "disconnected" {
		t.Errorf("observed status %q", got)
	}
	if got := a.ObservedConnection(ctx); got.State != "disconnected" || got.Login != "" || got.Scopes != nil || got.Reason != "" || !got.Since.IsZero() {
		t.Errorf("observation %+v", got)
	}
	a.Recheck()
	for _, replace := range []bool{false, true} {
		if r, err := a.Install(ctx, "unique-synthetic-sentinel", replace); err == nil || r.Phase != Partial || r.Unused {
			t.Errorf("install (replace %v): %+v %v", replace, r, err)
		}
		// The handoff's consumer answers as a failed install: never "unused",
		// which would have the gateway revoke a token.
		if unused, err := a.Consumer()(ctx, "unique-synthetic-sentinel", replace); err == nil || unused {
			t.Errorf("consumer (replace %v): %v %v", replace, unused, err)
		}
	}
	if r, err := a.Disconnect(ctx, true, true); err == nil || r.Phase != Partial || r.CleanupOK || r.HelperInert {
		t.Errorf("disconnect: %+v %v", r, err)
	}
	canceled, cancel := context.WithCancel(ctx)
	cancel()
	if got := a.Status(canceled); got != "unknown" {
		t.Errorf("canceled status %q", got)
	}
	a.flightMu.Lock()
	flight, retry := a.flight, a.retry
	a.flightMu.Unlock()
	if flight != nil || retry != nil || changed != 0 {
		t.Errorf("a check was started: flight %v retry %v changed %d", flight != nil, retry != nil, changed)
	}
}
