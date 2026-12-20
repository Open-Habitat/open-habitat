package securityaudit

import (
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

const siteTextAckPrefix = "site-text-ack-"

// Acknowledgements are lasting receipts, not rotating access logs. The
// subject is the key so retrying the same acknowledgement preserves its time.
func (s Store) SiteTextAcknowledged(id string) (time.Time, error) {
	return s.siteTextAck(id, time.Time{})
}

func (s Store) AcknowledgeSiteText(id string, at time.Time) (time.Time, error) {
	if at.IsZero() {
		return time.Time{}, errors.New("missing acknowledgement time")
	}
	return s.siteTextAck(id, at.UTC())
}

func readSiteTextAck(path, id string) (Event, error) {
	f, err := privateFile(path, unix.O_RDONLY)
	if err != nil {
		return Event{}, err
	}
	defer f.Close()
	var e Event
	b, err := io.ReadAll(io.LimitReader(f, 1025))
	if err != nil || len(b) > 1024 || json.Unmarshal(b, &e) != nil || e.Subject != id ||
		e.Event != "site_text" || e.Action != "acknowledge" || e.Outcome != "accepted" || e.Time.IsZero() {
		return Event{}, errors.New("invalid site text acknowledgement")
	}
	return e, nil
}

func (s Store) siteTextAck(id string, at time.Time) (time.Time, error) {
	if !subject.Valid(id) || s.Dir == "" {
		return time.Time{}, errors.New("invalid site text acknowledgement subject or store")
	}
	path := filepath.Join(s.Dir, siteTextAckPrefix+id)
	if at.IsZero() {
		e, err := readSiteTextAck(path, id)
		if errors.Is(err, os.ErrNotExist) {
			err = nil
		}
		return e.Time, err
	}
	e, err := readSiteTextAck(path, id)
	if errors.Is(err, os.ErrNotExist) {
		f, err := os.CreateTemp(s.Dir, ".site-text-ack-")
		if err != nil {
			return time.Time{}, err
		}
		defer os.Remove(f.Name())
		e = Event{Time: at, Event: "site_text", Action: "acknowledge", Outcome: "accepted", Subject: id, Provider: subject.Provider(id)}
		err = json.NewEncoder(f).Encode(e)
		if err == nil {
			err = f.Sync()
		}
		if err = errors.Join(err, f.Close()); err != nil {
			return time.Time{}, err
		}
		// This is the acknowledgement itself, not a queued log of it. Install
		// once even when two tabs submit, without taking the audit stream lock.
		err = os.Link(f.Name(), path)
		if errors.Is(err, os.ErrExist) {
			e, err = readSiteTextAck(path, id)
		}
		if err != nil {
			return time.Time{}, err
		}
	} else if err != nil {
		return time.Time{}, err
	}
	// Also on retry: the preceding link may have survived without sync.
	dir, err := os.Open(s.Dir)
	if err != nil {
		return time.Time{}, err
	}
	defer dir.Close()
	return e.Time, dir.Sync()
}

func (s Store) readSiteTextAcks() ([]Event, int, error) {
	// Receipts are immutable and published atomically; listing them needs no
	// lock that could delay sign-in audit writes.
	paths, err := os.ReadDir(s.Dir)
	if errors.Is(err, os.ErrNotExist) {
		return nil, 0, nil
	}
	if err != nil {
		return nil, 0, err
	}
	var events []Event
	skipped := 0
	for _, path := range paths {
		name := path.Name()
		if len(name) <= len(siteTextAckPrefix) || name[:len(siteTextAckPrefix)] != siteTextAckPrefix {
			continue
		}
		id := name[len(siteTextAckPrefix):]
		if !subject.Valid(id) {
			skipped++
			continue
		}
		e, err := readSiteTextAck(filepath.Join(s.Dir, name), id)
		if err != nil {
			skipped++
			continue
		}
		events = append(events, e)
	}
	return events, skipped, nil
}
