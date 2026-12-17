package gateway

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
)

const sessionDay = 24 * time.Hour
const sessionIdle = 90 * sessionDay
const sessionAbsolute = 365 * sessionDay
const renewalInterval = sessionDay

// ValidSessionDays is shared by the root site validator and gateway startup.
func ValidSessionDays(days *int) bool { return days == nil || *days >= 1 && *days <= 365 }

func idleTTL(days int) time.Duration {
	if days == 0 {
		return sessionIdle
	}
	return time.Duration(days) * sessionDay
}

// Keep the write throttle proportional for short leases; a one-day lease
// with the default daily throttle could never renew.
func idleRenewalStep(days int) time.Duration { return min(renewalInterval, idleTTL(days)/24) }

func newIdleDeadline(now time.Time, days int, absolute time.Time) time.Time {
	idle := now.Add(idleTTL(days))
	if idle.After(absolute) {
		return absolute
	}
	return idle
}

// Version 2 added the session list fields of ADR 0018. An older file is
// discarded at startup, which signs everyone out once (pre-release policy).
const sessionStoreVersion = 2

// The map is keyed by SHA-256 of the cookie secret, never the bearer value.
// An empty path is reserved for synthetic tests; the CLI always supplies a path.
func (a *Auth) sessionKey(secret string) string {
	if a.sessionFile == "" {
		return secret
	}
	h := sha256.Sum256([]byte(secret))
	return hex.EncodeToString(h[:])
}

type diskSession struct {
	Identity    Identity       `json:"identity"`
	Profile     AccountProfile `json:"profile"`
	AccessEmail string         `json:"access_email"`
	CSRF        string         `json:"csrf"`
	Idle        time.Time      `json:"idle"`
	Absolute    time.Time      `json:"absolute"`
	ID          string         `json:"id"`
	Method      string         `json:"method"`
	Device      string         `json:"device"`
	Created     time.Time      `json:"created"`
	// AuthAt keeps the key it had when GitHub was the only source, so the
	// sessions of an installed gateway load unchanged.
	AuthAt     time.Time `json:"github_at"`
	Credential string    `json:"credential,omitempty"`
	PasskeyAt  time.Time `json:"passkey_at,omitzero"`
	IdleDays   int       `json:"idle_days,omitempty"`
	// ConfirmedAt is absent from sessions stored before it existed, which
	// therefore confirm before their next administrator write.
	ConfirmedAt   time.Time `json:"confirmed_at,omitzero"`
	OIDCSource    string    `json:"oidc_source,omitempty"`
	OwnerFallback bool      `json:"owner_fallback,omitempty"`
}

func (s session) MarshalJSON() ([]byte, error) {
	return json.Marshal(diskSession{s.identity, s.profile, s.accessEmail, s.csrf, s.idle, s.absolute, s.id, s.method, s.device, s.created, s.authAt, s.credential, s.passkeyAt, s.idleDays, s.confirmedAt, s.oidcSource, s.ownerFallback})
}
func (s *session) UnmarshalJSON(b []byte) error {
	var d diskSession
	if err := json.Unmarshal(b, &d); err != nil {
		return err
	}
	*s = session{identity: d.Identity, profile: d.Profile, accessEmail: d.AccessEmail, csrf: d.CSRF, idle: d.Idle, absolute: d.Absolute, id: d.ID, method: d.Method, device: d.Device, created: d.Created, authAt: d.AuthAt, credential: d.Credential, passkeyAt: d.PasskeyAt, idleDays: d.IdleDays, confirmedAt: d.ConfirmedAt, oidcSource: d.OIDCSource, ownerFallback: d.OwnerFallback}
	return nil
}

func validSessionRecord(key string, s session) bool {
	if len(key) != 64 || s.idleDays != 0 && !ValidSessionDays(&s.idleDays) {
		return false
	}
	if _, err := hex.DecodeString(key); err != nil {
		return false
	}
	// The identity's provider is its subject's own source, and only a GitHub
	// person has a session GitHub made.
	if s.identity.Provider == "" || subjectProvider(s.identity.Subject) != s.identity.Provider || s.method == "github" && s.identity.Provider != providerGitHub || s.csrf == "" || s.idle.IsZero() || s.absolute.IsZero() || s.idle.After(s.absolute) {
		return false
	}
	if !validSessionID(s.id) || s.method != "github" && s.method != "link" && s.method != "passkey" && s.method != "oidc" || !knownDevice(s.device) || s.created.IsZero() || s.authAt.IsZero() || s.authAt.After(s.created) {
		return false
	}
	// A local person's session names the passkey that made it, and only a
	// session a passkey made itself carries a passkey time. A GitHub
	// person's has neither.
	oidc := s.oidcSource != ""
	if oidc && (!subject.OIDC(s.oidcSource) || s.method != "oidc" && s.method != "link") || !oidc && (s.method == "oidc" || s.identity.Provider == subject.ProviderOIDC) {
		return false
	}
	local := !oidc && s.identity.Provider == subject.ProviderLocal
	if s.ownerFallback && !local {
		return false
	}
	if local {
		if _, ok := rawBase64(s.credential, maxCredentialID); !ok {
			return false
		}
	} else if s.credential != "" {
		return false
	}
	if !s.confirmedAt.IsZero() && s.confirmedAt.Before(s.created) {
		return false
	}
	if passkey := s.method == "passkey"; passkey && !local || passkey == s.passkeyAt.IsZero() || passkey && s.passkeyAt.Before(s.authAt) {
		return false
	}
	_, ok := brokerIdentity(s.identity.Subject, BrokerReply{Route: &BrokerRoute{UID: uint32(s.identity.UID), Username: s.identity.Username, Socket: s.identity.Socket}, Epoch: 1, Generation: 1})
	return ok && s.identity.UID > 0
}

func privateSessionFile(info os.FileInfo) bool {
	stat, ok := info.Sys().(*syscall.Stat_t)
	return ok && info.Mode().IsRegular() && info.Mode().Perm() == 0600 && stat.Uid == uint32(os.Getuid())
}

func (a *Auth) sessionStoreHealthy() bool {
	if a.sessionFile == "" {
		return true
	}
	info, err := os.Lstat(a.sessionFile)
	return err == nil && privateSessionFile(info)
}

func (a *Auth) loadSessions() error {
	if a.sessionFile == "" {
		return nil
	}
	info, err := os.Lstat(a.sessionFile)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if !privateSessionFile(info) {
		return errors.New("invalid session store permissions")
	}
	f, err := os.Open(a.sessionFile)
	if err != nil {
		return err
	}
	defer f.Close()
	d := json.NewDecoder(io.LimitReader(f, 4<<20))
	d.DisallowUnknownFields()
	var state struct {
		Version  int                `json:"version"`
		Sessions map[string]session `json:"sessions"`
	}
	if err := d.Decode(&state); err != nil {
		return err
	}
	if state.Version != sessionStoreVersion || state.Sessions == nil || d.Decode(new(any)) != io.EOF {
		return errors.New("invalid session store")
	}
	now := a.now()
	var expired []session
	for key, s := range state.Sessions {
		if !validSessionRecord(key, s) {
			return errors.New("invalid session record")
		}
		if !now.Before(s.idle) || !now.Before(s.absolute) {
			expired = append(expired, s)
			delete(state.Sessions, key)
		}
	}
	a.sessions = state.Sessions
	if len(expired) != 0 && a.audit != nil {
		// Persist startup pruning so normally the next restart cannot audit
		// these same removals. A failed rewrite cannot revive an expired session.
		if err := a.commitSessions(a.sessions); err != nil {
			a.log.Warn("session_expiry_prune_failed", "reason", "session_store_unavailable")
		}
		for _, s := range expired {
			a.auditSession(nil, s, "session_end", "expired")
		}
	}
	return nil
}

// commitSessions is called under mu. Publication follows a durable atomic replace;
// a pre-rename failure leaves the old authority unchanged.
func (a *Auth) commitSessions(next map[string]session) error {
	if a.sessionFile != "" {
		data, err := json.Marshal(struct {
			Version  int                `json:"version"`
			Sessions map[string]session `json:"sessions"`
		}{sessionStoreVersion, next})
		if err != nil {
			return err
		}
		if len(data) > 4<<20 {
			return errors.New("session store capacity exceeded")
		}
		dir := filepath.Dir(a.sessionFile)
		f, err := os.CreateTemp(dir, ".sessions-*")
		if err != nil {
			return err
		}
		defer os.Remove(f.Name())
		if err = f.Chmod(0600); err == nil {
			_, err = f.Write(data)
		}
		if err == nil {
			err = f.Sync()
		}
		if closeErr := f.Close(); err == nil {
			err = closeErr
		}
		if err != nil {
			return err
		}
		if err = os.Rename(f.Name(), a.sessionFile); err != nil {
			return err
		}
		// Rename changes the on-disk authority even if directory sync fails.
		a.publishSessions(next)
		d, err := os.Open(dir)
		if err != nil {
			return err
		}
		err = d.Sync()
		_ = d.Close()
		if err != nil {
			return err
		}
	}
	a.publishSessions(next)
	return nil
}

// An absent or unreadable store invalidates all previous cookies, not just
// the cookie of the request that found it. A new login can replace the store.
// Call with mu held; return whether authentication must treat it as empty.
func (a *Auth) dropUnhealthySessions() bool {
	if a.sessionFile == "" || a.sessionStoreHealthy() {
		return false
	}
	before := a.sessions
	a.publishSessions(map[string]session{})
	a.auditSessionDiff(nil, "session_store_unavailable", before)
	return true
}

func (a *Auth) changedSessions(change func(map[string]session)) error {
	a.dropUnhealthySessions()
	return a.changeSessionMap(change)
}

func (a *Auth) changeSessionMap(change func(map[string]session)) error {
	next := make(map[string]session, len(a.sessions))
	for k, v := range a.sessions {
		next[k] = v
	}
	change(next)
	return a.commitSessions(next)
}

// Avoid accepting unbounded, noncanonical cookie values as a lookup key.
func (a *Auth) cookieKey(value string) string {
	if a.sessionFile != "" && (len(value) != 43 || strings.ContainsAny(value, "=+/")) {
		return ""
	}
	return a.sessionKey(value)
}
