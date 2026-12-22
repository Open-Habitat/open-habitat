package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

const (
	worktreeRuleFeature = "worktree-cleanup-rule"
	worktreeRuleFile    = "worktree-cleanup-rule.json"
	worktreeReviewWeek  = 7 * 24 * time.Hour
	worktreeReviewGap   = 26 * time.Hour
)

var ruleIDPattern = regexp.MustCompile(`^wr_[A-Za-z0-9_-]{24}$`)

// This experiment is an observation-only service. In particular there is no
// link from a date, an observation token or this worker to a removal command.
// A directory rename and a /proc scan do not fence existing native writers.
var worktreeRuleMu, worktreeRuleScan sync.Mutex

type ruleRow struct {
	ID          string     `json:"id"`
	WorkspaceID string     `json:"workspace_id"`
	Entry       string     `json:"entry"`
	Name        string     `json:"name"`
	Branch      string     `json:"branch,omitempty"`
	Outcome     string     `json:"outcome"`
	Reason      string     `json:"reason"`
	RunID       string     `json:"run_id,omitempty"`
	Owner       string     `json:"owner_conversation_id,omitempty"`
	Token       string     `json:"observation_token,omitempty"`
	ReviewOn    *time.Time `json:"review_on,omitempty"`
	Size        *int64     `json:"size_bytes,omitempty"`
}

type ruleObservation struct {
	Row   ruleRow   `json:"row"`
	Tip   string    `json:"tip,omitempty"`
	Base  string    `json:"base,omitempty"`
	First time.Time `json:"first"`
}

// A receipt is only for a completed removal by the rule, never for a missing
// checkout, a manual action or Taskfleet. Observation-only builds produce no
// receipts. Restore never accepts a branch, path or repository from the client.
type ruleReceipt struct {
	Row    ruleRow `json:"row"`
	Dev    uint64  `json:"dev"`
	Ino    uint64  `json:"ino"`
	GitDev uint64  `json:"git_dev"`
	GitIno uint64  `json:"git_ino"`
	Tip    string  `json:"tip"`
}

type rulePolicy struct {
	Version    int                    `json:"version"`
	Generation uint64                 `json:"generation"`
	Enabled    bool                   `json:"enabled"`
	Keep       map[string]bool        `json:"keep"`
	Checked    time.Time              `json:"checked"`
	Complete   bool                   `json:"complete"`
	Rows       []ruleObservation      `json:"rows"`
	Receipts   map[string]ruleReceipt `json:"receipts"`
}

func defaultRulePolicy() rulePolicy {
	return rulePolicy{Version: 1, Keep: map[string]bool{}, Rows: []ruleObservation{}, Receipts: map[string]ruleReceipt{}}
}

func readRulePolicy(home string) (rulePolicy, error) {
	p := defaultRulePolicy()
	d, err := stateDir(home, false)
	if errors.Is(err, unix.ENOENT) {
		return p, nil
	}
	if err != nil {
		return p, err
	}
	defer unix.Close(d)
	b, st, result := readSmallStat(unix.Openat2, d, worktreeRuleFile, 1<<20)
	if result == "missing" {
		return p, nil
	}
	bad := errors.New("cleanup rule state unreadable")
	if result != "valid" || st.Mode&0077 != 0 || st.Uid != uint32(os.Geteuid()) || !jsoncheck.NoDuplicates(b) {
		return rulePolicy{}, bad
	}
	p = rulePolicy{}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&p) != nil || dec.Decode(new(any)) != io.EOF || p.Version != 1 || p.Keep == nil || p.Rows == nil || p.Receipts == nil || len(p.Keep) > 1024 || len(p.Rows) > 2*worktreeListLimit || len(p.Receipts) > worktreeListLimit {
		return rulePolicy{}, bad
	}
	for id, keep := range p.Keep {
		if !ruleIDPattern.MatchString(id) || !keep {
			return rulePolicy{}, bad
		}
	}
	validRow := func(r ruleRow) bool {
		return ruleIDPattern.MatchString(r.ID) && idPattern.MatchString(r.WorkspaceID) && validTrashEntry(r.Entry) && r.Name != "" && len(r.Name) <= 1024
	}
	for _, o := range p.Rows {
		if !validRow(o.Row) || o.Row.Outcome == "removed" || o.Row.Outcome == "restored" {
			return rulePolicy{}, bad
		}
	}
	for id, receipt := range p.Receipts {
		if id != receipt.Row.ID || !validRow(receipt.Row) || (receipt.Row.Outcome != "removed" && receipt.Row.Outcome != "restored") || !validGitBaseName(receipt.Row.Branch) || !workspaceCommitHash.MatchString(receipt.Tip) || receipt.Ino == 0 || receipt.GitIno == 0 {
			return rulePolicy{}, bad
		}
	}
	return p, nil
}

func saveRulePolicy(home string, p rulePolicy) error {
	b, err := json.Marshal(p)
	if err != nil {
		return err
	}
	return writeStateFile(home, worktreeRuleFile, b)
}

func ruleExperiment(home string) bool {
	p, err := readPreferences(home)
	return err == nil && p.Experimental[worktreeRuleFeature]
}

func (p *rulePolicy) stop() {
	p.Enabled = false
	p.Checked = time.Time{}
	p.Complete = false
	p.Rows = []ruleObservation{}
	p.Generation++
}

func (p rulePolicy) reply(preview bool) map[string]any {
	rows := make([]ruleRow, 0, len(p.Rows)+len(p.Receipts))
	for _, o := range p.Rows {
		rows = append(rows, o.Row)
	}
	if !preview {
		ids := make([]string, 0, len(p.Receipts))
		for id := range p.Receipts {
			ids = append(ids, id)
		}
		sort.Strings(ids)
		for _, id := range ids {
			rows = append(rows, p.Receipts[id].Row)
		}
	}
	out := map[string]any{"schema_version": 1, "state": "rule", "enabled": p.Enabled, "automatic": false, "preview": preview, "complete": p.Complete, "rows": rows}
	if !p.Checked.IsZero() {
		out["checked_at"] = p.Checked
	}
	return out
}

func worktreeRuleAction(action string) bool {
	switch action {
	case "worktree_rule_status", "worktree_rule_preview", "worktree_rule_enable", "worktree_rule_stop", "worktree_rule_keep", "worktree_rule_undo", "worktree_rule_restore":
		return true
	}
	return false
}

func serveWorktreeRule(w http.ResponseWriter, r *http.Request, cfg transport.Config, c *ConversationController, in workspaceRequest, body []byte) {
	needsID := in.Action == "worktree_rule_keep" || in.Action == "worktree_rule_undo" || in.Action == "worktree_rule_restore"
	// The shared envelope already rejected malformed and duplicate fields.
	// Check presence, not zero values, so it grants no other operation inputs.
	var fields map[string]json.RawMessage
	_ = json.Unmarshal(body, &fields)
	if fields["action"] == nil || (!needsID && len(fields) != 1) || (needsID && (len(fields) != 2 || fields["entry"] == nil || !ruleIDPattern.MatchString(in.Entry))) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if c == nil {
		snapshotError(w, 503, "daemon_unavailable")
		return
	}
	if in.Action == "worktree_rule_preview" || in.Action == "worktree_rule_enable" || in.Action == "worktree_rule_restore" {
		extendReply(w, deletionCheckLimit+worktreeAddLimit+10*time.Second)
	}
	ctx, cancel := context.WithTimeout(r.Context(), deletionCheckLimit)
	defer cancel()
	var p rulePolicy
	var code string
	switch in.Action {
	case "worktree_rule_preview", "worktree_rule_enable":
		p, code = scanWorktreeRule(ctx, cfg, c, in.Action, time.Now())
	case "worktree_rule_restore":
		p, code = restoreRuleWorktree(r.Context(), cfg, in.Entry)
	default:
		p, code = editWorktreeRule(cfg.Home, in.Action, in.Entry)
	}
	if code != "" {
		snapshotError(w, 409, code)
		return
	}
	historyJSON(w, p.reply(in.Action == "worktree_rule_preview"))
}

// Called only under worktreeRuleMu. Unreadable state never turns into a new
// policy without its Keep exceptions.
func loadEnabledRule(home string) (rulePolicy, string) {
	if !ruleExperiment(home) {
		return rulePolicy{}, "worktree_rule_unavailable"
	}
	p, err := readRulePolicy(home)
	if err != nil {
		return rulePolicy{}, "worktree_rule_unavailable"
	}
	return p, ""
}

func editWorktreeRule(home, action, id string) (rulePolicy, string) {
	worktreeRuleMu.Lock()
	defer worktreeRuleMu.Unlock()
	p, code := loadEnabledRule(home)
	if code != "" || action == "worktree_rule_status" {
		return p, code
	}
	if action == "worktree_rule_stop" {
		p.stop()
	} else {
		changed := false
		for i := range p.Rows {
			o := &p.Rows[i]
			if !p.Enabled || o.Row.ID != id || o.Row.RunID != "" || o.Row.Outcome != "waiting" && o.Row.Outcome != "kept" {
				continue
			}
			if action == "worktree_rule_keep" {
				if !p.Keep[id] && len(p.Keep) >= 1024 {
					return p, "worktree_rule_unavailable"
				}
				p.Keep[id] = true
				o.Row.Outcome, o.Row.Reason, o.Row.ReviewOn = "kept", "exception", nil
			} else {
				delete(p.Keep, id)
				// No stale observation starts a fresh week; the next check does.
				o.Row.Outcome, o.Row.Reason, o.Row.ReviewOn = "kept", "recheck", nil
			}
			o.First = time.Time{}
			changed = true
			break
		}
		if !changed {
			return p, "worktree_changed"
		}
		p.Generation++
	}
	if saveRulePolicy(home, p) != nil {
		return p, "worktree_rule_unavailable"
	}
	return p, ""
}

func scanWorktreeRule(ctx context.Context, cfg transport.Config, c *ConversationController, action string, now time.Time) (rulePolicy, string) {
	if !worktreeRuleScan.TryLock() {
		return rulePolicy{}, "worktree_rule_busy"
	}
	defer worktreeRuleScan.Unlock()
	worktreeRuleMu.Lock()
	p, code := loadEnabledRule(cfg.Home)
	worktreeRuleMu.Unlock()
	if code != "" {
		return p, code
	}
	preview := action == "worktree_rule_preview"
	enabling := action == "worktree_rule_enable"
	if !preview && (p.Enabled == enabling) {
		return p, ""
	}
	rows, complete := ruleObservations(ctx, cfg, c)
	p = reconcileWorktreeRule(p, rows, complete, now.UTC(), enabling || preview)
	if preview {
		return p, ""
	}
	return commitWorktreeRuleScan(cfg.Home, p)
}

func commitWorktreeRuleScan(home string, p rulePolicy) (rulePolicy, string) {
	worktreeRuleMu.Lock()
	defer worktreeRuleMu.Unlock()
	latest, code := loadEnabledRule(home)
	if code != "" || latest.Generation != p.Generation {
		return latest, "worktree_changed"
	}
	p.Enabled = true
	p.Generation++
	if saveRulePolicy(home, p) != nil {
		return p, "worktree_rule_unavailable"
	}
	return p, ""
}

func reconcileWorktreeRule(p rulePolicy, rows []ruleObservation, complete bool, now time.Time, restart bool) rulePolicy {
	old := map[string]ruleObservation{}
	seen := map[[2]string]bool{}
	carry := !restart && p.Complete && complete && !p.Checked.IsZero() && now.After(p.Checked) && now.Sub(p.Checked) <= worktreeReviewGap
	for _, row := range p.Rows {
		old[row.Row.ID] = row
	}
	for i := range rows {
		o := &rows[i]
		previous := old[o.Row.ID]
		delete(old, o.Row.ID)
		seen[[2]string{o.Row.WorkspaceID, o.Row.Entry}] = true
		if o.Row.RunID == "" && p.Keep[o.Row.ID] && o.Row.Outcome != "already_gone" {
			o.Row.Outcome, o.Row.Reason = "kept", "exception"
		}
		if o.Row.Outcome != "waiting" {
			continue
		}
		if !complete {
			o.Row.Outcome, o.Row.Reason = "needs_attention", "check_incomplete"
			continue
		}
		o.First = now
		if carry && !previous.First.IsZero() && previous.Tip == o.Tip && previous.Base == o.Base {
			o.First = previous.First
		}
		date := o.First.Add(worktreeReviewWeek)
		o.Row.ReviewOn = &date
	}
	if complete && p.Complete && !restart {
		for _, o := range p.Rows {
			if _, gone := old[o.Row.ID]; !gone || o.Row.Reason == "not_listed" || seen[[2]string{o.Row.WorkspaceID, o.Row.Entry}] {
				continue
			}
			// Git no longer lists it; that alone does not prove a removal.
			o.Row.Outcome, o.Row.Reason, o.Row.ReviewOn, o.Row.Size = "needs_attention", "not_listed", nil, nil
			o.Row.Token = ""
			o.First = time.Time{}
			rows = append(rows, o)
		}
	}
	p.Rows, p.Checked, p.Complete = rows, now, complete
	return p
}

func (c *ConversationController) watchWorktreeRule(ctx context.Context, cfg transport.Config) {
	// Avoid scheduling many people's scans at the same instant after a deploy.
	timer := time.NewTimer(time.Duration(15+cfg.UID%120) * time.Second)
	defer timer.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-timer.C:
			check, cancel := context.WithTimeout(ctx, deletionCheckLimit)
			_, code := scanWorktreeRule(check, cfg, c, "daily", now)
			cancel()
			delay := 24 * time.Hour
			if code == "worktree_rule_busy" || code == "worktree_changed" {
				// A nearby preview or policy edit is not a missed day.
				delay = 10 * time.Minute
			}
			timer.Reset(delay)
		}
	}
}

func ruleObservations(ctx context.Context, cfg transport.Config, c *ConversationController) ([]ruleObservation, bool) {
	rows := []ruleObservation{}
	observed, truncated, complete, code := observeWorktrees(ctx, cfg, "", true, true)
	runs, inventoryComplete := ruleTaskfleetInventory(ctx, cfg.Home)
	visibility, err := loadVisibility(cfg.Home)
	if err != nil || code != "" {
		return rows, false
	}
	for i := range observed {
		o := &observed[i]
		v := o.view
		parent, parentErr := ruleParentIdentity(cfg.Home, o.path)
		id := opaque("wr_", fmt.Sprintf("%s:%d:%d:%s:%d:%d:%d:%d:%d:%d:%s", v.WorkspaceID, o.wsDev, o.wsIno, v.Entry, o.adminDev, o.adminIno, o.dev, o.ino, parent.Dev, parent.Ino, o.path))
		row := ruleRow{ID: id, WorkspaceID: v.WorkspaceID, Entry: v.Entry, Name: v.Name, Branch: v.Branch, Size: v.SizeBytes, Token: v.ObservationToken}
		if v.SizeComplete == nil || !*v.SizeComplete {
			row.Size = nil
		}
		if v.Owner != nil {
			row.RunID, row.Owner = v.Owner.RunID, v.Owner.ConversationID
		} else {
			row.RunID = runs.byPath[o.path]
			if row.RunID == "" {
				row.RunID = runs.byInode[[2]uint64{o.dev, o.ino}]
			}
		}
		row.Outcome, row.Reason = ruleLocalReason(o, row.RunID != "", visibility.Workspaces[v.WorkspaceID].Hidden, parentErr == nil)
		item := ruleObservation{Row: row, Tip: v.Head}
		if row.Outcome == "waiting" && inventoryComplete {
			item.Base, item.Row.Outcome, item.Row.Reason = checkRuleLocal(ctx, cfg, o, c)
		}
		rows = append(rows, item)
	}
	return rows, complete && inventoryComplete && !truncated && ctx.Err() == nil
}

type ruleRunIndex struct {
	byPath  map[string]string
	byInode map[[2]uint64]string
}

func ruleTaskfleetInventory(ctx context.Context, home string) (ruleRunIndex, bool) {
	index := ruleRunIndex{}
	if taskfleetBinary(home) == "" {
		// An absent binary cannot prove a present native inventory is empty.
		_, err := os.Lstat(filepath.Join(home, ".taskfleet"))
		return index, errors.Is(err, os.ErrNotExist)
	}
	runs, warnings, ok := readTaskfleetRunList(ctx, home)
	complete := ok && !warnings && runs != nil
	index.byPath, index.byInode = map[string]string{}, map[[2]uint64]string{}
	for _, run := range runs {
		if ctx.Err() != nil {
			return index, false
		}
		if !taskfleetIDPattern.MatchString(run.ID) {
			complete = false
			continue
		}
		if run.Status == "" || run.NodeCount > len(run.Nodes) {
			complete = false
		}
		all := []string{run.WorktreePath}
		for _, node := range run.Nodes {
			all = append(all, node.Worktree)
		}
		for _, preserved := range run.Preserved {
			if preserved.Worktree != nil {
				all = append(all, *preserved.Worktree)
			}
		}
		for _, path := range all {
			if filepath.IsAbs(path) {
				path = filepath.Clean(path)
				index.byPath[path] = run.ID
				var st unix.Stat_t
				if unix.Stat(path, &st) == nil {
					index.byInode[[2]uint64{uint64(st.Dev), st.Ino}] = run.ID
				}
			} else if path != "" {
				complete = false
			}
		}
	}
	return index, complete
}

func ruleParentIdentity(home, path string) (unix.Stat_t, error) {
	if path == "" || !insidePath(path, home) || path == home {
		return unix.Stat_t{}, errors.New("unknown checkout parent")
	}
	fd, err := openCheckout(home, filepath.Dir(path))
	if err != nil {
		return unix.Stat_t{}, err
	}
	defer unix.Close(fd)
	return stat(fd)
}

func ruleLocalReason(o *worktreeObs, owned, hidden, parentKnown bool) (string, string) {
	v := o.view
	switch {
	case v.State == "missing":
		return "already_gone", "missing"
	case owned:
		return "kept", "taskfleet"
	case hidden:
		return "kept", "hidden"
	case v.State == "locked":
		return "kept", "locked"
	case v.State == "unknown" || len(v.Blockers) != 0 || !parentKnown || o.outside:
		return "needs_attention", "check_incomplete"
	case v.Changed != 0 || v.Untracked != 0:
		return "kept", "changes"
	case v.Ignored != 0:
		return "kept", "ignored"
	case v.State != "merged" || o.branchRef == "" || v.Head == "" || o.baseRef == "" || o.baseRef == o.branchRef:
		return "kept", "not_merged"
	default:
		return "waiting", "review_only"
	}
}

func checkRuleLocal(ctx context.Context, cfg transport.Config, o *worktreeObs, c *ConversationController) (string, string, string) {
	unknown := func() (string, string, string) { return "", "needs_attention", "check_incomplete" }
	if ctx.Err() != nil {
		return unknown()
	}
	// A checkout directly under src can be a workspace in its own right.
	// The manual command only protects the last one; the rule excludes all.
	if filepath.Dir(o.path) == filepath.Join(cfg.Home, "src") {
		return "", "kept", "workspace"
	}
	if o.view.Conversations == nil {
		return unknown()
	}
	if len(c.busySessions(ctx, o.path)) != 0 {
		return "", "kept", "in_use"
	}
	// Retry a process observation once when a same-UID process is
	// exiting and its details are temporarily unreadable, as in manual
	// cleanup. Persistent uncertainty still prevents a date.
	inside, unreadable, complete := settledProcessScan(deletionProcRoot, o.path, cfg.UID, nil)
	if len(inside) != 0 {
		return "", "kept", "in_use"
	}
	if !complete || len(unreadable) != 0 {
		return unknown()
	}
	if mounts, ok := mountsBelow(deletionMountInfo, o.path); !ok {
		return unknown()
	} else if len(mounts) != 0 {
		return "", "kept", "nested"
	}
	fd, err := openCheckout(cfg.Home, o.path)
	if err != nil {
		return unknown()
	}
	defer unix.Close(fd)
	s, err := stat(fd)
	if err != nil || uint64(s.Dev) != o.dev || s.Ino != o.ino {
		return unknown()
	}
	budget := 50000
	if nested, complete := nestedGit(ctx, fd, o.dev, 0, "", &budget); !complete {
		return unknown()
	} else if nested != "" {
		return "", "kept", "nested"
	}
	return ruleGitReview(ctx, cfg.Home, fd, o)
}

func ruleGitReview(ctx context.Context, home string, fd int, o *worktreeObs) (string, string, string) {
	unknown := func() (string, string, string) { return "", "needs_attention", "check_incomplete" }
	git := func(args ...string) ([]byte, error) {
		return worktreeGit(ctx, home, fd, append([]string{"--no-optional-locks", "--no-replace-objects"}, args...)...)
	}
	base, err := git("rev-parse", "--verify", o.baseRef+"^{commit}")
	hash := strings.TrimSpace(string(base))
	if err != nil || !workspaceCommitHash.MatchString(hash) {
		return unknown()
	}
	if _, err := git("merge-base", "--is-ancestor", o.view.Head, hash); err != nil {
		return "", "kept", "not_merged"
	}
	index, err := git("ls-files", "-v", "-z")
	if err != nil || len(index) > 1<<20 || (len(index) != 0 && index[len(index)-1] != 0) {
		return unknown()
	}
	for _, entry := range strings.Split(strings.TrimSuffix(string(index), "\x00"), "\x00") {
		if entry != "" && !strings.HasPrefix(entry, "H ") {
			return "", "kept", "git_state"
		}
	}
	staged, err := git("ls-files", "--stage", "-z")
	if err != nil || len(staged) > 1<<20 || (len(staged) != 0 && staged[len(staged)-1] != 0) {
		return unknown()
	}
	for _, entry := range strings.Split(string(staged), "\x00") {
		if strings.HasPrefix(entry, "160000 ") {
			return "", "kept", "nested"
		}
	}
	for _, ref := range []string{"refs/stash", "MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "REBASE_HEAD", "BISECT_HEAD"} {
		if _, err := git("rev-parse", "--verify", "--quiet", ref); err == nil {
			return "", "kept", "git_state"
		} else if gitExit(err) != 1 {
			return unknown()
		}
	}
	admin, err := openCheckout(home, filepath.Join(home, "src", o.wsName, ".git", "worktrees", o.view.Entry))
	if err != nil {
		return unknown()
	}
	defer unix.Close(admin)
	st, err := stat(admin)
	if err != nil || uint64(st.Dev) != o.adminDev || st.Ino != o.adminIno {
		return unknown()
	}
	for _, name := range []string{"rebase-merge", "rebase-apply", "sequencer", "refs/worktree", "refs/bisect", "refs/rewritten", "index.lock"} {
		var entry unix.Stat_t
		found := unix.Fstatat(admin, name, &entry, unix.AT_SYMLINK_NOFOLLOW)
		if found == nil {
			return "", "kept", "git_state"
		}
		if !errors.Is(found, unix.ENOENT) {
			return unknown()
		}
	}
	// Publication and continuous client/native inactivity are not proven by
	// these local observations. The date is a review date, never eligibility.
	return hash, "waiting", "review_only"
}

func restoreRuleWorktree(parent context.Context, cfg transport.Config, id string) (rulePolicy, string) {
	if code := cloneWriter.waitBriefly(parent, "workspace_worktree_create_running"); code != "" {
		return rulePolicy{}, code
	}
	defer cloneWriter.Unlock()
	worktreeRuleMu.Lock()
	p, code := loadEnabledRule(cfg.Home)
	receipt, ok := p.Receipts[id]
	worktreeRuleMu.Unlock()
	if code != "" {
		return p, code
	}
	if !ok || receipt.Row.Outcome != "removed" || parent.Err() != nil {
		return p, "worktree_restore_unavailable"
	}
	// Once an explicit restore has started, finishing the bounded Git
	// operation is safer than cancelling it halfway when the tab closes.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(parent), worktreeAddLimit)
	defer cancel()
	if code := recreateRuleCheckout(ctx, cfg, receipt); code != "" {
		return p, code
	}
	worktreeRuleMu.Lock()
	defer worktreeRuleMu.Unlock()
	// Stop and daily observation may have landed during Git. Update only the
	// same receipt in the latest policy, never overwrite a newer decision.
	latest, err := readRulePolicy(cfg.Home)
	if err != nil || !reflect.DeepEqual(latest.Receipts[id], receipt) {
		return p, "worktree_restore_partial"
	}
	receipt.Row.Outcome, receipt.Row.Reason = "restored", "restored"
	latest.Receipts[id] = receipt
	latest.Generation++
	if saveRulePolicy(cfg.Home, latest) != nil {
		return p, "worktree_restore_partial"
	}
	return latest, ""
}

func recreateRuleCheckout(ctx context.Context, cfg transport.Config, receipt ruleReceipt) string {
	unavailable := "worktree_restore_unavailable"
	observed := Discover(cfg)
	if observed.Error != "" || observed.State == "error" {
		return unavailable
	}
	var repo *Workspace
	for i := range observed.Entries {
		e := &observed.Entries[i]
		if workspaceIDOf(cfg, *e) == receipt.Row.WorkspaceID && e.Kind == "git_main_worktree" && e.Error == "" && e.Metadata != "error" && e.dev == receipt.Dev && e.ino == receipt.Ino {
			repo = e
			break
		}
	}
	if repo == nil {
		return unavailable
	}
	src, _, err := workspaceSource(cfg)
	if err != nil {
		return unavailable
	}
	defer unix.Close(src)
	fd, pinned, err := openWorkspace(src, repo.Name)
	if err != nil {
		return unavailable
	}
	defer unix.Close(fd)
	if uint64(pinned.Dev) != receipt.Dev || pinned.Ino != receipt.Ino {
		return unavailable
	}
	gitDir, err := dir(unix.Openat2, fd, ".git", true)
	if err != nil {
		return unavailable
	}
	defer unix.Close(gitDir)
	gitStat, err := stat(gitDir)
	if err != nil || uint64(gitStat.Dev) != receipt.GitDev || gitStat.Ino != receipt.GitIno {
		return unavailable
	}
	git := func(args ...string) ([]byte, error) {
		// Use the pinned Git directory even if a native writer replaces
		// the workspace's .git name while this command starts.
		return ruleRestoreGit(ctx, cfg.Home, gitDir, append([]string{"--git-dir=."}, args...)...)
	}
	ref := "refs/heads/" + receipt.Row.Branch
	b, err := git("rev-parse", "--verify", "--quiet", ref+"^{commit}")
	tip := strings.TrimSpace(string(b))
	if err != nil || !workspaceCommitHash.MatchString(tip) {
		return unavailable
	}
	if _, err := git("merge-base", "--is-ancestor", receipt.Tip, tip); err != nil {
		return unavailable
	}
	container := repo.Name + "__worktrees"
	if !validWorkspaceName(container) {
		return unavailable
	}
	if err := unix.Mkdirat(src, container, 0700); err != nil && !errors.Is(err, unix.EEXIST) {
		return unavailable
	}
	containerFD, err := dir(unix.Openat2, src, container, true)
	if err != nil {
		return unavailable
	}
	defer unix.Close(containerFD)
	random, err := newWorkspaceID()
	if err != nil {
		return unavailable
	}
	name := "restored-" + random
	// Reserve a fresh directory, not the former path. Do not retry an
	// uncertain Git write or delete anyone else's replacement on failure.
	if err := unix.Mkdirat(containerFD, name, 0700); err != nil {
		return unavailable
	}
	target, err := dir(unix.Openat2, containerFD, name, true)
	if err != nil {
		return "worktree_restore_partial"
	}
	defer unix.Close(target)
	targetStat, err := stat(target)
	path := filepath.Join(cfg.Home, "src", container, name)
	var named unix.Stat_t
	if err != nil || unix.Lstat(path, &named) != nil || !same(named, targetStat) {
		return "worktree_restore_partial"
	}
	// Git handles branch checkout exclusivity. Unlike its default hard reset,
	// read-tree -m -u refuses to overwrite an untracked file on initial fill.
	var namedGit unix.Stat_t
	if unix.Fstatat(fd, ".git", &namedGit, unix.AT_SYMLINK_NOFOLLOW) != nil || !same(namedGit, gitStat) {
		return "worktree_restore_partial"
	}
	if _, err := git("-c", "worktree.guessRemote=false", "worktree", "add", "--quiet", "--no-checkout", "--", path, receipt.Row.Branch); err != nil {
		return "worktree_restore_partial"
	}
	admin, err := dir(unix.Openat2, gitDir, "worktrees/"+name, true)
	if err != nil {
		return "worktree_restore_partial"
	}
	defer unix.Close(admin)
	adminStat, err := stat(admin)
	if err != nil || !gitfileNames(target, path, adminStat) || !fillRestoredRuleCheckout(ctx, cfg.Home, target, ref, tip) {
		return "worktree_restore_partial"
	}
	if unix.Lstat(path, &named) != nil || !same(named, targetStat) {
		return "worktree_restore_partial"
	}
	return ""
}

func ruleRestoreGit(ctx context.Context, home string, fd int, args ...string) ([]byte, error) {
	return cloneCommandWithTimeout(ctx, worktreeAddLimit, "/usr/bin/git", home, strconv.Itoa(fd), append([]string{"--no-replace-objects", "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null"}, args...)...)
}

func fillRestoredRuleCheckout(ctx context.Context, home string, fd int, ref, tip string) bool {
	git := func(args ...string) ([]byte, error) { return ruleRestoreGit(ctx, home, fd, args...) }
	branch, err := git("symbolic-ref", "--quiet", "HEAD")
	if err != nil || strings.TrimSpace(string(branch)) != ref {
		return false
	}
	head, err := git("rev-parse", "--verify", "HEAD^{commit}")
	if err != nil || strings.TrimSpace(string(head)) != tip {
		return false
	}
	_, err = git("read-tree", "-m", "-u", tip)
	return err == nil
}
