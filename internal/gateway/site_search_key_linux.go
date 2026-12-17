package gateway

import (
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
	"io"
	"net/http"
)

const siteSearchKeyPath = "/api/v1/server/search-key"

const webSearchKeyPath = "/api/v1/web-search/key"
const searchDaemonPath = sitekeys.SearchCopyPath
const searchCheckDaemonPath = sitekeys.SearchCheckPath

func siteSearchKeyStatus(e error) (int, string) {
	var oe *sitekeys.Error
	if errors.As(e, &oe) {
		switch oe {
		case sitekeys.ErrSearchRejected:
			return 409, oe.Reason
		case sitekeys.ErrSearchLimited:
			return 429, oe.Reason
		case sitekeys.ErrSearchUnavailable:
			return 503, oe.Reason
		}
	}
	return siteKeyGiveStatus(e)
}

// siteSearchKeyHTTP is GET …/search-key, POST …/search-key/set {backend,
// key} and POST …/search-key/delete {} for a current administrator.
func (a *Auth) siteSearchKeyHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	path := r.URL.Path
	if !a.exact(r, path) || path != siteSearchKeyPath && path != siteSearchKeyPath+"/set" && path != siteSearchKeyPath+"/delete" {
		safe(w, 400, "invalid_request")
		return
	}
	read := path == siteSearchKeyPath
	if read && r.Method != http.MethodGet || !read && r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	reply := func(k *sitekeys.SearchView, given sitekeys.GiveCounts) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		v := map[string]any{"schema_version": 1}
		if k != nil {
			v["site_key"] = k
		}
		if given != nil {
			v["given"] = given
		}
		json.NewEncoder(w).Encode(v)
	}
	if read {
		reply(a.keys.SearchView(), nil)
		return
	}
	if reason := a.authorizeWrite(r, s); reason != "" {
		safe(w, 403, reason)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		safe(w, 400, "invalid_request")
		return
	}
	var body struct {
		Backend *string `json:"backend"`
		Key     *string `json:"key"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 1025))
	dec.DisallowUnknownFields()
	set := path == siteSearchKeyPath+"/set"
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || set != (body.Key != nil) || set != (body.Backend != nil) || set && (!sitekeys.ValidSearchKey(*body.Key) || !sitekeys.SettableSearchBackend(*body.Backend)) {
		safe(w, 400, "invalid_request")
		return
	}
	if !set {
		if err := a.keys.DeleteSearch(s.identity.Subject, a.serviceKeyGuard(s.identity.Subject)); err != nil {
			status, code := siteKeyGiveStatus(err)
			safe(w, status, code)
			return
		}
		a.keys.ApplyIron(r.Context(), "site_key_deleted")
		reply(nil, nil)
		return
	}
	view, given, err := a.keys.RotateSearch(r.Context(), s.identity.Subject, *body.Backend, *body.Key, a.serviceKeyGuard(s.identity.Subject), a.joinedKeySubjects, a.keyRoute)
	if err != nil {
		status, code := siteSearchKeyStatus(err)
		safe(w, status, code)
		return
	}
	reply(view, given)
}
