package gateway

import (
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"slices"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/subject"
)

// Local people and their passkeys (ADR 0041). The broker holds who has an
// account and is admitted; this record holds what the gateway alone knows
// about a local person: the name others see and the public keys of their
// passkeys. It holds no secret, so a copy of it signs nobody in. Whoever can
// write it can add a passkey, which is the trust the gateway already has.
//
// A passkey is written here before the broker is asked to redeem the grant
// that justifies it, because the broker's commit cannot be undone: a reply
// lost after the commit must not leave an account with no passkey. Until the
// redemption is known to have happened the passkey is pending and signs
// nobody in.

const (
	localStoreVersion = 1
	// The record is read whole at startup and rewritten whole on each change.
	maxLocalStoreBytes = 4 << 20
	maxLocalPeople     = 1024
	// maxPasskeys bounds the passkeys that sign one person in. A record may
	// hold as many pending ones beside them: a recovery stores its new
	// passkey before the old ones it replaces are removed, so a person at
	// the bound can still be recovered.
	maxPasskeys = 20
	// A credential id is at most 1023 bytes (WebAuthn) and a COSE public key
	// of the algorithms asked for is far smaller than this bound.
	maxCredentialID = 1023
	maxPublicKey    = 4096
	maxPasskeyName  = 64

	// pendingSetup marks the first passkey of an owner whose account the
	// broker may not have created yet. It becomes a passkey once the broker
	// says the subject has an account, which only that redemption can have
	// given it, and is dropped once the broker says it has none.
	pendingSetup  = "setup"
	pendingInvite = "invite"
	// pendingRecovery marks a passkey whose recovery grant has not been
	// confirmed as used. Only the request that redeems the grant can
	// confirm it; one left behind is dropped.
	pendingRecovery = "recovery"
)

// ErrLocalIdentityState is a local identity record that cannot be trusted.
var ErrLocalIdentityState = errors.New("invalid local identity state")

// passkeyRecord is one passkey. ID names it in the person's own list and is
// not the credential id; Credential and PublicKey are unpadded URL-safe
// base64, as the browser's WebAuthn JSON writes them.
type passkeyRecord struct {
	ID         string `json:"id"`
	Credential string `json:"credential"`
	PublicKey  string `json:"public_key"`
	// Flags is the authenticator's flag byte as last seen. Whether a
	// passkey can be synced is fixed when it is made; whether it is, and
	// the counter, change with use.
	Flags      uint8    `json:"flags"`
	SignCount  uint32   `json:"sign_count"`
	AAGUID     string   `json:"aaguid,omitempty"`
	Transports []string `json:"transports,omitempty"`
	Name       string   `json:"name"`
	Created    string   `json:"created"`
	LastUsed   string   `json:"last_used,omitempty"`
	Pending    string   `json:"pending,omitempty"`
}

// localPerson is one local subject's record.
type localPerson struct {
	// Name is the display name others see. It is presentation: nothing
	// finds or admits a person by it.
	Name    string `json:"name"`
	Created string `json:"created"`
	// FirstLoginOwed is true from owner setup until a sign-in has given
	// the new account what a first login gives (first_login_local_linux.go).
	FirstLoginOwed bool            `json:"first_login_owed,omitempty"`
	Passkeys       []passkeyRecord `json:"passkeys"`
}

func rawBase64(s string, max int) ([]byte, bool) {
	b, err := base64.RawURLEncoding.Strict().DecodeString(s)
	if err != nil || len(b) == 0 || len(b) > max || base64.RawURLEncoding.EncodeToString(b) != s {
		return nil, false
	}
	return b, true
}

func validStamp(s string) bool {
	_, err := time.Parse(time.RFC3339, s)
	return err == nil
}

// validDisplayName is a name a person may carry: something to show, within
// the bound every name in the administration record has.
func validDisplayName(name string) bool {
	return name != "" && utf8.ValidString(name) && validName(name)
}

// validPasskeyName bounds the label a person gives a passkey; it may be
// empty, and the page then describes the passkey by what it is.
func validPasskeyName(name string) bool {
	return len(name) <= maxPasskeyName && utf8.ValidString(name) && validName(name)
}

func validPasskeyRecord(k passkeyRecord) bool {
	if !validSessionID(k.ID) || !validPasskeyName(k.Name) || !validStamp(k.Created) || k.LastUsed != "" && !validStamp(k.LastUsed) {
		return false
	}
	if _, ok := rawBase64(k.Credential, maxCredentialID); !ok {
		return false
	}
	if _, ok := rawBase64(k.PublicKey, maxPublicKey); !ok {
		return false
	}
	if k.AAGUID != "" {
		if b, err := hex.DecodeString(k.AAGUID); err != nil || len(b) != 16 || hex.EncodeToString(b) != k.AAGUID {
			return false
		}
	}
	if len(k.Transports) > 8 {
		return false
	}
	for _, t := range k.Transports {
		if !knownTransport(t) {
			return false
		}
	}
	return k.Pending == "" || pendingCreation(k) || k.Pending == pendingRecovery
}

func pendingCreation(k passkeyRecord) bool {
	return k.Pending == pendingSetup || k.Pending == pendingInvite
}

// knownTransport is WebAuthn's transport vocabulary. The list is a hint the
// browser gave about how the authenticator is reached; nothing decides from it.
func knownTransport(t string) bool {
	return slices.Contains([]string{"usb", "nfc", "ble", "smart-card", "hybrid", "internal"}, t)
}

// validLocalPeople checks a whole record. A credential belongs to exactly
// one person, and a list id names exactly one passkey.
func validLocalPeople(people map[string]localPerson) bool {
	if people == nil || len(people) > maxLocalPeople {
		return false
	}
	credentials, ids := map[string]bool{}, map[string]bool{}
	for id, p := range people {
		if _, ok := subject.LocalHandle(id); !ok || !validDisplayName(p.Name) || !validStamp(p.Created) || p.Passkeys == nil || len(p.Passkeys) > 2*maxPasskeys || len(activePasskeys(p)) > maxPasskeys {
			return false
		}
		for _, k := range p.Passkeys {
			if !validPasskeyRecord(k) || credentials[k.Credential] || ids[k.ID] {
				return false
			}
			credentials[k.Credential], ids[k.ID] = true, true
		}
	}
	return true
}

func cloneLocalPeople(people map[string]localPerson) map[string]localPerson {
	next := make(map[string]localPerson, len(people))
	for id, p := range people {
		p.Passkeys = slices.Clone(p.Passkeys)
		for i := range p.Passkeys {
			p.Passkeys[i].Transports = slices.Clone(p.Passkeys[i].Transports)
		}
		next[id] = p
	}
	return next
}

// loadLocalIdentities reads the record at startup. A missing file is an
// installation nobody has set up; an existing one that cannot be read or is
// not valid stops the gateway, as the administration record does, because
// replacing it would silently take every local person's way in.
func (a *Auth) loadLocalIdentities(path string) (err error) {
	defer func() {
		if err != nil {
			err = ErrLocalIdentityState
		}
	}()
	a.localFile, a.localEstablished, a.people = path, false, map[string]localPerson{}
	if path == "" {
		return nil
	}
	f, e := os.Open(path)
	if os.IsNotExist(e) {
		return nil
	}
	if e != nil {
		return e
	}
	defer f.Close()
	info, e := f.Stat()
	if e != nil || !privateSessionFile(info) || info.Size() > maxLocalStoreBytes {
		return errors.New("invalid local identity state")
	}
	dec := json.NewDecoder(io.LimitReader(f, maxLocalStoreBytes+1))
	dec.DisallowUnknownFields()
	var state struct {
		Version int                    `json:"version"`
		People  map[string]localPerson `json:"people"`
	}
	if dec.Decode(&state) != nil || dec.Decode(new(any)) != io.EOF || state.Version != localStoreVersion || !validLocalPeople(state.People) {
		return errors.New("invalid local identity state")
	}
	a.people, a.localEstablished = state.People, true
	return nil
}

// localHealthy reports that the record on disk is still the gateway's own
// private file. Call under mu.
func (a *Auth) localHealthy() bool {
	if a.localFile == "" || !a.localEstablished {
		return true
	}
	info, e := os.Lstat(a.localFile)
	return e == nil && privateSessionFile(info)
}

// commitLocal replaces the record durably and then publishes it. A failure
// before the rename leaves the earlier record in force. Call under mu.
func (a *Auth) commitLocal(next map[string]localPerson) error {
	if !a.localHealthy() {
		return ErrLocalIdentityState
	}
	if !validLocalPeople(next) {
		return errors.New("invalid local identities")
	}
	if a.localFile != "" {
		if info, e := os.Lstat(a.localFile); e == nil {
			if !privateSessionFile(info) {
				return ErrLocalIdentityState
			}
		} else if a.localEstablished || !os.IsNotExist(e) {
			return ErrLocalIdentityState
		}
		b, e := json.Marshal(struct {
			Version int                    `json:"version"`
			People  map[string]localPerson `json:"people"`
		}{localStoreVersion, next})
		if e != nil || len(b) > maxLocalStoreBytes {
			return errors.New("invalid local identities size")
		}
		dir := filepath.Dir(a.localFile)
		f, e := os.CreateTemp(dir, ".local-identities-*")
		if e != nil {
			return e
		}
		defer os.Remove(f.Name())
		if e = f.Chmod(0600); e == nil {
			_, e = f.Write(b)
		}
		if e == nil {
			e = f.Sync()
		}
		if closeErr := f.Close(); e == nil {
			e = closeErr
		}
		if e != nil {
			return e
		}
		if e = os.Rename(f.Name(), a.localFile); e != nil {
			return e
		}
		// Once renamed, the new record is in force even if the directory
		// sync fails.
		a.people, a.localEstablished = next, true
		d, e := os.Open(dir)
		if e != nil {
			return e
		}
		e = d.Sync()
		d.Close()
		if e != nil {
			return e
		}
	}
	a.people = next
	return nil
}

// changedLocal commits a changed copy of the record. Call under mu.
func (a *Auth) changedLocal(change func(map[string]localPerson)) error {
	next := cloneLocalPeople(a.people)
	change(next)
	return a.commitLocal(next)
}

// activePasskeys are the passkeys that sign p in: every one that is not
// waiting for the broker.
func activePasskeys(p localPerson) []passkeyRecord {
	out := make([]passkeyRecord, 0, len(p.Passkeys))
	for _, k := range p.Passkeys {
		if k.Pending == "" {
			out = append(out, k)
		}
	}
	return out
}

// passkeyOfLocked finds the person's passkey with this credential id,
// pending or not. Call under mu.
func (a *Auth) passkeyOfLocked(id, credential string) (passkeyRecord, bool) {
	for _, k := range a.people[id].Passkeys {
		if k.Credential == credential {
			return k, true
		}
	}
	return passkeyRecord{}, false
}

// credentialKnownLocked reports whether any person has this credential.
// Call under mu.
func (a *Auth) credentialKnownLocked(credential string) bool {
	for _, p := range a.people {
		for _, k := range p.Passkeys {
			if k.Credential == credential {
				return true
			}
		}
	}
	return false
}

// sessionHonouredLocked is the part of a session's validity that follows
// the installation's sign-in source (ADR 0041). An installation has one
// source, so a session the other source made is not honoured: a GitHub
// session left in the store of an installation that now signs people in
// locally is refused, and so is the reverse. A local person's session
// lives exactly as long as the passkey that made it, which a device-link
// session inherits: revoking the passkey ends them here, whatever became of
// their records. Call under mu.
func (a *Auth) sessionHonouredLocked(s session) bool {
	if s.oidcSource != "" {
		return a.oidc != nil && !a.oidcFault && s.oidcSource == a.oidcSource && (a.oidcFile == "" || a.oidcEstablished && a.oidcFilePrivate())
	}
	if a.githubSignIn() {
		return s.identity.Provider == providerGitHub
	}
	if s.identity.Provider != subject.ProviderLocal || s.credential == "" || a.oidc != nil && !s.ownerFallback {
		return false
	}
	k, ok := a.passkeyOfLocked(s.identity.Subject, s.credential)
	return ok && k.Pending == ""
}

// credentialFingerprint names a passkey in the journal: enough to tell two
// apart, and nothing a credential id is needed for.
func credentialFingerprint(credential string) string {
	raw, ok := rawBase64(credential, maxCredentialID)
	if !ok {
		return ""
	}
	return fingerprintOf(raw)
}
