//go:build linux

package ironproxy

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"time"
)

// MaxSiteAPILimit is the largest daily limit that can be set; beyond it,
// "no limit" says what is meant.
const MaxSiteAPILimit = 1_000_000

// NoSiteAPILimit is a person's own "no limit", where the default has one.
const NoSiteAPILimit = -1

// SiteAPILimits are the daily request limits of site API keys: a default per
// service and a person's own where it differs. A service with no default has
// no limit, a person not named has the default; 0 takes the service away. The gateway writes the file; the
// decision service reads it at every call, so a change needs no reload to
// bind, and iron's own route for a person at 0 goes at the next one.
type SiteAPILimits struct {
	Defaults map[string]int64            `json:"defaults"`
	People   map[string]map[string]int64 `json:"people"`
}

func (d Dir) siteAPILimits() string { return filepath.Join(string(d), "site-api-limits.json") }

var errSiteAPILimits = errors.New("site API limits unreadable")

func validLimit(v int64) bool { return v >= 0 && v <= MaxSiteAPILimit }

func (d Dir) readSiteAPILimits() (SiteAPILimits, error) {
	l := SiteAPILimits{Defaults: map[string]int64{}, People: map[string]map[string]int64{}}
	b, err := d.readFile(d.siteAPILimits())
	if errors.Is(err, os.ErrNotExist) {
		return l, nil
	}
	if err != nil || json.Unmarshal(b, &l) != nil || l.Defaults == nil || l.People == nil {
		return l, errSiteAPILimits
	}
	for id, v := range l.Defaults {
		if !siteAPIID.MatchString(id) || !validLimit(v) {
			return l, errSiteAPILimits
		}
	}
	for person, own := range l.People {
		if !validSubject(person) || len(own) == 0 {
			return l, errSiteAPILimits
		}
		for id, v := range own {
			if !siteAPIID.MatchString(id) || (v != NoSiteAPILimit && !validLimit(v)) {
				return l, errSiteAPILimits
			}
		}
	}
	return l, nil
}

// For is the person's daily limit of a service. limited is false when there
// is none; custom reports that it is the person's own, not the default.
func (l SiteAPILimits) For(person, service string) (limit int64, limited, custom bool) {
	if v, ok := l.People[person][service]; ok {
		return max(v, 0), v != NoSiteAPILimit, true
	}
	v, ok := l.Defaults[service]
	return v, ok, false
}

// removed reports that the person may not use the service at all.
func (l SiteAPILimits) removed(person, service string) bool {
	v, limited, _ := l.For(person, service)
	return limited && v == 0
}

func (d Dir) writeSiteAPILimits(l SiteAPILimits) error {
	b, err := json.Marshal(l)
	if err != nil {
		return err
	}
	return d.writeFile(d.siteAPILimits(), b)
}

// forgetSiteAPILimits drops a person's own limits, a service's limits, or
// both when both are named.
func (d Dir) forgetSiteAPILimits(person, service string) error {
	l, err := d.readSiteAPILimits()
	if err != nil {
		return err
	}
	changed := false
	if person != "" && service == "" {
		_, changed = l.People[person]
		delete(l.People, person)
	}
	if service != "" {
		if _, ok := l.Defaults[service]; ok && person == "" {
			delete(l.Defaults, service)
			changed = true
		}
		for who, own := range l.People {
			if _, ok := own[service]; ok && (person == "" || person == who) {
				delete(own, service)
				changed = true
				if len(own) == 0 {
					delete(l.People, who)
				}
			}
		}
	}
	if !changed {
		return nil
	}
	return d.writeSiteAPILimits(l)
}

func (s *Store) SiteAPILimits() (SiteAPILimits, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	l, err := s.dir.readSiteAPILimits()
	if err != nil {
		return l, ErrSiteAPIUnavailable
	}
	return l, nil
}

// SetSiteAPILimit sets the daily limit of a service: its default when person
// is "", else that person's own. A nil limit removes the entry, which for a
// default means no limit and for a person means the default again; a person's
// own "no limit" is NoSiteAPILimit. The
// decision service reads the file at the next call; iron is reloaded because
// a limit of 0 has no route.
func (s *Store) SetSiteAPILimit(ctx context.Context, service, person string, limit *int64) error {
	if !siteAPIID.MatchString(service) || (person != "" && !validSubject(person)) || (limit != nil && !validLimit(*limit) && (person == "" || *limit != NoSiteAPILimit)) {
		return ErrSiteAPIDraft
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	r, err := s.dir.readSiteAPIs()
	if err != nil {
		return err
	}
	if r.find(service) < 0 {
		return ErrSiteAPIChanged
	}
	l, err := s.dir.readSiteAPILimits()
	if err != nil {
		return ErrSiteAPIUnavailable
	}
	tokens, err := s.dir.readTokens()
	if err != nil {
		return err
	}
	removed := func() (out []string) {
		for who := range tokens {
			if l.removed(who, service) {
				out = append(out, who)
			}
		}
		slices.Sort(out)
		return out
	}
	before := removed()
	switch {
	case person == "" && limit == nil:
		delete(l.Defaults, service)
	case person == "":
		l.Defaults[service] = *limit
	case limit == nil:
		delete(l.People[person], service)
		if len(l.People[person]) == 0 {
			delete(l.People, person)
		}
	default:
		if l.People[person] == nil {
			l.People[person] = map[string]int64{}
		}
		l.People[person][service] = *limit
	}
	if err = s.dir.writeSiteAPILimits(l); err != nil {
		return err
	}
	// The limit already binds. Iron is reloaded only when someone's route
	// comes or goes, because a reload fails the calls then in flight on site
	// API hosts after their upstream has answered. A reload that fails leaves
	// at worst a route the decision service refuses, or none where one is now
	// allowed, and the next change asks iron again.
	if slices.Equal(before, removed()) && !s.stale {
		return nil
	}
	if err = s.applyLocked(ctx); err != nil && !errors.Is(err, ErrReload) {
		return err
	}
	return nil
}

// SiteAPIUsage is what the decision service last published of its counts.
// It is read as data from a file another account writes: bounded, shape
// checked, and without the days retention has passed.
func (s *Store) SiteAPIUsage(now time.Time) (SiteAPIUsage, error) {
	out := SiteAPIUsage{Today: now.Format(usageDay), Renews: nextMidnight(now), Rows: []SiteAPIUseRow{}, Denied: []SiteAPIDeniedRow{}, Denying: []SiteAPIDenying{}}
	b, err := s.dir.readFile(s.dir.UsagePath())
	if errors.Is(err, os.ErrNotExist) {
		return out, nil
	}
	var file SiteAPIUsage
	empty := out
	if err != nil || json.Unmarshal(b, &file) != nil {
		return out, ErrSiteAPIUnavailable
	}
	oldest := now.AddDate(0, 0, -UsageRetentionDays).Format(usageDay)
	for _, r := range file.Rows {
		if _, err := time.Parse(usageDay, r.Day); err != nil || !validSubject(r.Person) || !siteAPIID.MatchString(r.Service) || r.Admitted < 0 || r.Refused < 0 {
			return empty, ErrSiteAPIUnavailable
		}
		if r.Day >= oldest && r.Day <= out.Today {
			out.Rows = append(out.Rows, r)
		}
	}
	for _, r := range file.Denied {
		if _, err := time.Parse(usageDay, r.Day); err != nil || !siteAPIID.MatchString(r.Service) || r.Denied < 0 {
			return empty, ErrSiteAPIUnavailable
		}
		if r.Day >= oldest && r.Day <= out.Today {
			out.Denied = append(out.Denied, r)
		}
	}
	for _, r := range file.Denying {
		if !siteAPIID.MatchString(r.Service) || r.Failed <= 0 || r.Since.IsZero() || r.Last.Before(r.Since) {
			return empty, ErrSiteAPIUnavailable
		}
		out.Denying = append(out.Denying, r)
	}
	return out, nil
}

// SiteAPIOwn is a service as one person has it: the safe description their
// agents are told and the daily limit that applies to them.
type SiteAPIOwn struct {
	SiteAPI
	Limit   int64
	Limited bool
}

// SiteAPIsOf lists the services who may use, with their limit, and how many
// they may not. It reads only: nobody gets a token by looking.
func (s *Store) SiteAPIsOf(who string) (list []SiteAPIOwn, hidden int, err error) {
	if !validSubject(who) {
		return nil, 0, ErrSiteAPIUnavailable
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	r, err := s.dir.readSiteAPIs()
	if err != nil {
		return nil, 0, err
	}
	limits, err := s.dir.readSiteAPILimits()
	if err != nil {
		return nil, 0, ErrSiteAPIUnavailable
	}
	list = []SiteAPIOwn{}
	for _, v := range r.list {
		limit, limited, _ := limits.For(who, v.ID)
		if limited && limit == 0 {
			hidden++
			continue
		}
		list = append(list, SiteAPIOwn{v, limit, limited})
	}
	return list, hidden, nil
}
