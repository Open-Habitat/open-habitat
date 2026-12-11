//go:build linux

package provision

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCompanionUseRequestNamesOnlyAPerson(t *testing.T) {
	ok, _ := json.Marshal(map[string]any{"version": 1, "operation": OpCompanionUse, "provider": "github", "id": "42"})
	if r, err := ParseRequest(ok); err != nil || r.Operation != OpCompanionUse {
		t.Fatal("refused", err)
	}
	for name, raw := range map[string]map[string]any{
		"site-wide":    {"version": 1, "operation": OpCompanionUse, "provider": "github", "id": "0"},
		"a candidate":  {"version": 1, "operation": OpCompanionUse, "provider": "github", "id": "42", "candidate": "carol"},
		"a limit":      {"version": 1, "operation": OpCompanionUse, "provider": "github", "id": "42", "limit_bytes": 1 << 30},
		"wrong source": {"version": 1, "operation": OpCompanionUse, "provider": "local", "id": "42"},
	} {
		b, _ := json.Marshal(raw)
		if _, err := ParseRequest(b); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}

// The use socket starts only for an admitted person whose companion is
// recorded, outside the ledger lock, and the reply is a fresh authorization.
func TestCompanionUseStartsOnlyForTheAuthorizedPerson(t *testing.T) {
	w, h := writerFixture(t)
	if r := handle(w, "ensure", "42", "carol"); r.Route == nil {
		t.Fatal(r)
	}
	c := &companionFake{fakeHost: h, next: 900}
	w.Executor = c
	// Without a recorded companion nothing starts.
	if r := handle(w, OpCompanionUse, "42", ""); r.Failure != StateUnavailable || len(c.useStarted) != 0 {
		t.Fatalf("started without a companion: %+v %v", r, c.useStarted)
	}
	w.provideCompanions(context.Background(), "")
	r := handle(w, OpCompanionUse, "42", "")
	if r.Route == nil || r.Route.Username != "carol" || len(c.useStarted) != 1 || c.useStarted[0].companionUID != 901 || c.useStarted[0].username != "carol" {
		t.Fatalf("reply %+v started %+v", r, c.useStarted)
	}
	// An unknown person, and a person whose binding no longer verifies,
	// start nothing.
	if r := handle(w, OpCompanionUse, "77", ""); r.Route != nil || len(c.useStarted) != 1 {
		t.Fatalf("unknown person: %+v", r)
	}
	h.verifyErr = true
	if r := handle(w, OpCompanionUse, "42", ""); r.Failure != Drift || len(c.useStarted) != 1 {
		t.Fatalf("drifted person: %+v", r)
	}
	h.verifyErr = false
	var guards []string
	w.GuardEvent = func(s string) { guards = append(guards, s) }
	c.useErr = true
	if r := handle(w, OpCompanionUse, "42", ""); r.Failure != StateUnavailable || len(guards) != 1 || guards[0] != "companion_use_unavailable" {
		t.Fatalf("failed start: %+v %v", r, guards)
	}
}

// After a restart the broker starts the use socket of a companion that
// holds a connection, and only of such a one.
func TestStartCompanionsRestartsTheUseSocketOfAHolder(t *testing.T) {
	w, h := writerFixture(t)
	if r := handle(w, "ensure", "42", "carol"); r.Route == nil {
		t.Fatal(r)
	}
	c := &companionFake{fakeHost: h, next: 900}
	w.Executor = c
	w.startCompanions(context.Background(), "")
	if len(c.started) != 1 || len(c.useStarted) != 0 {
		t.Fatalf("started %v use %v", c.started, c.useStarted)
	}
	c.holds = true
	w.startCompanions(context.Background(), "")
	if len(c.useStarted) != 1 {
		t.Fatalf("use %v", c.useStarted)
	}
}

// A companion holding a static key has its service started at once, after
// its use socket, so the service receives every socket; one holding no key
// is left to socket activation.
func TestStartCompanionsRunsAKeyHolder(t *testing.T) {
	w, h := writerFixture(t)
	if r := handle(w, "ensure", "42", "carol"); r.Route == nil {
		t.Fatal(r)
	}
	c := &companionFake{fakeHost: h, next: 900}
	w.Executor = c
	w.startCompanions(context.Background(), "")
	if len(c.order) != 0 {
		t.Fatalf("started without a key: %v", c.order)
	}
	c.holdsKey = true
	w.startCompanions(context.Background(), "")
	if strings.Join(c.order, "|") != "service:carol" {
		t.Fatalf("key holder: %v", c.order)
	}
	c.order, c.holds = nil, true
	w.startCompanions(context.Background(), "")
	if strings.Join(c.order, "|") != "use:carol|service:carol" {
		t.Fatalf("both: %v", c.order)
	}
	// A failed use socket starts no service.
	c.order, c.useErr = nil, true
	w.startCompanions(context.Background(), "")
	if len(c.order) != 0 {
		t.Fatalf("after a failed use socket: %v", c.order)
	}
}

// The service starts only with its control socket active and a key held,
// and must end up active.
func TestStartServiceSequence(t *testing.T) {
	i := ExecutorIdentity{provider: "github", id: "42", username: "carol", uid: 2100, companionUID: 901}
	held := true
	saved := keyCheck
	keyCheck = func(ExecutorIdentity) bool { return held }
	t.Cleanup(func() { keyCheck = saved })
	e := NewLinuxHostExecutor(1001, 1002)
	for name, c := range map[string]struct {
		socket, service string
		held, ok        bool
		want            string
	}{
		"started":         {"active", "active", true, true, "start open-habitat-secrets@carol.service"},
		"no key":          {"active", "active", false, false, ""},
		"socket inactive": {"inactive", "active", true, false, ""},
		"service not up":  {"active", "failed", true, false, "start open-habitat-secrets@carol.service"},
	} {
		var ran []string
		held = c.held
		e.run = func(_ context.Context, path string, args ...string) ([]byte, error) {
			if path != systemctl {
				t.Fatalf("ran %s %v", path, args)
			}
			switch {
			case args[0] == "show" && args[1] == "open-habitat-secrets@carol.socket":
				return []byte("ActiveState=" + c.socket + "\n"), nil
			case args[0] == "show" && args[1] == "open-habitat-secrets@carol.service":
				return []byte("ActiveState=" + c.service + "\n"), nil
			}
			ran = append(ran, strings.Join(args, " "))
			return nil, nil
		}
		err := e.startService(context.Background(), i)
		if (err == nil) != c.ok || strings.Join(ran, "|") != c.want {
			t.Errorf("%s: %v ran %q", name, err, ran)
		}
	}
}

// Only a private regular key file of the companion's, in its own egress
// directory below a root-only parent, counts as a held key.
func TestCompanionHoldsKeyReadsOnlyTheCompanionsFile(t *testing.T) {
	own := uint32(os.Getuid())
	base := t.TempDir()
	if err := os.Chmod(base, 0755); err != nil {
		t.Fatal(err)
	}
	store := filepath.Join(base, "carol", "egress")
	if err := os.MkdirAll(store, 0700); err != nil {
		t.Fatal(err)
	}
	key := filepath.Join(store, "key")
	holds := func() bool { return companionHoldsKey(base, own, "carol", own) }
	if holds() {
		t.Fatal("an empty store holds a key")
	}
	os.WriteFile(filepath.Join(store, "key.next"), []byte("k"), 0600)
	elsewhere := filepath.Join(t.TempDir(), "key")
	os.WriteFile(elsewhere, []byte("k"), 0600)
	os.Symlink(elsewhere, key)
	if holds() {
		t.Fatal("a staged key or a link counts")
	}
	os.Remove(key)
	os.Mkdir(key, 0700)
	if holds() {
		t.Fatal("a directory counts")
	}
	os.Remove(key)
	if err := os.WriteFile(key, []byte("k"), 0600); err != nil {
		t.Fatal(err)
	}
	os.Chmod(key, 0640)
	if holds() {
		t.Fatal("a group-readable key counts")
	}
	os.Chmod(key, 0600)
	if !holds() {
		t.Fatal("the companion's key does not count")
	}
	if companionHoldsKey(base, own, "carol", own+1) || companionHoldsKey(base, own+1, "carol", own) || companionHoldsKey(base, own, "dave", own) {
		t.Fatal("a foreign owner, parent or person counts")
	}
	os.Chmod(base, 0775)
	if holds() {
		t.Fatal("a group-writable parent is trusted")
	}
}

// The systemd sequence: a running companion is stopped before the use
// socket starts (a running service would never receive it), an active use
// socket is left alone, and nothing starts without the template or without
// a held connection.
func TestStartUseSequence(t *testing.T) {
	i := ExecutorIdentity{provider: "github", id: "42", username: "carol", uid: 2100, companionUID: 901}
	type state struct{ load, active string }
	run := func(s *state, ran *[]string) func(context.Context, string, ...string) ([]byte, error) {
		return func(_ context.Context, path string, args ...string) ([]byte, error) {
			if path != systemctl {
				t.Fatalf("ran %s %v", path, args)
			}
			switch {
			case args[0] == "show" && args[1] == "open-habitat-secrets-use@carol.socket" && args[2] == "--property=LoadState":
				return []byte("LoadState=" + s.load + "\n"), nil
			case args[0] == "show" && args[1] == "open-habitat-secrets-use@carol.socket" && args[2] == "--property=ActiveState":
				return []byte("ActiveState=" + s.active + "\n"), nil
			case args[0] == "start" && args[1] == "open-habitat-secrets-use@carol.socket":
				s.active = "active"
			}
			*ran = append(*ran, strings.Join(args, " "))
			return nil, nil
		}
	}
	holds := true
	saved := holdsCheck
	holdsCheck = func(ExecutorIdentity) bool { return holds }
	t.Cleanup(func() { holdsCheck = saved })
	controls := 0
	control := func(context.Context, ExecutorIdentity) error { controls++; return nil }
	e := NewLinuxHostExecutor(1001, 1002)

	var ran []string
	s := &state{"loaded", "inactive"}
	e.run = run(s, &ran)
	if err := e.startUse(context.Background(), i, control); err != nil {
		t.Fatal(err)
	}
	want := []string{"stop open-habitat-secrets@carol.service", "reset-failed open-habitat-secrets-use@carol.socket", "start open-habitat-secrets-use@carol.socket"}
	if strings.Join(ran, "|") != strings.Join(want, "|") || controls != 1 {
		t.Fatalf("ran %q controls %d", ran, controls)
	}
	ran = nil
	if err := e.startUse(context.Background(), i, control); err != nil || len(ran) != 0 {
		t.Fatalf("an active socket was restarted: %v %q", err, ran)
	}
	for name, c := range map[string]struct {
		s     state
		holds bool
	}{
		"no template":       {state{"not-found", "inactive"}, true},
		"nothing held":      {state{"loaded", "inactive"}, false},
		"socket in transit": {state{"loaded", "deactivating"}, true},
	} {
		ran = nil
		holds = c.holds
		st := c.s
		e.run = run(&st, &ran)
		if err := e.startUse(context.Background(), i, control); err == nil || len(ran) != 0 {
			t.Errorf("%s: %v ran %q", name, err, ran)
		}
	}
}

// Only a connection directory of the companion's, below a parent only root
// can write, counts as held; staging, links, files and foreign owners do
// not, and nothing is followed.
func TestCompanionHoldsReadsOnlyTheCompanionsNames(t *testing.T) {
	own := uint32(os.Getuid())
	base := t.TempDir()
	if err := os.Chmod(base, 0755); err != nil {
		t.Fatal(err)
	}
	store := filepath.Join(base, "carol", "microsoft")
	if err := os.MkdirAll(store, 0700); err != nil {
		t.Fatal(err)
	}
	holds := func() bool { return companionHolds(base, own, "carol", own) }
	if holds() {
		t.Fatal("an empty store holds")
	}
	for _, n := range []string{".pending-ab", ".removing-cd", "nottilde"} {
		os.Mkdir(filepath.Join(store, n), 0700)
	}
	os.WriteFile(filepath.Join(store, "file~x"), nil, 0600)
	elsewhere := t.TempDir()
	os.Symlink(elsewhere, filepath.Join(store, "a@b.test~link"))
	if holds() {
		t.Fatal("staging, a file or a link counts as a connection")
	}
	conn := filepath.Join(store, "a@b.test~00000000-0000-4000-8000-000000000001")
	if err := os.Mkdir(conn, 0700); err != nil {
		t.Fatal(err)
	}
	if !holds() {
		t.Fatal("a connection does not count")
	}
	if companionHolds(base, own, "carol", own+1) || companionHolds(base, own+1, "carol", own) || companionHolds(base, own, "dave", own) {
		t.Fatal("a foreign owner, parent or person counts")
	}
	os.Chmod(base, 0775)
	if holds() {
		t.Fatal("a group-writable parent is trusted")
	}
	os.Chmod(base, 0755)
	// A linked person directory is not followed.
	os.Rename(filepath.Join(base, "carol"), filepath.Join(base, "real"))
	os.Symlink("real", filepath.Join(base, "carol"))
	if holds() {
		t.Fatal("followed a link")
	}
}

// TestCompanionHoldsAsRoot reads a companion's store as the broker does,
// as root, with the store owned by a distinct companion UID
// (scripts/test-secrets-companion-uids.sh): a directory the person made
// with the same names is not the companion's.
func TestCompanionHoldsAsRoot(t *testing.T) {
	if os.Getenv("PROVISION_UID_CONTAINER") != "1" {
		t.Skip("requires the disposable root container")
	}
	base, err := os.MkdirTemp("/var/lib", "oh-secrets-holds-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(base)
	os.Chmod(base, 0755)
	const companion, person = 21101, 21001
	store := filepath.Join(base, "alice", "microsoft")
	os.MkdirAll(filepath.Join(store, "a@example.test~00000000-0000-4000-8000-000000000001"), 0700)
	for _, p := range []string{filepath.Join(base, "alice"), store, filepath.Join(store, "a@example.test~00000000-0000-4000-8000-000000000001")} {
		os.Chown(p, person, person)
	}
	if companionHolds(base, 0, "alice", companion) {
		t.Fatal("the person's own directories count as the companion's")
	}
	for _, p := range []string{filepath.Join(base, "alice"), store, filepath.Join(store, "a@example.test~00000000-0000-4000-8000-000000000001")} {
		os.Chown(p, companion, companion)
	}
	if !companionHolds(base, 0, "alice", companion) {
		t.Fatal("the companion's connection does not count")
	}
	// A static key the person placed is not the companion's either.
	egress := filepath.Join(base, "alice", "egress")
	os.Mkdir(egress, 0700)
	os.WriteFile(filepath.Join(egress, "key"), []byte("k"), 0600)
	os.Chown(egress, person, person)
	os.Chown(filepath.Join(egress, "key"), person, person)
	if companionHoldsKey(base, 0, "alice", companion) {
		t.Fatal("the person's key counts as the companion's")
	}
	os.Chown(egress, companion, companion)
	os.Chown(filepath.Join(egress, "key"), companion, companion)
	if !companionHoldsKey(base, 0, "alice", companion) {
		t.Fatal("the companion's key does not count")
	}
}
