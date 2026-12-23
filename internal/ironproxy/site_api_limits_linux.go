//go:build linux

package ironproxy

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
)

// MaxSiteAPILimit is the largest daily limit that can be set; beyond it,
// "no limit" says what is meant.
const MaxSiteAPILimit = 1_000_000

// SiteAPILimits are the daily request limits of site API keys: a default per
// service and a person's own where it differs. A service or person not named
// has no limit; 0 takes the service away. The gateway writes the file; the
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
			if !siteAPIID.MatchString(id) || !validLimit(v) {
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
		return v, true, true
	}
	v, ok := l.Defaults[service]
	return v, ok, false
}

// removed reports that the person may not use the service at all.
func (l SiteAPILimits) removed(person, service string) bool {
	v, limited, _ := l.For(person, service)
	return limited && v == 0
}
