package sitekeys

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
	"io"
	"maps"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"time"
)

// The site key's copies (ADR 0030): the gateway's own record of which site
// key it gave whom and when, at the sign-in that created an account or
// later by an administrator. It holds salted fingerprints, never a key, so
// a key the site no longer stores can still be recognised in a person's Pi
// by that person's own daemon, which compares them in its own UID. It says
// what the site gave, not what anyone's Pi holds now.
//
// It is a gateway-UID 0600 file of its own beside the key file, outside
// administration state (whose digest enters upgrade proofs), and it outlives
// the key: removing the key leaves the copies with their people, and the
// next key replaces them.

const (
	maxLedgerKeys   = 32
	maxLedgerCopies = 4096
	maxLedgerFile   = 1 << 20
)

type siteKeyLedger struct {
	Version int    `json:"version"`
	Salt    string `json:"salt"`
	// Keys are the site keys the gateway has stored, oldest first.
	Keys []ledgerKey `json:"keys"`
	// Copies is each person's latest copy, by GitHub subject.
	Copies map[string]ledgerCopy `json:"copies"`
}
type ledgerKey struct {
	Fingerprint string `json:"fingerprint"`
	Provider    string `json:"provider"`
	Suffix      string `json:"suffix"`
	SetAt       string `json:"set_at"`
}
type ledgerCopy struct {
	Fingerprint string `json:"fingerprint"`
	Provider    string `json:"provider"`
	At          string `json:"at"`
}

type ledgerRef struct{ provider, fingerprint string }

func (k ledgerKey) ref() ledgerRef  { return ledgerRef{k.Provider, k.Fingerprint} }
func (c ledgerCopy) ref() ledgerRef { return ledgerRef{c.Provider, c.Fingerprint} }

var ledgerHex = regexp.MustCompile(`^[0-9a-f]{64}$`)
var ledgerSuffix = regexp.MustCompile(`^[A-Za-z0-9_-]{4}$`)

func siteKeyFingerprint(salt, key string) string {
	b, _ := hex.DecodeString(salt)
	m := hmac.New(sha256.New, b)
	m.Write([]byte(key))
	return hex.EncodeToString(m.Sum(nil))
}

func validRFC3339(s string) bool {
	at, e := time.Parse(time.RFC3339, s)
	return e == nil && at.UTC().Format(time.RFC3339) == s
}

func validLedger(l siteKeyLedger) bool {
	if l.Version != 1 || !ledgerHex.MatchString(l.Salt) || l.Keys == nil || len(l.Keys) > maxLedgerKeys || l.Copies == nil || len(l.Copies) > maxLedgerCopies {
		return false
	}
	known := map[ledgerRef]bool{}
	for _, k := range l.Keys {
		if !ledgerHex.MatchString(k.Fingerprint) || known[k.ref()] || !providerregistry.SiteKeyRoute(k.Provider) || !ledgerSuffix.MatchString(k.Suffix) || !validRFC3339(k.SetAt) {
			return false
		}
		known[k.ref()] = true
	}
	for who, c := range l.Copies {
		if !subject.Valid(who) || !known[c.ref()] || !validRFC3339(c.At) {
			return false
		}
	}
	return true
}

func (a *Manager) ledgerFile() string {
	if a.siteKeyFile == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(a.siteKeyFile), "site-ai-key-copies.json")
}

// loadSiteKeyLedger reads the record once at startup, after the key. A file
// that is not the gateway's private record fails startup closed; a missing
// one is an empty record whose salt is made at its first write.
func (a *Manager) loadSiteKeyLedger() error {
	a.ledger = siteKeyLedger{Version: 1, Keys: []ledgerKey{}, Copies: map[string]ledgerCopy{}}
	path := a.ledgerFile()
	if path == "" {
		return nil
	}
	f, e := os.Open(path)
	if os.IsNotExist(e) {
		return a.knowStoredKeyLocked()
	}
	if e != nil {
		return ErrState
	}
	defer f.Close()
	info, e := f.Stat()
	if e != nil || !privateFile(info) || info.Size() > maxLedgerFile {
		return ErrState
	}
	var l siteKeyLedger
	dec := json.NewDecoder(io.LimitReader(f, maxLedgerFile+1))
	dec.DisallowUnknownFields()
	if dec.Decode(&l) != nil || dec.Decode(new(any)) != io.EOF {
		return ErrState
	}
	// Older records could only record a fingerprint once. Its key entry
	// supplies the route for copies made before the route was recorded here.
	for id, copy := range l.Copies {
		if copy.Provider != "" {
			continue
		}
		for _, key := range l.Keys {
			if copy.Fingerprint == key.Fingerprint {
				if copy.Provider != "" {
					return ErrState
				}
				copy.Provider = key.Provider
			}
		}
		l.Copies[id] = copy
	}
	if !validLedger(l) {
		return ErrState
	}
	a.ledger = l
	return a.knowStoredKeyLocked()
}

// knowStoredKeyLocked makes sure the stored key is among the known keys, in
// memory; the next write persists it. A key stored before this record
// existed is recognised the same way.
func (a *Manager) knowStoredKeyLocked() error {
	if a.siteKey == nil {
		return nil
	}
	next, e := a.ledgerBaseLocked()
	if e != nil {
		return e
	}
	a.ledger = withKnownKey(next, *a.siteKey)
	return nil
}

func (a *Manager) secretHex() (string, error) {
	b := make([]byte, 32)
	if _, e := io.ReadFull(a.random, b); e != nil {
		return "", e
	}
	return hex.EncodeToString(b), nil
}

// withKnownKey returns l with k among its keys, dropping the oldest key, and
// the copies of it, beyond the bound.
func withKnownKey(l siteKeyLedger, k siteKeyRecord) siteKeyLedger {
	fp := siteKeyFingerprint(l.Salt, k.Key)
	next := cloneLedger(l)
	for _, known := range next.Keys {
		if known.ref() == (ledgerRef{k.Provider, fp}) {
			return next
		}
	}
	next.Keys = append(next.Keys, ledgerKey{Fingerprint: fp, Provider: k.Provider, Suffix: k.Key[len(k.Key)-4:], SetAt: k.SetAt})
	for len(next.Keys) > maxLedgerKeys {
		dropped := next.Keys[0].ref()
		next.Keys = next.Keys[1:]
		maps.DeleteFunc(next.Copies, func(_ string, c ledgerCopy) bool { return c.ref() == dropped })
	}
	return next
}

func cloneLedger(l siteKeyLedger) siteKeyLedger {
	l.Keys = append([]ledgerKey{}, l.Keys...)
	l.Copies = maps.Clone(l.Copies)
	if l.Copies == nil {
		l.Copies = map[string]ledgerCopy{}
	}
	return l
}

// commitLedgerLocked writes next and makes it the record. Call under mu.
func (a *Manager) commitLedgerLocked(next siteKeyLedger) error {
	path := a.ledgerFile()
	if path == "" {
		a.ledger = next
		return nil
	}
	if !validLedger(next) {
		return ErrState
	}
	b, e := json.Marshal(next)
	if e != nil {
		return e
	}
	dir := filepath.Dir(path)
	f, e := os.CreateTemp(dir, ".site-ai-key-copies-*")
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
	if e = os.Rename(f.Name(), path); e != nil {
		return e
	}
	a.ledger = next
	if syncDir(dir) != nil {
		a.log.Warn("site_ai_key_copies", "outcome", "degraded", "reason", "directory_sync_failed")
	}
	return nil
}

// ledgerBaseLocked is a copy of the record to change, with its salt made.
// Call under mu.
func (a *Manager) ledgerBaseLocked() (siteKeyLedger, error) {
	next := cloneLedger(a.ledger)
	next.Version = 1
	if next.Salt == "" {
		salt, e := a.secretHex()
		if e != nil {
			return siteKeyLedger{}, e
		}
		next.Salt = salt
	}
	return next, nil
}

// recordKeyLocked adds a newly stored key to the known keys. Call under mu.
func (a *Manager) recordKeyLocked(k siteKeyRecord) error {
	next, e := a.ledgerBaseLocked()
	if e != nil {
		return e
	}
	return a.commitLedgerLocked(withKnownKey(next, k))
}

// recordCopyLocked notes that subject now holds a copy of k, or, with given
// false, that their own credential means they hold no site copy of this
// route. A refusal says nothing about a copy of a different route. Call under mu.
func (a *Manager) recordCopyLocked(subject string, k siteKeyRecord, given bool) error {
	if previous, had := a.ledger.Copies[subject]; !given && (!had || previous.Provider != k.Provider) {
		return nil
	}
	next, e := a.ledgerBaseLocked()
	if e != nil {
		return e
	}
	next = withKnownKey(next, k)
	if given {
		next.Copies[subject] = ledgerCopy{Fingerprint: siteKeyFingerprint(next.Salt, k.Key), Provider: k.Provider, At: a.now().UTC().Format(time.RFC3339)}
	} else {
		delete(next.Copies, subject)
	}
	if len(next.Copies) > maxLedgerCopies {
		return ErrState
	}
	return a.commitLedgerLocked(next)
}

// siteKeyMaterial is what a check or a write sends a person's daemon for
// provider: the salt, the stored key's fingerprint and the fingerprints of
// every earlier site key of the same provider. Call under mu.
type siteKeyMaterial struct {
	Salt, Current string
	Earlier       []string
}

func (a *Manager) siteKeyMaterialLocked(k siteKeyRecord) siteKeyMaterial {
	l := withKnownKey(a.ledger, k)
	m := siteKeyMaterial{Salt: l.Salt, Current: siteKeyFingerprint(l.Salt, k.Key), Earlier: []string{}}
	for _, known := range l.Keys {
		if known.Provider == k.Provider && known.Fingerprint != m.Current {
			m.Earlier = append(m.Earlier, known.Fingerprint)
		}
	}
	return m
}

// CopyView is one person's copy as administrators and that person see it.
type CopyView struct {
	Provider string `json:"provider"`
	Suffix   string `json:"suffix"`
	At       string `json:"at"`
	// Current: the copy is of the key the site stores now.
	Current bool `json:"current"`
}

func (a *Manager) CopyViewLocked(subject string) *CopyView {
	c, ok := a.ledger.Copies[subject]
	if !ok {
		return nil
	}
	for _, k := range a.ledger.Keys {
		if k.ref() == c.ref() {
			current := a.siteKey != nil && a.siteKey.Provider == c.Provider && siteKeyFingerprint(a.ledger.Salt, a.siteKey.Key) == c.Fingerprint
			return &CopyView{Provider: k.Provider, Suffix: k.Suffix, At: c.At, Current: current}
		}
	}
	return nil
}

func (a *Manager) CopyView(subject string) *CopyView {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.CopyViewLocked(subject)
}

// staleHoldersLocked are the people whose recorded copy is of an earlier key
// of the stored key's provider: the people a new key replaces. Call under mu.
func (a *Manager) staleHoldersLocked() []string {
	if a.siteKey == nil {
		return nil
	}
	m := a.siteKeyMaterialLocked(*a.siteKey)
	var out []string
	for subject, c := range a.ledger.Copies {
		if c.Provider == a.siteKey.Provider && slices.Contains(m.Earlier, c.Fingerprint) {
			out = append(out, subject)
		}
	}
	slices.Sort(out)
	return out
}

// CopyHolders is everyone the record says holds a copy the site gave.
func (a *Manager) CopyHolders() []string {
	a.mu.Lock()
	defer a.mu.Unlock()
	out := slices.Collect(maps.Keys(a.ledger.Copies))
	slices.Sort(out)
	return out
}
func (a *Manager) ReplacedBy(provider, key string) []string {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.ledger.Salt == "" {
		return []string{}
	}
	fp := siteKeyFingerprint(a.ledger.Salt, key)
	out := []string{}
	for subject, c := range a.ledger.Copies {
		for _, known := range a.ledger.Keys {
			if known.ref() == c.ref() && known.Provider == provider && known.Fingerprint != fp {
				out = append(out, subject)
			}
		}
	}
	slices.Sort(out)
	return out
}

func (a *Manager) RecordFirstCopy(who string, seed *ModelSeed) error {
	if seed == nil {
		return nil
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.recordCopyLocked(who, seed.record, true)
}

// ForgetCopyLocked removes tracking only; it cannot recall a literal copy.
func (a *Manager) ForgetCopyLocked(who string) error {
	if _, ok := a.ledger.Copies[who]; !ok {
		return nil
	}
	next, err := a.ledgerBaseLocked()
	if err != nil {
		return err
	}
	delete(next.Copies, who)
	return a.commitLedgerLocked(next)
}
