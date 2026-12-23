//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"sort"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

const (
	siteAPIReportPath = siteAPIKeysPath + "/report"
	siteAPIHealthPath = siteAPIKeysPath + "/health"
	siteAPIOwnUsePath = "/api/v1/account/site-api-usage"
)

// Whether a site API key has stopped working. Two facts have to agree
// before anyone is told so. The decision service counts, per key, the
// unbroken run of calls the service answered 401 or 403; one such answer, or
// a path that is forbidden to an otherwise good key, proves nothing. So a run
// that has lasted is only the reason to ask the question, and the answer is
// the administrator's own bounded test of the stored key on its saved route:
// the key has stopped working when that test is refused as well. The verdict
// is kept in memory for the key's revision and asked again while the run
// goes on, so a replaced key or a service that takes the key again clears it.

const (
	// A run is worth testing after this many refusals over this long.
	siteAPIRunCalls = 3
	siteAPIRunAge   = time.Minute
	// How soon the test is repeated while a run goes on, and after a test
	// that could not tell (the service unreachable, too many tests at once).
	siteAPIRetest      = 15 * time.Minute
	siteAPIRetestSoon  = 2 * time.Minute
	siteAPITestTimeout = 10 * time.Second
)

type siteAPIVerdict struct {
	revision string
	// since is the start of the run the verdict is about: another run is
	// another question.
	since   time.Time
	checked time.Time
	refused bool
	testing bool
}

type siteAPIHealth struct {
	mu       sync.Mutex
	verdicts map[string]*siteAPIVerdict
	// tests are the confirmations under way, for a caller that waits.
	tests sync.WaitGroup
}

// siteAPIFailing is a key that has stopped working: since when its calls
// have been refused and how many were.
type siteAPIFailing struct {
	Since  time.Time `json:"since"`
	Failed int64     `json:"failed"`
}

// siteAPIRefused reports a test the service answered 401 or 403.
func siteAPIRefused(err error) bool { return errors.Is(err, errSiteAPIProbeRefused) }

// noteSiteAPITest takes in what the administrator's own test of the stored
// key on its saved route found. A passing test clears the key; a refused one
// makes the next read ask at once, so that the finding is still the run's.
func (a *Auth) noteSiteAPITest(v ironproxy.SiteAPI, err error) {
	h := &a.siteHealth
	h.mu.Lock()
	defer h.mu.Unlock()
	verdict := h.verdicts[v.ID]
	if verdict == nil || verdict.revision != v.Revision {
		return
	}
	switch {
	case err == nil:
		verdict.refused, verdict.checked = false, a.now()
	case siteAPIRefused(err):
		verdict.checked = time.Time{}
	}
}

// siteAPIFailures says which of services have stopped working, as far as is
// known now. With confirm it also starts the test of every key whose run
// asks for one; the answer is in a later call.
func (a *Auth) siteAPIFailures(services []ironproxy.SiteAPI, usage ironproxy.SiteAPIUsage, confirm bool) map[string]siteAPIFailing {
	runs := map[string]ironproxy.SiteAPIDenying{}
	for _, run := range usage.Denying {
		runs[run.Service] = run
	}
	now := a.now()
	out := map[string]siteAPIFailing{}
	h := &a.siteHealth
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.verdicts == nil {
		h.verdicts = map[string]*siteAPIVerdict{}
	}
	known := map[string]bool{}
	for _, v := range services {
		known[v.ID] = true
		verdict := h.verdicts[v.ID]
		if verdict == nil || verdict.revision != v.Revision {
			verdict = &siteAPIVerdict{revision: v.Revision}
			h.verdicts[v.ID] = verdict
		}
		run, running := runs[v.ID]
		if !running || !run.Since.Equal(verdict.since) {
			// The service has taken the key since, or this is another run:
			// whatever a test said of the earlier one is over.
			verdict.refused, verdict.checked, verdict.since = false, time.Time{}, run.Since
		}
		if !running || run.Failed < siteAPIRunCalls || now.Sub(run.Since) < siteAPIRunAge {
			continue
		}
		if verdict.refused {
			out[v.ID] = siteAPIFailing{run.Since, run.Failed}
		}
		wait := siteAPIRetest
		if verdict.checked.IsZero() {
			wait = 0
		}
		if !confirm || verdict.testing || now.Sub(verdict.checked) < wait {
			continue
		}
		verdict.testing = true
		h.tests.Add(1)
		go a.confirmSiteAPI(v, verdict, run.Since)
	}
	// Only a read of every key may forget one: a person's list leaves out
	// the keys that are not theirs.
	for id := range h.verdicts {
		if confirm && !known[id] {
			delete(h.verdicts, id)
		}
	}
	return out
}

func (a *Auth) confirmSiteAPI(v ironproxy.SiteAPI, verdict *siteAPIVerdict, since time.Time) {
	h := &a.siteHealth
	defer h.tests.Done()
	ctx, cancel := context.WithTimeout(context.Background(), siteAPITestTimeout)
	defer cancel()
	probe := a.siteAPIProbe
	if probe == nil {
		probe = probeSiteAPI
	}
	// The stored key on its saved route, exactly as the administrator's own
	// test of an unchanged key sends it.
	err := a.keys.SiteAPIProbe(ironproxy.SiteAPIDraft{SiteAPI: v}, func(target *url.URL, header, value string) error {
		return probe(ctx, target, header, value)
	})
	now := a.now()
	h.mu.Lock()
	defer h.mu.Unlock()
	verdict.testing = false
	if !verdict.since.Equal(since) {
		return // the run the test was about has ended meanwhile
	}
	switch {
	case err == nil:
		verdict.refused, verdict.checked = false, now
	case siteAPIRefused(err):
		verdict.refused, verdict.checked = true, now
	default:
		// Not an answer about the key: what was known stays, and the test is
		// tried again soon.
		verdict.checked = now.Add(siteAPIRetestSoon - siteAPIRetest)
	}
}

// siteAPIAdminRead is what the administrator's reads share: the checks, then
// the keys, the limits and the projection.
func (a *Auth) siteAPIAdminRead(w http.ResponseWriter, r *http.Request) (services []ironproxy.SiteAPI, limits ironproxy.SiteAPILimits, usage ironproxy.SiteAPIUsage, counts string, ok bool) {
	s, signedIn := a.authenticated(r)
	if !signedIn {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.exact(r, r.URL.Path) || r.URL.RawQuery != "" {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet {
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	services, err := a.keys.SiteAPIs()
	if err == nil {
		limits, err = a.keys.SiteAPILimits()
	}
	if err != nil {
		siteAPIKeysError(w, err)
		return
	}
	counts = "available"
	usage, err = a.keys.SiteAPIUsage(a.now().In(time.Local))
	if err != nil {
		counts = "unavailable"
	}
	return services, limits, usage, counts, true
}

// siteAPIHealthHTTP is what the administrator's bell reads: the keys that
// have stopped working, and nothing when none has. Someone at a daily limit
// is not here; that is the limit doing its work.
func (a *Auth) siteAPIHealthHTTP(w http.ResponseWriter, r *http.Request) {
	services, _, usage, counts, ok := a.siteAPIAdminRead(w, r)
	if !ok {
		return
	}
	type failing struct {
		ID   string `json:"id"`
		Name string `json:"name"`
		siteAPIFailing
	}
	out := struct {
		Version int       `json:"schema_version"`
		Counts  string    `json:"counts"`
		Failing []failing `json:"failing"`
	}{1, counts, []failing{}}
	failures := a.siteAPIFailures(services, usage, true)
	for _, v := range services {
		if f, bad := failures[v.ID]; bad {
			out.Failing = append(out.Failing, failing{v.ID, v.Name, f})
		}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}

// siteAPIReportHTTP is the administrator's report: every kept day's admitted
// and refused calls by person and key, the days a service refused a key and
// the keys that have stopped working. It is totals only; the decision
// service keeps nothing else and the gateway has no other source.
func (a *Auth) siteAPIReportHTTP(w http.ResponseWriter, r *http.Request) {
	services, limits, usage, counts, ok := a.siteAPIAdminRead(w, r)
	if !ok {
		return
	}
	reader, isReader := a.broker.(BrokerReader)
	if !isReader {
		safe(w, 503, "broker_unavailable")
		return
	}
	users, err := reader.ListBound(r.Context())
	if err != nil {
		safe(w, 503, "broker_unavailable")
		return
	}
	type serviceRow struct {
		ID      string          `json:"id"`
		Name    string          `json:"name"`
		Limit   *int64          `json:"limit"`
		Failing *siteAPIFailing `json:"failing"`
	}
	type person struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	}
	// person and service are "" for someone who has left and for a removed
	// key: their counts stay in the totals without a name.
	type row struct {
		Day     string `json:"day"`
		Person  string `json:"person"`
		Service string `json:"service"`
		Used    int64  `json:"used"`
		Refused int64  `json:"refused"`
	}
	type denied struct {
		Day     string `json:"day"`
		Service string `json:"service"`
		Denied  int64  `json:"denied"`
	}
	out := struct {
		Version  int          `json:"schema_version"`
		Today    string       `json:"today"`
		Days     int          `json:"days"`
		Counts   string       `json:"counts"`
		Services []serviceRow `json:"services"`
		People   []person     `json:"people"`
		Rows     []row        `json:"rows"`
		Denied   []denied     `json:"denied"`
	}{1, usage.Today, ironproxy.UsageRetentionDays, counts, []serviceRow{}, []person{}, []row{}, []denied{}}
	failures := a.siteAPIFailures(services, usage, true)
	knownService, knownPerson := map[string]bool{}, map[string]bool{}
	for _, v := range services {
		knownService[v.ID] = true
		s := serviceRow{ID: v.ID, Name: v.Name}
		if n, limited := limits.Defaults[v.ID]; limited {
			s.Limit = &n
		}
		if f, bad := failures[v.ID]; bad {
			s.Failing = &f
		}
		out.Services = append(out.Services, s)
	}
	sort.Slice(users, func(i, j int) bool { return users[i].Username < users[j].Username })
	for _, u := range users {
		knownPerson[u.ID] = true
		out.People = append(out.People, person{u.ID, u.Username})
	}
	if counts == "available" {
		sums := map[[3]string]*row{}
		for _, u := range usage.Rows {
			k := [3]string{u.Day, u.Person, u.Service}
			if !knownPerson[u.Person] {
				k[1] = ""
			}
			if !knownService[u.Service] {
				k[2] = ""
			}
			sum := sums[k]
			if sum == nil {
				sum = &row{Day: k[0], Person: k[1], Service: k[2]}
				sums[k] = sum
			}
			sum.Used += u.Admitted
			sum.Refused += u.Refused
		}
		for _, sum := range sums {
			out.Rows = append(out.Rows, *sum)
		}
		sort.Slice(out.Rows, func(i, j int) bool {
			x, y := out.Rows[i], out.Rows[j]
			if x.Day != y.Day {
				return x.Day < y.Day
			}
			if x.Person != y.Person {
				return x.Person < y.Person
			}
			return x.Service < y.Service
		})
		for _, d := range usage.Denied {
			if knownService[d.Service] && d.Denied > 0 {
				out.Denied = append(out.Denied, denied(d))
			}
		}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}

// siteAPIOwnUseHTTP is a person's own use of the site's services: their own
// totals and the limit that applies to them, and nobody else's. Who is asked
// about is the session's person and nothing in the request.
func (a *Auth) siteAPIOwnUseHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	if !a.exact(r, siteAPIOwnUsePath) || r.URL.RawQuery != "" {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet {
		safe(w, 405, "method_not_allowed")
		return
	}
	who := s.identity.Subject
	list, hidden, err := a.keys.SiteAPIsOf(who)
	if err != nil {
		siteAPIKeysError(w, err)
		return
	}
	now := a.now().In(time.Local)
	usage, usageErr := a.keys.SiteAPIUsage(now)
	type service struct {
		Name    string   `json:"name"`
		Purpose string   `json:"purpose"`
		Hosts   []string `json:"hosts"`
		Limit   *int64   `json:"limit"`
		Used    int64    `json:"used"`
		Refused int64    `json:"refused"`
		Week    int64    `json:"week"`
		Month   int64    `json:"month"`
		Working bool     `json:"working"`
	}
	out := struct {
		Version  int       `json:"schema_version"`
		Today    string    `json:"today"`
		Renews   time.Time `json:"renews"`
		Counts   string    `json:"counts"`
		Services []service `json:"services"`
		Hidden   int       `json:"hidden"`
	}{1, usage.Today, usage.Renews, "available", []service{}, hidden}
	if usageErr != nil {
		out.Counts = "unavailable"
	}
	all := make([]ironproxy.SiteAPI, len(list))
	for i, v := range list {
		all[i] = v.SiteAPI
	}
	// What is already known of the keys; a person's read starts no test.
	failures := a.siteAPIFailures(all, usage, false)
	week := now.AddDate(0, 0, -6).Format("2006-01-02")
	for _, v := range list {
		row := service{Name: v.Name, Purpose: v.Purpose, Hosts: v.Hosts, Working: true}
		if v.Limited {
			limit := v.Limit
			row.Limit = &limit
		}
		if _, bad := failures[v.ID]; bad {
			row.Working = false
		}
		for _, u := range usage.Rows {
			if usageErr != nil || u.Person != who || u.Service != v.ID {
				continue
			}
			row.Month += u.Admitted
			if u.Day >= week {
				row.Week += u.Admitted
			}
			if u.Day == usage.Today {
				row.Used, row.Refused = u.Admitted, u.Refused
			}
		}
		out.Services = append(out.Services, row)
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}
