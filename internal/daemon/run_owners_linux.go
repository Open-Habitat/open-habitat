//go:build linux

package daemon

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"

	"golang.org/x/sys/unix"
)

// AgentRunsPath is where a conversation takes Taskfleet runs over:
// open-habitat agent run update --current --run <id>. A new conductor that
// inherits another conversation's workers announces them here, and they are
// then its own in every place Habitat attributes a run to a conversation
// (belongsSpinoff): the worker list, the rail's working count, the rest
// catch-up and wake, and the worktree's owner.
const AgentRunsPath = "/agent/v1/runs"

// maxRunsPerUpdate bounds one command: a handoff names a handful of runs.
const maxRunsPerUpdate = 20

// runOwnerRecord is Habitat's record that a conversation took a run over from the
// one Taskfleet names as its creator (or from an earlier taker). Taskfleet's
// created_by_session is an immutable fact about who started the run, so the
// responsible conversation is Habitat's own view state, kept beside the
// person's turn marks in ~/.config/open-habitat/run-owners.json. Workers
// know nothing of it and nothing in Taskfleet changes.
type runOwnerRecord struct {
	Conversation string `json:"conversation"`
	// Previous is who had the run before this record; empty when nobody
	// Habitat could name had it (a run started outside a Pi conversation).
	Previous string `json:"previous,omitempty"`
	At       string `json:"at"`
}

type runOwners struct {
	SchemaVersion int                       `json:"schema_version"`
	Runs          map[string]runOwnerRecord `json:"runs"`
}

const (
	maxRunOwners     = 512
	maxRunOwnersSize = 128 << 10
	runOwnersFile    = "run-owners.json"
)

// runOwnersLock serializes the read-change-replace of the file in the
// person's daemon.
var runOwnersLock sync.Mutex

func (o runOwnerRecord) valid() bool {
	_, err := time.Parse(time.RFC3339Nano, o.At)
	return err == nil && validTurnMarkKey(o.Conversation) && (o.Previous == "" || validTurnMarkKey(o.Previous))
}

// readRunOwners returns the person's records. A missing file is none; an
// unsafe or unreadable one is an error, never silently empty, so a write
// does not replace records it could not read.
func readRunOwners(home string) (runOwners, error) {
	result := runOwners{SchemaVersion: 1, Runs: map[string]runOwnerRecord{}}
	dir, err := preferencesDir(home, false)
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	defer dir.Close()
	fd, err := unix.Openat(int(dir.Fd()), runOwnersFile, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	f := os.NewFile(uintptr(fd), "run-owners")
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return result, err
	}
	if !st.Mode().IsRegular() || st.Size() > maxRunOwnersSize || st.Mode().Perm()&0022 != 0 || st.Sys().(*syscall.Stat_t).Uid != uint32(os.Geteuid()) {
		return result, errors.New("unsafe run owners file")
	}
	var value runOwners
	dec := json.NewDecoder(io.LimitReader(f, maxRunOwnersSize+1))
	dec.DisallowUnknownFields()
	if err = dec.Decode(&value); err != nil || dec.Decode(new(any)) != io.EOF || value.SchemaVersion != 1 || len(value.Runs) > maxRunOwners {
		return result, errors.New("invalid run owners")
	}
	for id, owner := range value.Runs {
		if !taskfleetIDPattern.MatchString(id) || !owner.valid() {
			return result, errors.New("invalid run owners")
		}
	}
	if value.Runs == nil {
		value.Runs = map[string]runOwnerRecord{}
	}
	return value, nil
}

func encodeRunOwners(value runOwners) []byte {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(value)
	return b.Bytes()
}

func saveRunOwners(home string, value runOwners) error {
	encoded := encodeRunOwners(value)
	if len(encoded) > maxRunOwnersSize {
		return errors.New("run owners exceed readable bound")
	}
	dir, err := preferencesDir(home, true)
	if err != nil {
		return err
	}
	defer dir.Close()
	var random [16]byte
	if _, err = rand.Read(random[:]); err != nil {
		return err
	}
	name := ".run-owners-" + hex.EncodeToString(random[:])
	fd, err := unix.Openat(int(dir.Fd()), name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return err
	}
	defer unix.Unlinkat(int(dir.Fd()), name, 0)
	f := os.NewFile(uintptr(fd), "run-owners")
	defer f.Close()
	if _, err = f.Write(encoded); err != nil {
		return err
	}
	if err = f.Sync(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	if err = unix.Renameat(int(dir.Fd()), name, int(dir.Fd()), runOwnersFile); err != nil {
		return err
	}
	return dir.Sync()
}

// runOwnersPath is the file the Taskfleet listing cache stamps, so that a
// takeover is seen at once rather than after the run records next change.
func runOwnersPath(home string) string {
	return filepath.Join(home, ".config", "open-habitat", runOwnersFile)
}

// applyRunOwners marks each run a conversation took over with its taker.
// Every path that reads runs for attribution passes them through here. An
// unreadable record leaves Taskfleet's creator in charge: the run shows where
// it started, never in a conversation nobody chose.
func applyRunOwners(home string, runs []nativeSpinoff) {
	if len(runs) == 0 || home == "" {
		return
	}
	owners, err := readRunOwners(home)
	if err == nil {
		applyKnownRunOwners(runs, owners)
	}
}

func applyKnownRunOwners(runs []nativeSpinoff, owners runOwners) {
	for i := range runs {
		if o, ok := owners.Runs[runs[i].ID]; ok {
			runs[i].adoptedBy = strings.TrimPrefix(o.Conversation, "pi:")
		}
	}
}

// adoptableRun is a run Habitat attributes to a conversation at all: a
// top-level worker of a kind the panel shows. A fan-out's units follow
// their driver (created_by_run) and a caller-owned run belongs to its
// caller, so neither is taken over on its own.
func adoptableRun(r nativeSpinoff) bool {
	return !r.refusedBeforeWorker() && topLevelWorkerRun(r)
}

func topLevelWorkerRun(r nativeSpinoff) bool {
	return taskfleetIDPattern.MatchString(r.ID) && observedTaskfleetKind(r.Kind) && r.AgentOwner != "caller" && r.CreatorRun == nil && filepath.IsAbs(r.SourceRepo)
}

// ownerSession is the bare session id of the conversation responsible for
// the run: the one that took it over, else the Pi conversation that created
// it, else none.
func (r nativeSpinoff) ownerSession() string {
	if r.adoptedBy != "" {
		return r.adoptedBy
	}
	if r.Creator != nil && r.Creator.Harness == "pi" {
		return r.Creator.SessionID
	}
	return ""
}

func creatorSession(r nativeSpinoff) string {
	if r.Creator != nil && r.Creator.Harness == "pi" && sessionIDPattern.MatchString(r.Creator.SessionID) {
		return r.Creator.SessionID
	}
	return ""
}

// runTakeover is one run's outcome in a takeover reply.
type runTakeover struct {
	RunID    string `json:"run_id"`
	Title    string `json:"title,omitempty"`
	Outcome  string `json:"outcome"` // taken_over, unchanged, not_found, not_adoptable
	Previous string `json:"previous_conversation_id,omitempty"`
}

// agentRunsUpdate is POST /agent/v1/runs?<current context>. Only a caller
// holding the conversation's live launch context may take runs over, and
// only into that conversation; the runs are looked up in the person's own
// Taskfleet inventory, read as their Unix user, so a run of another person
// is simply not found. The socket admits only the person's own Unix user,
// who could already message, stop or answer any of their workers.
func (c *ConversationController) agentRunsUpdate(w http.ResponseWriter, r *http.Request) {
	q, bad := parseAgentConversation(r)
	if bad || !q.current {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	var body struct {
		Runs   []string `json:"runs"`
		DryRun bool     `json:"dry_run"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&body) != nil || decoder.Decode(new(any)) != io.EOF || !validRunList(body.Runs) {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	reply, status, code := c.takeOverRuns(r.Context(), q, body.Runs, body.DryRun)
	if status != 0 {
		snapshotError(w, status, code)
		return
	}
	historyJSON(w, reply)
}

func validRunList(runs []string) bool {
	if len(runs) == 0 || len(runs) > maxRunsPerUpdate {
		return false
	}
	seen := map[string]bool{}
	for _, id := range runs {
		if !taskfleetIDPattern.MatchString(id) || seen[id] {
			return false
		}
		seen[id] = true
	}
	return true
}

// takeOverRuns makes the verified current launch q responsible for runs.
// It is all or nothing: one unknown or unadoptable run changes none, so a
// retry with the corrected list is the whole recovery. Repeating a takeover
// reports unchanged and writes nothing. A nonzero status is a refusal with
// its code.
func (c *ConversationController) takeOverRuns(ctx context.Context, q agentConversationQuery, ids []string, dryRun bool) (map[string]any, int, string) {
	if c.home == "" {
		return nil, 503, "native_source_unavailable"
	}
	if c.staleLaunch(q) {
		return nil, 409, "current_context_stale"
	}
	if taskfleetBinary(c.home) == "" {
		// Without Taskfleet no run exists to take over.
		return nil, 404, "taskfleet_unavailable"
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	runs, ok := listTaskfleetRuns(ctx, c.home)
	if !ok {
		return nil, 503, "native_source_unavailable"
	}
	// The record is read again and the outcomes decided under the lock, so
	// two takeovers of overlapping runs end as one of them after the other.
	runOwnersLock.Lock()
	locked := true
	defer func() {
		if locked {
			runOwnersLock.Unlock()
		}
	}()
	owners, err := readRunOwners(c.home)
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	byID := map[string]nativeSpinoff{}
	preRuns := make([]nativeSpinoff, 0, len(runs))
	for _, r := range runs {
		r.adoptedBy = strings.TrimPrefix(owners.Runs[r.ID].Conversation, "pi:")
		byID[r.ID] = r
		preRuns = append(preRuns, r)
	}
	chainNotAdoptable := map[string]bool{}
	byChain := map[string]spinoffChain{}
	for _, group := range spinoffChains(runs) {
		for _, member := range group.Members {
			byChain[member.ID] = group
		}
	}
	var processIDs []string
	seen := map[string]bool{}
	for _, id := range ids {
		r, found := byID[id]
		if !found || !adoptableRun(r) {
			processIDs = append(processIDs, id)
			continue
		}
		members := []nativeSpinoff{r}
		if group, ok := byChain[id]; ok {
			members = group.Members
		}
		bad := false
		for _, member := range members {
			if !adoptableRun(member) {
				bad = true
				break
			}
		}
		if bad {
			chainNotAdoptable[id] = true
			processIDs = append(processIDs, id)
			continue
		}
		for _, member := range members {
			if !seen[member.ID] {
				seen[member.ID] = true
				processIDs = append(processIDs, member.ID)
			}
		}
	}
	me := strings.TrimPrefix(q.id, "pi:")
	results := make([]runTakeover, 0, len(processIDs))
	refused := false
	for _, id := range processIDs {
		r, found := byID[id]
		row := runTakeover{RunID: id}
		switch {
		case !found:
			row.Outcome, refused = "not_found", true
		case chainNotAdoptable[id] || !adoptableRun(r):
			row.Title, row.Outcome, refused = prefixBytes(r.Title, 200), "not_adoptable", true
		case r.ownerSession() == me:
			row.Title, row.Outcome = prefixBytes(r.Title, 200), "unchanged"
		default:
			row.Title, row.Outcome = prefixBytes(r.Title, 200), "taken_over"
			if prev := r.ownerSession(); sessionIDPattern.MatchString(prev) {
				row.Previous = "pi:" + prev
			}
		}
		results = append(results, row)
	}
	reply := map[string]any{"schema_version": 1, "agent_id": q.id, "applied": false, "dry_run": dryRun, "runs": results}
	if refused || dryRun {
		return reply, 0, ""
	}
	changed := false
	for _, row := range results {
		changed = changed || row.Outcome == "taken_over"
	}
	if !changed {
		reply["applied"] = true
		return reply, 0, ""
	}
	preOwners := make(map[string]runOwnerRecord, len(owners.Runs))
	for id, rec := range owners.Runs {
		preOwners[id] = rec
	}
	// Order the write against handoff admission and archive as well as
	// other takeovers. The source must not gain a worker after its final
	// inventory check or before its archived launch stops.
	apply := func() (int, string) {
		c.mu.Lock()
		defer c.mu.Unlock()
		if c.staleLaunchLocked(q) {
			return 409, "current_context_stale"
		}
		if c.archivingLocked(me) {
			return 409, "archive_in_progress"
		}
		for _, row := range results {
			if row.Outcome == "taken_over" && row.Previous != "" && c.archivingLocked(strings.TrimPrefix(row.Previous, "pi:")) {
				return 409, "archive_in_progress"
			}
		}
		if s := c.sessions[me]; s != nil && s.handoff != nil && s.handoff.starting {
			return 409, "handoff_in_progress"
		}
		state, err := loadVisibility(c.home)
		switch archiveFact(state, err, q.id) {
		case "archived":
			return 409, "conversation_archived"
		case "unknown":
			return 503, "native_source_unavailable"
		}
		if status, code := recordRunOwners(c.home, owners, q.id, results, byID, time.Now()); status != 0 {
			return status, code
		}
		for _, row := range results {
			if row.Outcome == "taken_over" && row.Previous != "" {
				c.clearWorkerAttentionLocked(strings.TrimPrefix(row.Previous, "pi:"))
			}
		}
		reply["applied"] = true
		return 0, ""
	}
	if status, code := apply(); status != 0 {
		return nil, status, code
	}
	runOwnersLock.Unlock()
	locked = false
	// The runs now belong to the taking conversation. Stop the old
	// conversations' waits whose runs all moved and leave their lines; a
	// failure here is reported but never undoes the takeover.
	if cleanups := c.cleanupOldWaits(preRuns, preOwners, q.id, results); len(cleanups) > 0 {
		reply["old_waits"] = cleanups
	}
	if c.journal != nil {
		// Both conversations' worker lists and rail counts change, and the
		// old conversation's stopped wait leaves its Running state.
		cursor := c.journal.appendInvalidation(q.id)
		told := map[string]bool{q.id: true}
		for _, row := range results {
			if row.Previous != "" && !told[row.Previous] {
				told[row.Previous] = true
				c.journal.appendInvalidation(row.Previous)
			}
		}
		if cursor != "" {
			reply["event_cursor"] = cursor
		}
	}
	return reply, 0, ""
}

// recordRunOwners stores the takeovers into value, the record read under
// runOwnersLock, which the caller holds. A run handed back to the
// conversation that created it needs no record: Taskfleet's creator says the
// same, so the record is removed. When the record would outgrow its bound,
// records of runs no longer in the person's inventory (byID) give way; a
// record of a run that still exists never does, so a takeover is never undone
// silently, and a record still too large refuses the new takeover instead.
func recordRunOwners(home string, value runOwners, conversation string, results []runTakeover, byID map[string]nativeSpinoff, now time.Time) (int, string) {
	at := now.UTC().Format(time.RFC3339Nano)
	for _, row := range results {
		if row.Outcome == "taken_over" {
			value.set(byID[row.RunID], conversation, row.Previous, at)
		}
	}
	over := func() bool { return !value.fits() }
	if over() {
		for id := range value.Runs {
			if _, exists := byID[id]; !exists {
				delete(value.Runs, id)
			}
		}
	}
	if over() {
		return 409, "run_owners_full"
	}
	if saveRunOwners(home, value) != nil {
		return 503, "native_source_unavailable"
	}
	return 0, ""
}

func (o runOwners) set(run nativeSpinoff, conversation, previous, at string) {
	if "pi:"+creatorSession(run) == conversation {
		delete(o.Runs, run.ID)
		return
	}
	o.Runs[run.ID] = runOwnerRecord{Conversation: conversation, Previous: previous, At: at}
}

func (o runOwners) fits() bool {
	return len(o.Runs) <= maxRunOwners && len(encodeRunOwners(o)) <= maxRunOwnersSize
}

// Capture the workers to name in the first turn. This includes adopted
// workers, but not a fan-out's units, caller-owned runs or finished work.
func (c *ConversationController) handoffWorkers(ctx context.Context, link handoffLink) ([]nativeSpinoff, string) {
	if taskfleetAbsent(c.home) {
		return nil, ""
	}
	runs, warnings, missed, ok := listParentRuns(ctx, c.home, nativeSession{id: link.From})
	if !ok || warnings || missed {
		return nil, "handoff_work_unknown"
	}
	var workers []nativeSpinoff
	seen := map[string]bool{}
	for _, group := range spinoffChains(runs) {
		active := group.Active
		if !belongsSpinoff(active, nativeSession{id: link.From}) {
			continue
		}
		switch spinoffState(active) {
		case "merged", "failed", "unmerged":
			continue
		}
		for _, run := range group.Members {
			if !seen[run.ID] && belongsSpinoff(run, nativeSession{id: link.From}) {
				seen[run.ID] = true
				workers = append(workers, run)
			}
		}
	}
	if len(workers) > 0 {
		if _, _, code := handoffRunOwners(c.home, link, workers); code != "" {
			return nil, code
		}
	}
	return workers, ""
}

// Plan against current ownership, not the owner observed before dispatch:
// somebody else may have explicitly taken a run over in the meantime. Keep
// a run that settled since dispatch in the move, since its outcome is part
// of what the first turn was told to handle. For a write, hold runOwnersLock.
func handoffRunOwners(home string, link handoffLink, workers []nativeSpinoff) (runOwners, bool, string) {
	owners, err := readRunOwners(home)
	if err != nil {
		return owners, false, "handoff_work_unknown"
	}
	at, changed := time.Now().UTC().Format(time.RFC3339Nano), false
	for _, run := range workers {
		run.adoptedBy = strings.TrimPrefix(owners.Runs[run.ID].Conversation, "pi:")
		if run.ownerSession() == link.From {
			owners.set(run, "pi:"+link.To, "pi:"+link.From, at)
			changed = true
		}
	}
	// This inventory is scoped to the source, not proof that any other
	// recorded run has gone away. Never prune on that basis.
	if len(workers) > maxRunOwners || changed && !owners.fits() {
		return owners, false, "handoff_workers_full"
	}
	return owners, changed, ""
}

// The caller proved the successor's native opening. Check that the claim and
// private conversations are still current, then move the workers and pending
// wakes in one step even if an independent problem (e.g. a due wake) will keep
// the source from archiving.
//
// Each file is replaced atomically; a crash between the two writes leaves
// every run and wake with exactly one owner, and recovery finishes the move.
var handoffMoveAfterStep = func(string) bool { return false }

func moveHandoffState(home string, now time.Time, link handoffLink, workers []nativeSpinoff, began time.Time) bool {
	wakes, err := readWakes(home)
	if err != nil || !wakesCanFollow(wakes, "pi:"+link.From, began) {
		return false
	}
	owners, changed, code := handoffRunOwners(home, link, workers)
	if code != "" {
		return false
	}
	undo, err := transferPendingWakes(home, now, wakes, "pi:"+link.From, "pi:"+link.To)
	if err != nil {
		return false
	}
	if handoffMoveAfterStep("wakes") {
		return false
	}
	if changed && saveRunOwners(home, owners) != nil {
		undo()
		return false
	}
	if handoffMoveAfterStep("workers") {
		return false
	}
	return true
}

func (c *ConversationController) transferHandoffMove(source, dest *conversation, o *handoffAttempt, link handoffLink, workers []nativeSpinoff) bool {
	runOwnersLock.Lock()
	defer runOwnersLock.Unlock()
	c.mu.Lock()
	defer c.mu.Unlock()
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	wakesLock.Lock()
	defer wakesLock.Unlock()
	if c.closed || c.sessions[source.id] != source || !o.current(source) || c.sessions[dest.id] != dest ||
		dest.handoff != nil && dest.handoff.starting || !handoffPersonal(c.home, source.id) || !handoffPersonal(c.home, dest.id) {
		return false
	}
	state, err := loadVisibility(c.home)
	if err != nil || !handoffAnnotation(state, link.From).same(link) || archiveFact(state, nil, "pi:"+link.To) != "active" {
		return false
	}
	if !moveHandoffState(c.home, c.wakeNow(), link, workers, o.began) {
		return false
	}
	c.handoffChanged(link.From)
	c.handoffChanged(link.To)
	return true
}

// transferHandoffWorkers is the older name used by focused unit tests; the
// move includes pending wakes.
func (c *ConversationController) transferHandoffWorkers(source, dest *conversation, o *handoffAttempt, link handoffLink, workers []nativeSpinoff) bool {
	return c.transferHandoffMove(source, dest, o, link, workers)
}

// FixtureTakeOverRuns makes the conversation's live launch take runs over,
// as open-habitat agent run update --current run by its Pi would. It is not
// mounted by the product and refuses outside the browser-host controller.
func (c *ConversationController) FixtureTakeOverRuns(id string, runs []string) int {
	if !c.fixture || !validRunList(runs) || !strings.HasPrefix(id, "pi:") {
		return 400
	}
	c.mu.Lock()
	s := c.sessions[strings.TrimPrefix(id, "pi:")]
	q := agentConversationQuery{id: id, current: true}
	if s != nil && s.rpc != nil {
		q.workspace, q.generation = s.workspace, s.rpc.processGeneration
	}
	c.mu.Unlock()
	reply, status, _ := c.takeOverRuns(context.Background(), q, runs, false)
	if status != 0 {
		return status
	}
	if reply["applied"] != true {
		return 409
	}
	return 204
}
