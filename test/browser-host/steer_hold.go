package main

import (
	"encoding/json"
	"net/http"
	"regexp"
	"sync"
	"time"
)

// steerHold delays one browser steer response after the real gateway and
// daemon have handled the request. The browser's single request, response and
// Stop keepalive keep their ordinary transport; only the reply waits, so a
// closing tab is not racing a test-side fetch. Cancellation and the deadline
// release an abandoned hold.
type steerHold struct {
	mu    sync.Mutex
	state string
	limit time.Duration
	cycle *steerCycle
}

type steerCycle struct {
	done    chan struct{}
	outcome string
}

const steerHoldLimit = 20 * time.Second

var steerHoldPath = regexp.MustCompile(`^/api/v1/conversations/[0-9a-fA-F-]{36}/steer$`)

// hold runs next with the response captured, then waits for release,
// cancellation or expiry before forwarding what the gateway wrote.
func (h *steerHold) hold(w http.ResponseWriter, r *http.Request, next http.Handler) {
	if r.Method != http.MethodPost || !steerHoldPath.MatchString(r.URL.Path) {
		next.ServeHTTP(w, r)
		return
	}
	h.mu.Lock()
	if h.state != "armed" {
		h.mu.Unlock()
		next.ServeHTTP(w, r)
		return
	}
	cycle := h.cycle
	deadline := time.Now().Add(h.limit)
	h.state = "held"
	h.mu.Unlock()

	captured := &capturedResponse{header: make(http.Header)}
	next.ServeHTTP(captured, r)

	remaining := time.Until(deadline)
	if remaining < 0 {
		remaining = 0
	}
	timer := time.NewTimer(remaining)
	select {
	case <-cycle.done:
	case <-r.Context().Done():
		h.finish(cycle, "cancelled")
	case <-timer.C:
		h.finish(cycle, "expired")
	}
	timer.Stop()

	h.mu.Lock()
	outcome := cycle.outcome
	h.mu.Unlock()
	if outcome != "released" {
		return
	}
	for name, values := range captured.header {
		for _, value := range values {
			w.Header().Add(name, value)
		}
	}
	status := captured.status
	if status == 0 {
		status = http.StatusOK
	}
	w.WriteHeader(status)
	_, _ = w.Write(captured.body)
}

func (h *steerHold) finish(cycle *steerCycle, outcome string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.state != "held" || h.cycle != cycle {
		return
	}
	h.state = outcome
	cycle.outcome = outcome
	close(cycle.done)
}

// serve answers /fixture/steer-hold: arm holds the next steer reply, release
// lets the held reply finish, and GET reports the state.
func (h *steerHold) serve(w http.ResponseWriter, r *http.Request) {
	switch r.URL.Query().Get("action") {
	case "arm":
		h.mu.Lock()
		if h.state == "armed" || h.state == "held" {
			h.mu.Unlock()
			http.Error(w, "steer hold already active", http.StatusConflict)
			return
		}
		h.state = "armed"
		h.limit = steerHoldLimit
		h.cycle = &steerCycle{done: make(chan struct{})}
		h.mu.Unlock()
		w.WriteHeader(http.StatusNoContent)
	case "release":
		h.mu.Lock()
		state := h.state
		if state == "held" && h.cycle != nil {
			h.state = "released"
			h.cycle.outcome = "released"
			close(h.cycle.done)
			state = "released"
		}
		h.mu.Unlock()
		switch state {
		case "released", "cancelled", "expired":
			w.WriteHeader(http.StatusNoContent)
		default:
			http.Error(w, "cannot release steer hold: "+state, http.StatusConflict)
		}
	case "":
		h.mu.Lock()
		state := h.state
		h.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"held": state == "held", "state": state})
	default:
		http.Error(w, "invalid fixture", http.StatusBadRequest)
	}
}

type capturedResponse struct {
	header http.Header
	status int
	body   []byte
}

func (c *capturedResponse) Header() http.Header { return c.header }

func (c *capturedResponse) WriteHeader(status int) {
	if c.status == 0 {
		c.status = status
	}
}

func (c *capturedResponse) Write(p []byte) (int, error) {
	if c.status == 0 {
		c.status = http.StatusOK
	}
	c.body = append(c.body, p...)
	return len(p), nil
}
