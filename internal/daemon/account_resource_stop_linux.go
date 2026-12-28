//go:build linux

package daemon

import (
	"context"
	"crypto/rand"
	"net/http"
	"regexp"
	"sync"
	"time"
)

const (
	accountResourceStopPath = accountResourcesPath + "/stop"
	resourceStopScopeHeader = "X-Habitat-Resource-Stop-Scope"
	resourceTargetLife      = 2 * time.Minute
	resourceOperationLife   = 10 * time.Minute
)

var (
	resourceTargetPattern    = regexp.MustCompile(`^[A-Z2-7]{26}$`)
	resourceOperationPattern = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
	resourceScopePattern     = regexp.MustCompile(`^[0-9a-f]{64}$`)
)

type resourceStopLaunch struct {
	session string
	rpc     *piRPC
	id      procLaunchIdentity
}

type resourceStopTarget struct {
	launch resourceStopLaunch
	until  time.Time
	spent  bool
}

type resourceStopOperation struct {
	launch resourceStopLaunch
	target string
	native string
	until  time.Time
	state  string
	busy   bool
	asked  bool
}

// A small, transient receipt book, not a process inventory. Losing it denies
// all old writes. Native ownership and completion evidence live in Pi.
type resourceStopStore struct {
	mu      sync.Mutex
	targets map[string]*resourceStopTarget
	current map[resourceStopLaunch]string
	ops     map[[2]string]*resourceStopOperation
}

func (s *resourceStopStore) prune(now time.Time) {
	for key, target := range s.targets {
		if !now.Before(target.until) {
			delete(s.targets, key)
			if s.current[target.launch] == key {
				delete(s.current, target.launch)
			}
		}
	}
	for key, op := range s.ops {
		if !op.busy && !now.Before(op.until) {
			delete(s.ops, key)
		}
	}
}

func (s *resourceStopStore) issue(launch resourceStopLaunch, now time.Time) *string {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.targets == nil {
		s.targets = make(map[string]*resourceStopTarget)
		s.current = make(map[resourceStopLaunch]string)
	}
	if key := s.current[launch]; key != "" {
		if target := s.targets[key]; now.Before(target.until) {
			if target.spent {
				return nil
			}
			return &key
		}
	}
	if len(s.targets) >= 2048 {
		s.prune(now)
		if len(s.targets) >= 2048 {
			return nil
		}
	}
	key := rand.Text()
	s.targets[key] = &resourceStopTarget{launch: launch, until: now.Add(resourceTargetLife)}
	s.current[launch] = key
	return &key
}

func (c *ConversationController) resourceStopOwnerLocked(launch resourceStopLaunch) bool {
	s := c.sessions[launch.session]
	return !c.closed && s != nil && s.rpc == launch.rpc && liveChild(s) && !s.dead && !s.rpc.closing.Load() &&
		s.state != "starting" && s.state != "stopping" && !s.reloading &&
		(s.handoff == nil || !s.handoff.starting && !s.handoff.claimed)
}

func (c *ConversationController) resourceStopWorkerCheck(ctx context.Context, launch procLaunchIdentity) bool {
	var runs []nativeSpinoff
	var ok bool
	if c.resourcesTaskfleet != nil {
		runs, ok = c.resourcesTaskfleet(ctx)
	} else if taskfleetBinary(c.home) == "" {
		return true
	} else {
		// No activity cache here: an action must not reuse a previous tab's
		// read of Taskfleet ownership. Never ask Taskfleet to signal anything.
		runs, ok = listTaskfleetRuns(ctx, c.home)
	}
	if !ok {
		return false
	}
	for _, r := range runs {
		if !taskfleetWorkerLive(r) {
			continue
		}
		for _, worker := range c.taskfleetNodeLaunchIdentities(r) {
			if worker.PID == launch.PID && worker.StartTicks == launch.StartTicks {
				return false
			}
		}
	}
	return ctx.Err() == nil
}

func validResourceStopState(state string) bool {
	switch state {
	case "pending", "stopped", "already_ended", "refused", "unknown":
		return true
	}
	return false
}

func (c *ConversationController) resourceStopBridge(ctx context.Context, launch resourceStopLaunch, verb, id string) string {
	var reply struct {
		Result string `json:"result"`
	}
	if err := launch.rpc.processRequest(ctx, map[string]string{
		"op": verb, "session_id": launch.session, "generation": launch.rpc.processGeneration,
		"id": launch.id.ProcessID, "stop_key": launch.id.StopKey, "operation": id,
	}, &reply); err != nil || !validResourceStopState(reply.Result) {
		return "unknown"
	}
	return reply.Result
}

func (c *ConversationController) resourceStop(ctx context.Context, scope, id, key string) string {
	store := &c.resourceStops
	index := [2]string{scope, id}
	store.mu.Lock()
	now := c.resourcesTime()
	store.prune(now)
	if op := store.ops[index]; op != nil {
		matches := op.target == key
		store.mu.Unlock()
		if !matches {
			return "refused"
		}
		return c.resourceStopStatus(ctx, scope, id)
	}
	target := store.targets[key]
	if target == nil {
		store.mu.Unlock()
		return "unknown"
	}
	if target.spent || len(store.ops) >= 256 {
		store.mu.Unlock()
		return "refused"
	}
	if store.ops == nil {
		store.ops = make(map[[2]string]*resourceStopOperation)
	}
	target.spent = true
	op := &resourceStopOperation{launch: target.launch, target: key, native: rand.Text(), until: now.Add(resourceOperationLife), state: "pending", busy: true}
	store.ops[index] = op
	store.mu.Unlock()

	// A disconnected browser can still reconcile a request once admitted.
	// Never retry the write, even if the native reply or its transport is lost.
	checkCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
	notWorker := c.resourceStopWorkerCheck(checkCtx, op.launch.id)
	cancel()
	result, asked := "refused", false
	if notWorker {
		c.mu.Lock()
		if c.resourcesTime().Before(target.until) && c.resourceStopOwnerLocked(op.launch) {
			writeCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 1500*time.Millisecond)
			asked = true
			result = c.resourceStopBridge(writeCtx, op.launch, "resource_stop", op.native)
			cancel()
		}
		c.mu.Unlock()
	}
	store.mu.Lock()
	op.state, op.busy, op.asked = result, false, asked
	store.mu.Unlock()
	return result
}

func (c *ConversationController) resourceStopStatus(ctx context.Context, scope, id string) string {
	s := &c.resourceStops
	s.mu.Lock()
	op := s.ops[[2]string{scope, id}]
	if op == nil || !c.resourcesTime().Before(op.until) {
		s.mu.Unlock()
		return "unknown"
	}
	if op.busy || !op.asked || op.state == "stopped" || op.state == "already_ended" {
		state := op.state
		s.mu.Unlock()
		return state
	}
	op.busy = true
	s.mu.Unlock()
	state := c.resourceStopBridge(ctx, op.launch, "resource_stop_status", op.native)
	s.mu.Lock()
	op.state, op.busy = state, false
	s.mu.Unlock()
	return state
}

func (c *ConversationController) accountResourceStopHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !historyAuthorized(c.cfg, c.trusted, r) {
		snapshotError(w, 403, "cross_user_denied")
		return
	}
	scope := r.Header.Get(resourceStopScopeHeader)
	if r.URL.Path != accountResourceStopPath || r.URL.EscapedPath() != accountResourceStopPath || r.URL.RawPath != "" ||
		r.RequestURI != r.URL.RequestURI() || r.URL.ForceQuery || r.URL.Fragment != "" || len(r.TransferEncoding) != 0 ||
		r.Header.Get("Upgrade") != "" || len(r.Header.Values(resourceStopScopeHeader)) != 1 || !resourceScopePattern.MatchString(scope) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	var id, result string
	switch r.Method {
	case http.MethodPost:
		var q struct {
			Target    string `json:"target"`
			Operation string `json:"operation_id"`
		}
		if r.URL.RawQuery != "" || decodeControl(r, &q, 512) != nil || !resourceTargetPattern.MatchString(q.Target) || !resourceOperationPattern.MatchString(q.Operation) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		id, result = q.Operation, c.resourceStop(r.Context(), scope, q.Operation, q.Target)
	case http.MethodGet:
		id = r.URL.Query().Get("operation_id")
		if r.ContentLength != 0 || !resourceOperationPattern.MatchString(id) || r.URL.RawQuery != "operation_id="+id {
			snapshotError(w, 400, "invalid_request")
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 1500*time.Millisecond)
		defer cancel()
		result = c.resourceStopStatus(ctx, scope, id)
	default:
		w.Header().Set("Allow", "GET, POST")
		snapshotError(w, 405, "method_not_allowed")
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "operation_id": id, "result": result})
}
