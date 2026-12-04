package main

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"
)

// snapshotHold holds one page's snapshot read open in the middle of its
// construction, after the read has begun observing and before it takes its
// journal cursor, so a browser case can land a write inside that window as
// a slow host does by itself. It lets go on release, or after a bound kept
// under the daemon's five-second response deadline so a forgotten hold
// cannot wedge the case.
type snapshotHold struct {
	mu      sync.Mutex
	armed   bool
	held    bool
	release chan struct{}
}

const snapshotHoldLimit = 4 * time.Second

// gate runs inside a snapshot read; only the first read after arm waits.
func (h *snapshotHold) gate() {
	h.mu.Lock()
	if !h.armed {
		h.mu.Unlock()
		return
	}
	h.armed, h.held = false, true
	release := h.release
	h.mu.Unlock()
	timer := time.NewTimer(snapshotHoldLimit)
	defer timer.Stop()
	select {
	case <-release:
	case <-timer.C:
	}
	h.mu.Lock()
	h.held = false
	h.mu.Unlock()
}

func (h *snapshotHold) arm() {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.armed = true
	h.release = make(chan struct{})
}

func (h *snapshotHold) let() {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.armed = false
	if h.release != nil {
		close(h.release)
		h.release = nil
	}
}

// serve answers /fixture/snapshot-hold: ?action=arm holds the next snapshot
// read and asks every page to read one (notice), ?action=release lets it
// finish, and without an action it says whether a read is being held.
func (h *snapshotHold) serve(w http.ResponseWriter, r *http.Request, install func(func()), notice func()) {
	switch r.URL.Query().Get("action") {
	case "arm":
		h.arm()
		install(h.gate)
		notice()
		w.WriteHeader(204)
	case "release":
		h.let()
		w.WriteHeader(204)
	case "":
		h.mu.Lock()
		held := h.held
		h.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]bool{"held": held})
	default:
		http.Error(w, "invalid fixture", 400)
	}
}
