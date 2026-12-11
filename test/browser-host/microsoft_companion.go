package main

import (
	"context"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/secrets"
)

// fakeMicrosoftCompanion stands in for Alice's secrets companion behind the
// gateway's Microsoft companion routes (BROWSER_HOST_MICROSOFT_COMPANION=1).
// Only the synthetic host can compose it; the real gateway reaches the
// companion's control socket with its peer UID check. A sign-in waits until
// /fixture/microsoft-companion?step=approve, as a person entering the code
// at Microsoft; step=uncertain reports every held connection's rotation
// uncertain, as after a host crash; the daemon's cutover probe asks holds.
type fakeMicrosoftCompanion struct {
	mu       sync.Mutex
	conns    map[string]string
	attempt  *fakeMicrosoftAttempt
	approved bool
	// uncertain are held connections whose token rotation the stand-in
	// reports uncertain (step=uncertain) until a fresh sign-in.
	uncertain map[string]bool
}

type fakeMicrosoftAttempt struct {
	session, conn, level, state, reason string
	expires                             time.Time
}

func newFakeMicrosoftCompanion() *fakeMicrosoftCompanion {
	return &fakeMicrosoftCompanion{conns: map[string]string{}, uncertain: map[string]bool{}}
}

func (f *fakeMicrosoftCompanion) holds(name string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	_, ok := f.conns[name]
	return ok
}

func (f *fakeMicrosoftCompanion) call(_ context.Context, person string, _ int, c secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
	if person != "alice" {
		return secrets.MicrosoftControlReply{}, errors.New("no companion fixture for this person")
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	a := f.attempt
	switch c.Operation {
	case "session-end", "cancel":
		if a != nil && a.session == c.Session {
			f.attempt = nil
		}
		if c.Operation == "session-end" {
			return secrets.MicrosoftControlReply{}, nil
		}
	case "signin":
		if a != nil && a.session != c.Session && (a.state == secrets.SignInWaiting || a.state == secrets.SignInCompleting) {
			return secrets.MicrosoftControlReply{}, secrets.ErrMicrosoftRefused
		}
		f.approved = false
		f.attempt = &fakeMicrosoftAttempt{session: c.Session, conn: c.Connection, level: c.Level, state: secrets.SignInWaiting, expires: time.Now().Add(15 * time.Minute)}
	case "disconnect":
		delete(f.conns, c.Connection)
	}
	if a := f.attempt; a != nil && a.state == secrets.SignInWaiting && f.approved {
		f.conns[a.conn] = a.level
		delete(f.uncertain, a.conn)
		a.state = secrets.SignInDone
		f.approved = false
	}
	reply := secrets.MicrosoftControlReply{Version: 1, Connections: []secrets.MicrosoftConnectionView{}}
	names := make([]string, 0, len(f.conns))
	for n := range f.conns {
		names = append(names, n)
	}
	sort.Strings(names)
	for _, n := range names {
		state := secrets.ConnectionReady
		if f.uncertain[n] {
			state = secrets.ConnectionSignInRequired
		}
		reply.Connections = append(reply.Connections, secrets.MicrosoftConnectionView{Name: n, Level: f.conns[n], State: state})
	}
	if a := f.attempt; a != nil {
		if a.session != c.Session {
			if a.state == secrets.SignInWaiting {
				reply.SignIn = &secrets.MicrosoftSignInView{State: secrets.SignInBusy}
			}
		} else {
			v := &secrets.MicrosoftSignInView{State: a.state, Connection: a.conn, Level: a.level, Reason: a.reason}
			if a.state == secrets.SignInWaiting {
				expires := a.expires
				v.UserCode, v.URI, v.ExpiresAt = "FIXT-CODE", "https://microsoft.com/devicelogin", &expires
			}
			reply.SignIn = v
		}
	}
	return reply, nil
}

func (f *fakeMicrosoftCompanion) fixture(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST", 405)
		return
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	switch r.URL.Query().Get("step") {
	case "approve":
		f.approved = true
	case "uncertain":
		for n := range f.conns {
			f.uncertain[n] = true
		}
	case "decline":
		if f.attempt != nil && f.attempt.state == secrets.SignInWaiting {
			f.attempt.state, f.attempt.reason = secrets.SignInFailed, "declined"
		}
	default:
		http.Error(w, "unknown step", 400)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// The Microsoft stand-in's half of a cutover: held connections are names
// in a store of their own beside its accounts, as the native entry's held
// entries are Pi entries beside the legacy ones.
func (f *orgFixture) heldStore(env integrations.Env) string { return f.store(env) + "-held" }

func (f *orgFixture) HoldEntries(_ context.Context, env integrations.Env, name string, probe func(string) error) error {
	accounts, err := f.Accounts(env)
	if err != nil {
		return err
	}
	held, _ := f.HeldAccounts(env)
	if !slices.Contains(accounts, name) && !slices.Contains(held, name) {
		return integrations.AccountMissing
	}
	if err := probe("files"); err != nil {
		return err
	}
	if err := os.MkdirAll(f.heldStore(env), 0o700); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(f.heldStore(env), name), nil, 0o600)
}

func (f *orgFixture) UnholdEntries(_ context.Context, env integrations.Env, name string) (bool, error) {
	err := os.Remove(filepath.Join(f.heldStore(env), name))
	if errors.Is(err, os.ErrNotExist) {
		return false, nil
	}
	return err == nil, err
}

func (f *orgFixture) HeldAccounts(env integrations.Env) ([]string, error) {
	entries, err := os.ReadDir(f.heldStore(env))
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	var out []string
	for _, e := range entries {
		out = append(out, e.Name())
	}
	return out, err
}

// msCompanionCaller is the gateway's fixture caller, nil without one so
// the gateway keeps its production caller.
func msCompanionCaller(f *fakeMicrosoftCompanion) func(context.Context, string, int, secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error) {
	if f == nil {
		return nil
	}
	return f.call
}

// fixtureCompanionName is Alice's stand-in Microsoft connection in the
// fixture application's own organisation.
const fixtureCompanionName = "person@work.example.test~e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903"

// seedNamedMicrosoft connects that connection at the Täysi level, with a
// synced OneDrive folder the cutover keeps.
func seedNamedMicrosoft(home string) error {
	store := filepath.Join(home, ".config/fixture-integrations/microsoft")
	for _, dir := range []string{store, store + "-level"} {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return err
		}
	}
	if err := os.WriteFile(filepath.Join(store, fixtureCompanionName), []byte("me"), 0o600); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(store+"-level", fixtureCompanionName), []byte(integrations.LevelFull), 0o600)
}
