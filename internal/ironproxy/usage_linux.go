//go:build linux

package ironproxy

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

// The daily counts of site API key use. They belong to iron's own account:
// the database is private to it, written by this one process, and a call is
// admitted only after its count is on disk, so a crash or restart can lose an
// answer but never a charge. What leaves is the projection the gateway reads,
// which holds totals per day, person and service and nothing about a request.
//
// Beside them is whether the service still takes a key: how many calls it
// answered 401 or 403 per day and service, and the run of such answers that
// nothing but another one has followed. That is read from iron's own record
// after the call, so it is kept loosely: in memory first and on disk at the
// next tick, never in the way of a call or of iron's log.

// UsageRetentionDays is how many complete days are kept besides today.
const UsageRetentionDays = 30

const usageDay = "2006-01-02"

func (d Dir) usageDB() string { return filepath.Join(string(d), "site-api-usage.db") }

// UsagePath is the counts-only projection, readable by the gateway.
func (d Dir) UsagePath() string { return filepath.Join(string(d), "site-api-usage.json") }

type usageKey struct{ person, service string }
type usageCount struct{ admitted, refused int64 }

type admitRequest struct {
	key   usageKey
	limit int64 // negative: no limit
	reply chan admitReply
}

type admitReply struct {
	admitted bool
	err      error
}

// keyRun is an unbroken run of calls a service answered 401 or 403.
type keyRun struct {
	since, last time.Time
	failed      int64
}

type usageLedger struct {
	dir  Dir
	db   *sql.DB
	now  func() time.Time
	reqs chan admitRequest
	// flush asks run to save and publish now instead of at the next tick.
	flush chan chan struct{}
	stop  chan struct{}
	done  chan struct{}
	once  sync.Once

	// What the services said of their keys, written by whoever reads iron's
	// log and saved by run.
	healthMu  sync.Mutex
	runs      map[string]keyRun   // service to its current run
	runsDirty map[string]bool     // services whose run is not on disk
	denied    map[[2]string]int64 // day and service to refusals not on disk

	// Owned by run.
	day       string
	today     map[usageKey]usageCount
	published time.Time
	dirty     bool
}

var errUsageClosed = errors.New("usage ledger closed")

func openUsageLedger(dir Dir, now func() time.Time) (*usageLedger, error) {
	// FULL makes a commit wait for the disk. EXCLUSIVE keeps a second writer,
	// which would make the counts in memory wrong, from ever opening the file.
	db, err := sql.Open("sqlite", "file:"+dir.usageDB()+"?_pragma=busy_timeout(2000)&_pragma=journal_mode(WAL)&_pragma=synchronous(FULL)&_pragma=locking_mode(EXCLUSIVE)&_pragma=temp_store(MEMORY)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	if _, err = db.Exec(`CREATE TABLE IF NOT EXISTS usage(
		day TEXT NOT NULL, person TEXT NOT NULL, service TEXT NOT NULL,
		admitted INTEGER NOT NULL DEFAULT 0, refused INTEGER NOT NULL DEFAULT 0,
		PRIMARY KEY(day, person, service)) WITHOUT ROWID`); err != nil {
		db.Close()
		return nil, err
	}
	for _, table := range []string{
		`CREATE TABLE IF NOT EXISTS key_denied(
		day TEXT NOT NULL, service TEXT NOT NULL, denied INTEGER NOT NULL DEFAULT 0,
		PRIMARY KEY(day, service)) WITHOUT ROWID`,
		`CREATE TABLE IF NOT EXISTS key_runs(
		service TEXT PRIMARY KEY, since TEXT NOT NULL, last TEXT NOT NULL, failed INTEGER NOT NULL) WITHOUT ROWID`,
	} {
		if _, err = db.Exec(table); err != nil {
			db.Close()
			return nil, err
		}
	}
	l := &usageLedger{dir: dir, db: db, now: now, reqs: make(chan admitRequest), flush: make(chan chan struct{}), stop: make(chan struct{}), done: make(chan struct{}),
		runs: map[string]keyRun{}, runsDirty: map[string]bool{}, denied: map[[2]string]int64{}}
	if err = l.turn(now()); err != nil {
		db.Close()
		return nil, err
	}
	if err = l.readRuns(); err != nil {
		db.Close()
		return nil, err
	}
	l.saveHealth() // drops what readRuns did not keep
	_ = l.publish()
	go l.run()
	return l, nil
}

func (l *usageLedger) close() {
	l.once.Do(func() { close(l.stop); <-l.done; l.db.Close() })
}

// admit charges one call, or records that it was refused at limit. It
// returns only after the outcome is on disk.
func (l *usageLedger) admit(person, service string, limit int64) (bool, error) {
	req := admitRequest{usageKey{person, service}, limit, make(chan admitReply, 1)}
	select {
	case l.reqs <- req:
	case <-l.stop:
		return false, errUsageClosed
	}
	r := <-req.reply
	return r.admitted, r.err
}

// turn makes the counts in memory those of now's day and drops days past
// retention.
func (l *usageLedger) turn(now time.Time) error {
	day := now.Format(usageDay)
	oldest := now.AddDate(0, 0, -UsageRetentionDays).Format(usageDay)
	if _, err := l.db.Exec(`DELETE FROM usage WHERE day < ?`, oldest); err != nil {
		return err
	}
	if _, err := l.db.Exec(`DELETE FROM key_denied WHERE day < ?`, oldest); err != nil {
		return err
	}
	// A run nothing has added to for that long is of a service that is gone
	// or unused; it says nothing of the key now.
	l.healthMu.Lock()
	for service, run := range l.runs {
		if run.last.Format(usageDay) < oldest {
			delete(l.runs, service)
			l.runsDirty[service] = true
		}
	}
	l.healthMu.Unlock()
	rows, err := l.db.Query(`SELECT person, service, admitted, refused FROM usage WHERE day = ?`, day)
	if err != nil {
		return err
	}
	defer rows.Close()
	today := map[usageKey]usageCount{}
	for rows.Next() {
		var k usageKey
		var c usageCount
		if err = rows.Scan(&k.person, &k.service, &c.admitted, &c.refused); err != nil {
			return err
		}
		today[k] = c
	}
	if err = rows.Err(); err != nil {
		return err
	}
	l.day, l.today = day, today
	return nil
}

func (l *usageLedger) run() {
	defer close(l.done)
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	for {
		select {
		case <-l.stop:
			l.saveHealth()
			if l.dirty {
				_ = l.publish()
			}
			return
		case flushed := <-l.flush:
			l.saveHealth()
			_ = l.publish()
			close(flushed)
		case <-tick.C:
			l.saveHealth()
			// The day turns for the projection's readers even with no calls.
			if l.day != "" && l.now().Format(usageDay) != l.day && l.turn(l.now()) == nil {
				l.dirty = true
			}
			if l.dirty {
				_ = l.publish()
			}
		case first := <-l.reqs:
			batch := []admitRequest{first}
		more:
			for len(batch) < 512 {
				select {
				case next := <-l.reqs:
					batch = append(batch, next)
				default:
					break more
				}
			}
			l.commit(batch)
			if time.Since(l.published) > time.Second {
				_ = l.publish()
			}
		}
	}
}

// commit decides a batch against the counts in memory and writes the result
// in one transaction. Nobody is admitted unless it commits; after a failure
// the counts are read again from disk before anyone else is.
func (l *usageLedger) commit(batch []admitRequest) {
	fail := func(err error) {
		l.day = "" // what memory holds is no longer known to match the disk
		for _, r := range batch {
			r.reply <- admitReply{err: err}
		}
	}
	now := l.now()
	if now.Format(usageDay) != l.day {
		if err := l.turn(now); err != nil {
			fail(err)
			return
		}
	}
	next := map[usageKey]usageCount{}
	admitted := make([]bool, len(batch))
	for i, r := range batch {
		c, seen := next[r.key]
		if !seen {
			c = l.today[r.key]
		}
		if r.limit < 0 || c.admitted < r.limit {
			c.admitted++
			admitted[i] = true
		} else {
			c.refused++
		}
		next[r.key] = c
	}
	tx, err := l.db.Begin()
	if err != nil {
		fail(err)
		return
	}
	for k, c := range next {
		if _, err = tx.Exec(`INSERT INTO usage(day, person, service, admitted, refused) VALUES(?,?,?,?,?)
			ON CONFLICT(day, person, service) DO UPDATE SET admitted = excluded.admitted, refused = excluded.refused`,
			l.day, k.person, k.service, c.admitted, c.refused); err != nil {
			_ = tx.Rollback()
			fail(err)
			return
		}
	}
	if err = tx.Commit(); err != nil {
		fail(err)
		return
	}
	for k, c := range next {
		l.today[k] = c
	}
	l.dirty = true
	for i, r := range batch {
		r.reply <- admitReply{admitted: admitted[i]}
	}
}

func (l *usageLedger) readRuns() error {
	rows, err := l.db.Query(`SELECT service, since, last, failed FROM key_runs`)
	if err != nil {
		return err
	}
	defer rows.Close()
	oldest := l.now().AddDate(0, 0, -UsageRetentionDays).Format(usageDay)
	l.healthMu.Lock()
	defer l.healthMu.Unlock()
	for rows.Next() {
		var service, since, last string
		var run keyRun
		if err = rows.Scan(&service, &since, &last, &run.failed); err != nil {
			return err
		}
		run.since, _ = time.Parse(time.RFC3339Nano, since)
		run.last, _ = time.Parse(time.RFC3339Nano, last)
		// The same retention turn applies: a run older than the kept days
		// is not brought back by a restart.
		if !run.since.IsZero() && !run.last.IsZero() && run.failed > 0 && run.last.Format(usageDay) >= oldest {
			l.runs[service] = run
		} else {
			l.runsDirty[service] = true
		}
	}
	return rows.Err()
}

// answered records how a service answered one call made with its key:
// denied when the answer was 401 or 403, which adds to the service's run, and
// otherwise an answer that ends it. It only notes the fact in memory, so the
// reader of iron's log never waits for the disk.
func (l *usageLedger) answered(service string, denied bool) {
	now := l.now()
	l.healthMu.Lock()
	defer l.healthMu.Unlock()
	run, running := l.runs[service]
	switch {
	case denied:
		if !running {
			run.since = now
		}
		run.last, run.failed = now, run.failed+1
		l.runs[service] = run
		l.denied[[2]string{now.Format(usageDay), service}]++
	case running:
		delete(l.runs, service)
	default:
		return
	}
	l.runsDirty[service] = true
}

// saveHealth writes what answered noted since the last tick. A failure keeps
// it for the next one.
func (l *usageLedger) saveHealth() {
	l.healthMu.Lock()
	if len(l.runsDirty) == 0 && len(l.denied) == 0 {
		l.healthMu.Unlock()
		return
	}
	denied, dirty := l.denied, l.runsDirty
	runs := map[string]keyRun{}
	for service := range dirty {
		if run, ok := l.runs[service]; ok {
			runs[service] = run
		}
	}
	l.denied, l.runsDirty = map[[2]string]int64{}, map[string]bool{}
	l.healthMu.Unlock()
	err := func() error {
		tx, err := l.db.Begin()
		if err != nil {
			return err
		}
		for k, n := range denied {
			if _, err = tx.Exec(`INSERT INTO key_denied(day, service, denied) VALUES(?,?,?)
				ON CONFLICT(day, service) DO UPDATE SET denied = denied + excluded.denied`, k[0], k[1], n); err != nil {
				_ = tx.Rollback()
				return err
			}
		}
		for service := range dirty {
			if run, ok := runs[service]; ok {
				_, err = tx.Exec(`INSERT INTO key_runs(service, since, last, failed) VALUES(?,?,?,?)
					ON CONFLICT(service) DO UPDATE SET since = excluded.since, last = excluded.last, failed = excluded.failed`,
					service, run.since.Format(time.RFC3339Nano), run.last.Format(time.RFC3339Nano), run.failed)
			} else {
				_, err = tx.Exec(`DELETE FROM key_runs WHERE service = ?`, service)
			}
			if err != nil {
				_ = tx.Rollback()
				return err
			}
		}
		return tx.Commit()
	}()
	if err != nil {
		l.healthMu.Lock()
		for k, n := range denied {
			l.denied[k] += n
		}
		for service := range dirty {
			l.runsDirty[service] = true
		}
		l.healthMu.Unlock()
		return
	}
	l.dirty = true
}

// saveHealthNow returns when what was noted so far is in the projection.
func (l *usageLedger) saveHealthNow() {
	flushed := make(chan struct{})
	select {
	case l.flush <- flushed:
		<-flushed
	case <-l.stop:
	}
}

// SiteAPIUsage is the projection: one row per day, person and service that
// had any call, and what the services said of their keys.
type SiteAPIUsage struct {
	Today string `json:"today"`
	// Renews is when today's counts start again: the next local midnight.
	Renews time.Time       `json:"renews"`
	Rows   []SiteAPIUseRow `json:"rows"`
	// Denied is how many calls a service answered 401 or 403, per day.
	Denied []SiteAPIDeniedRow `json:"denied"`
	// Denying lists the services whose latest answers were all 401 or 403.
	Denying []SiteAPIDenying `json:"denying"`
}

type SiteAPIDeniedRow struct {
	Day     string `json:"day"`
	Service string `json:"service"`
	Denied  int64  `json:"denied"`
}

// SiteAPIDenying is a service's unbroken run of 401 and 403 answers: when it
// began, its latest answer and how many there were.
type SiteAPIDenying struct {
	Service string    `json:"service"`
	Since   time.Time `json:"since"`
	Last    time.Time `json:"last"`
	Failed  int64     `json:"failed"`
}

type SiteAPIUseRow struct {
	Day      string `json:"day"`
	Person   string `json:"person"`
	Service  string `json:"service"`
	Admitted int64  `json:"admitted"`
	Refused  int64  `json:"refused"`
}

// nextMidnight is the start of the calendar day after now, in now's zone,
// whatever a clock change does to the length of today.
func nextMidnight(now time.Time) time.Time {
	y, m, d := now.Date()
	return time.Date(y, m, d+1, 0, 0, 0, 0, now.Location())
}

func (l *usageLedger) publish() error {
	now := l.now()
	oldest := now.AddDate(0, 0, -UsageRetentionDays).Format(usageDay)
	out := SiteAPIUsage{Today: now.Format(usageDay), Renews: nextMidnight(now), Rows: []SiteAPIUseRow{}, Denied: []SiteAPIDeniedRow{}, Denying: []SiteAPIDenying{}}
	rows, err := l.db.Query(`SELECT day, person, service, admitted, refused FROM usage WHERE day >= ? ORDER BY day, person, service`, oldest)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var r SiteAPIUseRow
		if err = rows.Scan(&r.Day, &r.Person, &r.Service, &r.Admitted, &r.Refused); err != nil {
			return err
		}
		out.Rows = append(out.Rows, r)
	}
	if err = rows.Err(); err != nil {
		return err
	}
	denied, err := l.db.Query(`SELECT day, service, denied FROM key_denied WHERE day >= ? ORDER BY day, service`, oldest)
	if err != nil {
		return err
	}
	defer denied.Close()
	for denied.Next() {
		var r SiteAPIDeniedRow
		if err = denied.Scan(&r.Day, &r.Service, &r.Denied); err != nil {
			return err
		}
		out.Denied = append(out.Denied, r)
	}
	if err = denied.Err(); err != nil {
		return err
	}
	l.healthMu.Lock()
	for service, run := range l.runs {
		out.Denying = append(out.Denying, SiteAPIDenying{service, run.since, run.last, run.failed})
	}
	l.healthMu.Unlock()
	slices.SortFunc(out.Denying, func(a, b SiteAPIDenying) int { return strings.Compare(a.Service, b.Service) })
	b, err := json.Marshal(out)
	if err != nil {
		return err
	}
	if len(b) > maxStateFile {
		return fmt.Errorf("usage projection too large")
	}
	if err = l.dir.writeFile(l.dir.UsagePath(), b); err != nil {
		return err
	}
	l.published, l.dirty = time.Now(), false
	return nil
}
