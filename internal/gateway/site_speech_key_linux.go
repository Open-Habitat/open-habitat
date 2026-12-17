package gateway

import (
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
	"io"
	"net/http"
)

const siteSpeechKeyPath = "/api/v1/server/speech-key"

const speechDaemonPath = sitekeys.SpeechCopyPath
const speechCheckDaemonPath = sitekeys.SpeechCheckPath

func siteSpeechKeyStatus(e error) (int, string) {
	var oe *sitekeys.Error
	if errors.As(e, &oe) {
		switch oe {
		case sitekeys.ErrSpeechRejected:
			return 409, oe.Reason
		case sitekeys.ErrSpeechLimited:
			return 429, oe.Reason
		case sitekeys.ErrSpeechUnavailable:
			return 503, oe.Reason
		}
	}
	return siteKeyGiveStatus(e)
}

// siteSpeechKeyHTTP is GET …/speech-key, POST …/speech-key/set {key} and
// POST …/speech-key/delete {} for a current administrator.
func (a *Auth) siteSpeechKeyHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	path := r.URL.Path
	if !a.exact(r, path) || path != siteSpeechKeyPath && path != siteSpeechKeyPath+"/set" && path != siteSpeechKeyPath+"/delete" {
		safe(w, 400, "invalid_request")
		return
	}
	read := path == siteSpeechKeyPath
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
	reply := func(k *sitekeys.SpeechView, given sitekeys.GiveCounts) {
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
		reply(a.keys.SpeechView(), nil)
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
		Key *string `json:"key"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 1025))
	dec.DisallowUnknownFields()
	set := path == siteSpeechKeyPath+"/set"
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || set != (body.Key != nil) || set && !sitekeys.ValidSpeechKey(*body.Key) {
		safe(w, 400, "invalid_request")
		return
	}
	if !set {
		if err := a.keys.DeleteSpeech(s.identity.Subject, a.serviceKeyGuard(s.identity.Subject)); err != nil {
			status, code := siteKeyGiveStatus(err)
			safe(w, status, code)
			return
		}
		reply(nil, nil)
		return
	}
	view, given, err := a.keys.RotateSpeech(r.Context(), s.identity.Subject, *body.Key, a.serviceKeyGuard(s.identity.Subject), a.joinedKeySubjects, a.keyRoute)
	if err != nil {
		status, code := siteSpeechKeyStatus(err)
		safe(w, status, code)
		return
	}
	reply(view, given)
}
