//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

var taskfleetCreatorSessionIDPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

type spinoffTranscriptPath struct {
	Anchor       string  `json:"anchor"`
	Path         *string `json:"path"`
	Availability string  `json:"availability"`
}
type spinoffNode struct {
	NodeID      string                `json:"node_id"`
	Harness     string                `json:"harness"`
	SessionID   string                `json:"session_id"`
	Attempt     *int                  `json:"attempt"`
	OriginalCwd string                `json:"original_cwd"`
	Worktree    string                `json:"worktree_path"`
	Support     string                `json:"support"`
	Live        spinoffTranscriptPath `json:"live"`
	Original    spinoffTranscriptPath `json:"original"`
}
type spinoffPreserved struct {
	Branch          *string `json:"branch"`
	Worktree        *string `json:"worktree_path"`
	BranchPresent   bool    `json:"branch_present"`
	WorktreePresent bool    `json:"worktree_present"`
	Verification    string  `json:"verification"`
}
type nativeSpinoff struct {
	AgentOwner   string             `json:"agent_owner"`
	Preserved    []spinoffPreserved `json:"preserved_work"`
	SourceBranch string             `json:"source_branch"`
	WorktreePath string             `json:"worktree_path"`
	Supervisor   struct {
		PID   *int   `json:"pid"`
		State string `json:"state"`
		Alive bool   `json:"alive"`
	} `json:"supervisor"`
	ID         string `json:"run_id"`
	RunRoot    string `json:"run_root"`
	Kind       string `json:"kind"`
	Title      string `json:"title"`
	Status     string `json:"status"`
	Lifecycle  string `json:"lifecycle"`
	SourceRepo string `json:"source_repo"`
	CreatedAt  string `json:"created_at"`
	// Optional continuation links (Taskfleet 0.30 and later). An older
	// Taskfleet omits them, which leaves each run its own chain.
	PredecessorRunID string `json:"predecessor_run_id"`
	SuccessorRunID   string `json:"successor_run_id"`
	Creator          *struct {
		Harness   string `json:"harness"`
		SessionID string `json:"session_id"`
	} `json:"created_by_session"`
	CreatorRun *string       `json:"created_by_run_id"`
	ParentRun  *string       `json:"parent_run_id"`
	Nodes      []spinoffNode `json:"node_transcripts"`
	NodeCount  int           `json:"node_count"`
	Attention  bool          `json:"attention_required"`
	Stalled    bool          `json:"stalled"`
	Landed     bool          `json:"landed"`
	Report     struct {
		Summary        string `json:"summary"`
		Reason         string `json:"reason"`
		Outcome        string `json:"outcome"`
		HandoffMessage string `json:"handoff_message"`
	} `json:"report"`
	// How Taskfleet decided that this run's work landed (run show only).
	LandedMethod        string                   `json:"landed_method"`
	Harness             string                   `json:"harness"`
	AwaitingInput       bool                     `json:"awaiting_input"`
	Resident            *taskfleetResident       `json:"resident"`
	Model               string                   `json:"model"`
	ModelRefusal        *taskfleetModelRefusal   `json:"model_refusal"`
	ModelRefusalHistory []*taskfleetModelRefusal `json:"model_refusal_history"`
	// The worker's open blocking question to its parent (taskfleet node
	// ask): the parent agent answers it, or passes it on to the person.
	OpenAsk *struct {
		AskID     uint64   `json:"ask_id"`
		State     string   `json:"state"`
		Question  string   `json:"question"`
		Options   []string `json:"options"`
		Default   string   `json:"default"`
		ExpiresAt string   `json:"expires_at"`
		AskedAt   string   `json:"asked_at"`
	} `json:"open_ask"`
	Manifest struct {
		Selection struct {
			Profile string `json:"profile"`
		} `json:"selection"`
		UpdatedAt           string                   `json:"updated_at"`
		Model               string                   `json:"model"`
		NodeCount           int                      `json:"node_count"`
		ModelRefusal        *taskfleetModelRefusal   `json:"model_refusal"`
		ModelRefusalHistory []*taskfleetModelRefusal `json:"model_refusal_history"`
	} `json:"manifest"`
	Attach struct {
		State    string `json:"state"`
		Identity struct {
			Socket   string `json:"socket"`
			WindowID string `json:"window_id"`
			PaneID   string `json:"pane_id"`
		} `json:"identity"`
	} `json:"attach"`
	// adoptedBy is the bare session id of the conversation that took the
	// run over (run_owners_linux.go), set by applyRunOwners; never decoded.
	adoptedBy string
}
type spinoffRow struct {
	Harness       string `json:"harness"`
	Status        string `json:"status,omitempty"`
	PredecessorID string `json:"predecessor_run_id,omitempty"`
	SuccessorID   string `json:"successor_run_id,omitempty"`
	LandedMethod  string `json:"landed_method,omitempty"`
	Handoff       string `json:"handoff_message,omitempty"`
	Profile       string `json:"profile,omitempty"`
	Model         string `json:"model,omitempty"`
	AwaitingInput bool   `json:"awaiting_input"`
	Terminal      string `json:"terminal,omitempty"`
	TerminalSpace string `json:"terminal_workspace,omitempty"`
	GitWorkspace  string `json:"git_workspace,omitempty"`
	Brief         string `json:"brief,omitempty"`
	OtherRepo     string `json:"other_repository,omitempty"`
	EndedAt       string `json:"ended_at,omitempty"`
	Preserved     bool   `json:"preserved"`
	Branch        string `json:"branch"`
	Worktree      string `json:"worktree"`
	SourceBranch  string `json:"source_branch"`
	ID            string `json:"run_id"`
	Title         string `json:"title"`
	CreatedAt     string `json:"created_at"`
	State         string `json:"state"`
	Summary       string `json:"summary"`
	// A named support worker's rounds (resident_linux.go).
	Resident *spinoffResident `json:"resident,omitempty"`
	// A live question its parent passed on to the person. Present only
	// while Taskfleet reports the ask escalated and the worker live, so an
	// answered, expired or withdrawn one disappears on the next read.
	OpenAsk *spinoffOpenAsk `json:"open_ask,omitempty"`
}

type spinoffOpenAsk struct {
	AskID     uint64   `json:"ask_id"`
	Question  string   `json:"question"`
	Options   []string `json:"options,omitempty"`
	Default   string   `json:"default"`
	ExpiresAt string   `json:"expires_at"`
}

// askingParent says whether the worker blocks on a question its parent can
// still answer. An expired one is past its deadline: the worker takes its
// default and Taskfleet accepts no answer, so nobody is waited for.
func askingParent(r nativeSpinoff) bool {
	return r.OpenAsk != nil && (r.OpenAsk.State == "open" || r.OpenAsk.State == "escalated") && (r.Status == "pending" || r.Status == "running")
}

// openAskRow is the question the person may answer in the parent
// conversation: only a live ask Taskfleet records as escalated. Everything
// is bounded and re-read from Taskfleet, never stored here.
func openAskRow(r nativeSpinoff, state string) *spinoffOpenAsk {
	if state != "waiting_parent" || !askingParent(r) || r.OpenAsk == nil || r.OpenAsk.State != "escalated" {
		return nil
	}
	ask := r.OpenAsk
	expires := nativeTimestamp(ask.ExpiresAt)
	question := strings.TrimSpace(prefixBytes(ask.Question, 8192))
	def := strings.TrimSpace(prefixBytes(ask.Default, 4096))
	if ask.AskID == 0 || expires == "" || question == "" || def == "" || len(ask.Options) > 16 {
		return nil
	}
	options := make([]string, 0, len(ask.Options))
	for _, option := range ask.Options {
		if strings.TrimSpace(option) == "" || len(option) > 256 || strings.ContainsAny(option, "\r\n\x00") {
			return nil
		}
		options = append(options, option)
	}
	return &spinoffOpenAsk{AskID: ask.AskID, Question: question, Options: options, Default: def, ExpiresAt: expires}
}

type spinoffView struct {
	NodeID       string         `json:"node_id"`
	Harness      string         `json:"harness"`
	Availability string         `json:"availability"`
	Entries      []historyEntry `json:"entries"`
	Truncated    bool           `json:"truncated"`
}

// Fixed argv, fresh native reads as the daemon UID. No inherited TASKFLEET_HOME,
// creator claim, registry or cached history. Missing/older binaries fail honestly.
func taskfleetRead(ctx context.Context, home string, args []string, dest any) bool {
	ran, decoded := taskfleetReply(ctx, home, args, dest)
	return ran && decoded
}

// taskfleetReply also decodes the envelope of a failed command, whose error
// code tells a missing run from an unreadable one.
func taskfleetReply(ctx context.Context, home string, args []string, dest any) (ran, decoded bool) {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	return taskfleetRunJSON(ctx, home, args, dest)
}

// taskfleetRunJSON runs one fixed Taskfleet command whose deadline the caller
// chose. The exit status says whether Taskfleet succeeded; a failure envelope
// may still decode for its error code.
func taskfleetRunJSON(ctx context.Context, home string, args []string, dest any) (ran, decoded bool) {
	cmd := taskfleetCommand(ctx, home, args)
	if cmd == nil {
		return false, false
	}
	var out boundedSpinoffBuffer
	var errOut discardOverflowBuffer
	cmd.Stdout, cmd.Stderr = &out, &errOut
	err := cmd.Run()
	if err != nil && len(bytes.TrimSpace(out.b)) == 0 {
		// Taskfleet writes a failed command's JSON error envelope to stderr.
		return false, json.Unmarshal(bytes.TrimSpace(errOut.b), dest) == nil
	}
	return err == nil, json.Unmarshal(out.b, dest) == nil
}

func taskfleetCommand(ctx context.Context, home string, args []string) *exec.Cmd {
	binary := taskfleetBinary(home)
	if binary == "" {
		return nil
	}
	cmd := exec.CommandContext(ctx, binary, args...)
	cmd.Dir = home
	cmd.Env = []string{"HOME=" + home, agentPath(home), "TASKFLEET_HOME=" + filepath.Join(home, ".taskfleet"), taskfleetModelResolverEnv}
	cmd.WaitDelay = 100 * time.Millisecond
	return cmd
}

// Bound individual Taskfleet answers. Inventories are decoded one row at a
// time (see readTaskfleetRunList), not buffered as one answer.
const taskfleetReadLimit = 4 << 20

type boundedSpinoffBuffer struct{ b []byte }

func (b *boundedSpinoffBuffer) Write(p []byte) (int, error) {
	if len(b.b)+len(p) > taskfleetReadLimit {
		return 0, io.ErrShortBuffer
	}
	b.b = append(b.b, p...)
	return len(p), nil
}

// Keep at most the bounded answer's worth of diagnostic stderr, discarding
// the rest without failing the command's own exit status.
type discardOverflowBuffer struct{ b []byte }

func (b *discardOverflowBuffer) Write(p []byte) (int, error) {
	if room := taskfleetReadLimit - len(b.b); room > 0 {
		if len(p) <= room {
			b.b = append(b.b, p...)
		} else {
			b.b = append(b.b, p[:room]...)
		}
	}
	return len(p), nil
}
func spinoffState(r nativeSpinoff) string {
	if r.Landed {
		return "merged"
	}
	// A named worker between rounds waits for its parent's next message:
	// Taskfleet's told round state, also when idle expiry raised attention
	// over work it kept on the branch. Its exited Pi says nothing more.
	if residentBetweenRounds(r) && !r.Stalled && r.Supervisor.State != "dead" && r.Supervisor.State != "unknown" {
		return "waiting_parent"
	}
	if r.Stalled || (r.Status == "pending" || r.Status == "running") && (r.Supervisor.State == "dead" || r.Supervisor.State == "unknown") {
		return "unknown"
	}
	// A worker that asked its parent (taskfleet node ask) blocks on the
	// answer whatever its Pi shows; Taskfleet does not call it awaiting
	// input, because the browser's person is not who answers it.
	if askingParent(r) || r.Attention && r.Lifecycle == "interactive" {
		return "waiting_parent"
	}
	switch r.Status {
	case "pending", "running":
		if r.Attention {
			return "unknown"
		}
		return "working"
	case "failed":
		return "failed"
	case "handed-over":
		return "handed_over"
	case "done", "cancelled":
		return "unmerged"
	}
	return "unknown"
}

// A run belongs to the conversation responsible for it: the one that took
// it over (agent run update), else the Pi conversation that created it.
// Attribution is independent of the target repository. The inventory is
// already read as this Unix user; cwd is not a security boundary.
func belongsSpinoff(r nativeSpinoff, parent nativeSession) bool {
	return adoptableRun(r) && parent.id != "" && r.ownerSession() == parent.id
}

// otherRepository names the worker's repository only when the parent
// conversation does not run inside it: the panel marks a worker that works
// elsewhere, never one in the conversation's own repository.
func otherRepository(sourceRepo, parentCwd string) string {
	// Without the parent's directory nothing says the repository differs.
	if sourceRepo == "" || parentCwd == "" {
		return ""
	}
	src := filepath.Clean(sourceRepo)
	if rel, err := filepath.Rel(src, filepath.Clean(parentCwd)); err == nil && rel != ".." && !strings.HasPrefix(rel, "../") {
		return ""
	}
	return prefixBytes(filepath.Base(src), 200)
}

// worktreeOnDisk says whether an ended run's checkout directory still
// exists. Lstat: a symlink in its place is not the worktree.
func worktreeOnDisk(path string) bool {
	if !filepath.IsAbs(path) {
		return false
	}
	st, err := os.Lstat(filepath.Clean(path))
	return err == nil && st.IsDir()
}

// preservedWork is what an ended run left on disk: whether its branch or
// worktree is still there, and their names as Taskfleet records them.
func preservedWork(detail nativeSpinoff) (kept bool, branch, worktree string) {
	worktree = detail.WorktreePath
	for i, p := range detail.Preserved {
		kept = p.BranchPresent || p.WorktreePresent
		if i == 0 || kept {
			branch, worktree = "", detail.WorktreePath
			if p.Branch != nil {
				branch = *p.Branch
			}
			if p.Worktree != nil {
				worktree = *p.Worktree
			}
		}
		if kept {
			break
		}
	}
	// For a failed run, use Taskfleet's observation when supplied. A
	// historical path alone does not establish that the run still owns it.
	if detail.Status == "failed" && !detail.Landed && detail.Preserved != nil {
		return kept, branch, worktree
	}
	// A merged run whose worktree removal did not finish keeps no preserved
	// work in Taskfleet's words, but its checkout is still on disk for
	// someone to clean up.
	return kept || worktreeOnDisk(detail.WorktreePath), branch, worktree
}

// failedWorkGone requires a native observation, not historical path names.
// A failed branch probe can report false without proving the branch is gone.
func failedWorkGone(detail nativeSpinoff) bool {
	if detail.Status != "failed" || detail.Landed {
		return false
	}
	return observedWorkGone(detail.Preserved)
}

func observedWorkGone(work []spinoffPreserved) bool {
	if work == nil {
		return false
	}
	for _, p := range work {
		if p.BranchPresent || p.WorktreePresent || p.Verification == "unverifiable" {
			return false
		}
	}
	return true
}

// showSpinoff reads one run's detail, still attributed to the same parent.
func showSpinoff(ctx context.Context, home, runID string, parent nativeSession) (nativeSpinoff, bool) {
	var detail struct {
		Schema int           `json:"schema_version"`
		Data   nativeSpinoff `json:"data"`
	}
	ok := taskfleetRead(ctx, home, []string{"run", "show", runID, "--output", "json"}, &detail) && detail.Schema == 1 && detail.Data.ID == runID
	if ok {
		one := []nativeSpinoff{detail.Data}
		applyRunOwners(home, one)
		detail.Data = one[0]
	}
	return detail.Data, ok && belongsSpinoff(detail.Data, parent)
}

type spinoffDetail struct {
	run nativeSpinoff
	ok  bool
}

// Taskfleet retains rejected creates for replay, but they never had a worker.
// A refusal after a launch (including a resident's next round) keeps its row.
func (r nativeSpinoff) refusedBeforeWorker() bool {
	return r.Status == "failed" && r.Model == "" && r.Manifest.Model == "" && r.NodeCount == 0 && r.Manifest.NodeCount == 0 && len(r.Nodes) == 0 &&
		(r.ModelRefusal != nil || r.Manifest.ModelRefusal != nil)
}

func workerLaunchedModel(model string) string {
	if scheduleModel.MatchString(model) && !strings.HasSuffix(model, "/default") {
		return model
	}
	return ""
}

func spinoffFromList(r nativeSpinoff) bool {
	return r.Status == "pending" || r.Status == "running"
}

func workerReportSummary(detail nativeSpinoff) string {
	summary := detail.Report.Summary
	if reason := detail.Report.Reason; reason != "" && reason != summary {
		if summary != "" {
			summary += "\n\n"
		}
		summary += reason
	}
	return summary
}

func serveSpinoffs(w http.ResponseWriter, req *http.Request, cfg transport.Config, sessions []nativeSession) bool {
	path := req.URL.EscapedPath()
	if !strings.HasPrefix(path, "/api/v1/agents/") || !strings.HasSuffix(path, "/spinoffs") {
		return false
	}
	id := strings.TrimSuffix(strings.TrimPrefix(path, "/api/v1/agents/"), "/spinoffs")
	q := req.URL.Query()
	runID := q.Get("run")
	if req.URL.Path != path || !strings.HasPrefix(id, "pi:") || !sessionIDPattern.MatchString(strings.TrimPrefix(id, "pi:")) || (req.URL.RawQuery != "" && (len(q) != 1 || len(q["run"]) != 1 || !taskfleetIDPattern.MatchString(runID))) {
		snapshotError(w, 400, "invalid_request")
		return true
	}
	parent := spinoffParentSession(w, sessions, id)
	if parent == nil {
		return true
	}
	ctx, cancel := context.WithTimeout(req.Context(), 5*time.Second)
	defer cancel()
	rows := []spinoffRow{}
	var modelRefusals []workerRunRefusals
	var handledFailures []spinoffRow
	var discardedRunIDs []string
	views := []spinoffView{}
	details := map[string]spinoffDetail{}
	var selectedChain map[string]bool
	selectedActive := ""
	var live []int // live rows, by index in rows, to enrich with a profile
	// A live worker's own session says whether it is at work.
	home, _ := os.Open(cfg.Home)
	if home != nil {
		defer home.Close()
	}
	now := time.Now()
	availability := "available"
	var version struct {
		Schema int `json:"schema_version"`
		Data   struct {
			Version string `json:"version"`
		} `json:"data"`
	}
	absent := taskfleetAbsent(cfg.Home)
	supported := !absent && taskfleetRead(ctx, cfg.Home, []string{"version", "--output", "json"}, &version) && version.Schema == 1 && taskfleetSpinoffVersion(version.Data.Version)
	if absent {
		// Without Taskfleet there are no current workers or helpers to ask
		// about. A broken installed tool remains unavailable, not empty.
	} else if !supported {
		availability = "unavailable"
	} else if runs, warnings, missed, listed := listParentRuns(ctx, cfg.Home, *parent); !listed {
		availability = "unavailable"
	} else {
		if warnings || missed {
			availability = "partial"
		}
		// The creator and transcript fields were released together. Never portray an
		// older binary's un-attributable inventory as proof that no children exist.
		sort.Slice(runs, func(i, j int) bool { return runs[i].CreatedAt > runs[j].CreatedAt })
		const rowLimit = 20
		if runID != "" {
			if selected, ok := spinoffChainFor(runs, runID); ok {
				selectedChain = map[string]bool{}
				for _, member := range selected.Members {
					selectedChain[member.ID] = true
				}
				selectedActive = selected.Active.ID
			}
		}
		// A refused create has no worker row. Keep the facts next to the
		// inventory, with an independent bound and the same conversation scope.
		for _, r := range runs {
			if !topLevelWorkerRun(r) || r.ownerSession() != parent.id || runID != "" && runID != r.ID {
				continue
			}
			if facts := r.browserRefusals(); facts.Current != nil || len(facts.History) != 0 {
				if len(modelRefusals) == rowLimit {
					availability = "partial"
					break
				}
				modelRefusals = append(modelRefusals, facts)
			}
		}
		var nextDetail *spinoffDetail
		for i, r := range runs {
			if r.Nodes == nil {
				availability = "partial"
			}
			if !belongsSpinoff(r, *parent) {
				continue
			}
			if runID != "" && !(selectedChain != nil && selectedChain[r.ID]) && r.ID != runID {
				continue
			}
			if len(rows) >= rowLimit {
				availability = "partial"
				break
			}
			row := spinoffRow{ID: r.ID, Title: prefixBytes(r.Title, 200), CreatedAt: nativeTimestamp(r.CreatedAt), State: "unknown", Harness: workerHarness(r.Harness), AwaitingInput: r.AwaitingInput, OtherRepo: otherRepository(r.SourceRepo, parent.cwd), Resident: residentRow(r), Model: workerLaunchedModel(r.Model), Status: r.Status, PredecessorID: r.PredecessorRunID, SuccessorID: r.SuccessorRunID}
			if runID == "" && spinoffFromList(r) {
				row.State, row.AwaitingInput = liveWorkerState(home, cfg.UID, r, now)
				row.OpenAsk = openAskRow(r, row.State)
				row.SourceBranch = prefixBytes(r.SourceBranch, 200)
				live = append(live, len(rows))
				rows = append(rows, row)
				continue
			}
			// List is inventory, not landing proof: only show carries the
			// verified landed flag and retained report/preserved work.
			var observed spinoffDetail
			if nextDetail != nil {
				observed, nextDetail = *nextDetail, nil
			} else {
				// The next scoped detail is independent. Overlap one read,
				// but only when both rows fit even if both are retained.
				// Commit results in inventory order under the same deadline.
				var next sync.WaitGroup
				if runID == "" && len(rows)+1 < rowLimit && i+1 < len(runs) && ctx.Err() == nil {
					r := runs[i+1]
					if belongsSpinoff(r, *parent) && !spinoffFromList(r) {
						nextDetail = &spinoffDetail{}
						next.Go(func() { nextDetail.run, nextDetail.ok = showSpinoff(ctx, cfg.Home, r.ID, *parent) })
					}
				}
				observed.run, observed.ok = showSpinoff(ctx, cfg.Home, r.ID, *parent)
				next.Wait()
			}
			if detail, shown := observed.run, observed.ok; shown {
				details[r.ID] = observed
				kept, branch, worktree := preservedWork(detail)
				handledFailure := failedWorkGone(detail)
				if runID == "" && !kept && !handledFailure {
					if detail.Landed || detail.Status == "done" || detail.Status == "cancelled" {
						// Report verified cleanup or discard without building a history row.
						if observedWorkGone(detail.Preserved) {
							discardedRunIDs = append(discardedRunIDs, row.ID)
						} else {
							availability = "partial"
						}
					} else if detail.Status == "failed" {
						availability = "partial"
					}
					continue
				}
				row.State, row.AwaitingInput = liveWorkerState(home, cfg.UID, detail, now)
				row.Resident = residentRow(detail)
				row.Model = workerLaunchedModel(detail.Manifest.Model)
				row.Harness = workerHarness(detail.Harness)
				row.SourceBranch = prefixBytes(detail.SourceBranch, 200)
				row.Worktree = prefixBytes(detail.WorktreePath, 1024)
				row.Profile = prefixBytes(detail.Manifest.Selection.Profile, 64)
				row.OtherRepo = otherRepository(detail.SourceRepo, parent.cwd)
				row.Status = detail.Status
				row.PredecessorID = detail.PredecessorRunID
				row.SuccessorID = detail.SuccessorRunID
				row.LandedMethod = detail.LandedMethod
				row.Handoff = prefixBytes(detail.Report.HandoffMessage, 16000)
				// Taskfleet records no end time; an ended run's manifest was
				// last written when it ended.
				if s := detail.Status; s == "done" || s == "failed" || s == "cancelled" || s == "handed-over" {
					row.EndedAt = nativeTimestamp(detail.Manifest.UpdatedAt)
				}
				row.Preserved = kept
				row.Branch = prefixBytes(branch, 300)
				row.Worktree = prefixBytes(worktree, 1024)
				// Keep handled failures explicit even in a partial read.
				if handledFailure {
					row.State, row.AwaitingInput = "failed", false
					row.Branch, row.Worktree, worktree = "", "", ""
				} else if detail.Status == "failed" && !detail.Landed && !kept {
					availability = "partial"
					row.State, row.AwaitingInput = "unknown", false
				}
				row.OpenAsk = openAskRow(detail, row.State)
				if runID == "" && !row.Preserved {
					// Bound history separately from working and retained rows.
					if handledFailure && len(handledFailures) < rowLimit {
						handledFailures = append(handledFailures, row)
					}
					continue
				}
				row.Summary = prefixBytes(workerReportSummary(detail), 16000)
				selected := runID == r.ID || runID != "" && selectedActive == r.ID
				if selected {
					discovery := Discover(cfg)
					if token := workerTerminal(detail); token != "" {
						if space := workerTerminalWorkspaceIn(cfg, discovery, detail.WorktreePath); space != "" {
							row.Terminal, row.TerminalSpace = token, space
						}
					}
					// The header's Git chip reads the worktree through the
					// workspace Git route, which takes only this opaque ID.
					row.GitWorkspace = workerGitWorkspace(cfg, discovery, worktree)
					row.Brief = readRunBrief(cfg, r.ID)
					// One node's conversation is the view; a later node (a
					// retried attempt) replaces an earlier one.
					for i := len(detail.Nodes) - 1; i >= 0 && len(views) == 0; i-- {
						views = append(views, readSpinoffTranscript(cfg, r.ID, detail.RunRoot, detail.Nodes[i]))
					}
				}
			} else {
				availability = "partial"
			}

			rows = append(rows, row)
		}
		{
			// One chain is one row in the panel, but opening it lists every
			// worker and the message it left. Keep every member of a visible
			// chain in the read even when the old list would have folded it
			// away as ended work. A chain longer than chainLimit is rare and
			// is not expanded here; the row limit still bounds the read.
			present := map[string]bool{}
			for _, row := range rows {
				present[row.ID] = true
			}
			for _, row := range handledFailures {
				present[row.ID] = true
			}
			for _, group := range spinoffChains(runs) {
				visible, missing := false, false
				for _, member := range group.Members {
					if present[member.ID] {
						visible = true
					} else if belongsSpinoff(member, *parent) {
						missing = true
					}
				}
				if !visible {
					continue
				}
				if missing && len(group.Members) > chainLimit {
					availability = "partial"
					continue
				}
				for _, member := range group.Members {
					if present[member.ID] || !belongsSpinoff(member, *parent) {
						continue
					}
					if len(rows) >= rowLimit {
						availability = "partial"
						break
					}
					observed, found := details[member.ID]
					if !found && !spinoffFromList(member) && ctx.Err() == nil {
						observed.run, observed.ok = showSpinoff(ctx, cfg.Home, member.ID, *parent)
						details[member.ID] = observed
						found = true
					}
					if found && observed.ok {
						detail := observed.run
						kept, branch, worktree := preservedWork(detail)
						row := spinoffRow{
							ID: member.ID, Title: prefixBytes(detail.Title, 200), CreatedAt: nativeTimestamp(detail.CreatedAt),
							State: "unknown", Harness: workerHarness(detail.Harness), AwaitingInput: detail.AwaitingInput,
							OtherRepo: otherRepository(detail.SourceRepo, parent.cwd), Resident: residentRow(detail),
							Model: workerLaunchedModel(detail.Manifest.Model), Status: detail.Status,
							PredecessorID: detail.PredecessorRunID, SuccessorID: detail.SuccessorRunID,
							LandedMethod: detail.LandedMethod, Handoff: prefixBytes(detail.Report.HandoffMessage, 16000),
							Profile:      prefixBytes(detail.Manifest.Selection.Profile, 64),
							SourceBranch: prefixBytes(detail.SourceBranch, 200),
							Worktree:     prefixBytes(detail.WorktreePath, 1024),
							Preserved:    kept, Branch: prefixBytes(branch, 300),
							Summary: prefixBytes(workerReportSummary(detail), 16000),
						}
						row.State, row.AwaitingInput = liveWorkerState(home, cfg.UID, detail, now)
						if s := detail.Status; s == "done" || s == "failed" || s == "cancelled" || s == "handed-over" {
							row.EndedAt = nativeTimestamp(detail.Manifest.UpdatedAt)
						}
						row.Worktree = prefixBytes(worktree, 1024)
						if failedWorkGone(detail) {
							row.State, row.AwaitingInput = "failed", false
							row.Branch, row.Worktree = "", ""
						}
						row.OpenAsk = openAskRow(detail, row.State)
						rows = append(rows, row)
						present[member.ID] = true
						continue
					}
					if spinoffFromList(member) {
						row := spinoffRow{
							ID: member.ID, Title: prefixBytes(member.Title, 200), CreatedAt: nativeTimestamp(member.CreatedAt),
							State: "unknown", Harness: workerHarness(member.Harness), AwaitingInput: member.AwaitingInput,
							OtherRepo: otherRepository(member.SourceRepo, parent.cwd), Resident: residentRow(member),
							Model: workerLaunchedModel(member.Model), Status: member.Status,
							PredecessorID: member.PredecessorRunID, SuccessorID: member.SuccessorRunID,
							SourceBranch: prefixBytes(member.SourceBranch, 200),
						}
						row.State, row.AwaitingInput = liveWorkerState(home, cfg.UID, member, now)
						row.OpenAsk = openAskRow(member, row.State)
						rows = append(rows, row)
						present[member.ID] = true
						continue
					}
					availability = "partial"
				}
			}
			if len(discardedRunIDs) > 0 {
				kept := discardedRunIDs[:0]
				for _, id := range discardedRunIDs {
					if !present[id] {
						kept = append(kept, id)
					}
				}
				discardedRunIDs = kept
			}
		}
	}
	if ctx.Err() != nil {
		availability = "partial"
	}
	// A live row's state comes from the list; show adds only the profile its
	// panel row names. It runs after every ended row's required read so it
	// can never spend their time, and a missing profile is no partial read.
	for _, i := range live {
		if ctx.Err() != nil {
			break
		}
		if d, ok := showSpinoff(ctx, cfg.Home, rows[i].ID, *parent); ok {
			rows[i].Profile = prefixBytes(d.Manifest.Selection.Profile, 64)
		}
	}
	rows = append(rows, handledFailures...)
	sort.Slice(rows, func(i, j int) bool {
		if rows[i].CreatedAt == rows[j].CreatedAt {
			return rows[i].ID < rows[j].ID
		}
		return rows[i].CreatedAt < rows[j].CreatedAt
	})
	if runID != "" {
		found := false
		for _, r := range rows {
			found = found || r.ID == runID
		}
		if !found && availability == "available" {
			snapshotError(w, 404, "resource_not_found")
			return true
		}
	}
	reply := map[string]any{"schema_version": 1, "parent_id": id, "availability": availability, "runs": rows, "transcripts": views}
	if len(modelRefusals) > 0 {
		reply["model_refusals"] = modelRefusals
	}
	if len(discardedRunIDs) > 0 {
		reply["discarded_run_ids"] = discardedRunIDs
	}
	historyJSONFor(w, req, reply)
	return true
}

// spinoffParentSession is the one readable native session id names, or nil
// after writing the error reply.
func spinoffParentSession(w http.ResponseWriter, sessions []nativeSession, id string) *nativeSession {
	var parent *nativeSession
	for i := range sessions {
		if "pi:"+sessions[i].id == id {
			if parent != nil {
				snapshotError(w, 503, "native_source_unavailable")
				return nil
			}
			parent = &sessions[i]
		}
	}
	if parent == nil || parent.state != "readable" {
		snapshotError(w, 404, "resource_not_found")
		return nil
	}
	return parent
}

// openat2 resolves the entire native path beneath the trusted mapped home;
// symlinks (including intermediate components), devices and foreign owners fail.
func readSpinoffTranscript(cfg transport.Config, runID, runRoot string, n spinoffNode) spinoffView {
	v := spinoffView{NodeID: prefixBytes(n.NodeID, 128), Harness: workerHarness(n.Harness), Availability: "unavailable", Entries: []historyEntry{}}
	if n.Harness != "pi" && n.Harness != "claude" {
		v.Availability = "unsupported"
		return v
	}
	home, err := os.Open(cfg.Home)
	if err != nil {
		return v
	}
	defer home.Close()
	if n.Harness == "claude" {
		return readClaudeWorker(cfg, n, int(home.Fd()))
	}
	if n.Support != "supported" {
		v.Availability = "unsupported"
		return v
	}
	if !taskfleetIDPattern.MatchString(runID) || !sessionIDPattern.MatchString(n.SessionID) || n.Attempt == nil || *n.Attempt < 0 {
		return v
	}
	for _, archived := range []bool{true, false} {
		p := n.Live
		cwd := n.Worktree
		if archived {
			p = n.Original
			cwd = n.OriginalCwd
			if p.Anchor != "run-root" {
				continue
			}
		} else if p.Anchor != "state-root" {
			continue
		}
		if p.Availability != "available" || p.Path == nil || *p.Path == "" || filepath.IsAbs(*p.Path) || filepath.Clean(*p.Path) == ".." || strings.HasPrefix(filepath.Clean(*p.Path), "../") || !filepath.IsAbs(cwd) {
			continue
		}
		b, _, ok := readTaskfleetArtifact(home, cfg.UID, *p.Path, runID, runRoot, archived, workerFileLimit, false)
		if !ok {
			continue
		}
		s := decodeNative(b, "")
		if s.state != "readable" || s.id != n.SessionID || s.cwd != cwd {
			continue
		}
		v.Entries, v.Truncated = boundWorkerEntries(piWorkerEntries(b, s))
		v.Availability = "available"
		return v
	}
	return v
}

// 0.15 is the first released attribution/transcript/lifetime contract.
func taskfleetSpinoffVersion(v string) bool { return taskfleetVersionAtLeast(v, 15) }

func taskfleetVersionAtLeast(v string, minMinor int) bool {
	parts := strings.Split(strings.TrimPrefix(v, "v"), ".")
	if len(parts) != 3 {
		return false
	}
	major, e := strconv.Atoi(parts[0])
	if e != nil {
		return false
	}
	minor, e := strconv.Atoi(parts[1])
	if e != nil {
		return false
	}
	return major > 0 || major == 0 && minor >= minMinor
}

// Absence is stronger than no runnable binary: a broken symlink, missing
// execute permission or unreadable directory cannot prove an empty inventory.
func taskfleetAbsent(home string) bool {
	if selectedTaskfleet() != "" {
		return false
	}
	for _, dir := range filepath.SplitList(strings.TrimPrefix(agentPath(home), "PATH=")) {
		if _, err := os.Lstat(filepath.Join(dir, "taskfleet")); !os.IsNotExist(err) {
			return false
		}
	}
	return true
}

func taskfleetBinary(home string) string {
	if router := selectedTaskfleet(); router != "" {
		return router
	}
	for _, dir := range filepath.SplitList(strings.TrimPrefix(agentPath(home), "PATH=")) {
		path := filepath.Join(dir, "taskfleet")
		if st, err := os.Stat(path); err == nil && st.Mode().IsRegular() && st.Mode().Perm()&0111 != 0 {
			return path
		}
	}
	return ""
}

func listTaskfleetInventory(ctx context.Context, home string) (runs []nativeSpinoff, warnings, ok bool) {
	runs, warnings, ok = readTaskfleetRunList(ctx, home)
	if ok {
		applyRunOwners(home, runs)
	}
	return runs, warnings, ok
}

func listTaskfleetRuns(ctx context.Context, home string) ([]nativeSpinoff, bool) {
	runs, _, ok := listTaskfleetInventory(ctx, home)
	return runs, ok
}

// listParentRuns reads only the runs one conversation may own: those its Pi
// session created (Taskfleet's --creator-session filter, 0.20 and later) and
// those Habitat records it took over. warnings says Taskfleet could
// not read every record, which may or may not be this conversation's; missed
// says a run Habitat records as taken over by it, or the takeover record
// itself, could not be read.
func listParentRuns(ctx context.Context, home string, parent nativeSession) (runs []nativeSpinoff, warnings, missed, ok bool) {
	if !sessionIDPattern.MatchString(parent.id) {
		return nil, false, false, false
	}
	runs, warnings, ok = readTaskfleetRunList(ctx, home, "--creator-session", "pi:"+parent.id)
	if !ok {
		return nil, false, false, false
	}
	owners, err := readRunOwners(home)
	missed = err != nil
	listed := map[string]bool{}
	for _, r := range runs {
		listed[r.ID] = true
	}
	taken := []string{}
	for id, o := range owners.Runs {
		if o.Conversation == "pi:"+parent.id && !listed[id] && taskfleetIDPattern.MatchString(id) {
			taken = append(taken, id)
		}
	}
	sort.Strings(taken)
	for _, id := range taken {
		var detail struct {
			Schema int           `json:"schema_version"`
			Data   nativeSpinoff `json:"data"`
			Error  *struct {
				Code string `json:"code"`
			} `json:"error"`
		}
		ran, decoded := taskfleetReply(ctx, home, []string{"run", "show", id, "--output", "json"}, &detail)
		switch {
		case ran && decoded && detail.Schema == 1 && detail.Data.ID == id:
			runs = append(runs, detail.Data)
		case !ran && decoded && detail.Schema == 1 && detail.Error != nil && detail.Error.Code == "run_not_found":
			// A taken-over run Taskfleet no longer has is no run to miss.
		default:
			missed = true
		}
	}
	if err == nil {
		for i := range runs {
			if o, found := owners.Runs[runs[i].ID]; found {
				runs[i].adoptedBy = strings.TrimPrefix(o.Conversation, "pi:")
			}
		}
	}
	return runs, warnings, missed, true
}

// Workmux's default sibling container is itself an immediate src child. Do
// not advertise that unannotated container as a second ordinary workspace.
// Native run/node paths, not names such as "__worktrees", identify it.
func filterTaskfleetWorkspaces(home string, entries []Workspace, runs []nativeSpinoff) []Workspace {
	src := filepath.Join(home, "src")
	hidden := map[string]bool{}
	for _, r := range runs {
		if !observedTaskfleetKind(r.Kind) || r.AgentOwner == "caller" || !taskfleetIDPattern.MatchString(r.ID) {
			continue
		}
		for _, n := range r.Nodes {
			if !filepath.IsAbs(n.Worktree) {
				continue
			}
			path := filepath.Clean(n.Worktree)
			if filepath.Dir(path) == src {
				hidden[filepath.Base(path)] = false
			} else {
				container := filepath.Dir(path)
				if filepath.Dir(container) == src && container != filepath.Clean(r.SourceRepo) {
					if _, found := hidden[filepath.Base(container)]; !found {
						hidden[filepath.Base(container)] = true
					}
				}
			}
		}
	}
	result := make([]Workspace, 0, len(entries))
	for _, e := range entries {
		container, found := hidden[e.Name]
		if found && (!container || e.Kind == "directory" && e.Metadata == "absent") {
			continue
		}
		result = append(result, e)
	}
	return result
}

// groupAdoptableRuns indexes conversation indicators without narrowing the
// inventory used for worktree discovery. Ownership spans repositories; keep
// list order because the optional failure checks share a time budget.
func groupAdoptableRuns(runs []nativeSpinoff) map[string][]nativeSpinoff {
	byOwner := make(map[string][]nativeSpinoff)
	for _, r := range runs {
		if owner := r.ownerSession(); owner != "" && adoptableRun(r) {
			byOwner[owner] = append(byOwner[owner], r)
		}
	}
	return byOwner
}

// workingSpinoffs counts already attributed runs at work and those whose Pi
// waits at its prompt, even after a daemon restart. A chain is one piece of
// work and only its active worker counts.
func workingSpinoffs(home *os.File, uid int, owned []nativeSpinoff, now time.Time) (working, idle int) {
	considered := activeSpinoffs(owned)
	for _, r := range considered {
		state, _ := liveWorkerState(home, uid, r, now)
		// A worker asking its parent still has its work under way: the
		// conversation's agent owes it an answer, so it is not at rest.
		if state == "waiting_parent" && askingParent(r) {
			state = "working"
		}
		switch state {
		case "working":
			working++
		case "idle", "handed_over":
			idle++
		}
	}
	return working, idle
}

// workerFailedUnseen compares the worker's failure to the last conversation
// activity, then checks whether there is still retained work to act on.
func workerFailedUnseen(ctx context.Context, home string, uid int, owned []nativeSpinoff, parent nativeSession) bool {
	var activityAt time.Time
	var sampled, proved bool
	newerThanActivity := func(ended time.Time) bool {
		if !sampled {
			sampled = true
			activityAt, proved = readNativeActivity(ctx, parent, uid)
			if !proved {
				return false // an unreadable branch is not an empty branch
			}
			if activityAt.IsZero() {
				activityAt, _ = time.Parse(time.RFC3339Nano, parent.startedAt)
			}
		}
		return proved && ended.After(activityAt)
	}
	var dir *os.File
	routed := selectedTaskfleet() != ""
	for _, r := range activeSpinoffs(owned) {
		if spinoffState(r) != "failed" {
			continue
		}
		if routed {
			detail, shown := showSpinoff(ctx, home, r.ID, parent)
			ended, err := time.Parse(time.RFC3339Nano, detail.Manifest.UpdatedAt)
			if shown && spinoffState(detail) == "failed" && err == nil && !failedWorkGone(detail) && newerThanActivity(ended) {
				return true
			}
			continue
		}
		if dir == nil {
			var err error
			if dir, err = os.Open(home); err != nil {
				return false
			}
			defer dir.Close()
		}
		b, _, ok := readHomeFile(int(dir.Fd()), filepath.Join(".taskfleet", "runs", r.ID, "manifest.json"), uid, 1<<20, false, false)
		var manifest struct {
			Status    string `json:"status"`
			UpdatedAt string `json:"updated_at"`
		}
		if !ok || json.Unmarshal(b, &manifest) != nil || manifest.Status != "failed" {
			continue
		}
		if ended, err := time.Parse(time.RFC3339Nano, manifest.UpdatedAt); err == nil && newerThanActivity(ended) {
			if detail, shown := showSpinoff(ctx, home, r.ID, parent); shown && failedWorkGone(detail) {
				continue
			}
			return true
		}
	}
	return false
}

func observedTaskfleetKind(kind string) bool {
	switch kind {
	case "spinoff", "research", "technical-decision", "fan-out":
		return true
	}
	return false
}
