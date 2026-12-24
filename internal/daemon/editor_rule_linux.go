//go:build linux

package daemon

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

type editorRuleError string

func (e editorRuleError) Error() string { return string(e) }

func editorRule(facts siterules.Snapshot, err error) string {
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return ""
	}
	_, enabled, _, known := siterules.ToolRules(facts, err)
	if !known {
		return "site_rules_unavailable"
	}
	if !enabled {
		return "editor_site_off"
	}
	return ""
}

func (h *editorHost) editorRule() string {
	if h.rules == nil {
		return ""
	}
	return editorRule(h.rules())
}

func writeEditorRule(w http.ResponseWriter, code string) {
	if code == "site_rules_unavailable" {
		snapshotError(w, http.StatusServiceUnavailable, code)
		return
	}
	writeSnapshotProblem(w, http.StatusForbidden, siterules.CapabilityOff, "The administrator has turned off workspace VS Code; saved files and extensions are kept, and you can choose CodeMirror 6 in editor settings.", nil)
}

func (h *editorHost) editorRelayContext(parent context.Context) (context.Context, context.CancelFunc) {
	if h.rules == nil {
		return parent, func() {}
	}
	h.ruleMu.Lock()
	defer h.ruleMu.Unlock()
	ctx, cancel := context.WithCancel(parent)
	if h.editorRule() != "" {
		cancel()
		return ctx, cancel
	}
	if h.relayEpoch == nil {
		h.relayEpoch, h.endRelayEpoch = context.WithCancel(h.ctx)
	}
	detach := context.AfterFunc(h.relayEpoch, cancel)
	return ctx, func() { detach(); cancel() }
}

func (h *editorHost) watchPolicy() {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-h.ctx.Done():
			return
		case <-ticker.C:
			h.ruleMu.Lock()
			paused := h.editorRule() != ""
			if paused && h.endRelayEpoch != nil {
				h.endRelayEpoch()
				h.relayEpoch, h.endRelayEpoch = nil, nil
			}
			h.ruleMu.Unlock()
			if paused {
				if err := h.stopEditor(h.ctx, true); err != nil && !errors.Is(err, errEditorBusy) && h.ctx.Err() == nil {
					h.log.Warn("editor_rule", "outcome", "failed", "reason", "stop_not_confirmed")
				}
			}
		}
	}
}
