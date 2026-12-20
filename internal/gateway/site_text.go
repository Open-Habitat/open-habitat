package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

const siteTextPath = "/api/v1/site/text"
const adminSiteTextPath = "/api/v1/server/site-text"

var ErrSiteTextConflict = errors.New("site rules snapshot changed")

type SiteTextPolicy interface {
	ReadSiteText() (siterules.Snapshot, error)
	SetSiteText(ctx context.Context, revision uint64, text, actor string) (uint64, error)
}

func (a *Auth) readSiteText() (siterules.Snapshot, error) {
	if p, ok := a.broker.(SiteTextPolicy); ok {
		return p.ReadSiteText()
	}
	// Synthetic and older host adapters without a writer never offer text.
	return siterules.Snapshot{}, nil
}

// A first sign-in cannot decide that there is no text from an unreadable
// snapshot. Record eligibility in that case; a later route read can retry.
func (a *Auth) siteTextOnFirstRoute() bool {
	snapshot, err := a.readSiteText()
	return err != nil || snapshot.SiteText != ""
}

// A failure reading guidance must not erase unrelated onboarding choices.
// A pending person remains eligible, so the next route read will try again.
func (a *Auth) pendingSiteText(s session) *siteTextReply {
	if a.audit == nil {
		a.log.Warn("site_text_read_failed", "reason", "audit_unavailable")
		return nil
	}
	at, err := a.audit.store.SiteTextAcknowledged(s.identity.Subject)
	if err != nil {
		a.log.Warn("site_text_read_failed", "reason", "acknowledgement_unavailable")
		return nil
	}
	if !at.IsZero() {
		return nil
	}
	snapshot, err := a.readSiteText()
	if err != nil {
		a.log.Warn("site_text_read_failed", "reason", "snapshot_unavailable")
		return nil
	}
	if snapshot.SiteText == "" {
		return nil
	}
	v := siteTextView(identityID(s.identity), snapshot.Revision, snapshot.SiteText, at)
	return &v
}

type siteTextReply struct {
	SchemaVersion int    `json:"schema_version"`
	Identity      string `json:"web_identity_id"`
	Revision      string `json:"revision"`
	Text          string `json:"text"`
	Acknowledged  string `json:"acknowledged_at,omitempty"`
}

func siteTextView(identity string, revision uint64, text string, at time.Time) siteTextReply {
	v := siteTextReply{SchemaVersion: 1, Identity: identity, Revision: strconv.FormatUint(revision, 10), Text: text}
	if !at.IsZero() {
		v.Acknowledged = at.UTC().Format(time.RFC3339Nano)
	}
	return v
}

func writeSiteText(w http.ResponseWriter, v siteTextReply) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func readSiteTextEdit(r *http.Request, set bool) (uint64, string, bool) {
	b, err := io.ReadAll(io.LimitReader(r.Body, 4097))
	var m map[string]json.RawMessage
	var revision, text string
	if err != nil || len(b) > 4096 || !utf8.Valid(b) || !jsoncheck.NoDuplicates(b) || json.Unmarshal(b, &m) != nil ||
		json.Unmarshal(m["revision"], &revision) != nil {
		return 0, "", false
	}
	n, err := strconv.ParseUint(revision, 10, 64)
	if err != nil || n == 0 || strconv.FormatUint(n, 10) != revision {
		return 0, "", false
	}
	if !set {
		return n, "", len(m) == 1
	}
	if len(m) != 2 || len(m["text"]) == 0 || m["text"][0] != '"' || json.Unmarshal(m["text"], &text) != nil {
		return 0, "", false
	}
	text = strings.TrimSpace(text)
	return n, text, siterules.ValidSiteText(text)
}

func (a *Auth) adminSiteTextHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.exact(r, adminSiteTextPath) {
		safe(w, 400, "invalid_request")
		return
	}
	id := s.identity.Subject
	if !a.isAdministrator(id) {
		safe(w, 403, "admin_required")
		return
	}
	if ar := requestAudit(r.Context()); ar != nil {
		ar.actor, ar.administrator = id, true
	}
	p, ok := a.broker.(SiteTextPolicy)
	if !ok {
		safe(w, 503, "site_rules_unavailable")
		return
	}
	switch r.Method {
	case http.MethodGet:
		snapshot, err := p.ReadSiteText()
		if err != nil || snapshot.Revision == 0 {
			safe(w, 503, "site_rules_unavailable")
			return
		}
		writeSiteText(w, siteTextView(identityID(s.identity), snapshot.Revision, snapshot.SiteText, time.Time{}))
	case http.MethodPut:
		if code := a.authorizeWrite(r, s); code != "" {
			safe(w, 403, code)
			return
		}
		rev, text, valid := readSiteTextEdit(r, true)
		if !valid {
			safe(w, 400, "invalid_request")
			return
		}
		enabled, err := a.accountExperimentEnabled(r.Context(), s.identity, "site-text")
		if err != nil {
			safe(w, 503, "preferences_unavailable")
			return
		}
		if !enabled {
			safe(w, 403, "experimental_feature_disabled")
			return
		}
		if !a.isAdministrator(id) {
			safe(w, 403, "admin_required")
			return
		}
		revision, err := p.SetSiteText(r.Context(), rev, text, id)
		switch {
		case errors.Is(err, ErrSiteTextConflict):
			safe(w, 409, "site_text_conflict")
		case err != nil || revision == 0:
			safe(w, 503, "site_rules_unavailable")
		default:
			writeSiteText(w, siteTextView(identityID(s.identity), revision, text, time.Time{}))
		}
	default:
		safe(w, 405, "method_not_allowed")
	}
}

func (a *Auth) siteTextHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.exact(r, siteTextPath) {
		safe(w, 400, "invalid_request")
		return
	}
	var expected uint64
	switch r.Method {
	case http.MethodGet:
	case http.MethodPost:
		if code := a.authorizeWrite(r, s); code != "" {
			safe(w, 403, code)
			return
		}
		var valid bool
		expected, _, valid = readSiteTextEdit(r, false)
		if !valid {
			safe(w, 400, "invalid_request")
			return
		}
	default:
		safe(w, 405, "method_not_allowed")
		return
	}
	snapshot, err := a.readSiteText()
	if err != nil {
		safe(w, 503, "site_rules_unavailable")
		return
	}
	id := s.identity.Subject
	var at time.Time
	if expected != 0 {
		if snapshot.SiteText == "" || expected != snapshot.Revision {
			safe(w, 409, "site_text_conflict")
			return
		}
		if a.audit == nil {
			safe(w, 503, "site_text_acknowledgement_unavailable")
			return
		}
		at, err = a.audit.store.AcknowledgeSiteText(id, a.now())
	} else if snapshot.SiteText != "" && a.audit != nil {
		at, err = a.audit.store.SiteTextAcknowledged(id)
	}
	if err != nil {
		safe(w, 503, "site_text_acknowledgement_unavailable")
		return
	}
	writeSiteText(w, siteTextView(identityID(s.identity), snapshot.Revision, snapshot.SiteText, at))
}
