//go:build linux

package provision

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

// skipHost refuses chosen accounts the way the native executor refuses a
// home that is not the account's own at mode 0700, and can report shared
// host state that does not verify.
type skipHost struct {
	*fakeHost
	homes     map[string]bool
	units     map[string]bool
	sharedErr bool
	shared    int
}

func (h *skipHost) Verify(ctx context.Context, i ExecutorIdentity) error {
	if err := h.fakeHost.Verify(ctx, i); err != nil {
		return err
	}
	if h.homes[i.Username()] {
		return availabilityGuard("home_policy")
	}
	if h.units[i.Username()] {
		return availabilityGuard("unit_probe")
	}
	return nil
}

func (h *skipHost) startupShared(context.Context) error {
	h.shared++
	if h.sharedErr {
		return ErrInvalid
	}
	return nil
}

type skipped struct{ user, stage string }

func skipFixture(t *testing.T, allow string) (Writer, *skipHost, *[]skipped, *[]string) {
	t.Helper()
	w, h := writerFixture(t)
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[{"id":"42"},{"id":"43"},{"id":"44"}]}`)
	for _, u := range []struct{ id, name string }{{"42", "carol"}, {"43", "dana"}, {"44", "erin"}} {
		if r := handle(w, "ensure", u.id, u.name); r.Route == nil {
			t.Fatal(r)
		}
	}
	put(t, w.Dir, "allowlist.json", allow)
	host := &skipHost{fakeHost: h, homes: map[string]bool{}, units: map[string]bool{}}
	w.Executor = host
	skips := &[]skipped{}
	guards := &[]string{}
	w.StartupSkip = func(user, stage string) { *skips = append(*skips, skipped{user, stage}) }
	w.GuardEvent = func(stage string) { *guards = append(*guards, stage) }
	return w, host, skips, guards
}

func usernames(ids []ExecutorIdentity) []string {
	out := []string{}
	for _, i := range ids {
		out = append(out, i.Username())
	}
	return out
}

func TestStartupLeavesOutOneAccountWhoseHomeDoesNotVerify(t *testing.T) {
	w, host, skips, _ := skipFixture(t, `{"version":1,"epoch":5,"ids":[{"id":"42"},{"id":"43"},{"id":"44"}]}`)
	host.homes["dana"] = true
	bindings, err := w.startupBindings(context.Background())
	if err != nil {
		t.Fatalf("one account's home refused startup: %v", err)
	}
	if got := usernames(bindings); len(got) != 2 || got[0] != "carol" || got[1] != "erin" {
		t.Fatalf("restored %v, want carol and erin", got)
	}
	if len(*skips) != 1 || (*skips)[0] != (skipped{"dana", "home_policy"}) {
		t.Fatalf("skip events %+v", *skips)
	}
	if host.shared != 1 {
		t.Fatalf("shared host state checked %d times", host.shared)
	}
	// That one person stays refused at sign-in; the others are served.
	if r := handle(w, "authorize", "43", ""); r.Route != nil || r.Failure != Drift {
		t.Fatalf("left-out account routed: %+v", r)
	}
	if r := handle(w, "authorize", "42", ""); r.Route == nil {
		t.Fatalf("healthy account refused: %+v", r)
	}
	// Once the home verifies again, the next start restores the person.
	host.homes["dana"] = false
	if bindings, err = w.startupBindings(context.Background()); err != nil || len(bindings) != 3 {
		t.Fatalf("repaired account not restored: %v %v", err, usernames(bindings))
	}
}

func TestStartupLeavesOutWithdrawnAccountWhoseHomeDoesNotVerify(t *testing.T) {
	// erin is withdrawn: verified at startup but never activated.
	w, host, skips, _ := skipFixture(t, `{"version":1,"epoch":5,"ids":[{"id":"42"},{"id":"43"}]}`)
	host.homes["erin"] = true
	bindings, err := w.startupBindings(context.Background())
	if err != nil {
		t.Fatalf("withdrawn account's home refused startup: %v", err)
	}
	if got := usernames(bindings); len(got) != 2 || got[0] != "carol" || got[1] != "dana" {
		t.Fatalf("restored %v, want carol and dana", got)
	}
	if len(*skips) != 1 || (*skips)[0] != (skipped{"erin", "home_policy"}) {
		t.Fatalf("skip events %+v", *skips)
	}
}

func TestStartupStillRefusesSharedHostState(t *testing.T) {
	w, host, skips, guards := skipFixture(t, `{"version":1,"epoch":5,"ids":[{"id":"42"},{"id":"43"},{"id":"44"}]}`)
	host.homes["carol"] = true
	host.sharedErr = true
	if _, err := w.startupBindings(context.Background()); !errors.Is(err, ErrBrokerStartup) {
		t.Fatalf("shared host state accepted: %v", err)
	}
	if len(*skips) != 0 || len(*guards) != 1 || (*guards)[0] != "shared_host_state" {
		t.Fatalf("skips %+v guards %v", *skips, *guards)
	}
	// With every account verifying, startup does not consult the shared check.
	host.homes["carol"] = false
	host.shared = 0
	if _, err := w.startupBindings(context.Background()); err != nil || host.shared != 0 {
		t.Fatalf("healthy startup: %v, shared checks %d", err, host.shared)
	}
}

func TestStartupStillRefusesBrokerStateAndQuota(t *testing.T) {
	w, host, _, guards := skipFixture(t, `{"version":1,"epoch":5,"ids":[{"id":"42"},{"id":"43"},{"id":"44"}]}`)
	host.homes["dana"] = true
	put(t, w.Dir, "pending.json", `{}`)
	if _, err := w.startupBindings(context.Background()); !errors.Is(err, ErrBrokerStartup) {
		t.Fatalf("pending journal accepted: %v", err)
	}
	if err := os.Remove(filepath.Join(w.Dir, "pending.json")); err != nil {
		t.Fatal(err)
	}
	w.Quota = &fakeQuota{fail: true}
	if _, err := w.startupBindings(context.Background()); !errors.Is(err, ErrBrokerStartup) {
		t.Fatalf("missing quota accepted: %v", err)
	}
	if len(*guards) != 1 || (*guards)[0] != "binding_quota_missing" {
		t.Fatal(*guards)
	}
}

func TestStartupRefusesWhenNoAccountVerifiesForAHostReason(t *testing.T) {
	w, host, skips, guards := skipFixture(t, `{"version":1,"epoch":5,"ids":[{"id":"42"},{"id":"43"},{"id":"44"}]}`)
	// Every home loosened by its own person: each is left out, the broker
	// still starts for newcomers and administration.
	for _, name := range []string{"carol", "dana", "erin"} {
		host.homes[name] = true
	}
	if bindings, err := w.startupBindings(context.Background()); err != nil || len(bindings) != 0 || len(*skips) != 3 {
		t.Fatalf("own-home drift refused startup: %v %v %+v", err, usernames(bindings), *skips)
	}
	// Nobody verifying with a unit failure looks like a shared template.
	*skips = nil
	host.homes["erin"] = false
	host.units["erin"] = true
	if _, err := w.startupBindings(context.Background()); !errors.Is(err, ErrBrokerStartup) {
		t.Fatalf("every account failing was taken as each person's own: %v", err)
	}
	if len(*guards) != 1 || (*guards)[0] != "shared_host_state" {
		t.Fatalf("guards %v", *guards)
	}
	// One verifying account is enough to tell the rest are the people's own.
	host.homes["carol"] = false
	if bindings, err := w.startupBindings(context.Background()); err != nil || len(bindings) != 1 {
		t.Fatalf("%v %v", err, usernames(bindings))
	}
}
