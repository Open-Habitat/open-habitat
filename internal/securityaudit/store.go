// Package securityaudit stores security events separately from anonymous public reads.
package securityaudit

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"time"

	"golang.org/x/sys/unix"
)

const segmentBytes int64 = 8 << 20
const eventsFile = "audit-security.jsonl"
const readsFile = "audit-public-reads.jsonl"
const attemptsFile = "audit-unattributed.jsonl"

// Event has no fields for request URLs, headers other than User-Agent, or
// credential material. Subject is the provider's durable account identifier.
type Event struct {
	Time             time.Time `json:"time"`
	Event            string    `json:"event"`
	Outcome          string    `json:"outcome"`
	Provider         string    `json:"provider,omitempty"`
	Subject          string    `json:"subject,omitempty"`
	AttemptedSubject string    `json:"attempted_subject,omitempty"`
	ClientAddress    string    `json:"client_address,omitempty"`
	UserAgent        *string   `json:"user_agent,omitempty"`
	Action           string    `json:"action,omitempty"`
	Reason           string    `json:"reason,omitempty"`
	Status           int       `json:"status,omitempty"`
	SessionID        string    `json:"session_id,omitempty"`
	AttemptID        string    `json:"attempt_id,omitempty"`
	RequestID        string    `json:"request_id,omitempty"`
	Target           string    `json:"target,omitempty"`
}

// Attributed means the gateway knows the subject, not just a claimed one.
func (e Event) Attributed() bool { return e.Subject != "" }

type readDelta struct {
	Day    string `json:"day"`
	LinkID string `json:"link_id"`
}

type ReadCount struct {
	Day    string `json:"day"`
	LinkID string `json:"link_id"`
	Count  uint64 `json:"count"`
}

type Report struct {
	Events         []Event     `json:"events"`
	PublicReads    []ReadCount `json:"public_reads"`
	SkippedRecords int         `json:"skipped_records,omitempty"`
}

type Store struct {
	Dir   string
	limit int64 // synthetic rotation tests use smaller segments
}

func (s Store) Append(event Event) error {
	name := eventsFile
	if !event.Attributed() {
		name = attemptsFile
	}
	return s.append(name, event)
}
func (s Store) PublicRead(t time.Time, linkID string) error {
	return s.append(readsFile, readDelta{t.UTC().Format(time.DateOnly), linkID})
}

// The state directory is private to the gateway. Never follow a symlink or
// open a special file, including when a root operator reads gateway state.
func privateFile(path string, flags int) (*os.File, error) {
	fd, err := unix.Open(path, flags|unix.O_CLOEXEC|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0o600)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(fd), path)
	st, err := f.Stat()
	if err == nil && (!st.Mode().IsRegular() || st.Mode().Perm() != 0o600) {
		err = errors.New("not a private regular audit file (mode 0600 required)")
	}
	if err != nil {
		_ = f.Close()
		return nil, err
	}
	return f, nil
}

func (s Store) locked(write bool, fn func() error) error {
	flags, how := unix.O_RDONLY, unix.LOCK_SH
	if write {
		flags, how = unix.O_RDWR|unix.O_CREAT, unix.LOCK_EX
	}
	lock, err := privateFile(filepath.Join(s.Dir, "audit.lock"), flags)
	if !write && errors.Is(err, os.ErrNotExist) {
		// Before the first append, no records exist. A missing lock on an
		// existing store is an error, not permission to read it unlocked.
		for _, name := range []string{eventsFile, eventsFile + ".1", attemptsFile, attemptsFile + ".1", readsFile, readsFile + ".1"} {
			if _, e := os.Lstat(filepath.Join(s.Dir, name)); !errors.Is(e, os.ErrNotExist) {
				return err
			}
		}
		return nil
	}
	if err != nil {
		return err
	}
	defer lock.Close()
	for {
		err = unix.Flock(int(lock.Fd()), how)
		if !errors.Is(err, unix.EINTR) {
			break
		}
	}
	if err != nil {
		return err
	}
	return fn()
}

func (s Store) append(name string, record any) error {
	line, err := json.Marshal(record)
	if err != nil {
		return err
	}
	line = append(line, '\n')
	limit := s.limit
	if limit == 0 {
		limit = segmentBytes
	}
	if int64(len(line)) > limit {
		return errors.New("audit record exceeds segment size")
	}
	return s.locked(true, func() error {
		path := filepath.Join(s.Dir, name)
		open := func() (*os.File, error) { return privateFile(path, unix.O_RDWR|unix.O_CREAT|unix.O_APPEND) }
		f, err := open()
		if err != nil {
			return err
		}
		defer func() {
			if f != nil {
				_ = f.Close()
			}
		}()
		size, err := f.Seek(0, io.SeekEnd)
		if err != nil {
			return err
		}
		if size > 0 {
			var end [1]byte
			if _, err := f.ReadAt(end[:], size-1); err != nil {
				return err
			}
			if end[0] != '\n' {
				// Preserve a torn tail as evidence, but do not append another
				// record to the same line.
				line = append([]byte{'\n'}, line...)
			}
		}
		if size > 0 && size+int64(len(line)) > limit {
			if err := os.Rename(path, path+".1"); err != nil {
				return err
			}
			_ = f.Close()
			f, err = open()
			if err != nil {
				return err
			}
			size = 0
			if line[0] == '\n' {
				line = line[1:]
			}
		}
		n, err := f.Write(line)
		if err != nil && n > 0 {
			return errors.Join(err, f.Truncate(size))
		}
		return err
	})
}

// Read snapshots the segments in oldest-first order. Hold the lock only while
// opening them and taking their sizes, not while parsing or printing them.
func (s Store) Read() (Report, error) {
	out := Report{Events: []Event{}, PublicReads: []ReadCount{}}
	type segment struct {
		f      *os.File
		size   int64
		public bool
	}
	var segments []segment
	defer func() {
		for _, seg := range segments {
			_ = seg.f.Close()
		}
	}()
	err := s.locked(false, func() error {
		for _, name := range []string{eventsFile + ".1", eventsFile, attemptsFile + ".1", attemptsFile, readsFile + ".1", readsFile} {
			f, err := privateFile(filepath.Join(s.Dir, name), unix.O_RDONLY)
			if errors.Is(err, os.ErrNotExist) {
				continue
			}
			if err != nil {
				return err
			}
			size, err := f.Seek(0, io.SeekEnd)
			if err != nil || size > segmentBytes {
				_ = f.Close()
				return fmt.Errorf("invalid audit segment size: %s", name)
			}
			segments = append(segments, segment{f, size, name == readsFile || name == readsFile+".1"})
		}
		return nil
	})
	if err != nil {
		return out, err
	}
	counts := map[readDelta]uint64{}
	for _, seg := range segments {
		scan := bufio.NewScanner(io.NewSectionReader(seg.f, 0, seg.size))
		scan.Buffer(make([]byte, 4096), int(segmentBytes)+1)
		for scan.Scan() {
			if seg.public {
				var r readDelta
				if err := json.Unmarshal(scan.Bytes(), &r); err != nil || r.Day == "" || r.LinkID == "" {
					out.SkippedRecords++
					continue
				}
				counts[r]++
			} else {
				var event Event
				if err := json.Unmarshal(scan.Bytes(), &event); err != nil || event.Event == "" || event.Time.IsZero() {
					out.SkippedRecords++
					continue
				}
				out.Events = append(out.Events, event)
			}
		}
		if err := scan.Err(); err != nil {
			return out, err
		}
	}
	acks, skipped, err := s.readSiteTextAcks()
	if err != nil {
		return out, err
	}
	out.Events = append(out.Events, acks...)
	out.SkippedRecords += skipped
	sort.SliceStable(out.Events, func(i, j int) bool { return out.Events[i].Time.Before(out.Events[j].Time) })
	for r, count := range counts {
		out.PublicReads = append(out.PublicReads, ReadCount{r.Day, r.LinkID, count})
	}
	sort.Slice(out.PublicReads, func(i, j int) bool {
		x, y := out.PublicReads[i], out.PublicReads[j]
		if x.Day != y.Day {
			return x.Day < y.Day
		}
		return x.LinkID < y.LinkID
	})
	return out, nil
}
