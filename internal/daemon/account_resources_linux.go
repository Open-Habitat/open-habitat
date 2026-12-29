//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

const (
	accountResourcesPath       = "/api/v1/account/resources"
	accountResourcesShareFor   = time.Second
	accountResourcesSweepLimit = 3 * time.Second
	accountResourcesMaxScan    = 2048
	accountResourcesMaxRows    = 500
	accountResourcesBridgeWait = 600 * time.Millisecond
)

type procResourceKey struct {
	PID        int
	StartTicks uint64
}

type procCounterBaseline struct {
	Value uint64
	At    time.Time
}

type procSample struct {
	PID        int
	PPID       int
	Pgrp       int
	Session    int
	StartTicks uint64
	Age        time.Duration
	AgeSeconds uint64
	Program    string
	PSS        *uint64
	CPUTicks   uint64
	Cgroup     string
	IO         uint64
	HasIO      bool
	CPU        *int
	Disk       *uint64
}

type accountResourcesFlight struct {
	done chan struct{}
	snap *accountResourcesSnapshot
	err  error
}

type accountResourcesSnapshot struct {
	SampledAt   time.Time
	Coverage    string
	Truncated   bool
	Groups      []accountResourcesGroupReply
	OwnPSSBytes uint64
	PSSComplete bool
}

type accountResourcesDaemonReply struct {
	SchemaVersion int                          `json:"schema_version"`
	SampledAt     string                       `json:"sampled_at"`
	Coverage      string                       `json:"coverage"`
	Truncated     bool                         `json:"truncated"`
	Groups        []accountResourcesGroupReply `json:"groups"`
	OwnPSSBytes   uint64                       `json:"own_pss_bytes"`
	PSSComplete   bool                         `json:"pss_complete"`
}

type accountResourcesGroupReply struct {
	Kind      string                         `json:"kind"`
	AgentID   *string                        `json:"agent_id"`
	RunID     *string                        `json:"run_id"`
	Processes []accountResourcesProcessReply `json:"processes"`
}

type accountResourcesProcessReply struct {
	PID                int     `json:"pid"`
	Program            string  `json:"program"`
	AgeSeconds         uint64  `json:"age_seconds"`
	MemoryBytes        *uint64 `json:"memory_bytes"`
	CPUBP              *int    `json:"cpu_bp"`
	DiskBytesPerSecond *uint64 `json:"disk_bytes_per_second"`
	StopTarget         *string `json:"stop_target,omitempty"`
	startTicks         uint64
	managedGroup       int
	stopLaunch         *resourceStopLaunch
}

func formatAccountResourcesTimestamp(t time.Time) string {
	return t.UTC().Format("2006-01-02T15:04:05.000Z")
}

func (c *ConversationController) resourcesTime() time.Time {
	if c.resourcesNow != nil {
		return c.resourcesNow()
	}
	return time.Now()
}

func (c *ConversationController) resourcesProcRootPath() string {
	if c.resourcesProcRoot != "" {
		return c.resourcesProcRoot
	}
	return "/proc"
}

func (s *accountResourcesSnapshot) reply() accountResourcesDaemonReply {
	groups := s.Groups
	if groups == nil {
		groups = []accountResourcesGroupReply{}
	}
	for i := range groups {
		if groups[i].Processes == nil {
			groups[i].Processes = []accountResourcesProcessReply{}
		}
	}
	return accountResourcesDaemonReply{
		SchemaVersion: 1, SampledAt: formatAccountResourcesTimestamp(s.SampledAt),
		Coverage: s.Coverage, Truncated: s.Truncated, Groups: groups,
		OwnPSSBytes: s.OwnPSSBytes, PSSComplete: s.PSSComplete,
	}
}

// accountResourcesHTTP is the daemon's own route for one person's sweep. It
// exists only on the mapped daemon socket; the gateway authenticates the
// browser, checks the experiment and calls this route itself.
func (c *ConversationController) accountResourcesHTTP(w http.ResponseWriter, r *http.Request) {
	if !historyAuthorized(c.cfg, c.trusted, r) {
		snapshotError(w, 403, "cross_user_denied")
		return
	}
	if r.URL.Path != accountResourcesPath || r.URL.EscapedPath() != accountResourcesPath || r.URL.RawPath != "" || r.RequestURI != r.URL.RequestURI() {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", "GET")
		snapshotError(w, 405, "method_not_allowed")
		return
	}
	if r.URL.RawQuery != "" || r.URL.ForceQuery || r.URL.Fragment != "" || r.ContentLength != 0 || len(r.TransferEncoding) != 0 || r.Header.Get("Upgrade") != "" {
		snapshotError(w, 400, "invalid_request")
		return
	}
	snap, err := c.accountResourcesSnapshot(r.Context())
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	historyJSON(w, c.resourcesReplyWithOwnStops(snap))
}

// accountResourcesSnapshot shares one sweep per daemon account: concurrent
// tabs wait for the same flight, and a just-finished snapshot is reused for a
// second. Nothing is sampled until a request reaches this method.
func (c *ConversationController) accountResourcesSnapshot(ctx context.Context) (*accountResourcesSnapshot, error) {
	now := c.resourcesTime()
	c.resourcesMu.Lock()
	if s := c.resourcesCache; s != nil {
		age := now.Sub(s.SampledAt)
		if age >= 0 && age < accountResourcesShareFor {
			c.resourcesMu.Unlock()
			return s, nil
		}
	}
	if f := c.resourcesFlight; f != nil {
		c.resourcesMu.Unlock()
		select {
		case <-f.done:
			return f.snap, f.err
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	f := &accountResourcesFlight{done: make(chan struct{})}
	c.resourcesFlight = f
	c.resourcesMu.Unlock()

	sweepCtx, cancel := context.WithTimeout(context.Background(), accountResourcesSweepLimit)
	defer cancel()
	snap, err := c.sweepAccountResources(sweepCtx)

	c.resourcesMu.Lock()
	f.snap, f.err = snap, err
	if err == nil && snap != nil {
		c.resourcesCache = snap
	}
	if c.resourcesFlight == f {
		c.resourcesFlight = nil
	}
	close(f.done)
	c.resourcesMu.Unlock()
	return snap, err
}

func (c *ConversationController) sweepAccountResources(ctx context.Context) (*accountResourcesSnapshot, error) {
	root := c.resourcesProcRootPath()
	now := c.resourcesTime()
	uptimeSec, uptimeOK := readProcUptime(root, now)
	complete := uptimeOK
	truncated := false

	pids, more, err := listProcPIDs(root)
	if err != nil {
		return nil, err
	}
	if more {
		complete, truncated = false, true
	}
	uid := uint32(os.Geteuid())
	samples := map[int]*procSample{}
	for _, pid := range pids {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		sample, ok, partial := c.readProcSample(root, pid, uid, now, uptimeSec, uptimeOK)
		if !ok {
			if partial {
				complete = false
			}
			continue
		}
		samples[pid] = sample
	}
	if root == "/proc" && !visibilityComplete(root, "/sys/fs/cgroup", uid, samples) {
		complete = false
	}

	// Baselines are small and kept only across sweeps of this daemon.
	c.resourcesMu.Lock()
	if c.resourcesCPU == nil {
		c.resourcesCPU = map[procResourceKey]procCounterBaseline{}
	}
	if c.resourcesIO == nil {
		c.resourcesIO = map[procResourceKey]procCounterBaseline{}
	}
	cpuPrev, ioPrev := c.resourcesCPU, c.resourcesIO
	nextCPU := make(map[procResourceKey]procCounterBaseline, len(samples))
	nextIO := make(map[procResourceKey]procCounterBaseline, len(samples))
	c.resourcesMu.Unlock()

	ownPSS := uint64(0)
	pssComplete := true
	for _, sample := range samples {
		if sample.PSS == nil {
			pssComplete = false
			complete = false
		} else if ownPSS > 9007199254740991-*sample.PSS {
			pssComplete = false
			complete = false
		} else {
			ownPSS += *sample.PSS
		}
		if !sample.HasIO {
			complete = false
		}
		key := procResourceKey{PID: sample.PID, StartTicks: sample.StartTicks}
		if prev, ok := cpuPrev[key]; ok && now.After(prev.At) {
			elapsed := now.Sub(prev.At).Seconds()
			if sample.CPUTicks >= prev.Value && elapsed > 0 {
				delta := sample.CPUTicks - prev.Value
				bp := int(math.Round(float64(delta) * 10000 / (float64(procClockTicks) * elapsed)))
				if bp >= 0 && bp <= 655360000 {
					sample.CPU = &bp
				}
			}
		}
		nextCPU[key] = procCounterBaseline{Value: sample.CPUTicks, At: now}
		if sample.HasIO {
			if prev, ok := ioPrev[key]; ok && now.After(prev.At) {
				elapsed := now.Sub(prev.At).Seconds()
				if sample.IO >= prev.Value && elapsed > 0 {
					rate := uint64(math.Round(float64(sample.IO-prev.Value) / elapsed))
					if rate <= 9007199254740991 {
						sample.Disk = &rate
					}
				}
			}
			nextIO[key] = procCounterBaseline{Value: sample.IO, At: now}
		}
	}
	c.resourcesMu.Lock()
	c.resourcesCPU = nextCPU
	c.resourcesIO = nextIO
	c.resourcesMu.Unlock()

	// Conversation ownership comes from the daemon's live Pi children and
	// their bridges' verified launch identities.
	type rootCandidate struct {
		key   string
		pid   int
		dist  int
		rank  int
		label string
	}
	type groupDef struct {
		key     string
		kind    string
		agentID *string
		runID   *string
	}
	groups := map[string]*groupDef{}
	var roots []rootCandidate
	type liveConv struct {
		id  string
		rpc *piRPC
	}
	var live []liveConv
	c.mu.Lock()
	for id, s := range c.sessions {
		if s == nil || !liveChild(s) || s.rpc == nil || s.rpc.cmd == nil || s.rpc.cmd.Process == nil || !sessionIDPattern.MatchString(id) {
			continue
		}
		live = append(live, liveConv{id: id, rpc: s.rpc})
	}
	c.mu.Unlock()
	type convIdentity struct {
		agentID string
		id      procLaunchIdentity
	}
	identities := make([][]convIdentity, len(live))
	if len(live) > 0 {
		bctx, cancel := context.WithTimeout(ctx, accountResourcesBridgeWait)
		results := make([][]procLaunchIdentity, len(live))
		done := make(chan int, len(live))
		for i, conv := range live {
			go func(i int, rpc *piRPC) {
				results[i] = rpc.processLaunchIdentities(bctx)
				done <- i
			}(i, conv.rpc)
		}
		for range live {
			<-done
		}
		cancel()
		for i := range live {
			for _, id := range results[i] {
				identities[i] = append(identities[i], convIdentity{agentID: "pi:" + live[i].id, id: id})
			}
		}
	}
	stopLaunches := make(map[int]resourceStopLaunch)
	for i, conv := range live {
		agentID := "pi:" + conv.id
		base, ok := groups["conv:"+agentID]
		if !ok {
			a := agentID
			base = &groupDef{key: "conv:" + agentID, kind: "conversation", agentID: &a}
			groups[base.key] = base
		}
		rpc := conv.rpc
		pid := rpc.cmd.Process.Pid
		if sample := samples[pid]; sample != nil {
			verified := false
			if rpc.processStartTicks != 0 {
				verified = sample.StartTicks == rpc.processStartTicks
			} else {
				verified = sample.PPID == os.Getpid()
			}
			if verified {
				roots = append(roots, rootCandidate{key: base.key, pid: pid, dist: 0, rank: 1})
			}
		}
		for _, ci := range identities[i] {
			id := ci.id
			if !id.HasTicks {
				continue
			}
			sample := samples[id.PID]
			if sample == nil || sample.StartTicks != id.StartTicks {
				continue
			}
			roots = append(roots, rootCandidate{key: base.key, pid: id.PID, dist: 0, rank: 1})
			if id.StopKey != "" && sample.PPID == pid && sample.Pgrp == id.PID && sample.Session == id.PID {
				stopLaunches[id.PID] = resourceStopLaunch{session: conv.id, rpc: rpc, id: id}
			}
		}
	}

	// Taskfleet's live worker records name each node's verified agent launch
	// identity. The PID alone is never enough: the recorded kernel start ticks
	// must match the sampled instance, so a reused PID stays unassociated.
	for _, r := range c.taskfleetResourceRuns(ctx) {
		if !taskfleetWorkerLive(r) {
			continue
		}
		agentID := ""
		if owner := r.ownerSession(); sessionIDPattern.MatchString(owner) {
			agentID = "pi:" + owner
		}
		key := "worker:" + r.ID
		runID := r.ID
		var agentPtr *string
		if agentID != "" {
			a := agentID
			agentPtr = &a
		}
		for _, identity := range c.taskfleetNodeLaunchIdentities(r) {
			sample := samples[identity.PID]
			if sample == nil || sample.StartTicks != identity.StartTicks {
				continue
			}
			if _, known := groups[key]; !known {
				groups[key] = &groupDef{key: key, kind: "worker", agentID: agentPtr, runID: &runID}
			}
			roots = append(roots, rootCandidate{key: key, pid: identity.PID, dist: 0, rank: 0})
		}
	}

	type choice struct {
		key  string
		dist int
		rank int
	}
	assigned := map[int]choice{}
	children := map[int][]int{}
	for pid, s := range samples {
		if s.PPID <= 0 || s.PPID == pid {
			continue
		}
		parent := samples[s.PPID]
		if parent == nil || parent.StartTicks > s.StartTicks {
			continue
		}
		children[s.PPID] = append(children[s.PPID], pid)
	}
	consider := func(pid int, key string, dist, rank int) {
		cur, ok := assigned[pid]
		if !ok || dist < cur.dist || dist == cur.dist && (rank < cur.rank || rank == cur.rank && key < cur.key) {
			assigned[pid] = choice{key: key, dist: dist, rank: rank}
		}
	}
	type walkItem struct {
		pid  int
		dist int
	}
	for _, root := range roots {
		if _, ok := samples[root.pid]; !ok {
			continue
		}
		queue := []walkItem{{root.pid, root.dist}}
		seen := map[int]bool{root.pid: true}
		for len(queue) > 0 {
			item := queue[0]
			queue = queue[1:]
			consider(item.pid, root.key, item.dist, root.rank)
			if item.dist >= 64 {
				continue
			}
			for _, child := range children[item.pid] {
				if !seen[child] {
					seen[child] = true
					queue = append(queue, walkItem{child, item.dist + 1})
				}
			}
		}
	}
	// A live pi-processes record is a process group leader: members of that
	// group are known job members even if their parent link changed.
	for i := range live {
		agentID := "pi:" + live[i].id
		key := "conv:" + agentID
		for _, ci := range identities[i] {
			id := ci.id
			if !id.HasTicks || id.PGID <= 1 || id.PGID != id.PID {
				continue
			}
			leader := samples[id.PID]
			if leader == nil || leader.StartTicks != id.StartTicks || leader.Pgrp != id.PGID {
				continue
			}
			for pid, s := range samples {
				if pid != id.PID && s.Pgrp == id.PGID && s.StartTicks >= leader.StartTicks {
					consider(pid, key, 1, 1)
				}
			}
		}
	}
	// The Pi launch is its own process group leader too.
	for i := range live {
		rpc := live[i].rpc
		pid := rpc.cmd.Process.Pid
		sample := samples[pid]
		if sample == nil || sample.Pgrp != pid || (rpc.processStartTicks != 0 && sample.StartTicks != rpc.processStartTicks) {
			continue
		}
		key := "conv:pi:" + live[i].id
		for other, s := range samples {
			if other != pid && s.Pgrp == pid && s.StartTicks >= sample.StartTicks {
				consider(other, key, 1, 1)
			}
		}
	}

	// All visible members of one proved session get one target. If a known
	// worker is in the session, hide the action on the whole job, not just
	// on the worker row. The write checks Taskfleet again without this sweep.
	blockedJobs := map[int]bool{}
	for pid, ch := range assigned {
		if def := groups[ch.key]; def != nil && def.kind == "worker" {
			blockedJobs[samples[pid].Session] = true
		}
	}

	groupOrder := make([]string, 0, len(groups))
	for key := range groups {
		groupOrder = append(groupOrder, key)
	}
	sort.Slice(groupOrder, func(i, j int) bool {
		a, b := groups[groupOrder[i]], groups[groupOrder[j]]
		if a.kind != b.kind {
			return a.kind == "conversation"
		}
		if a.kind == "conversation" {
			return *a.agentID < *b.agentID
		}
		return *a.runID < *b.runID
	})
	rows := map[string][]int{}
	var unassociated []int
	for pid := range samples {
		if ch, ok := assigned[pid]; ok {
			if _, known := groups[ch.key]; known {
				rows[ch.key] = append(rows[ch.key], pid)
				continue
			}
		}
		unassociated = append(unassociated, pid)
	}
	for key := range rows {
		sort.Ints(rows[key])
	}
	sort.Ints(unassociated)

	var outGroups []accountResourcesGroupReply
	shown := 0
	addGroup := func(def *groupDef, pids []int) bool {
		if len(pids) == 0 {
			return true
		}
		group := accountResourcesGroupReply{Kind: def.kind, AgentID: def.agentID, RunID: def.runID, Processes: []accountResourcesProcessReply{}}
		for _, pid := range pids {
			if shown >= accountResourcesMaxRows {
				truncated = true
				break
			}
			s := samples[pid]
			row := accountResourcesProcessReply{
				PID: pid, Program: s.Program, AgeSeconds: s.AgeSeconds,
				MemoryBytes: s.PSS, CPUBP: s.CPU, DiskBytesPerSecond: s.Disk, startTicks: s.StartTicks,
			}
			if launch, ok := stopLaunches[s.Pgrp]; ok && def.kind == "conversation" && *def.agentID == "pi:"+launch.session &&
				s.Session == s.Pgrp && s.StartTicks >= launch.id.StartTicks {
				row.managedGroup = s.Pgrp
				if !blockedJobs[s.Pgrp] {
					row.stopLaunch = &launch
				}
			}
			if s.PSS != nil {
				v := *s.PSS
				row.MemoryBytes = &v
			}
			if s.CPU != nil {
				v := *s.CPU
				row.CPUBP = &v
			}
			if s.Disk != nil {
				v := *s.Disk
				row.DiskBytesPerSecond = &v
			}
			group.Processes = append(group.Processes, row)
			shown++
		}
		if len(group.Processes) > 0 {
			outGroups = append(outGroups, group)
		}
		return shown < accountResourcesMaxRows
	}
	for _, key := range groupOrder {
		if !addGroup(groups[key], rows[key]) {
			break
		}
	}
	if shown < accountResourcesMaxRows && len(unassociated) > 0 {
		a := "unassociated"
		addGroup(&groupDef{key: a, kind: "unassociated"}, unassociated)
	} else if len(unassociated) > 0 && shown >= accountResourcesMaxRows {
		truncated = true
	}
	if !complete {
		pssComplete = false
		ownPSS = 0
	}
	return &accountResourcesSnapshot{
		SampledAt: now, Coverage: boolCoverage(complete), Truncated: truncated,
		Groups: outGroups, OwnPSSBytes: ownPSS, PSSComplete: pssComplete,
	}, nil
}

// Only the mapped own-work reply may mint a stop target. The optional
// reporting clock shares measurement but must not generate authorizations.
func (c *ConversationController) resourcesReplyWithOwnStops(s *accountResourcesSnapshot) accountResourcesDaemonReply {
	reply := s.reply()
	reply.Groups = append([]accountResourcesGroupReply{}, reply.Groups...)
	targets := map[resourceStopLaunch]*string{}
	for i := range reply.Groups {
		group := &reply.Groups[i]
		group.Processes = append([]accountResourcesProcessReply{}, group.Processes...)
		for j := range group.Processes {
			row := &group.Processes[j]
			if row.stopLaunch == nil {
				continue
			}
			launch := *row.stopLaunch
			if target, seen := targets[launch]; seen {
				row.StopTarget = target
				continue
			}
			c.mu.Lock()
			owned := c.resourceStopOwnerLocked(launch)
			c.mu.Unlock()
			if owned {
				row.StopTarget = c.resourceStops.issue(launch, c.resourcesTime())
			}
			targets[launch] = row.StopTarget
		}
	}
	return reply
}

func boolCoverage(complete bool) string {
	if complete {
		return "complete"
	}
	return "partial"
}

func (c *ConversationController) taskfleetResourceRuns(ctx context.Context) []nativeSpinoff {
	if c.resourcesTaskfleet != nil {
		runs, ok := c.resourcesTaskfleet(ctx)
		if !ok {
			return nil
		}
		return runs
	}
	if c.facts != nil && c.facts.taskfleet != nil {
		runs, ok := c.facts.taskfleet.list(ctx, c.home)
		if !ok {
			return nil
		}
		return runs
	}
	runs, ok := listTaskfleetRuns(ctx, c.home)
	if !ok {
		return nil
	}
	return runs
}

func taskfleetWorkerLive(r nativeSpinoff) bool {
	if !taskfleetIDPattern.MatchString(r.ID) || !observedTaskfleetKind(r.Kind) {
		return false
	}
	switch r.Status {
	case "pending", "running", "blocked":
		return true
	}
	return false
}

// taskfleetNodeLaunchIdentities reads Taskfleet's own per-node records under
// the run root and returns each recorded agent process with the kernel start
// identity Taskfleet captured at launch. Missing, malformed or foreign records
// give no identity; Taskfleet's records are never changed.
func (c *ConversationController) taskfleetNodeLaunchIdentities(r nativeSpinoff) []procLaunchIdentity {
	home := c.home
	if home == "" {
		home = c.cfg.Home
	}
	if home == "" {
		return nil
	}
	homeFd, err := os.Open(home)
	if err != nil {
		return nil
	}
	defer homeFd.Close()
	root := int(homeFd.Fd())
	uid := c.cfg.UID
	if uid <= 0 {
		uid = os.Geteuid()
	}
	var prefixes []string
	if r.RunRoot != "" {
		switch r.RunRoot {
		case "formats/5/records/" + r.ID, "formats/4/records/" + r.ID, "runs/" + r.ID:
			prefixes = []string{r.RunRoot}
		default:
			return nil
		}
	} else {
		prefixes = []string{"formats/5/records/" + r.ID, "formats/4/records/" + r.ID, "runs/" + r.ID}
	}
	for _, prefix := range prefixes {
		nodesRef := filepath.Join(".taskfleet", prefix, "nodes")
		nodesFd, err := open(unix.Openat2, root, nodesRef, unix.O_RDONLY|unix.O_DIRECTORY, false)
		if err != nil {
			continue
		}
		dir := os.NewFile(uintptr(nodesFd), "nodes")
		names, _ := dir.Readdirnames(33)
		dir.Close()
		if len(names) == 0 || len(names) > 32 {
			continue
		}
		var out []procLaunchIdentity
		for _, name := range names {
			if !strings.HasSuffix(name, ".json") || strings.HasPrefix(name, ".") || len(name) > 80 || strings.ContainsAny(name, "/\x00") {
				continue
			}
			b, _, ok := readHomeFile(root, filepath.Join(nodesRef, name), uid, 256<<10, false, false)
			if !ok {
				continue
			}
			var rec struct {
				RunID      *string `json:"run_id"`
				AgentPID   *int    `json:"agent_pid"`
				StartIdent *string `json:"agent_pid_start_identity"`
			}
			if json.Unmarshal(b, &rec) != nil || rec.AgentPID == nil || rec.StartIdent == nil || *rec.AgentPID <= 1 || *rec.AgentPID > procMaxPID || rec.RunID != nil && *rec.RunID != r.ID {
				continue
			}
			ticks, ok := parseTaskfleetStartIdentity(*rec.StartIdent)
			if !ok {
				continue
			}
			out = append(out, procLaunchIdentity{PID: *rec.AgentPID, StartTicks: ticks, HasTicks: true})
		}
		if len(out) > 0 {
			return out
		}
	}
	return nil
}

func parseTaskfleetStartIdentity(s string) (uint64, bool) {
	const prefix = "linux:"
	if !strings.HasPrefix(s, prefix) {
		return 0, false
	}
	rest := strings.TrimPrefix(s, prefix)
	if rest == "" || rest[0] == '0' {
		return 0, false
	}
	n, err := strconv.ParseUint(rest, 10, 64)
	if err != nil || n == 0 || n > 9007199254740991 {
		return 0, false
	}
	return n, true
}

func readProcUptime(root string, now time.Time) (float64, bool) {
	fd, err := unix.Open(filepath.Join(root, "uptime"), unix.O_RDONLY|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if err == nil {
		f := os.NewFile(uintptr(fd), "uptime")
		b, readErr := io.ReadAll(io.LimitReader(f, 4097))
		f.Close()
		if readErr == nil && len(b) <= 4096 {
			fields := strings.Fields(string(b))
			if len(fields) > 0 {
				if v, e := strconv.ParseFloat(fields[0], 64); e == nil && v >= 0 && !math.IsInf(v, 0) && !math.IsNaN(v) {
					return v, true
				}
			}
		}
	}
	// Fallback for a proc root without uptime: derive from btime in /proc/stat.
	fd, err = unix.Open(filepath.Join(root, "stat"), unix.O_RDONLY|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if err != nil {
		return 0, false
	}
	f := os.NewFile(uintptr(fd), "stat")
	b, readErr := io.ReadAll(io.LimitReader(f, 1<<20))
	f.Close()
	if readErr != nil || len(b) > 1<<20 {
		return 0, false
	}
	for _, line := range strings.Split(string(b), "\n") {
		fields := strings.Fields(line)
		if len(fields) == 2 && fields[0] == "btime" {
			btime, e := strconv.ParseInt(fields[1], 10, 64)
			if e == nil && btime > 0 && now.Unix() >= btime {
				return float64(now.Unix() - btime), true
			}
		}
	}
	return 0, false
}

func listProcPIDs(root string) ([]int, bool, error) {
	entries, err := os.ReadDir(root)
	if err != nil {
		return nil, false, err
	}
	pids := make([]int, 0, len(entries))
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		name := e.Name()
		if name == "" || name[0] == '0' {
			continue
		}
		n, err := strconv.Atoi(name)
		if err != nil || n <= 1 || n > procMaxPID || strconv.Itoa(n) != name {
			continue
		}
		pids = append(pids, n)
	}
	sort.Ints(pids)
	more := false
	if len(pids) > accountResourcesMaxScan {
		pids = pids[:accountResourcesMaxScan]
		more = true
	}
	return pids, more, nil
}

func readAtBounded(dirfd int, name string, limit int) ([]byte, error) {
	fd, err := unix.Openat(dirfd, name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(fd), name)
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, int64(limit)+1))
	if err != nil {
		return nil, err
	}
	if len(b) > limit {
		return nil, errors.New("proc file over bound")
	}
	return b, nil
}

func (c *ConversationController) readProcSample(root string, pid int, uid uint32, now time.Time, uptimeSec float64, uptimeOK bool) (*procSample, bool, bool) {
	dirfd, err := unix.Open(filepath.Join(root, strconv.Itoa(pid)), unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		if errors.Is(err, unix.ENOENT) || errors.Is(err, unix.ENOTDIR) {
			return nil, false, false
		}
		return nil, false, true
	}
	defer unix.Close(dirfd)
	var st unix.Stat_t
	if unix.Fstat(dirfd, &st) != nil || st.Uid != uid {
		return nil, false, false
	}
	for attempt := 0; attempt < 2; attempt++ {
		status, err := readAtBounded(dirfd, "status", 32<<10)
		if err != nil {
			if errors.Is(err, unix.ENOENT) {
				return nil, false, false
			}
			return nil, false, true
		}
		euid, ok := parseProcStatusUID(status)
		if !ok {
			return nil, false, true
		}
		if euid != uid {
			return nil, false, false
		}
		statBytes, err := readAtBounded(dirfd, "stat", 8<<10)
		if err != nil {
			if errors.Is(err, unix.ENOENT) {
				return nil, false, false
			}
			return nil, false, true
		}
		statLine, ok := parseProcStatLine(statBytes)
		if !ok || statLine.startTicks == 0 {
			return nil, false, true
		}
		if statLine.state == 'Z' || statLine.state == 'X' || statLine.state == 'x' {
			return nil, false, false
		}
		comm, _ := readAtBounded(dirfd, "comm", 128)
		sample := &procSample{
			PID: pid, PPID: statLine.ppid, Pgrp: statLine.pgrp, Session: statLine.session,
			StartTicks: statLine.startTicks, Program: programComm(comm),
		}
		if cg, err := readAtBounded(dirfd, "cgroup", 8<<10); err == nil {
			sample.Cgroup = procCgroupV2Path(cg)
		}
		if statLine.utime > ^uint64(0)-statLine.stime {
			return nil, false, true
		}
		sample.CPUTicks = statLine.utime + statLine.stime
		if pssBytes, pssErr := readAtBounded(dirfd, "smaps_rollup", 128<<10); pssErr == nil {
			if pss, ok := parseProcPSS(pssBytes); ok {
				v := pss
				sample.PSS = &v
			}
		}
		if ioBytes, ioErr := readAtBounded(dirfd, "io", 32<<10); ioErr == nil {
			if ioValue, ok := parseProcIO(ioBytes); ok {
				sample.IO, sample.HasIO = ioValue, true
			}
		}
		// Recheck identity after all reads. A process ending here is gone;
		// a changed start or UID is a race we retry once and then skip.
		statAfter, err := readAtBounded(dirfd, "stat", 8<<10)
		if err != nil {
			if errors.Is(err, unix.ENOENT) {
				return nil, false, false
			}
			return nil, false, true
		}
		statLineAfter, ok := parseProcStatLine(statAfter)
		if !ok {
			return nil, false, true
		}
		statusAfter, err := readAtBounded(dirfd, "status", 32<<10)
		if err != nil {
			if errors.Is(err, unix.ENOENT) {
				return nil, false, false
			}
			return nil, false, true
		}
		euidAfter, ok := parseProcStatusUID(statusAfter)
		if !ok || euidAfter != uid || statLineAfter.startTicks != statLine.startTicks {
			continue
		}
		if uptimeOK {
			ageSec := uptimeSec - float64(statLine.startTicks)/float64(procClockTicks)
			if ageSec < 0 {
				ageSec = 0
			}
			if ageSec > procMaxAgeSecond {
				ageSec = procMaxAgeSecond
			}
			sample.Age = time.Duration(ageSec * float64(time.Second))
			sample.AgeSeconds = uint64(math.Floor(ageSec))
		} else {
			sample.Age = 0
			sample.AgeSeconds = 0
		}
		return sample, true, false
	}
	return nil, false, true
}
