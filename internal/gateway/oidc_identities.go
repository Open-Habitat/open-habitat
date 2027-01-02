package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"maps"
	"os"
	"path/filepath"
	"time"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/subject"
)

const oidcStoreBytes = 4 << 20
const oidcStoreEntries = 8192

var errOIDCState = errors.New("OIDC identity state unavailable")
var errOIDCEmail = errors.New("verified organisational email required")

// The gateway records credentials separately from the account subject. An
// account can change sign-in method without changing its broker binding, the
// Unix user, or the subject saved in shares and administrator roles.
type oidcIdentities struct {
	Version     int               `json:"version"`
	Credentials map[string]string `json:"credentials"` // OIDC credential -> account subject
	Emails      map[string]string `json:"emails"`      // account subject -> current verified normalised address
}

func (a *Auth) loadOIDCIdentities(path string) error {
	a.oidcFile = path
	a.oidcIDs = oidcIdentities{1, map[string]string{}, map[string]string{}}
	if path == "" {
		return nil
	}
	if _, err := os.Lstat(path); os.IsNotExist(err) {
		if a.settings.SignInIdentitiesEstablished {
			return errOIDCState
		}
		return nil
	}
	f, err := os.Open(path)
	if err != nil {
		return errOIDCState
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !privateSessionFile(info) || !a.oidcFilePrivate() {
		return errOIDCState
	}
	body, err := io.ReadAll(io.LimitReader(f, oidcStoreBytes+1))
	if err != nil || len(body) > oidcStoreBytes || !jsoncheck.NoDuplicates(body) {
		return errOIDCState
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	var d oidcIdentities
	if dec.Decode(&d) != nil || dec.Decode(new(any)) != io.EOF || d.Version != 1 || d.Emails == nil || d.Credentials == nil || len(d.Emails) > oidcStoreEntries || len(d.Credentials) > oidcStoreEntries {
		return errOIDCState
	}
	addresses := map[string]bool{}
	for id, email := range d.Emails {
		if !subject.Valid(id) || email != "" && (oidcEmail(email) != email || addresses[email]) {
			return errOIDCState
		}
		if email != "" {
			addresses[email] = true
		}
	}
	for credential, id := range d.Credentials {
		if !subject.OIDC(credential) || !subject.Valid(id) {
			return errOIDCState
		}
	}
	a.oidcIDs, a.oidcEstablished = d, true
	return nil
}

func (a *Auth) oidcFilePrivate() bool {
	info, err := os.Lstat(a.oidcFile)
	return err == nil && privateSessionFile(info)
}

// commitOIDC runs under mu and publishes the new index before provisioning.
// A lost broker reply or a concurrent sign-in must not create another account
// for the same address. An unsuccessful attempt can retry its reserved subject.
func (a *Auth) commitOIDC(next oidcIdentities) error {
	if len(next.Emails) > oidcStoreEntries || len(next.Credentials) > oidcStoreEntries {
		return errOIDCState
	}
	if a.oidcFile == "" {
		a.oidcIDs = next
		return nil
	}
	if a.oidcEstablished && !a.oidcFilePrivate() {
		return errOIDCState
	}
	if !a.oidcEstablished {
		if _, err := os.Lstat(a.oidcFile); !os.IsNotExist(err) {
			return errOIDCState
		}
	}
	b, err := json.Marshal(next)
	if err != nil || len(b) > oidcStoreBytes {
		return errOIDCState
	}
	dir := filepath.Dir(a.oidcFile)
	f, err := os.CreateTemp(dir, ".oidc-identities-*")
	if err != nil {
		return errOIDCState
	}
	defer os.Remove(f.Name())
	if _, err = f.Write(b); err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil || os.Rename(f.Name(), a.oidcFile) != nil {
		return errOIDCState
	}
	a.oidcIDs, a.oidcEstablished = next, true
	d, err := os.Open(dir)
	if err != nil {
		return errOIDCState
	}
	defer d.Close()
	if d.Sync() != nil {
		return errOIDCState
	}
	return a.markIdentityStoreLocked()
}

// The separate marker keeps a missing index from being mistaken for a new
// installation, including after all browser sessions have ended.
func (a *Auth) markIdentityStoreLocked() error {
	if a.adminFile == "" || a.settings.SignInIdentitiesEstablished {
		return nil
	}
	next := a.settings
	next.SignInIdentitiesEstablished = true
	if a.commitAdministration(next) != nil {
		return errOIDCState
	}
	return nil
}

func (a *Auth) forgetSignInIdentityLocked(id string) error {
	if a.oidcFault {
		return errOIDCState
	}
	next := oidcIdentities{1, maps.Clone(a.oidcIDs.Credentials), maps.Clone(a.oidcIDs.Emails)}
	delete(next.Emails, id)
	for credential, account := range next.Credentials {
		if account == id {
			delete(next.Credentials, credential)
		}
	}
	if len(next.Emails) == len(a.oidcIDs.Emails) && len(next.Credentials) == len(a.oidcIDs.Credentials) {
		return nil
	}
	return a.commitOIDC(next)
}

// checkOIDCStore does not treat a missing index as a new installation if
// the broker already has OIDC bindings. Run before the first reservation.
// A broker outage must not knock out the owner's local fallback.
func (a *Auth) checkOIDCStore(ctx context.Context) error {
	a.mu.Lock()
	if a.oidcFault {
		a.mu.Unlock()
		return errOIDCState
	}
	if a.oidcEstablished || a.oidcFile == "" {
		err := a.markIdentityStoreLocked()
		a.mu.Unlock()
		return err
	}
	a.mu.Unlock()
	reader, ok := a.broker.(BrokerReader)
	if !ok {
		return errOIDCState
	}
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	users, err := reader.ListBound(ctx)
	if err != nil {
		return errOIDCState
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.oidcEstablished {
		return nil
	}
	for _, user := range users {
		if subject.OIDC(user.ID) {
			return errOIDCState
		}
	}
	return nil
}

type emailMigrationView struct {
	Stored          string `json:"stored"`
	PreferredDomain bool   `json:"preferred_domain"`
	Declaration     string `json:"declaration"`
}

// operatorAccessList reports what the account index can prove, not what the
// IdP will issue or whether the broker will admit a person after a switch.
func (a *Auth) operatorAccessList(list AccessListReply) OperatorAccessListReply {
	a.mu.Lock()
	defer a.mu.Unlock()
	unavailable := a.oidcFault || a.oidcEstablished && !a.oidcFilePrivate()
	declarations := make(map[string]string, len(a.oidcMigration))
	for email, id := range a.oidcMigration {
		declarations[id] = email
	}
	owners := make(map[string]string, len(a.oidcIDs.Emails))
	if len(declarations) != 0 && !unavailable {
		for id, email := range a.oidcIDs.Emails {
			if email != "" {
				owners[email] = id
			}
		}
	}
	entries := make([]OperatorAccessEntry, 0, len(list.Entries))
	for _, entry := range list.Entries {
		id := entry.ID
		email, recorded := a.oidcIDs.Emails[id]
		view := emailMigrationView{Stored: "none", Declaration: "absent"}
		switch {
		case unavailable:
			view.Stored = "unavailable"
		case email != "":
			view.Stored = "verified"
			view.PreferredDomain = containsEmailDomain(a.cfg.PreferredEmailDomains, email)
		case recorded:
			view.Stored = "cleared"
		}
		if declared := declarations[id]; declared != "" {
			switch {
			case unavailable:
				view.Declaration = "unavailable"
			case recorded || owners[declared] != "":
				view.Declaration = "ignored"
			default:
				view.Declaration = "fallback"
			}
		}
		entries = append(entries, OperatorAccessEntry{AccessEntry: entry, EmailMigration: view})
	}
	list.Entries = nil // The outer Entries field is the only one emitted.
	return OperatorAccessListReply{AccessListReply: list, Entries: entries}
}

// verifiedEmailOwner returns the bound subject for a verified email. Call under mu.
func (a *Auth) verifiedEmailOwner(email string) string {
	for id, known := range a.oidcIDs.Emails {
		if email != "" && email == known {
			return id
		}
	}
	return ""
}

// rememberVerifiedEmail never accepts a display/profile email. An empty value
// with a confirmed answer removes outdated verification. Call under mu.
func (a *Auth) rememberVerifiedEmail(id, email string) error {
	if a.oidcFault {
		return errOIDCState
	}
	if owner := a.verifiedEmailOwner(email); owner != "" && owner != id {
		return errOIDCEmail
	}
	if a.oidcIDs.Emails[id] == email {
		return nil
	}
	next := oidcIdentities{1, maps.Clone(a.oidcIDs.Credentials), maps.Clone(a.oidcIDs.Emails)}
	// Keep an empty entry after definitive loss of a once-verified address;
	// a migration declaration is only a fallback for never-verified accounts.
	next.Emails[id] = email
	return a.commitOIDC(next)
}

// oidcAccount resolves a verified credential twice: once before asking the
// broker and once with the approved subject. Only a new account reserves an
// address before the broker call, to prevent duplicate creation. Linking to
// an existing account requires the broker's approval first. Call under mu.
func (a *Auth) oidcAccount(g oidcGrant, approved string) (string, error) {
	if a.oidcFault || a.oidcEstablished && !a.oidcFilePrivate() {
		return "", errOIDCState
	}
	known := a.oidcIDs.Credentials[g.id]
	id, email := known, g.profile.Email
	if id == "" && email == "" {
		return "", errOIDCEmail
	}
	found := a.verifiedEmailOwner(email)
	if id == "" {
		id = found
		if declared := a.oidcMigration[email]; id == "" && declared != "" {
			if _, verifiedBefore := a.oidcIDs.Emails[declared]; !verifiedBefore {
				id = declared
			}
		}
		if id == "" {
			id = g.id
		}
	}
	if approved != "" && id != approved {
		return "", errOIDCEmail
	}
	if approved == "" && (known != "" || id != g.id) {
		return id, nil
	}
	old := a.oidcIDs.Emails[id]
	switch {
	case found != "" && found != id:
		// An email collision cannot move or lock out an already linked login.
		// Neither address is newly authoritative for it.
		email = ""
	case email == "" && !g.emailObserved:
		email = old
	}
	if known == id && old == email {
		return id, nil
	}
	next := oidcIdentities{1, maps.Clone(a.oidcIDs.Credentials), maps.Clone(a.oidcIDs.Emails)}
	next.Credentials[g.id], next.Emails[id] = id, email
	if err := a.commitOIDC(next); err != nil {
		return "", err
	}
	return id, nil
}
