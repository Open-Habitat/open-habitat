package sitekeys

import (
	"encoding/json"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
	"io"
	"os"
	"path/filepath"
	"time"
)

const maxSiteKeyFile = 1024

type siteKeyRecord struct {
	Version  int    `json:"version"`
	Provider string `json:"provider"`
	Key      string `json:"key"`
	SetAt    string `json:"set_at"`
}

// ModelView is all that is ever read back.
type ModelView struct {
	Provider string `json:"provider"`
	Suffix   string `json:"suffix"`
	SetAt    string `json:"set_at,omitempty"`
}

func (k *siteKeyRecord) view() *ModelView {
	if k == nil {
		return nil
	}
	return &ModelView{Provider: k.Provider, Suffix: k.Key[len(k.Key)-4:], SetAt: k.SetAt}
}

// ModelSeed is the copy the binding-creating login hands to the person's
// daemon with the token.
type ModelSeed struct {
	Provider, Key string
	// record is the stored key the copy is of, for the copies record.
	record siteKeyRecord
}

// loadSiteKey reads the key file once at startup. A file that is not the
// gateway's private record fails startup closed, like the administration
// state; a key left by an interrupted change is removed.
func (a *Manager) loadSiteKey(offer bool, allows func(string) bool) error {
	path := a.siteKeyFile
	if path == "" {
		return nil
	}
	f, e := os.Open(path)
	if os.IsNotExist(e) {
		return nil
	}
	if e != nil {
		return ErrState
	}
	defer f.Close()
	info, e := f.Stat()
	if e != nil || !privateFile(info) || info.Size() > maxSiteKeyFile {
		return ErrState
	}
	var fields map[string]json.RawMessage
	dec := json.NewDecoder(io.LimitReader(f, maxSiteKeyFile+1))
	var k siteKeyRecord
	if dec.Decode(&fields) != nil || dec.Decode(new(any)) != io.EOF || len(fields) != 4 ||
		json.Unmarshal(fields["version"], &k.Version) != nil || json.Unmarshal(fields["provider"], &k.Provider) != nil || json.Unmarshal(fields["set_at"], &k.SetAt) != nil {
		return ErrState
	}
	field := providerregistry.SiteKeyField(k.Provider)
	if k.Version == 1 {
		field = "key"
	}
	if json.Unmarshal(fields[field], &k.Key) != nil || !validSiteKeyRecord(k) {
		return ErrState
	}
	if !offer {
		if a.removeSiteKeyFile() != nil {
			return ErrState
		}
		a.log.Warn("site_ai_key", "outcome", "removed", "reason", "unfinished_change")
		return nil
	}
	if !allows(k.Provider) {
		return ErrState
	}
	a.siteKey = &k
	return nil
}

func validSiteKeyRecord(k siteKeyRecord) bool {
	at, e := time.Parse(time.RFC3339, k.SetAt)
	return (k.Version == 1 || k.Version == 2) && providerregistry.ValidSiteKey(k.Provider, k.Key) && e == nil && at.UTC().Format(time.RFC3339) == k.SetAt
}

func (a *Manager) writeSiteKeyFile(k siteKeyRecord) error {
	b, e := json.Marshal(map[string]any{
		"version": k.Version, "provider": k.Provider, "set_at": k.SetAt,
		providerregistry.SiteKeyField(k.Provider): k.Key,
	})
	if e != nil {
		return e
	}
	dir := filepath.Dir(a.siteKeyFile)
	f, e := os.CreateTemp(dir, ".site-ai-key-*")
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
	if e = os.Rename(f.Name(), a.siteKeyFile); e != nil {
		return e
	}
	// Once renamed, the new key is the stored one even if the directory
	// sync fails.
	if syncDir(dir) != nil {
		a.log.Warn("site_ai_key", "outcome", "degraded", "reason", "directory_sync_failed")
	}
	return nil
}

func (a *Manager) removeSiteKeyFile() error {
	if e := os.Remove(a.siteKeyFile); e != nil && !os.IsNotExist(e) {
		return e
	}
	return syncDir(filepath.Dir(a.siteKeyFile))
}

func syncDir(dir string) error {
	d, e := os.Open(dir)
	if e != nil {
		return e
	}
	defer d.Close()
	return d.Sync()
}

// ModelViewLocked returns display metadata, not the credential. The caller
// holds the shared state lock when reading it with the onboarding offer.
func (a *Manager) ModelViewLocked() *ModelView {
	if a == nil {
		return nil
	}
	return a.siteKey.view()
}

func (a *Manager) ModelView() *ModelView {
	if a == nil {
		return nil
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.ModelViewLocked()
}

// ModelSeedLocked snapshots the credential for the binding-creating login.
// SeedForPerson must decide whether to send it or an iron token.
func (a *Manager) ModelSeedLocked() *ModelSeed {
	if a == nil || a.siteKey == nil {
		return nil
	}
	return &ModelSeed{Provider: a.siteKey.Provider, Key: a.siteKey.Key, record: *a.siteKey}
}

// SetModelLocked writes the key and asks the caller to commit its onboarding
// offer. The caller holds the shared lock; the callback must not reenter Manager.
func (a *Manager) SetModelLocked(provider, key string, commitOffer func() error) (*ModelView, error) {
	if !providerregistry.ValidSiteKey(provider, key) {
		return nil, ErrInvalidKey
	}
	record := siteKeyRecord{Version: 2, Provider: provider, Key: key, SetAt: a.now().UTC().Format(time.RFC3339)}
	// Remember the fingerprint before writing the key so any copy can be recognized.
	if err := a.recordKeyLocked(record); err != nil {
		return nil, err
	}
	if err := a.writeSiteKeyFile(record); err != nil {
		return nil, err
	}
	if err := commitOffer(); err != nil {
		a.removeModelLocked()
		return nil, err
	}
	a.siteKey = &record
	return record.view(), nil
}

// DeleteModelLocked runs after the caller has committed the new offer.
// The offer is the commit point, so a failed unlink is repaired at next start.
func (a *Manager) DeleteModelLocked() { a.siteKey = nil; a.removeModelLocked() }

func (a *Manager) removeModelLocked() {
	if a.removeSiteKeyFile() != nil {
		a.log.Warn("site_ai_key", "outcome", "degraded", "reason", "unfinished_change")
	}
}
