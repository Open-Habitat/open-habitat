//go:build linux

package daemon

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

var (
	errBrowserOff         = errors.New("server_browser is off")
	errBrowserRules       = errors.New("browser site rules unavailable")
	errBrowserModeChanged = errors.New("browser mode changed")
	errNoSaveUnavailable  = errors.New("no disposable browser runtime")
)

func (h *browserHost) allowedMode() (siterules.BrowserMode, error) {
	if h.policy == nil {
		return siterules.BrowserFull, nil
	}
	mode, ok := h.policy()
	if !ok {
		return siterules.BrowserOff, errBrowserRules
	}
	if mode == siterules.BrowserOff {
		return mode, errBrowserOff
	}
	return mode, nil
}

func browserRuleCode(err error) string {
	switch err {
	case errBrowserOff:
		return "browser_site_off"
	case errBrowserRules:
		return "site_rules_unavailable"
	case errBrowserModeChanged:
		return "browser_mode_changed"
	case errNoSaveUnavailable:
		return "browser_nosave_unavailable"
	default:
		return ""
	}
}

func writeBrowserRuleCode(w http.ResponseWriter, code string) {
	switch code {
	case "browser_site_off":
		writeSnapshotProblem(w, 403, siterules.CapabilityOff, "The administrator has turned off the server browser; saved sign-ins are kept, and you can browse on your own device.", nil)
	case "browser_mode_changed":
		writeSnapshotProblem(w, 409, code, "The server browser rule changed. Wait for the previous session to close before starting another.", nil)
	case "browser_nosave_unavailable":
		writeSnapshotProblem(w, 503, code, "The server cannot start a disposable browser session without a running user service manager.", nil)
	default:
		writeSnapshotProblem(w, 503, code, "The server browser rule could not be read. Try again or ask the administrator to check the site rules.", nil)
	}
}

func writeBrowserRuleProblem(w http.ResponseWriter, err error) bool {
	code := browserRuleCode(err)
	if code == "" {
		return false
	}
	writeBrowserRuleCode(w, code)
	return true
}

func (h *browserHost) allowHostRequest(w http.ResponseWriter, r *http.Request) bool {
	mode, err := h.allowedMode()
	if writeBrowserRuleProblem(w, err) {
		return false
	}
	dir := h.dirFor(mode)
	if h.policy != nil && h.dirFor(siterules.BrowserFull) == h.dirFor(siterules.BrowserNoSave) && !browserGone(dir) {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		st, err := browserStatusAt(ctx, dir)
		if err != nil || st.NoSave != (mode == siterules.BrowserNoSave) {
			writeBrowserRuleProblem(w, errBrowserModeChanged)
			return false
		}
	}
	return true
}

// A current host also watches policy so it can stop after daemon shutdown.
// This covers a still-running host inherited from an older release.
func (h *browserHost) watchPolicy() {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-h.ctx.Done():
			return
		case <-ticker.C:
			h.reconcilePolicy()
		}
	}
}

func (h *browserHost) reconcilePolicy() {
	mode, ruleErr := h.allowedMode()
	if mode == siterules.BrowserFull || !h.mu.TryLock() {
		return
	}
	defer h.mu.Unlock()
	dir := h.dirFor(siterules.BrowserFull)
	if browserGone(dir) {
		return
	}
	if mode == siterules.BrowserNoSave && dir == h.dirFor(mode) {
		ctx, cancel := context.WithTimeout(h.ctx, 2*time.Second)
		defer cancel()
		st, err := browserStatusAt(ctx, dir)
		if err != nil || st.NoSave {
			return
		}
	}
	if current, err := h.allowedMode(); current == mode && err == ruleErr {
		if err := h.stopAt(h.ctx, dir); err != nil {
			h.log.Warn("browser_rule", "outcome", "failed", "reason", "stop_not_confirmed")
		}
	}
}
