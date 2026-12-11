package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"sync"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// fakeEgressCompanion stands in for Alice's secrets companion behind the
// gateway's protected web search key routes (BROWSER_HOST_EGRESS_COMPANION=1).
// It keeps whether a key is held and how many keys arrived, never the key.
// /fixture/web-search-protected reports both; ?step=unavailable makes a
// held key report its proxy down, and ?step=down makes every call fail.
type fakeEgressCompanion struct {
	mu          sync.Mutex
	held        bool
	writes      int
	unavailable bool
	down        bool
}

func (f *fakeEgressCompanion) call(_ context.Context, person string, _ int, route, op, key string) (secrets.EgressState, error) {
	if person != "alice" || route != "brave-search" {
		return "", errors.New("no companion fixture for this person")
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.down {
		return "", errors.New("companion down")
	}
	switch op {
	case "key":
		if key == "" {
			return "", errors.New("no key")
		}
		f.held = true
		f.writes++
	case "disconnect":
		f.held = false
	}
	switch {
	case !f.held:
		return secrets.EgressAbsent, nil
	case f.unavailable:
		return secrets.EgressUnavailable, nil
	}
	return secrets.EgressReady, nil
}

func (f *fakeEgressCompanion) fixture(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	switch r.URL.Query().Get("step") {
	case "unavailable":
		f.unavailable = true
	case "down":
		f.down = true
	case "up":
		f.down = false
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"held": f.held, "writes": f.writes})
}

// egressCaller is the gateway's fixture caller, nil without one so the
// gateway keeps its production caller.
func egressCaller(f *fakeEgressCompanion) func(context.Context, string, int, string, string, string) (secrets.EgressState, error) {
	if f == nil {
		return nil
	}
	return f.call
}
