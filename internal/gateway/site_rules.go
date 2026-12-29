package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const adminSiteRulesPath = "/api/v1/server/site-rules"
const adminSiteRulesPreview = adminSiteRulesPath + "/preview"

type SiteRulePolicy interface {
	ReadSiteRules(context.Context) (siterules.AdminState, error)
	EditSiteRule(context.Context, siterules.Edit, string) (siterules.AdminState, error)
}

type siteRuleRow struct {
	siterules.AdminFact
	Locked      bool             `json:"locked"`
	Available   bool             `json:"available"`
	Allowed     siterules.Bounds `json:"allowed"`
	Enforcement string           `json:"enforcement"`
}

func (a *Auth) ruleAvailable(id siterules.ID) bool {
	switch id {
	case siterules.EditorExtensions, siterules.Editor:
		return a.cfg.EditorOrigin != ""
	case siterules.PublicLinks:
		return a.cfg.ViewOrigin != ""
	case siterules.SharedConversations:
		return a.multiplayer
	default:
		return true
	}
}

func (a *Auth) writeSiteRules(w http.ResponseWriter, state siterules.AdminState) {
	if !state.Valid() {
		safe(w, 503, "site_rules_unavailable")
		return
	}
	rows := make([]siteRuleRow, 0, len(state.Rows))
	for _, fact := range state.Rows {
		rows = append(rows, siteRuleRow{fact, fact.Source == siterules.Declared, a.ruleAvailable(fact.ID), siterules.Allowed(fact.ID), "habitat_only"})
	}
	writeJSON(w, map[string]any{"schema_version": 1, "revision": strconv.FormatUint(state.Revision, 10), "rows": rows})
}

func readSiteRuleEdit(r *http.Request, requireValue, allowValue bool) (siterules.Edit, bool) {
	var e siterules.Edit
	data, err := io.ReadAll(io.LimitReader(r.Body, 1025))
	if err != nil || len(data) > 1024 {
		return e, false
	}
	m, err := siterules.DecodeWithOptional(data, "value", "revision", "for", "id")
	if err != nil || requireValue && m["value"] == nil || !allowValue && m["value"] != nil {
		return e, false
	}
	var token string
	if json.Unmarshal(m["revision"], &token) != nil || json.Unmarshal(m["for"], &e.For) != nil || json.Unmarshal(m["id"], &e.ID) != nil {
		return e, false
	}
	e.Revision, err = strconv.ParseUint(token, 10, 64)
	if err != nil || e.Revision == 0 || strconv.FormatUint(e.Revision, 10) != token {
		return e, false
	}
	e.Value = m["value"]
	_, err = e.EffectiveValue()
	return e, err == nil
}

func siteRuleError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, siterules.ErrConflict):
		safe(w, 409, "site_rule_conflict")
	case errors.Is(err, siterules.ErrDeclared):
		safe(w, 409, "rule_declared_in_site")
	case errors.Is(err, siterules.ErrApplyRequired):
		safe(w, 409, "site_rules_apply_required")
	default:
		safe(w, 503, "site_rules_unavailable")
	}
}

func (a *Auth) siteRuleStillAdmin(w http.ResponseWriter, r *http.Request, s session, write bool) bool {
	a.mu.Lock()
	live, ok := a.authenticatedLocked(s)
	ok = ok && a.sessionHonouredLocked(live)
	admin := ok && a.isAdministratorLocked(live.identity.Subject)
	a.mu.Unlock()
	if !ok {
		safe(w, 401, "authentication_required")
		return false
	}
	if !admin {
		safe(w, 403, "admin_required")
		return false
	}
	if write {
		if code := a.authorizeWrite(r, live); code != "" {
			safe(w, 403, code)
			return false
		}
	}
	return true
}

func (a *Auth) adminSiteRulesHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	preview := a.exact(r, adminSiteRulesPreview)
	if !preview && !a.exact(r, adminSiteRulesPath) {
		safe(w, 400, "invalid_request")
		return
	}
	if preview && r.Method != http.MethodPost || !preview && r.Method != http.MethodGet && r.Method != http.MethodPut && r.Method != http.MethodDelete {
		safe(w, 405, "method_not_allowed")
		return
	}
	p, ok := a.broker.(SiteRulePolicy)
	if !ok {
		siteRuleError(w, siterules.ErrUnavailable)
		return
	}
	if r.Method == http.MethodGet {
		state, err := p.ReadSiteRules(r.Context())
		if !a.siteRuleStillAdmin(w, r, s, false) {
			return
		}
		if err != nil {
			siteRuleError(w, err)
			return
		}
		a.writeSiteRules(w, state)
		return
	}
	if code := a.authorizeWrite(r, s); code != "" {
		safe(w, 403, code)
		return
	}
	edit, valid := readSiteRuleEdit(r, r.Method == http.MethodPut, r.Method != http.MethodDelete)
	if !valid {
		safe(w, 400, "invalid_request")
		return
	}
	// An uninstalled feature's saved browser choice may still be reset.
	if !a.ruleAvailable(edit.ID) && edit.Value != nil {
		safe(w, 409, "site_rule_prerequisite_missing")
		return
	}
	if !a.siteRuleStillAdmin(w, r, s, true) {
		return
	}
	if preview {
		state, err := p.ReadSiteRules(r.Context())
		if !a.siteRuleStillAdmin(w, r, s, true) {
			return
		}
		if err != nil {
			siteRuleError(w, err)
			return
		}
		value, narrowing, err := state.Preview(edit)
		if err != nil {
			siteRuleError(w, err)
			return
		}
		if edit.ID == siterules.AIProviders || edit.ID == siterules.AIOwnKeys {
			if conflict, err := a.aiEditConflict(state, edit); err != nil {
				siteRuleError(w, err)
				return
			} else if conflict != "" {
				safe(w, 409, aiConflictCodes[conflict])
				return
			}
		}
		writeJSON(w, map[string]any{"schema_version": 1, "revision": strconv.FormatUint(state.Revision, 10), "id": edit.ID, "value": value, "narrowing": narrowing, "affected": nil})
		return
	}
	// Do not hold the gateway state lock during a call that takes the host
	// operation lock. The broker decides conflicts at the publication boundary.
	// aiRulesMu may be held over it: it only orders the site's own AI choices.
	if edit.ID == siterules.AIProviders || edit.ID == siterules.AIOwnKeys {
		a.aiRulesMu.Lock()
		defer a.aiRulesMu.Unlock()
		if conflict, err := a.checkAIRuleEdit(r.Context(), p, edit); err != nil {
			siteRuleError(w, err)
			return
		} else if conflict != "" {
			safe(w, 409, aiConflictCodes[conflict])
			return
		}
	}
	state, err := p.EditSiteRule(r.Context(), edit, s.identity.Subject)
	if err == nil && edit.ID == siterules.AIOwnKeys {
		a.aiLimits() // Notices the change at once.
	}
	if err == nil && edit.ID == siterules.Editor && string(edit.Value) == "false" {
		a.forgetEditorSessions()
	}
	if err == nil && (edit.ID == siterules.ServerHistory || edit.ID == siterules.ExperimentSet) {
		a.serverResources().syncHistoryCollection()
	}
	if ar := requestAudit(r.Context()); ar != nil && err == nil {
		// Publication succeeded even if the session cannot receive the
		// administrator-only list that follows it.
		ar.status = http.StatusOK
	}
	if !a.siteRuleStillAdmin(w, r, s, true) {
		return
	}
	if err != nil {
		siteRuleError(w, err)
		return
	}
	a.writeSiteRules(w, state)
}
