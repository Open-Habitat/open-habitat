//go:build linux

package ironproxy

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"path/filepath"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

// The daily counts of site API key use. They belong to iron's own account:
// the database is private to it, written by this one process, and a call is
// admitted only after its count is on disk, so a crash or restart can lose an
// answer but never a charge. What leaves is the projection the gateway reads,
// which holds totals per day, person and service and nothing about a request.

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

type usageLedger struct {
	dir  Dir
	db   *sql.DB
	now  func() time.Time
	reqs chan admitRequest
	stop chan struct{}
	done chan struct{}
	once sync.Once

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
	l := &usageLedger{dir: dir, db: db, now: now, reqs: make(chan admitRequest), stop: make(chan struct{}), done: make(chan struct{})}
	if err = l.turn(now()); err != nil {
		db.Close()
		return nil, err
	}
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
			if l.dirty {
				_ = l.publish()
			}
			return
		case <-tick.C:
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

// SiteAPIUsage is the projection: one row per day, person and service that
// had any call.
type SiteAPIUsage struct {
	Today string `json:"today"`
	// Renews is when today's counts start again: the next local midnight.
	Renews time.Time       `json:"renews"`
	Rows   []SiteAPIUseRow `json:"rows"`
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
	out := SiteAPIUsage{Today: now.Format(usageDay), Renews: nextMidnight(now), Rows: []SiteAPIUseRow{}}
	rows, err := l.db.Query(`SELECT day, person, service, admitted, refused FROM usage WHERE day >= ? ORDER BY day, person, service`,
		now.AddDate(0, 0, -UsageRetentionDays).Format(usageDay))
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
