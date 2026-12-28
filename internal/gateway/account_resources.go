package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"math/bits"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/udssecure"
)

const (
	accountResourcesPath          = "/api/v1/account/resources"
	accountResourcesExperiment    = experimental.ServerResourcesID
	accountResourcesMaxReply      = 256 << 10
	accountResourcesMaxRequest    = 4 * time.Second
	accountResourcesSameWindow    = 2 * time.Second
	accountResourcesRemainderStep = 64 << 20
	accountResourcesMaxPID        = 4194304
	accountResourcesMaxAge        = 3155760000
	accountResourcesMaxCPUBP      = 655360000
	accountResourcesMaxJSON       = uint64(9007199254740991)
)

// accountResourcesWithheld is a test seam over the release catalog, as the
// server-resources switch has: the server half ships before the browser half.
var accountResourcesWithheldState atomic.Int32 // 0 release catalog, 1 false, 2 true

func accountResourcesWithheld() bool {
	switch accountResourcesWithheldState.Load() {
	case 1:
		return false
	case 2:
		return true
	}
	return experimental.Withheld(accountResourcesExperiment)
}

// AccountResourcesFixtureReply is one synthetic answer for the browser lab.
type AccountResourcesFixtureReply struct {
	Body    []byte
	Status  int
	Silence bool
}

// AccountResourcesFixture replaces the daemon sweep and machine remainder in
// the synthetic browser host only. Production leaves AuthOptions's field nil.
type AccountResourcesFixture interface {
	AccountResourcesReply(now time.Time) AccountResourcesFixtureReply
}

type accountResourcesReply struct {
	SchemaVersion  int                        `json:"schema_version"`
	SampledAt      string                     `json:"sampled_at"`
	Coverage       string                     `json:"coverage"`
	Truncated      bool                       `json:"truncated"`
	RemainderBytes *uint64                    `json:"remainder_bytes"`
	Groups         []accountResourcesGroupOut `json:"groups"`
}

type accountResourcesGroupOut struct {
	Kind      string                       `json:"kind"`
	AgentID   *string                      `json:"agent_id"`
	RunID     *string                      `json:"run_id"`
	Processes []accountResourcesProcessOut `json:"processes"`
}

type accountResourcesProcessOut struct {
	PID                int     `json:"pid"`
	Program            string  `json:"program"`
	AgeSeconds         uint64  `json:"age_seconds"`
	MemoryBytes        *uint64 `json:"memory_bytes"`
	CPUBP              *int    `json:"cpu_bp"`
	DiskBytesPerSecond *uint64 `json:"disk_bytes_per_second"`
	StopTarget         *string `json:"stop_target,omitempty"`
}

// The daemon's private reply. Every field is checked before it is projected
// into the public closed shape.
type accountResourcesDaemon struct {
	SchemaVersion *int                        `json:"schema_version"`
	SampledAt     *string                     `json:"sampled_at"`
	Coverage      *string                     `json:"coverage"`
	Truncated     *bool                       `json:"truncated"`
	Groups        []accountResourcesDaemonGrp `json:"groups"`
	OwnPSSBytes   *uint64                     `json:"own_pss_bytes"`
	PSSComplete   *bool                       `json:"pss_complete"`
}

type accountResourcesDaemonGrp struct {
	Kind      *string                      `json:"kind"`
	AgentID   json.RawMessage              `json:"agent_id"`
	RunID     json.RawMessage              `json:"run_id"`
	Processes []accountResourcesDaemonProc `json:"processes"`
}

type accountResourcesDaemonProc struct {
	PID                *int            `json:"pid"`
	Program            *string         `json:"program"`
	AgeSeconds         *uint64         `json:"age_seconds"`
	MemoryBytes        json.RawMessage `json:"memory_bytes"`
	CPUBP              json.RawMessage `json:"cpu_bp"`
	DiskBytesPerSecond json.RawMessage `json:"disk_bytes_per_second"`
	StopTarget         *string         `json:"stop_target"`
}

// accountResourceProgram accepts the kernel's short process name as bounded
// safe text: no control characters, no path separator, at most 64 characters.
func accountResourceProgram(s string) bool {
	if s == "" || !utf8.ValidString(s) || utf8.RuneCountInString(s) > 64 || strings.TrimSpace(s) != s {
		return false
	}
	for _, r := range s {
		if r < 0x20 || r == 0x7f || r == '/' {
			return false
		}
	}
	return true
}

var accountResourceAgentID = func(s string) bool {
	if !strings.HasPrefix(s, "pi:") || len(s) != 3+36 {
		return false
	}
	u := s[3:]
	for i, c := range u {
		if i == 8 || i == 13 || i == 18 || i == 23 {
			if c != '-' {
				return false
			}
			continue
		}
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f' || c >= 'A' && c <= 'F') {
			return false
		}
	}
	return true
}

func accountResourceRunID(s string) bool {
	if len(s) != 26 {
		return false
	}
	for _, c := range s {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'h' || c >= 'j' && c <= 'k' || c >= 'm' && c <= 'n' || c >= 'p' && c <= 't' || c >= 'v' && c <= 'z') {
			return false
		}
	}
	return true
}

func parseNullableUint(raw json.RawMessage, max uint64) (*uint64, bool) {
	if len(raw) == 0 {
		return nil, false
	}
	if string(bytes.TrimSpace(raw)) == "null" {
		return nil, true
	}
	var n uint64
	if json.Unmarshal(raw, &n) != nil || n > max {
		return nil, false
	}
	return &n, true
}

func parseNullableInt(raw json.RawMessage, min, max int) (*int, bool) {
	if len(raw) == 0 {
		return nil, false
	}
	if string(bytes.TrimSpace(raw)) == "null" {
		return nil, true
	}
	var n int
	if json.Unmarshal(raw, &n) != nil || n < min || n > max {
		return nil, false
	}
	return &n, true
}

func parseTimestampMillis(s string) (time.Time, bool) {
	if len(s) != len("2006-01-02T15:04:05.000Z") {
		return time.Time{}, false
	}
	t, err := time.Parse("2006-01-02T15:04:05.000Z", s)
	if err != nil {
		return time.Time{}, false
	}
	return t, true
}

func decodeAccountResourcesDaemon(b []byte) (*accountResourcesDaemon, bool) {
	var d accountResourcesDaemon
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&d) != nil || dec.Decode(new(any)) != io.EOF {
		return nil, false
	}
	if d.SchemaVersion == nil || *d.SchemaVersion != 1 || d.SampledAt == nil || d.Coverage == nil || d.Truncated == nil || d.OwnPSSBytes == nil || d.PSSComplete == nil || d.Groups == nil {
		return nil, false
	}
	if _, ok := parseTimestampMillis(*d.SampledAt); !ok || (*d.Coverage != "complete" && *d.Coverage != "partial") || *d.OwnPSSBytes > accountResourcesMaxJSON || len(d.Groups) > 512 {
		return nil, false
	}
	totalRows := 0
	for _, g := range d.Groups {
		if g.Kind == nil || g.Processes == nil || len(g.Processes) > 500 {
			return nil, false
		}
		switch *g.Kind {
		case "conversation", "worker", "unassociated":
		default:
			return nil, false
		}
		agentID, ok := parseNullableString(g.AgentID)
		if !ok {
			return nil, false
		}
		runID, ok := parseNullableString(g.RunID)
		if !ok {
			return nil, false
		}
		switch *g.Kind {
		case "conversation":
			if agentID == nil || runID != nil || !accountResourceAgentID(*agentID) {
				return nil, false
			}
		case "worker":
			if runID == nil || !accountResourceRunID(*runID) || agentID != nil && !accountResourceAgentID(*agentID) {
				return nil, false
			}
		case "unassociated":
			if agentID != nil || runID != nil {
				return nil, false
			}
		}
		for _, p := range g.Processes {
			totalRows++
			if totalRows > 500 || p.PID == nil || *p.PID < 1 || *p.PID > accountResourcesMaxPID ||
				p.Program == nil || !accountResourceProgram(*p.Program) ||
				p.AgeSeconds == nil || *p.AgeSeconds > accountResourcesMaxAge {
				return nil, false
			}
			if p.StopTarget != nil && (*g.Kind != "conversation" || !resourceTargetPattern.MatchString(*p.StopTarget)) {
				return nil, false
			}
			if _, ok := parseNullableUint(p.MemoryBytes, accountResourcesMaxJSON); !ok {
				return nil, false
			}
			if _, ok := parseNullableInt(p.CPUBP, 0, accountResourcesMaxCPUBP); !ok {
				return nil, false
			}
			if _, ok := parseNullableUint(p.DiskBytesPerSecond, accountResourcesMaxJSON); !ok {
				return nil, false
			}
		}
	}
	return &d, true
}

func parseNullableString(raw json.RawMessage) (*string, bool) {
	if len(raw) == 0 {
		return nil, false
	}
	if string(bytes.TrimSpace(raw)) == "null" {
		return nil, true
	}
	var s string
	if json.Unmarshal(raw, &s) != nil {
		return nil, false
	}
	return &s, true
}

func parseMeminfoUsed(b []byte) (used uint64, ok bool) {
	var total, free uint64
	var seenTotal, seenFree bool
	for _, line := range strings.Split(string(b), "\n") {
		fields := strings.Fields(line)
		if len(fields) != 3 || fields[2] != "kB" {
			continue
		}
		n, err := strconv.ParseUint(fields[1], 10, 64)
		if err != nil || n > (accountResourcesMaxJSON>>10) {
			return 0, false
		}
		switch fields[0] {
		case "MemTotal:":
			if seenTotal {
				return 0, false
			}
			total, seenTotal = n<<10, true
		case "MemFree:":
			if seenFree {
				return 0, false
			}
			free, seenFree = n<<10, true
		}
	}
	if !seenTotal || !seenFree || total == 0 || free > total {
		return 0, false
	}
	return total - free, true
}

func roundRemainderBytes(v uint64) (uint64, bool) {
	if v > accountResourcesMaxJSON {
		return 0, false
	}
	step := uint64(accountResourcesRemainderStep)
	rounded, carry := bits.Add64(v, step/2, 0)
	if carry != 0 {
		return 0, false
	}
	rounded /= step
	rounded *= step
	if rounded > accountResourcesMaxJSON {
		return 0, false
	}
	return rounded, true
}

func (a *Auth) accountResourcesRemainder(now time.Time, d *accountResourcesDaemon) *uint64 {
	if *d.Coverage != "complete" || !*d.PSSComplete {
		return nil
	}
	sampled, ok := parseTimestampMillis(*d.SampledAt)
	if !ok {
		return nil
	}
	age := now.Sub(sampled)
	if age < 0 {
		age = -age
	}
	if age > accountResourcesSameWindow {
		return nil
	}
	b, ok := readFileBounded(a.procPath("meminfo"), 64<<10)
	if !ok {
		return nil
	}
	used, ok := parseMeminfoUsed(b)
	if !ok || *d.OwnPSSBytes > used {
		return nil
	}
	rounded, ok := roundRemainderBytes(used - *d.OwnPSSBytes)
	if !ok {
		return nil
	}
	return &rounded
}

func (a *Auth) projectAccountResources(now time.Time, d *accountResourcesDaemon, cookie string) (*accountResourcesReply, bool) {
	groups := make([]accountResourcesGroupOut, 0, len(d.Groups))
	for _, g := range d.Groups {
		agentID, _ := parseNullableString(g.AgentID)
		runID, _ := parseNullableString(g.RunID)
		out := accountResourcesGroupOut{Kind: *g.Kind, AgentID: agentID, RunID: runID, Processes: make([]accountResourcesProcessOut, 0, len(g.Processes))}
		for _, p := range g.Processes {
			mem, _ := parseNullableUint(p.MemoryBytes, accountResourcesMaxJSON)
			cpu, _ := parseNullableInt(p.CPUBP, 0, accountResourcesMaxCPUBP)
			disk, _ := parseNullableUint(p.DiskBytesPerSecond, accountResourcesMaxJSON)
			row := accountResourcesProcessOut{
				PID: *p.PID, Program: *p.Program, AgeSeconds: *p.AgeSeconds,
				MemoryBytes: mem, CPUBP: cpu, DiskBytesPerSecond: disk,
			}
			if p.StopTarget != nil && cookie != "" {
				bound := boundResourceTarget(cookie, *p.StopTarget)
				row.StopTarget = &bound
			}
			out.Processes = append(out.Processes, row)
		}
		groups = append(groups, out)
	}
	return &accountResourcesReply{
		SchemaVersion: 1, SampledAt: *d.SampledAt, Coverage: *d.Coverage,
		Truncated: *d.Truncated, RemainderBytes: a.accountResourcesRemainder(now, d),
		Groups: groups,
	}, true
}

func (a *Auth) accountResourcesRequestShape(r *http.Request) bool {
	host := strings.TrimPrefix(a.cfg.Origin, "https://")
	return a.exact(r, accountResourcesPath) && r.URL.Path == accountResourcesPath &&
		r.URL.EscapedPath() == accountResourcesPath && r.URL.RawPath == "" &&
		r.URL.RawQuery == "" && !r.URL.ForceQuery && r.URL.Fragment == "" &&
		r.Host == host && r.TLS != nil
}

func (a *Auth) accountResourcesCommitCheck(w http.ResponseWriter, r *http.Request, s session) bool {
	again, ok := a.authenticatedNoRenew(r)
	if !ok || again.identity != s.identity || again.csrf != s.csrf {
		safe(w, 401, "authentication_required")
		return false
	}
	if accountResourcesWithheld() || !a.experiments().Allows(accountResourcesExperiment) {
		safe(w, 403, "experiment_disabled")
		return false
	}
	return true
}

func (a *Auth) accountResourceDaemonRequest(ctx context.Context, s session, method, path string, body []byte, scope string, max int64) ([]byte, error) {
	target := s.identity
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		return nil, errors.New("daemon socket unavailable")
	}
	transport := &http.Transport{
		MaxResponseHeaderBytes: 16 << 10,
		DisableKeepAlives:      true,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, target)
		},
	}
	defer transport.CloseIdleConnections()
	req, err := http.NewRequestWithContext(ctx, method, "http://unix"+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	if scope != "" {
		req.Header.Set(resourceStopScopeHeader, scope)
	}
	if len(body) != 0 {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := transport.RoundTrip(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	b, err := io.ReadAll(io.LimitReader(res.Body, max+1))
	if err != nil || res.StatusCode != http.StatusOK || int64(len(b)) > max {
		return nil, errors.New("daemon resources unavailable")
	}
	return b, nil
}

func (a *Auth) readAccountResourcesDaemon(ctx context.Context, s session) (*accountResourcesDaemon, error) {
	b, err := a.accountResourceDaemonRequest(ctx, s, http.MethodGet, accountResourcesPath, nil, "", accountResourcesMaxReply)
	if err != nil {
		return nil, err
	}
	d, ok := decodeAccountResourcesDaemon(b)
	if !ok {
		return nil, errors.New("daemon resources invalid")
	}
	return d, nil
}

func (a *Auth) accountResourcesHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticatedNoRenew(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.accountResourcesRequestShape(r) {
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
	if accountResourcesWithheld() || !a.experiments().Allows(accountResourcesExperiment) {
		safe(w, 403, "experiment_disabled")
		return
	}
	key := ""
	if c, err := r.Cookie(cookieName); err == nil {
		key = a.cookieKey(c.Value)
	}
	if key == "" {
		key = s.id
	}
	if key == "" {
		key = s.csrf
	}
	if !a.serverResources().allow(key) {
		w.Header().Set("Retry-After", "2")
		safe(w, 429, "rate_limited")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), accountResourcesMaxRequest)
	defer cancel()
	on, err := a.accountExperimentEnabledShared(ctx, s.identity, accountResourcesExperiment)
	if err != nil {
		if !a.accountResourcesCommitCheck(w, r, s) {
			return
		}
		safe(w, 503, "resources_unavailable")
		return
	}
	if !on {
		if !a.accountResourcesCommitCheck(w, r, s) {
			return
		}
		safe(w, 403, "experiment_disabled")
		return
	}
	if f := a.accountResourcesFixture; f != nil {
		reply := f.AccountResourcesReply(a.now())
		if reply.Silence {
			select {
			case <-r.Context().Done():
			case <-time.After(60 * time.Second):
			}
			return
		}
		if reply.Status == http.StatusServiceUnavailable || reply.Status != 0 && reply.Status != http.StatusOK || len(reply.Body) > accountResourcesMaxReply {
			if !a.accountResourcesCommitCheck(w, r, s) {
				return
			}
			safe(w, 503, "resources_unavailable")
			return
		}
		if !a.accountResourcesCommitCheck(w, r, s) {
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(reply.Body)
		return
	}
	if !a.accountResourcesCommitCheck(w, r, s) {
		return
	}
	d, err := a.readAccountResourcesDaemon(ctx, s)
	if err != nil {
		if !a.accountResourcesCommitCheck(w, r, s) {
			return
		}
		safe(w, 503, "resources_unavailable")
		return
	}
	now := a.now()
	reply, ok := a.projectAccountResources(now, d, resourceStopCookie(r))
	if !ok {
		safe(w, 503, "resources_unavailable")
		return
	}
	body, err := json.Marshal(reply)
	if err != nil || len(body) > accountResourcesMaxReply {
		safe(w, 503, "resources_unavailable")
		return
	}
	if !a.accountResourcesCommitCheck(w, r, s) {
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(body)
}
