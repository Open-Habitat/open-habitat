package sitekeys

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sync"
	"time"
)

const (
	SearchCopyPath  = "/internal/v1/web-search/site-key"
	SearchCheckPath = "/internal/v1/web-search/key-check"
)

// A key the administrator's daemon could not confirm is not stored. These
// carry the codes the person's own save answers with.
var (
	ErrSearchRejected    = &Error{"search_key_rejected"}
	ErrSearchLimited     = &Error{"search_limit_reached"}
	ErrSearchUnavailable = &Error{"search_unavailable"}
)

// searchKeyShape and the backends are the daemon's rules
// (web_search_key_linux.go). Only Brave is settable until Staan's coverage
// has been checked; a stored record may name either.
var searchKeyShape = regexp.MustCompile(`^[A-Za-z0-9_-]{16,256}$`)
var searchBackendNames = []string{"brave", "staan"}

func ValidSearchKey(key string) bool { return searchKeyShape.MatchString(key) }

func SettableSearchBackend(b string) bool { return b == "brave" }

type searchKeyRecord struct {
	Version int    `json:"version"`
	Backend string `json:"backend"`
	Key     string `json:"key"`
	SetAt   string `json:"set_at"`
}

type SearchView struct {
	Backend string `json:"backend"`
	Suffix  string `json:"suffix"`
	SetAt   string `json:"set_at"`
}

func (k *searchKeyRecord) view() *SearchView {
	if k == nil {
		return nil
	}
	return &SearchView{Backend: k.Backend, Suffix: k.Key[len(k.Key)-4:], SetAt: k.SetAt}
}

func validSearchKeyRecord(k searchKeyRecord) bool {
	return k.Version == 1 && ValidSearchKey(k.Key) && slices.Contains(searchBackendNames, k.Backend) && validRFC3339(k.SetAt)
}

// siteSearch is the gateway's state for the site's web search key.
type siteSearch struct {
	file string
	key  *searchKeyRecord
	// ops runs one set and its gives at a time.
	ops chan struct{}
}

func (a *Manager) searchKeyFile() string {
	if a.siteKeyFile == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(a.siteKeyFile), "site-search-key.json")
}

// loadSiteSearchKey reads the key once at startup. A file that is not the
// gateway's private record fails startup closed, like the other site keys.
func (a *Manager) loadSiteSearchKey() error {
	a.search = siteSearch{file: a.searchKeyFile(), ops: make(chan struct{}, 1)}
	if a.search.file == "" {
		return nil
	}
	f, e := os.Open(a.search.file)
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
	var k searchKeyRecord
	dec := json.NewDecoder(io.LimitReader(f, maxSiteKeyFile+1))
	dec.DisallowUnknownFields()
	if dec.Decode(&k) != nil || dec.Decode(new(any)) != io.EOF || !validSearchKeyRecord(k) {
		return ErrState
	}
	a.search.key = &k
	return nil
}

func (a *Manager) writeSearchKeyFile(k searchKeyRecord) error {
	b, e := json.Marshal(k)
	if e != nil {
		return e
	}
	dir := filepath.Dir(a.search.file)
	f, e := os.CreateTemp(dir, ".site-search-key-*")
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
	if e = os.Rename(f.Name(), a.search.file); e != nil {
		return e
	}
	if syncDir(dir) != nil {
		a.log.Warn("site_search_key", "outcome", "degraded", "reason", "directory_sync_failed")
	}
	return nil
}

func (a *Manager) SearchView() *SearchView {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.search.key.view()
}

func (a *Manager) siteSearchKeyCopy() *searchKeyRecord {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.search.key == nil || !a.healthy() {
		return nil
	}
	k := *a.search.key
	return &k
}

func (a *Manager) lockSearchRotation(ctx context.Context) (func(), error) {
	return lockOps(ctx, a.search.ops)
}

// checkSearch asks caller's own daemon to make one trial search with
// key at backend. The daemon stores nothing; the gateway itself never sends
// the key to the service.
func (a *Manager) checkSearch(ctx context.Context, caller, backend, key string, route Route) error {
	if !ValidSearchKey(key) || !SettableSearchBackend(backend) {
		return ErrInvalidKey
	}
	target, _, err := route(ctx, caller)
	outcome := "not_reached"
	if err == nil {
		outcome = a.trialSearch(ctx, target, backend, key)
	}
	a.log.Info("site_search_key_check", "outcome", outcome, "backend", backend, "actor", actorFor(caller))
	return searchOutcomeError(outcome)
}

// TrialSearch asks target's own daemon for one trial search: works,
// rejected, limited or unavailable, or unknown if it did not answer so.
func (a *Manager) trialSearch(ctx context.Context, target Person, backend, key string) string {
	body, _ := json.Marshal(map[string]any{"schema_version": 1, "backend": backend, "key": key})
	b, err := target.post(ctx, SearchCheckPath, body)
	var reply struct {
		SchemaVersion int    `json:"schema_version"`
		Outcome       string `json:"outcome"`
	}
	if err == nil && json.Unmarshal(b, &reply) == nil && reply.SchemaVersion == 1 && slices.Contains([]string{"works", "rejected", "limited", "unavailable"}, reply.Outcome) {
		return reply.Outcome
	}
	return "unknown"
}

func searchOutcomeError(outcome string) error {
	switch outcome {
	case "works":
		return nil
	case "rejected":
		return ErrSearchRejected
	case "limited":
		return ErrSearchLimited
	}
	return ErrSearchUnavailable
}

// SetSearch stores the checked key. caller is the browser
// administrator.
func (a *Manager) setSearch(caller, backend, key string, guard Guard) (*SearchView, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.search.file == "" || !a.healthy() {
		return nil, ErrState
	}
	if err := guard(); err != nil {
		return nil, err
	}
	record := searchKeyRecord{Version: 1, Backend: backend, Key: key, SetAt: a.now().UTC().Format(time.RFC3339)}
	if !validSearchKeyRecord(record) || !SettableSearchBackend(backend) {
		return nil, ErrInvalidKey
	}
	if e := a.writeSearchKeyFile(record); e != nil {
		return nil, e
	}
	a.search.key = &record
	a.log.Info("site_search_key", "outcome", "accepted", "reason", "set", "backend", backend, "actor", actorFor(caller))
	return record.view(), nil
}

// DeleteSearch removes the key. People keep their copies; only
// revoking the key at the search service stops them.
func (a *Manager) DeleteSearch(caller string, guard Guard) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.search.file == "" || !a.healthy() {
		return ErrState
	}
	if err := guard(); err != nil {
		return err
	}
	if e := os.Remove(a.search.file); e != nil && !os.IsNotExist(e) {
		return e
	}
	a.search.key = nil
	if syncDir(filepath.Dir(a.search.file)) != nil {
		a.log.Warn("site_search_key", "outcome", "degraded", "reason", "directory_sync_failed")
	}
	a.log.Info("site_search_key", "outcome", "accepted", "reason", "delete", "actor", actorFor(caller))
	return nil
}

// giveSearchKey asks target's own daemon to take a copy of k and returns
// its one word, not_reached or unknown. Nothing is retried. Where iron runs
// (behindIron, decided once for a whole set so that an iron that stops half
// way never turns later gifts into the key) the copy is the person's proxy
// token, with the key's last four characters.
func (a *Manager) giveSearchKey(ctx context.Context, target Person, k searchKeyRecord, behindIron bool) string {
	gift := map[string]any{"schema_version": 1, "key": k.Key, "backend": k.Backend}
	if behindIron && k.Backend == "brave" {
		token, err := a.iron.Token(ctx, target.Subject)
		if err != nil {
			// The real key is never given instead: the person has none until
			// the next set, when iron is back.
			a.log.Warn("site_search_key_give", "outcome", "degraded", "reason", "iron_token_unavailable", "subject", target.Subject)
			return "unknown"
		}
		gift["key"], gift["suffix"], gift["source"] = token, k.Key[len(k.Key)-4:], "site"
	}
	body, _ := json.Marshal(gift)
	b, err := target.post(ctx, SearchCopyPath, body)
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
	a.log.Info("site_search_key_give", "outcome", outcome, "subject", target.Subject, "user", target.Username)
	return outcome
}

// GiveSearchAtFirstLogin hands the site's key to the person whose
// account this login created. It runs after the login has answered and
// changes nothing about it.
func (a *Manager) GiveSearchAtFirstLogin(target Person) {
	k := a.siteSearchKeyCopy()
	if k == nil {
		return
	}
	behindIron, ironDown := a.IronMode()
	if ironDown {
		// The next set reaches this person.
		a.log.Warn("site_search_key_give", "outcome", "degraded", "reason", "iron_down", "subject", target.Subject)
		return
	}
	go a.giveSearchKey(context.Background(), target, *k, behindIron)
}

// giveSearchToJoined offers the stored key to every joined person, four
// at a time. A person not reached is given it by the next set.
func (a *Manager) giveSearchToJoined(ctx context.Context, behindIron bool, joined Joined, route Route) (GiveCounts, error) {
	k := a.siteSearchKeyCopy()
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
				outcome = a.giveSearchKey(ctx, target, *k, behindIron)
			}
			mu.Lock()
			counts[outcome]++
			mu.Unlock()
		}()
	}
	wg.Wait()
	return counts, nil
}

// SaveOwnSearch has the person's daemon try the key, then files it behind
// iron and gives the daemon only the token.
func (a *Manager) SaveOwnSearch(ctx context.Context, target Person, backend, key string) error {
	if err := searchOutcomeError(a.trialSearch(ctx, target, backend, key)); err != nil {
		return err
	}

	token, err := a.iron.Token(ctx, target.Subject)
	if err == nil {
		err = a.iron.SetOwn(ctx, target.Subject, ironproxy.Search, key)
	}
	if err != nil {
		return ErrIronDown
	}
	gift, _ := json.Marshal(map[string]any{"schema_version": 1, "key": token, "backend": backend, "suffix": key[len(key)-4:], "source": "own"})
	reply, err := target.post(ctx, SearchCopyPath, gift)
	var given struct {
		Outcome string `json:"outcome"`
	}
	if err != nil || json.Unmarshal(reply, &given) != nil || given.Outcome != "saved" {
		return errors.New("search daemon unavailable")
	}
	return nil
}

// RotateSearch fixes the delivery mode once, before the trial. A reload
// failure cannot make later gifts fall back to the literal key.
func (a *Manager) RotateSearch(ctx context.Context, caller, backend, key string, guard Guard, joined Joined, route Route) (*SearchView, GiveCounts, error) {
	ctx = context.WithoutCancel(ctx)
	unlock, err := a.lockSearchRotation(ctx)
	if err != nil {
		return nil, nil, err
	}
	defer unlock()
	behind, down := a.IronMode()
	if down {
		return nil, nil, ErrSearchUnavailable
	}
	if err := a.checkSearch(ctx, caller, backend, key, route); err != nil {
		return nil, nil, err
	}
	view, err := a.setSearch(caller, backend, key, guard)
	if err != nil {
		return nil, nil, err
	}
	if behind {
		a.ApplyIron(ctx, "site_key_set")
	}
	given, err := a.giveSearchToJoined(ctx, behind, joined, route)
	if err != nil {
		// The key committed but distribution wasn't confirmed. A concurrent
		// deletion is answered as what is stored now, not a successful set.
		reason := "access_list_unavailable"
		if errors.Is(err, ErrUnavailable) {
			reason = "key_removed"
		}
		a.log.Warn("site_search_key_give", "outcome", "degraded", "reason", reason)
		return a.SearchView(), nil, nil
	}
	return view, given, nil
}
