package gateway

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/procmetrics"
	"github.com/open-habitat/open-habitat/internal/procreader"
)

const (
	serverProcessesPath = "/api/v1/server/processes"
	censusPageRows      = 128
	censusMaxPage       = 128 << 10
	censusMaxCursors    = 2048
	censusMaxNumber     = 1<<53 - 1
)

// CensusBindingReader uses committed broker bindings; the Unix name is
// deliberately not part of this interface or any census response.
type CensusBinding struct {
	UID     uint32
	Subject string
}
type CensusBindingVersion struct{ Generation, Epoch uint64 }
type CensusBindingReader interface {
	CensusBindings(ctx context.Context, headOnly bool) ([]CensusBinding, CensusBindingVersion, error)
}
type CensusSource func(context.Context) (procreader.Snapshot, error)

type censusRow struct {
	Key      string  `json:"key"`
	Program  string  `json:"program"`
	Age      uint64  `json:"age_seconds"`
	RSS      *uint64 `json:"rss_bytes"`
	PSS      *uint64 `json:"pss_bytes"`
	CPU      *uint64 `json:"cpu_bp"`
	Disk     *uint64 `json:"disk_bytes_per_second"`
	WorkKind string  `json:"work_kind"`
	WorkKey  *string `json:"work_key"`
}

type censusAccount struct {
	Key       string      `json:"key"`
	Kind      string      `json:"kind"`
	Label     *string     `json:"label"`
	PSS       *uint64     `json:"pss_bytes"`
	CPU       *uint64     `json:"cpu_bp"`
	Disk      *uint64     `json:"disk_bytes_per_second"`
	WorkCount *uint64     `json:"work_count"`
	Rows      []censusRow `json:"rows"`
}

type censusPage struct {
	Version   int             `json:"schema_version"`
	State     string          `json:"state"`
	SampledAt *string         `json:"sampled_at"`
	Next      *string         `json:"next"`
	Accounts  []censusAccount `json:"accounts"`
}

type censusAccountIdentity struct {
	kind string
	uid  uint32
}

type censusProjection struct {
	at               time.Time
	state, timeLabel string
	binding          CensusBindingVersion
	accounts         []censusAccount
	boot             string
	accountKeys      map[censusAccountIdentity]string
}

type censusCursor struct {
	p            *censusProjection
	session      string
	roleEpoch    uint64
	account, row int
}

type serverCensus struct {
	enabled      bool // immutable for this gateway instance
	siteFixture  func() bool
	read         CensusSource
	mu           sync.Mutex
	latest       *censusProjection
	previous     *censusProjection
	cursors      map[string]censusCursor
	pending      chan struct{}
	lastAttempt  time.Time
	bindingSince time.Time
	lastBinding  CensusBindingVersion
	reports      censusReports
}

func newServerCensus(on bool, source CensusSource) *serverCensus {
	if source == nil {
		source = procreader.Read
	}
	return &serverCensus{enabled: on, read: source, cursors: map[string]censusCursor{}}
}

func (c *serverCensus) isEnabled() bool {
	return c.enabled && (c.siteFixture == nil || c.siteFixture())
}

func opaqueCensusKey() string {
	var b [16]byte
	_, _ = rand.Read(b[:]) // Go's system CSPRNG either fills the buffer or terminates.
	return base64.RawURLEncoding.EncodeToString(b[:])
}

func (c *serverCensus) forgetExpired(now time.Time) {
	if c.latest != nil && (now.Before(c.latest.at) || now.Sub(c.latest.at) >= procreader.Expiry) {
		c.latest = nil
	}
	if c.previous != nil && (now.Before(c.previous.at) || now.Sub(c.previous.at) >= procreader.Expiry) {
		c.previous = nil
	}
	for key, cursor := range c.cursors {
		if cursor.p != c.latest && cursor.p != c.previous {
			delete(c.cursors, key)
		}
	}
}

func (c *serverCensus) projection(ctx context.Context, a *Auth, reader CensusBindingReader) (*censusProjection, error) {
	// One in-flight acquisition for all tabs. No I/O while either the census
	// state lock or the authorization lock is held.
	for {
		now := a.now()
		c.mu.Lock()
		c.forgetExpired(now)
		if c.latest != nil && now.Sub(c.latest.at) < procreader.Interval {
			p := c.latest
			c.mu.Unlock()
			return p, nil
		}
		if pending := c.pending; pending != nil {
			c.mu.Unlock()
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-pending:
				continue
			}
		}
		if !c.lastAttempt.IsZero() && now.Sub(c.lastAttempt) >= 0 && now.Sub(c.lastAttempt) < procreader.Interval {
			p := c.latest
			c.mu.Unlock()
			if p != nil {
				return p, nil
			}
			return nil, procreader.ErrUnavailable
		}
		c.lastAttempt = now
		c.pending = make(chan struct{})
		c.mu.Unlock()
		p, err := c.loadProjection(ctx, a, reader)
		c.mu.Lock()
		if err == nil {
			c.previous, c.latest = c.latest, p
			c.forgetExpired(a.now())
			time.AfterFunc(procreader.Expiry, func() { c.mu.Lock(); c.forgetExpired(a.now()); c.mu.Unlock() })
		}
		close(c.pending)
		c.pending = nil
		c.mu.Unlock()
		return p, err
	}
}

// Use names already available to administrators without polling GitHub on
// each reading or using a Unix login or gateway-private verified address.
func (a *Auth) censusAccountNames(ctx context.Context, byUID map[uint32]string, rows []procreader.Row) map[string]string {
	names := a.profileNames()
	missingLogins := map[string]bool{}
	seen := map[string]bool{}
	a.mu.Lock()
	for _, row := range rows {
		id := byUID[row.UID]
		if !row.UniformUID || id == "" || seen[id] {
			continue
		}
		seen[id] = true
		if name := memberName(a.people[id].Name); name != "" {
			names[id] = name
		} else if name = memberName(names[id]); name != "" {
			names[id] = name
		} else {
			delete(names, id)
			if githubSubject(id) {
				missingLogins[id] = true
			}
		}
	}
	a.mu.Unlock()
	if broker, ok := a.accessBroker(); ok && len(missingLogins) > 0 {
		ctx, cancel := context.WithTimeout(ctx, time.Second)
		defer cancel()
		if page, err := broker.AccessList(ctx); err == nil {
			for _, row := range page.Rows {
				if missingLogins[row.ID] && githubLoginName(row.LoginHint) {
					names[row.ID] = "@" + row.LoginHint
				}
			}
		}
	}
	return names
}

func (c *serverCensus) loadProjection(ctx context.Context, a *Auth, reader CensusBindingReader) (*censusProjection, error) {
	bound, binding, err := reader.CensusBindings(ctx, false)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	if c.lastBinding != binding {
		c.lastBinding, c.bindingSince = binding, a.now()
		c.latest, c.previous = nil, nil
		clear(c.cursors)
	}
	since, prior := c.bindingSince, c.latest
	c.mu.Unlock()
	snapshot, err := c.read(ctx)
	if err != nil {
		return nil, err
	}
	// Never attach a cached pre-rebind census to a newly occupied UID.
	if binding.Generation == 0 || binding.Epoch == 0 || snapshot.SampledAt.Before(since) || a.now().Sub(snapshot.SampledAt) >= procreader.Expiry || snapshot.SampledAt.After(a.now()) {
		return nil, procreader.ErrUnavailable
	}
	byUID := make(map[uint32]string, len(bound))
	subjects := make(map[string]bool, len(bound))
	for _, b := range bound {
		if b.UID == 0 || !canonicalSubject(b.Subject) || byUID[b.UID] != "" || subjects[b.Subject] {
			return nil, procreader.ErrUnavailable
		}
		byUID[b.UID] = b.Subject
		subjects[b.Subject] = true
	}
	p := &censusProjection{at: snapshot.SampledAt, state: "complete", timeLabel: snapshot.SampledAt.UTC().Format("2006-01-02T15:04:05.000Z"), binding: binding, boot: snapshot.Boot, accountKeys: map[censusAccountIdentity]string{}}
	if snapshot.Partial {
		p.state = "partial"
	}
	// Keep the browser's account slot across consecutive readings, not a
	// persistent identity. Process and work keys are still fresh each time.
	if prior != nil && (prior.boot != p.boot || a.now().Sub(prior.at) >= procreader.Expiry) {
		prior = nil
	}
	names := a.censusAccountNames(ctx, byUID, snapshot.Rows)
	groups := map[censusAccountIdentity]int{}
	reports := c.reports.aligned(binding, snapshot.Boot, snapshot.SampledAt, a.now())
	if c.siteFixture != nil {
		if fixture, ok := reader.(interface {
			CensusReportsFixture(procreader.Snapshot) map[uint32]procmetrics.Report
		}); ok {
			reports = map[uint32]receivedCensusReport{}
			for uid, report := range fixture.CensusReportsFixture(snapshot) {
				rows := map[uint32]procmetrics.Row{}
				for _, row := range report.Rows {
					rows[row.PID] = row
				}
				reports[uid] = receivedCensusReport{value: report, byPID: rows}
			}
		}
	}
	type association struct {
		uid   uint32
		kind  uint8
		group uint16
	}
	workKeys := map[association]*string{}
	for _, process := range snapshot.Rows {
		if !procreader.ValidProgram(process.Program) {
			return nil, procreader.ErrUnavailable
		}
		id := censusAccountIdentity{kind: "unknown"}
		var label *string
		if subject := byUID[process.UID]; subject != "" && process.UniformUID {
			id = censusAccountIdentity{"account", process.UID}
			name := names[subject]
			if name == "" {
				name = fallbackName(subject)
			}
			if name != "" {
				label = &name
			}
		} else if process.Service {
			id = censusAccountIdentity{kind: "service"}
		} else if process.UniformUID && process.UID != 0 {
			id = censusAccountIdentity{"unbound", process.UID}
		}
		i, found := groups[id]
		if !found {
			key := ""
			if prior != nil {
				key = prior.accountKeys[id]
			}
			if key == "" {
				key = opaqueCensusKey()
			}
			i = len(p.accounts)
			groups[id], p.accountKeys[id] = i, key
			p.accounts = append(p.accounts, censusAccount{Key: key, Kind: id.kind, Label: label})
		}
		g := &p.accounts[i]
		row := censusRow{Key: opaqueCensusKey(), Program: process.Program, Age: process.AgeSeconds, RSS: process.RSSBytes, CPU: process.CPUBP, WorkKind: "unknown"}
		if id.kind == "account" {
			r := reports[process.UID]
			if measurement, ok := r.byPID[process.PID]; ok && measurement.Start == process.StartTicks && r.value.Subject == byUID[process.UID] {
				row.PSS, row.Disk = measurement.PSS, measurement.Disk
				row.WorkKind = []string{"unassociated", "conversation", "worker", "managed_process"}[measurement.Kind]
				if measurement.Group != 0 {
					key := association{process.UID, measurement.Kind, measurement.Group}
					if workKeys[key] == nil {
						v := opaqueCensusKey()
						workKeys[key] = &v
					}
					row.WorkKey = workKeys[key]
				}
			}
		}
		g.Rows = append(g.Rows, row)
	}
	for i := range p.accounts {
		g := &p.accounts[i]
		var cpu, pss uint64
		cpuKnown, pssKnown := !snapshot.Partial, !snapshot.Partial
		observed := false
		work := map[string]bool{}
		for _, row := range g.Rows {
			if row.CPU == nil || *row.CPU > censusMaxNumber-cpu {
				cpuKnown = false
			} else {
				cpu += *row.CPU
			}
			if row.PSS == nil || *row.PSS > censusMaxNumber-pss {
				pssKnown = false
			} else {
				pss += *row.PSS
			}
			if row.WorkKind != "unknown" {
				observed = true
			}
			if row.WorkKey != nil {
				work[*row.WorkKey] = true
			}
		}
		if cpuKnown {
			g.CPU = &cpu
		}
		if pssKnown {
			g.PSS = &pss
		}
		if observed {
			n := uint64(len(work))
			g.WorkCount = &n
		}
		// Linux process I/O can include waited-for children. No sum of
		// overlapping counters is an account measurement.
	}
	// Accounts with a profile use that same access-list presentation. For
	// equal or absent names keep discovery order; never sort by hidden UID.
	slices.SortStableFunc(p.accounts, func(x, y censusAccount) int {
		if diff := strings.Compare(x.Kind, y.Kind); diff != 0 {
			return diff
		}
		name := func(a censusAccount) string {
			if a.Label == nil {
				return ""
			}
			return strings.ToLower(*a.Label)
		}
		return strings.Compare(name(x), name(y))
	})
	return p, nil
}

func (c *serverCensus) page(now time.Time, cur censusCursor) (censusPage, error) {
	p := cur.p
	out := censusPage{Version: 1, State: p.state, SampledAt: &p.timeLabel, Accounts: []censusAccount{}}
	remaining := censusPageRows
	for cur.account < len(p.accounts) && remaining > 0 {
		group := p.accounts[cur.account]
		end := min(cur.row+remaining, len(group.Rows))
		rows := group.Rows[cur.row:end]
		remaining -= len(rows)
		group.Rows = rows
		out.Accounts = append(out.Accounts, group)
		if end == len(p.accounts[cur.account].Rows) {
			cur.account++
			cur.row = 0
		} else {
			cur.row = end
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.forgetExpired(now)
	if p != c.latest && p != c.previous {
		return censusPage{}, procreader.ErrUnavailable
	}
	if cur.account < len(p.accounts) {
		if len(c.cursors) >= censusMaxCursors {
			return censusPage{}, procreader.ErrUnavailable
		}
		key := opaqueCensusKey()
		c.cursors[key] = cur
		out.Next = &key
	}
	return out, nil
}

func (a *Auth) censusAuthorityLocked(s session, access string) (int, string) {
	live, ok := a.authenticatedLocked(s)
	if !ok || live.accessEmail != access || !a.sessionHonouredLocked(live) {
		return 401, "authentication_required"
	}
	if !a.administrationHealthy() {
		return 503, "administration_unavailable"
	}
	if !a.isAdministratorLocked(live.identity.Subject) {
		return 403, "admin_required"
	}
	return 200, ""
}

func (a *Auth) serverProcessesHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticatedNoRenew(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	host := strings.TrimPrefix(a.cfg.Origin, "https://")
	cursor := ""
	shape := r.URL.EscapedPath() == serverProcessesPath && r.URL.RawPath == "" && r.URL.Fragment == "" && !r.URL.ForceQuery && r.Host == host && r.TLS != nil
	if r.URL.RawQuery != "" {
		var prefix bool
		cursor, prefix = strings.CutPrefix(r.URL.RawQuery, "cursor=")
		b, err := base64.RawURLEncoding.Strict().DecodeString(cursor)
		shape = shape && prefix && err == nil && len(b) == 16 && base64.RawURLEncoding.EncodeToString(b) == cursor
	}
	if origin := r.Header.Values("Origin"); len(origin) != 0 && (len(origin) != 1 || origin[0] != a.cfg.Origin) {
		shape = false
	}
	if site := r.Header.Get("Sec-Fetch-Site"); site != "" && site != "same-origin" && site != "none" {
		shape = false
	}
	if !shape {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", "GET")
		safe(w, 405, "method_not_allowed")
		return
	}
	if r.ContentLength != 0 || len(r.TransferEncoding) != 0 || r.Header.Get("Upgrade") != "" {
		safe(w, 400, "invalid_request")
		return
	}
	access := accessEmail(r)
	a.mu.Lock()
	status, code := a.censusAuthorityLocked(s, access)
	roleEpoch := a.censusRoleEpoch
	a.mu.Unlock()
	if status != 200 {
		safe(w, status, code)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
	defer cancel()
	var result censusPage
	var err error
	c := a.census
	enabled := c != nil && c.isEnabled()
	if !enabled {
		result = censusPage{Version: 1, State: "off", Accounts: []censusAccount{}}
	} else if reader, ok := a.broker.(CensusBindingReader); !ok {
		err = procreader.ErrUnavailable
	} else {
		var cur censusCursor
		if cursor == "" {
			cur.p, err = c.projection(ctx, a, reader)
			cur.session, cur.roleEpoch = s.id, roleEpoch
		} else {
			c.mu.Lock()
			c.forgetExpired(a.now())
			cur = c.cursors[cursor]
			c.mu.Unlock()
			if cur.p == nil || cur.session != s.id || cur.roleEpoch != roleEpoch {
				err = procreader.ErrUnavailable
			}
		}
		if err == nil {
			_, version, e := reader.CensusBindings(ctx, true)
			if e != nil || version != cur.p.binding {
				err = procreader.ErrUnavailable
				if e == nil {
					c.mu.Lock()
					c.latest, c.previous = nil, nil
					clear(c.cursors)
					c.mu.Unlock()
				}
			} else {
				result, err = c.page(a.now(), cur)
			}
		}
	}
	var body []byte
	if err == nil {
		body, err = json.Marshal(result)
	}
	if err == nil && len(body) > censusMaxPage {
		err = errors.New("reply exceeds bound")
	}
	if ctx.Err() != nil && err == nil {
		err = ctx.Err()
	}
	a.mu.Lock()
	status, code = a.censusAuthorityLocked(s, access)
	if status == 200 && roleEpoch != a.censusRoleEpoch {
		status, code = 403, "admin_required"
	}
	if c != nil && enabled != c.isEnabled() {
		err = procreader.ErrUnavailable
	}
	if status == 200 && err == nil {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Content-Length", strconv.Itoa(len(body)))
		// WriteHeader seals the bounded response in net/http without writing
		// its bytes to the network. The potentially blocked write is below.
		w.WriteHeader(http.StatusOK)
	}
	a.mu.Unlock()
	if status != 200 {
		safe(w, status, code)
		return
	}
	if err != nil {
		safe(w, 503, "resources_unavailable")
		return
	}
	_, _ = w.Write(body)
}
