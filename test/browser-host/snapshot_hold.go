package main

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"
)

// snapshotHold pauses one read after it has begun observing and before it
// takes its journal cursor. Release proves the read was still held when the
// test finished its writes; expiry only prevents an abandoned test wedging it.
type snapshotHold struct {
	mu       sync.Mutex
	state    string
	limit    time.Duration
	deadline time.Time
	done     chan struct{}
}

const (
	snapshotHoldLimit = 4 * time.Second
	// The multi-write case owns the release, rather than racing the normal
	// five-second synthetic daemon deadline. Keep its watchdog below the
	// browser's read deadline and extend only the armed fixture read.
	snapshotMultiWriteHoldLimit = 12 * time.Second
)

// gate runs inside a snapshot read; only the first read after arm waits.
func (h *snapshotHold) gate() {
	h.mu.Lock()
	if h.state != "armed" {
		h.mu.Unlock()
		return
	}
	h.state = "held"
	h.deadline = time.Now().Add(h.limit)
	done := h.done
	timer := time.NewTimer(time.Until(h.deadline))
	h.mu.Unlock()
	defer timer.Stop()
	select {
	case <-done:
	case <-timer.C:
		h.mu.Lock()
		if h.done == done {
			h.expire()
		}
		h.mu.Unlock()
	}
}

// expire also runs at release, so a delayed timer cannot make a late release
// look like a proof that the writes took place in the intended read window.
func (h *snapshotHold) expire() {
	if h.state == "held" && !time.Now().Before(h.deadline) {
		h.state = "expired"
		close(h.done)
	}
}

func (h *snapshotHold) extendWriteDeadline(w http.ResponseWriter) {
	h.mu.Lock()
	long := h.state == "armed" && h.limit == snapshotMultiWriteHoldLimit
	h.mu.Unlock()
	if long {
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(snapshotMultiWriteHoldLimit + 5*time.Second))
	}
}

// serve answers /fixture/snapshot-hold: notice asks the page to read normally,
// arm holds the next read, release lets it finish, and GET reports its state.
func (h *snapshotHold) serve(w http.ResponseWriter, r *http.Request, install func(func()), notice func()) {
	switch r.URL.Query().Get("action") {
	case "notice":
		notice()
		w.WriteHeader(http.StatusNoContent)
	case "arm":
		limit := snapshotHoldLimit
		if r.URL.Query().Get("mode") == "multi-write" {
			limit = snapshotMultiWriteHoldLimit
		}
		h.mu.Lock()
		h.expire()
		if h.state == "held" || h.state == "armed" {
			h.mu.Unlock()
			http.Error(w, "snapshot hold already active", http.StatusConflict)
			return
		}
		h.state, h.limit, h.done = "armed", limit, make(chan struct{})
		h.mu.Unlock()
		install(h.gate)
		notice()
		w.WriteHeader(http.StatusNoContent)
	case "release":
		h.mu.Lock()
		h.expire()
		state := h.state
		if state == "held" {
			h.state = "released"
			close(h.done)
		}
		h.mu.Unlock()
		if state != "held" {
			http.Error(w, "cannot release snapshot hold: "+state, http.StatusConflict)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	case "":
		h.mu.Lock()
		h.expire()
		state := h.state
		h.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"held": state == "held", "state": state})
	default:
		http.Error(w, "invalid fixture", http.StatusBadRequest)
	}
}
