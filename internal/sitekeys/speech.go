package sitekeys

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sync"
	"time"
)

const (
	SpeechCopyPath  = "/internal/v1/speech/site-key"
	SpeechCheckPath = "/internal/v1/speech/key-check"
)

// A key the administrator's daemon could not confirm is not stored. These
// carry the codes the person's own save answers with.
var (
	ErrSpeechRejected    = &Error{"speech_key_rejected"}
	ErrSpeechLimited     = &Error{"speech_limit_reached"}
	ErrSpeechUnavailable = &Error{"speech_unavailable"}
)

// sonioxKeyShape, ValidSpeechKey and speechRegionNames are the daemon's
// rules (speech_linux.go).
var sonioxKeyShape = regexp.MustCompile(`^(?:[A-Za-z0-9_-]+\.){0,3}[A-Za-z0-9_-]{4,}$`)
var speechRegionNames = []string{"us", "eu"}

func ValidSpeechKey(key string) bool {
	return len(key) >= 16 && len(key) <= 256 && sonioxKeyShape.MatchString(key)
}

// speechGiven are the daemon's words; not_reached when nothing was sent,
// unknown when the daemon did not answer.
var speechGiven = []string{"seeded", "replaced", "already_current", "kept"}

type speechKeyRecord struct {
	Version int    `json:"version"`
	Region  string `json:"region"`
	Key     string `json:"key"`
	SetAt   string `json:"set_at"`
}

type SpeechView struct {
	Region string `json:"region"`
	Suffix string `json:"suffix"`
	SetAt  string `json:"set_at"`
}

func (k *speechKeyRecord) view() *SpeechView {
	if k == nil {
		return nil
	}
	return &SpeechView{Region: k.Region, Suffix: k.Key[len(k.Key)-4:], SetAt: k.SetAt}
}

func validSpeechKeyRecord(k speechKeyRecord) bool {
	return k.Version == 1 && ValidSpeechKey(k.Key) && slices.Contains(speechRegionNames, k.Region) && validRFC3339(k.SetAt)
}

// siteSpeech is the gateway's state for the site's Soniox key.
type siteSpeech struct {
	file string
	key  *speechKeyRecord
	// ops runs one set and its gives at a time.
	ops chan struct{}
}

func (a *Manager) speechKeyFile() string {
	if a.siteKeyFile == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(a.siteKeyFile), "site-soniox-key.json")
}

// loadSiteSpeechKey reads the key once at startup. A file that is not the
// gateway's private record fails startup closed, like the AI key's.
func (a *Manager) loadSiteSpeechKey() error {
	a.speech = siteSpeech{file: a.speechKeyFile(), ops: make(chan struct{}, 1)}
	if a.speech.file == "" {
		return nil
	}
	f, e := os.Open(a.speech.file)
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
	var k speechKeyRecord
	dec := json.NewDecoder(io.LimitReader(f, maxSiteKeyFile+1))
	dec.DisallowUnknownFields()
	if dec.Decode(&k) != nil || dec.Decode(new(any)) != io.EOF || !validSpeechKeyRecord(k) {
		return ErrState
	}
	a.speech.key = &k
	return nil
}

func (a *Manager) writeSpeechKeyFile(k speechKeyRecord) error {
	b, e := json.Marshal(k)
	if e != nil {
		return e
	}
	dir := filepath.Dir(a.speech.file)
	f, e := os.CreateTemp(dir, ".site-soniox-key-*")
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
	if e = os.Rename(f.Name(), a.speech.file); e != nil {
		return e
	}
	if syncDir(dir) != nil {
		a.log.Warn("site_speech_key", "outcome", "degraded", "reason", "directory_sync_failed")
	}
	return nil
}

func (a *Manager) SpeechView() *SpeechView {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.speech.key.view()
}

func (a *Manager) siteSpeechKeyCopy() *speechKeyRecord {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.speech.key == nil || !a.healthy() {
		return nil
	}
	k := *a.speech.key
	return &k
}

func (a *Manager) lockSpeechRotation(ctx context.Context) (func(), error) {
	return lockOps(ctx, a.speech.ops)
}

// checkSpeech asks caller's own daemon which region key works in.
// The daemon mints one temporary key with it, drops it and stores nothing;
// the gateway itself never sends the key to Soniox.
func (a *Manager) checkSpeech(ctx context.Context, caller, key string, route Route) (string, error) {
	if !ValidSpeechKey(key) {
		return "", ErrInvalidKey
	}
	target, _, err := route(ctx, caller)
	outcome := "not_reached"
	var region string
	if err == nil {
		body, _ := json.Marshal(map[string]any{"schema_version": 1, "key": key})
		b, err := target.post(ctx, SpeechCheckPath, body)
		outcome = "unknown"
		var reply struct {
			SchemaVersion int    `json:"schema_version"`
			Outcome       string `json:"outcome"`
			Region        string `json:"region"`
		}
		if err == nil && json.Unmarshal(b, &reply) == nil && reply.SchemaVersion == 1 {
			switch {
			case reply.Outcome == "works" && slices.Contains(speechRegionNames, reply.Region):
				outcome, region = reply.Outcome, reply.Region
			case reply.Outcome == "rejected" || reply.Outcome == "limited" || reply.Outcome == "unavailable":
				outcome = reply.Outcome
			}
		}
	}
	a.log.Info("site_speech_key_check", "outcome", outcome, "region", region, "actor", actorFor(caller))
	switch outcome {
	case "works":
		return region, nil
	case "rejected":
		return "", ErrSpeechRejected
	case "limited":
		return "", ErrSpeechLimited
	}
	return "", ErrSpeechUnavailable
}

// SetSpeech stores the key with the region its check found. caller
// is the browser administrator.
func (a *Manager) setSpeech(caller, region, key string, guard Guard) (*SpeechView, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.speech.file == "" || !a.healthy() {
		return nil, ErrState
	}
	if err := guard(); err != nil {
		return nil, err
	}
	record := speechKeyRecord{Version: 1, Region: region, Key: key, SetAt: a.now().UTC().Format(time.RFC3339)}
	if !validSpeechKeyRecord(record) {
		return nil, ErrInvalidKey
	}
	if e := a.writeSpeechKeyFile(record); e != nil {
		return nil, e
	}
	a.speech.key = &record
	a.log.Info("site_speech_key", "outcome", "accepted", "reason", "set", "region", region, "actor", actorFor(caller))
	return record.view(), nil
}

// DeleteSpeech removes the key. People keep their copies; only
// revoking the key at Soniox stops them.
func (a *Manager) DeleteSpeech(caller string, guard Guard) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.speech.file == "" || !a.healthy() {
		return ErrState
	}
	if err := guard(); err != nil {
		return err
	}
	if e := os.Remove(a.speech.file); e != nil && !os.IsNotExist(e) {
		return e
	}
	a.speech.key = nil
	if syncDir(filepath.Dir(a.speech.file)) != nil {
		a.log.Warn("site_speech_key", "outcome", "degraded", "reason", "directory_sync_failed")
	}
	a.log.Info("site_speech_key", "outcome", "accepted", "reason", "delete", "actor", actorFor(caller))
	return nil
}

// giveSpeechKey asks target's own daemon to take a copy of k and returns
// its one word, not_reached or unknown. Nothing is retried.
func (a *Manager) giveSpeechKey(ctx context.Context, target Person, k speechKeyRecord) string {
	body, _ := json.Marshal(map[string]any{"schema_version": 1, "key": k.Key, "region": k.Region})
	b, err := target.post(ctx, SpeechCopyPath, body)
	outcome := "unknown"
	switch {
	case errors.Is(err, ErrNotSent):
		outcome = "not_reached"
	case err == nil:
		var reply struct {
			SchemaVersion int    `json:"schema_version"`
			Outcome       string `json:"outcome"`
		}
		if json.Unmarshal(b, &reply) == nil && reply.SchemaVersion == 1 && slices.Contains(speechGiven, reply.Outcome) {
			outcome = reply.Outcome
		}
	}
	a.log.Info("site_speech_key_give", "outcome", outcome, "subject", target.Subject, "user", target.Username)
	return outcome
}

// GiveSpeechAtFirstLogin hands the site's key to the person whose
// account this login created. It runs after the login has answered and
// changes nothing about it.
func (a *Manager) GiveSpeechAtFirstLogin(target Person) {
	k := a.siteSpeechKeyCopy()
	if k == nil {
		return
	}
	go a.giveSpeechKey(context.Background(), target, *k)
}

// GiveCounts says how many joined people got which answer.
type GiveCounts map[string]int

// giveSpeechToJoined offers the stored key to every joined person,
// four at a time. A person not reached is given it by the next set.
func (a *Manager) giveSpeechToJoined(ctx context.Context, joined Joined, route Route) (GiveCounts, error) {
	k := a.siteSpeechKeyCopy()
	if k == nil {
		return nil, ErrUnavailable
	}
	list, err := joined(ctx)
	if err != nil {
		return nil, err
	}
	counts := GiveCounts{}
	var mu sync.Mutex
	var wg sync.WaitGroup
	slots := make(chan struct{}, 4)
	for _, who := range list {
		wg.Add(1)
		go func() {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			outcome := "not_reached"
			if target, _, err := route(ctx, who); err == nil {
				outcome = a.giveSpeechKey(ctx, target, *k)
			}
			mu.Lock()
			counts[outcome]++
			mu.Unlock()
		}()
	}
	wg.Wait()
	return counts, nil
}

// RotateSpeech probes before storing, then distributes to joined people.
// A committed set outlives the initiating browser.
func (a *Manager) RotateSpeech(ctx context.Context, caller, key string, guard Guard, joined Joined, route Route) (*SpeechView, GiveCounts, error) {
	ctx = context.WithoutCancel(ctx)
	unlock, err := a.lockSpeechRotation(ctx)
	if err != nil {
		return nil, nil, err
	}
	defer unlock()
	region, err := a.checkSpeech(ctx, caller, key, route)
	if err != nil {
		return nil, nil, err
	}
	view, err := a.setSpeech(caller, region, key, guard)
	if err != nil {
		return nil, nil, err
	}
	given, err := a.giveSpeechToJoined(ctx, joined, route)
	if err != nil {
		given = nil
		a.log.Warn("site_speech_key_give", "outcome", "degraded", "reason", "access_list_unavailable")
	}
	return view, given, nil
}
