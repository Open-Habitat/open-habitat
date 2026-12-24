//go:build linux

package gateway

import (
	"context"
	"net/http"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func (a *Auth) editorRule() string {
	p, ok := a.broker.(siteRuleSnapshots)
	if !ok {
		return ""
	}
	_, enabled, _, known := siterules.ToolRules(p.ReadSiteRulesSnapshot())
	if !known {
		return "site_rules_unavailable"
	}
	if !enabled {
		return "editor_site_off"
	}
	return ""
}

func (a *Auth) forgetEditorSessions() {
	a.mu.Lock()
	defer a.mu.Unlock()
	clear(a.editorGrants)
	clear(a.editors)
}

func (a *Auth) checkEditorRule(w http.ResponseWriter) bool {
	code := a.editorRule()
	if code == "" {
		return true
	}
	a.refuseEditorRule(w, code)
	return false
}

func (a *Auth) refuseEditorRule(w http.ResponseWriter, code string) {
	a.forgetEditorSessions()
	if code == "site_rules_unavailable" {
		safe(w, http.StatusServiceUnavailable, code)
		return
	}
	safe(w, http.StatusForbidden, siterules.CapabilityOff)
}

// A gateway relay can outlive the daemon that accepted it (and can still
// face a predecessor daemon during upgrade). Check without holding auth.mu.
func (a *Auth) editorRuleContext(parent context.Context) (context.Context, context.CancelFunc) {
	ctx, cancel := context.WithCancel(parent)
	go func() {
		ticker := time.NewTicker(time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if a.editorRule() != "" {
					a.forgetEditorSessions()
					cancel()
					return
				}
			}
		}
	}()
	return ctx, cancel
}
