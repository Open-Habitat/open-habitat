//go:build linux

package daemon

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

const SnapshotPath = "/api/v1/snapshot"

// Closed v1 schemas in already-open pages also opt into the older wire additions.
const workspaceBirthHeader = "X-Open-Habitat-Workspace-Birth"
const MaxSnapshotBytes = 16 << 20

func uuid() (string, bool) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", false
	}
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	s := hex.EncodeToString(b[:])
	return s[:8] + "-" + s[8:12] + "-" + s[12:16] + "-" + s[16:20] + "-" + s[20:], true
}
func opaque(prefix, input string) string {
	h := sha256.Sum256([]byte(input))
	return prefix + base64.RawURLEncoding.EncodeToString(h[:18])
}
func snapshotError(w http.ResponseWriter, status int, code string) {
	message := "Request could not be completed"
	if code == multiplayerUnavailable {
		message = "The server has no multiplayer API key available."
	} else if code == "multiplayer_model_unavailable" {
		message = "The server no longer offers this multiplayer model."
	} else if subscription := subscriptionProblemMessage(code); subscription != "" {
		message = subscription
	} else if code == "quote_not_found" {
		message = "the quoted message ID was not found among the messages this conversation sent or received; nothing was sent and the key is unspent; a filtered result is the usual cause; run the command again without --quote with the same key and text"
	}
	writeSnapshotProblem(w, status, code, message, nil)
}

func writeSnapshotProblem(w http.ResponseWriter, status int, code, message string, details any) {
	reason := diagnostic.Refusal(w, code, nil)
	if reason == "" && diagnostic.ValidErrorCode(code) {
		reason = code
	}
	if reason != "" {
		w.Header().Set(diagnostic.ErrorCodeHeader, reason)
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	problem := map[string]any{"code": code, "message": message, "retryable": false, "correlation_id": "req_00000000"}
	if details != nil {
		problem["details"] = details
	}
	b, _ := json.Marshal(map[string]any{"schema_version": 1, "error": problem})
	w.Header().Set("Content-Length", strconv.Itoa(len(b)))
	w.WriteHeader(status)
	_, _ = w.Write(b)
}

func unknownGitHub(context.Context) nativegh.Observation {
	return nativegh.Observation{State: "unknown"}
}

// SnapshotHandler uses the same guarded socket and trusted configuration as the
// native handoff. discover is injectable only at construction, never per request.
func SnapshotHandler(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery) http.Handler {
	status := unknownGitHub
	if adapter, err := nativegh.New(cfg.Home, cfg.Subject, nil, nativegh.LinuxSecretService()); err == nil {
		status = adapter.ObservedConnection
	}
	return SnapshotHandlerWithStatus(cfg, trusted, discover, status)
}

// SnapshotHandlerWithStatus shares the daemon's native adapter with the handoff
// so a snapshot cannot observe credentials midway through a mutation.
func SnapshotHandlerWithStatus(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, status func(context.Context) nativegh.Observation) http.Handler {
	return snapshotHandlerWithStatus(cfg, trusted, discover, observeNativeSessions, cfg.Home, status)
}

// SnapshotHandlerWithNativeRoot is a disposable fixture seam for cross-package
// transport tests; the production constructor always reads the mapped home.
func SnapshotHandlerWithNativeRoot(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, root string) http.Handler {
	return snapshotHandlerWithStatus(cfg, trusted, discover, observeNativeSessions, root, unknownGitHub)
}

// SnapshotHandlerWithNativeRootAndForges is that seam with the fixture's
// code-host adapters, so workspace origins are matched as production does.
func SnapshotHandlerWithNativeRootAndForges(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, root string, forges Forges) http.Handler {
	return snapshotHandlerWithForges(cfg, trusted, discover, observeNativeSessions, root, unknownGitHub, nil, nil, forges)
}
func snapshotHandlerWithStatus(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, sessionsReader func(transport.Config) ([]nativeSession, bool, error), nativeHome string, nativeStatus func(context.Context) nativegh.Observation) http.Handler {
	return snapshotHandlerWithJournal(cfg, trusted, discover, sessionsReader, nativeHome, nativeStatus, nil)
}
func snapshotHandlerWithJournal(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, sessionsReader func(transport.Config) ([]nativeSession, bool, error), nativeHome string, nativeStatus func(context.Context) nativegh.Observation, journal *eventJournal) http.Handler {
	return snapshotHandlerWithController(cfg, trusted, discover, sessionsReader, nativeHome, nativeStatus, journal, nil)
}
func snapshotHandlerWithController(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, sessionsReader func(transport.Config) ([]nativeSession, bool, error), nativeHome string, nativeStatus func(context.Context) nativegh.Observation, journal *eventJournal, controller *ConversationController) http.Handler {
	return snapshotHandlerWithForges(cfg, trusted, discover, sessionsReader, nativeHome, nativeStatus, journal, controller, Forges{})
}

// snapshotHandlerWithForges also matches each workspace's origin to the
// person's connected Gitea and GitLab bases.
func snapshotHandlerWithForges(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, sessionsReader func(transport.Config) ([]nativeSession, bool, error), nativeHome string, nativeStatus func(context.Context) nativegh.Observation, journal *eventJournal, controller *ConversationController, forges Forges) http.Handler {
	instance, ok := uuid()
	if journal != nil {
		instance, ok = journal.instance, journal.instance != ""
	}
	fallbackReplies := newReplyLineFacts()
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !ok || trusted == nil || !trusted(r) || r.ProtoMajor != 1 || r.ProtoMinor != 1 || r.Method != http.MethodGet || r.RequestURI != SnapshotPath || r.URL.Path != SnapshotPath || r.URL.RawQuery != "" || r.Host != "unix" {
			snapshotError(w, http.StatusForbidden, "cross_user_denied")
			return
		}
		// Capture the watermark before native observation. Concurrent Pi events
		// during construction are replayed after this cursor, even if already
		// reflected in the image; consumers deduplicate by sequence.
		eventCursor, oldestCursor := "ev1:"+instance+":0", "ev1:"+instance+":0"
		var turnViews map[string]turnTail
		var beforeNative uint64
		var afterNative uint64
		if journal != nil {
			// Native discovery can race with changes outside the controller. Controller
			// state is captured only after native observation, with its cursor.
			beforeNative = journal.nativeGeneration()
		}
		var facts *snapshotFacts
		var gitScan uint64
		if controller != nil {
			facts = controller.facts
			if facts != nil {
				gitScan = facts.git.beginScan()
			}
		}
		replyLines := fallbackReplies
		if facts != nil && facts.sessions != nil && facts.sessions.replies != nil {
			replyLines = facts.sessions.replies
		}
		replyLineOptIn := r.Header.Get(replyLineHeader) == "1"
		questionBeforeTurnOptIn := r.Header.Get(questionBeforeTurnHeader) == "1"
		questionAnswerPendingOptIn := r.Header.Get(questionAnswerPendingHeader) == "1"
		wireAdditionsOptIn := wantsWireAdditions(r)
		birthOptIn := r.Header.Get(workspaceBirthHeader) == "1"
		workerAttentionOptIn := r.Header.Get(workerAttentionHeader) == "1"
		// Phase durations are measured side by side; they overlap, not add up.
		started := time.Now()
		observation := discover(cfg)
		if facts != nil {
			facts.git.reconcile(gitScan, observation)
		}
		diagnostic.Phase(r.Context(), "discovery", started)
		if observation.State == "error" {
			// Discovery.Error is not logged: even native diagnostics must use
			// fixed classifications, never file names or native output.
			diagnostic.New(os.Stderr, "daemon").Warn("snapshot_discovery", "outcome", "failed", "reason", "native_source_unavailable", "user", cfg.Username)
			snapshotError(w, http.StatusServiceUnavailable, "native_source_unavailable")
			return
		}
		if observation.State != "present" && observation.State != "empty" && observation.State != "missing" && observation.State != "partial" {
			diagnostic.New(os.Stderr, "daemon").Warn("snapshot_discovery", "outcome", "failed", "reason", "invalid_native_observation", "user", cfg.Username)
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		snapID, ok := uuid()
		if !ok {
			snapshotError(w, 503, "daemon_unavailable")
			return
		}
		at := time.Now().UTC().Format(time.RFC3339Nano)
		state := "confirmed"
		if observation.State == "missing" {
			state = "absent"
		}
		if observation.State == "partial" {
			state = "unknown"
		}
		fact := func(source, value string) map[string]string {
			return map[string]string{"source": source, "state": value, "observed_at": at}
		}
		// The parts below are independent native observations: run them side
		// by side rather than adding up their latencies.
		ghDone := make(chan nativegh.Observation, 1)
		go func() {
			started := time.Now()
			obs := nativeStatus(r.Context())
			diagnostic.Phase(r.Context(), "github", started)
			ghDone <- obs
		}()
		var waitingViews map[string]processViews
		waitingDone := make(chan struct{})
		go func() {
			defer close(waitingDone)
			if controller != nil {
				started := time.Now()
				waitingViews = controller.processWaitingViews(r.Context())
				diagnostic.Phase(r.Context(), "processes", started)
			}
		}()
		var sessions []nativeSession
		var historyErr error
		var historyComplete bool
		sessionsDone := make(chan struct{})
		go func() {
			defer close(sessionsDone)
			defer diagnostic.Phase(r.Context(), "sessions", time.Now())
			historyCfg := cfg
			historyCfg.Home = nativeHome
			if facts != nil {
				sessions, historyComplete, historyErr = facts.sessions.observe(historyCfg)
			} else {
				sessions, historyComplete, historyErr = sessionsReader(historyCfg)
			}
		}()
		started = time.Now()
		var taskRuns []nativeSpinoff
		taskRunsOK := false
		if facts != nil {
			taskRuns, taskRunsOK = facts.taskfleet.list(r.Context(), nativeHome)
		} else if taskfleetBinary(nativeHome) != "" {
			taskRuns, taskRunsOK = listTaskfleetRuns(r.Context(), nativeHome)
		}
		diagnostic.Phase(r.Context(), "taskfleet", started)
		// Worktree places (ADR 0025): every main checkout's registered
		// worktrees. Discovery already excludes their containers. A Taskfleet run's worktree
		// is observed as its spinoff, not listed as a place.
		started = time.Now()
		observation, placesOf, placeByPath, unlistedHistory := conversationPlaces(cfg, nativeHome, observation, taskRuns, taskRunsOK)
		placeViews := map[string]map[string]any{}
		diagnostic.Phase(r.Context(), "worktrees", started)
		workspaces := make([]any, 0, len(observation.Entries))
		dotWorkspaces := false
		gitEntries := make([]Workspace, 0, len(observation.Entries))
		// Bound remote inspection for the entire catalog, not per repository.
		// Uninspected entries remain unknown rather than becoming publishable.
		remoteCtx, stopRemote := context.WithTimeout(r.Context(), 2*time.Second)
		defer stopRemote()
		seen := map[string]bool{}
		// A controlled conversation keeps the workspace ID it started under; the
		// first rename gives the directory a durable ID, so match by directory.
		idByPath := map[string]string{}
		for _, entry := range observation.Entries {
			// Discovery may report an unreadable entry: it is not proof of a directory.
			if entry.Name == "" || len(entry.Name) > 255 {
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
			if entry.Error != "" {
				continue
			} // uncertain entry identity is not confirmed present
			id := workspaceID(cfg, entry)
			if !idPattern.MatchString(id) {
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
			if seen[id] {
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
			seen[id] = true
			idByPath[nativeHome+"/src/"+entry.Name] = id
			fs := "confirmed"
			if entry.Error != "" || entry.Kind == "unknown" {
				fs = "unknown"
			}
			annotation := "absent"
			if entry.Metadata == "valid" {
				annotation = "confirmed"
			}
			if entry.Metadata == "error" {
				annotation = "unavailable"
			}
			git := "absent"
			if entry.Kind == "unknown" {
				git = "unknown"
			}
			if strings.HasPrefix(entry.Kind, "git_") {
				git = "unknown" // .git is a bounded hint, not verified repository state
			}
			kind := entry.Kind
			if kind != "directory" && kind != "git_main_worktree" && kind != "git_linked_worktree" && kind != "unknown" {
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
			displayName := entry.DisplayName
			if displayName == "" {
				displayName = entry.Name
			}
			// Visibility is read after the journal cursor, below.
			visible := "visible"
			mutation := "allowed"
			if observation.State == "partial" && observation.Error != "" || entry.Metadata == "error" || entry.Kind == "unknown" {
				mutation = "blocked_unknown"
			}
			ws := map[string]any{"path": nativeHome + "/src/" + entry.Name, "workspace_id": id, "observation_token": workspaceToken(cfg, entry), "presence": "present", "name": entry.Name, "display_name": displayName, "kind": kind, "visibility": visible, "mutation_state": mutation, "facts": []any{fact("filesystem", fs), fact("annotation", annotation), fact("git", git)}, "capabilities": map[string]any{"agent_start": map[string]string{"state": "unknown", "reason_code": "adapter_not_verified"}, "workspace_delete": map[string]string{"state": "unsupported", "reason_code": "unsafe_cleanup_not_verified"}}}
			if birthOptIn && entry.Kind != "unknown" && !entry.createdAt.IsZero() {
				ws["directory_created_at"] = entry.createdAt.Format(time.RFC3339Nano)
			}
			if entry.Icon.Kind != "" {
				ws["icon"] = iconView(entry.Icon)
			}
			if entry.Icon.Auto {
				ws["icon_auto"] = true
			}
			if entry.Icon.LogoPath != "" {
				ws["icon_logo"] = map[string]any{"path": entry.Icon.LogoPath, "version": entry.Icon.LogoVersion}
			}
			if found := placesOf[id]; len(found) > 0 {
				list := make([]any, 0, len(found))
				for _, p := range found {
					view := map[string]any{"worktree_id": p.ID, "entry": p.Entry, "name": p.Name, "path": p.Path}
					if p.Branch != "" {
						view["branch"] = p.Branch
					}
					placeViews[p.ID] = view
					list = append(list, view)
				}
				ws["worktrees"] = list
			}
			workspaces = append(workspaces, ws)
			dotWorkspaces = dotWorkspaces || dotWorkspaceName(entry.Name)
			gitEntries = append(gitEntries, entry)
		}
		// Git status can walk a large tree; give home-only hints a separate,
		// bounded catalog budget. Workspaces are observed side by side, and a
		// workspace whose inputs have not changed is answered from gitWatch.
		summaryCtx, stopSummary := context.WithTimeout(r.Context(), 1500*time.Millisecond)
		defer stopSummary()
		started = time.Now()
		global := gitGlobalStamp(nativeHome)
		bases, glBases := giteaBases(forges.Gitea), gitlabBases(forges.GitLab)
		var gitWork sync.WaitGroup
		gitSlots := make(chan struct{}, 4)
		for i, entry := range gitEntries {
			if entry.Kind != "git_main_worktree" && entry.Kind != "git_linked_worktree" {
				continue
			}
			ws := workspaces[i].(map[string]any)
			gitWork.Add(1)
			go func() {
				defer gitWork.Done()
				gitSlots <- struct{}{}
				defer func() { <-gitSlots }()
				observe := func() (gitFacts, bool) {
					var f gitFacts
					if entry.Kind == "git_main_worktree" {
						f.remote, f.continuation, f.origin = workspaceRemote(remoteCtx, nativeHome, entry)
					}
					f.summary, f.summaryOK = workspaceGitSummary(summaryCtx, nativeHome, entry)
					// A budget that ran out made "unknown" a timeout, not a fact.
					return f, remoteCtx.Err() == nil && summaryCtx.Err() == nil
				}
				var f gitFacts
				if facts != nil {
					f = facts.git.facts(summaryCtx, gitScan, nativeHome, entry, global, observe)
				} else {
					f, _ = observe()
				}
				if entry.Kind == "git_main_worktree" {
					ws["git_remote"] = f.remote
					if match := giteaOriginMatch(f.origin, bases); match != nil {
						ws["gitea_origin"] = match
					} else if match := gitlabOriginMatch(f.origin, glBases); match != nil {
						ws["gitlab_origin"] = match
					}
					if f.continuation {
						ws["publish_continuation"] = true
					}
				}
				if f.summaryOK {
					ws["git_summary"] = f.summary
				}
			}()
		}
		gitWork.Wait()
		diagnostic.Phase(r.Context(), "git", started)
		// Associate only the native header's exact cwd with a freshly confirmed
		// immediate workspace. History is independent of process observation.
		agents := make([]any, 0)
		usedPlaces := map[string]worktreePlace{}
		if controller != nil {
			controller.fixtureSnapshotPause()
		}
		<-sessionsDone
		if historyErr == nil {
			runsByOwner := groupAdoptableRuns(taskRuns)
			var processes map[string]string
			if controller != nil {
				controller.censusOwnPIDs(func(own map[int]bool) { processes = snapshotPiWriters(sessions, cfg.UID, own) })
			} else {
				processes = snapshotPiWriters(sessions, cfg.UID, nil)
			}
			// A live worker's own session says whether it is at work.
			homeDir, _ := os.Open(nativeHome)
			if homeDir != nil {
				defer homeDir.Close()
			}
			now := time.Now()
			type failureCheck struct {
				agent   map[string]any
				session nativeSession
			}
			var failureChecks []failureCheck
			for _, session := range sessions {
				id, worktree := "", ""
				for _, entry := range observation.Entries {
					if entry.Error == "" && session.cwd == nativeHome+"/src/"+entry.Name {
						id = workspaceIDOf(cfg, entry)
						break
					}
				}
				if p, ok := placeByPath[session.cwd]; ok && id == "" && seen[p.WorkspaceID] {
					id, worktree = p.WorkspaceID, p.ID
					usedPlaces[p.ID] = p
				}
				if id != "" {
					// The place's own ID is what a conversation in it started
					// and resumes under.
					startedUnder := id
					if worktree != "" {
						startedUnder = worktree
					}
					var agent map[string]any
					if facts != nil {
						prompt, name := facts.sessions.title(session, cfg.UID)
						prompt, name = controller.titleWithLiveFallback(session, prompt, name)
						agent = sessionFactTitled(session, id, prompt, name)
					} else {
						agent = sessionFact(session, id, cfg.UID)
					}
					if worktree != "" {
						agent["worktree_id"] = worktree
					}
					if session.state == "readable" {
						owned := runsByOwner[session.id]
						working, idle := workingSpinoffs(homeDir, cfg.UID, owned, now)
						if working > 0 {
							agent["spinoffs_working"] = working
						}
						if idle > 0 {
							agent["spinoffs_idle"] = idle
						}
						if len(owned) > 0 {
							failureChecks = append(failureChecks, failureCheck{agent, session})
						}
						switch processes[session.path] {
						case "writer_present":
							agent["process"] = "terminal_observed_live"
						case "not_observed":
							agent["process"] = "not_observed"
						}
						origin, originErr := peekBrowserOrigin(nativeHome, session.id)
						if wireAdditionsOptIn && originErr == nil && origin.CreationKey != "" {
							agent["creation_key"] = origin.CreationKey
						}
						// A browser-started conversation resumes when the person
						// sends to it. This is an offer, not a reservation: the
						// start repeats the full ownership proof.
						if originErr == nil && origin.Cwd == session.cwd && (origin.Workspace == startedUnder || worktree != "" && formerWorkspaceOrigin(cfg, nativeHome, placeByPath[session.cwd], origin)) && agent["process"] != "terminal_observed_live" {
							agent["control"] = "transfer_possible"
							agent["capabilities"] = map[string]any{"agent_resume": map[string]string{"state": "supported", "reason_code": "browser_origin"}}
						}
					}
					agents = append(agents, agent)
				}
			}
			// The optional failure budget starts after ordinary snapshot reads.
			failureCtx, cancelFailure := context.WithTimeout(r.Context(), 350*time.Millisecond)
			for _, check := range failureChecks {
				if failureCtx.Err() != nil {
					break
				}
				if workerFailedUnseen(failureCtx, nativeHome, cfg.UID, runsByOwner[check.session.id], check.session) {
					check.agent["failure"] = "worker_failed"
				}
			}
			cancelFailure()
		}
		<-waitingDone
		waitReplies := map[string]string{}
		var waitResample []string
		if controller != nil {
			controller.mu.Lock()
			for _, active := range controller.sessions {
				id := "pi:" + active.id
				var agent map[string]any
				for _, raw := range agents {
					if raw.(map[string]any)["agent_id"] == id {
						agent = raw.(map[string]any)
						break
					}
				}
				discovered := agent != nil
				workspace, worktree := active.workspace, ""
				if current, ok := idByPath[active.cwd]; ok {
					workspace = current
				} else if p, ok := placeByPath[active.cwd]; ok {
					workspace, worktree = p.WorkspaceID, p.ID
				}
				if agent == nil && seen[workspace] {
					prompt, name := active.inMemoryTitleInputs()
					agent = sessionFactTitled(nativeSession{id: active.id, state: "missing"}, workspace, prompt, name)
					if worktree != "" {
						agent["worktree_id"] = worktree
						usedPlaces[worktree] = placeByPath[active.cwd]
					}
					agent["history"] = "missing"
					agents = append(agents, agent)
				}
				if agent != nil && wireAdditionsOptIn {
					if _, ok := agent["creation_key"]; !ok {
						if origin, err := peekBrowserOrigin(nativeHome, active.id); err == nil && origin.CreationKey != "" {
							agent["creation_key"] = origin.CreationKey
						}
					}
				}
				if agent != nil && (discovered || active.shownActive()) {
					// Publish a pre-history turn's live writer so observers can show work.
					// An empty draft has no turn state to confirm and must remain closable.
					select {
					case <-active.rpc.exited:
						// Keep the native census for a reaped child.
					default:
						agent["process"] = "daemon_managed_live"
					}
				}
			}
		}
		undelivered := map[string]bool{}
		if controller != nil {
			for _, raw := range agents {
				agent := raw.(map[string]any)
				id := strings.TrimPrefix(agent["agent_id"].(string), "pi:")
				// Only a conversation this daemon may start again rests; a
				// terminal-held or foreign history has no card.
				if caps, ok := agent["capabilities"].(map[string]any); ok && agent["process"] != "terminal_observed_live" {
					if resume, ok := caps["agent_resume"].(map[string]string); ok && resume["state"] == "supported" {
						if rest, awake, resting := controller.restOf(controller.sessions[id]); resting {
							view := restView(rest)
							view["awake"] = awake
							agent["rest"] = view
						}
					}
				}
				if workerAttentionOptIn && agent["history"] == "readable" && agent["process"] != "terminal_observed_live" {
					if notice := controller.workerAttentionViewLocked(id); notice != nil {
						agent["worker_attention"] = notice
					}
				}
				if active := controller.sessions[id]; active != nil {
					agent["run_active"] = active.shownActive()
					agent["pending_question"] = active.question
					if len(active.undeliveredView(nativeHome)) > 0 {
						undelivered["pi:"+id] = true
					}
					if !active.dead && agent["process"] == "daemon_managed_live" {
						agent["reply_wait"] = "none"
						if active.runActive {
							// The branch scan may already see this turn's reply, but
							// only a post-settlement image can classify its waits.
							agent["reply_wait"] = "pending"
						} else if active.questionID == "" {
							views, sampled := waitingViews[id]
							sampled = sampled && views.owner == active.rpc && views.turn == active.turnGeneration
							switch {
							case active.settled && active.settlement == nil:
								// Publication of the settled turn will request another snapshot.
								agent["reply_wait"] = "pending"
							case !sampled && active.settlement["native_key"] != "":
								agent["reply_wait"] = "pending"
								waitResample = append(waitResample, "pi:"+id)
							}
							if sampled && views.available {
								waitReplies[id] = active.settlement["native_key"]
								agent["waiting_on"] = views.waiting
								if len(views.nonWaking) > 0 {
									agent["non_waking_processes"] = views.nonWaking
								}
							}
						}
					}
				}
			}
		}
		if journal != nil {
			eventCursor, oldestCursor, afterNative, turnViews = journal.turnView()
			for _, raw := range agents {
				agent := raw.(map[string]any)
				if t, ok := turnViews[agent["agent_id"].(string)]; ok {
					agent["activity"] = t.activity
					tail := make([]json.RawMessage, 0, len(t.frames))
					tail = append(tail, t.frames...)
					agent["live_tail"] = tail
				}
			}
		}
		if controller != nil {
			controller.mu.Unlock()
		}
		// The person's own annotations (archive and workspace visibility,
		// turn marks, agent sections, wakes) are read only after the journal
		// cursor. Each write of them lands before it publishes its event, so
		// a cursor that has passed the event also sees the write. Read before
		// the cursor, a write landing during a slow read was claimed by the
		// cursor yet missing from the image, and the browser, trusting the
		// cursor, dropped its own confirmed change: an archived row came back
		// until the next read. A write after the cursor may show here early;
		// its own event follows.
		visibility, visibilityErr := settledRead(nativeHome, loadVisibility)
		if dotWorkspaces {
			// The browser still needs the workspace record to open a known
			// conversation. Dot directories with no such reference are not
			// part of the catalog, even if they have workspace annotations.
			referenced := make(map[string]bool)
			for _, raw := range agents {
				referenced[raw.(map[string]any)["workspace_id"].(string)] = true
			}
			if controller != nil && experimentChosen(nativeHome, acpFeature) {
				bindings, _ := readACPBindings(nativeHome)
				for _, binding := range bindings {
					referenced[binding.Workspace] = true
				}
				for _, place := range placeByPath {
					if referenced[place.ID] {
						referenced[place.WorkspaceID] = true
					}
				}
			}
			kept := workspaces[:0]
			for _, raw := range workspaces {
				ws := raw.(map[string]any)
				if !dotWorkspaceName(ws["name"].(string)) || referenced[ws["workspace_id"].(string)] {
					kept = append(kept, raw)
				}
			}
			workspaces = kept
		}
		for _, raw := range workspaces {
			ws := raw.(map[string]any)
			if visibilityErr != nil {
				ws["mutation_state"] = "blocked_unknown"
			} else if visibility.Workspaces[ws["workspace_id"].(string)].Hidden {
				ws["visibility"] = "hidden"
			}
		}
		// Unreadable marks are left out: the rows then stand as their
		// replies place them, and the person can mark again.
		marks, _ := settledRead(nativeHome, readTurnMarks)
		// Unreadable wakes are left out the same way; the agent's own
		// `wake list` says what the daemon can read.
		wakes, wakesErr := settledRead(nativeHome, readWakes)
		var withdrawals map[string][]withdrawnAgentMessage
		if r.Header.Get(messageWithdrawnHeader) == "1" {
			withdrawals = withdrawnAgentMessages(nativeHome)
		}
		var people map[string][]map[string]any
		if controller != nil {
			people = controller.railPeopleByAgent()
		}
		for _, raw := range agents {
			agent := raw.(map[string]any)
			id := agent["agent_id"].(string)
			agent["archive"] = archiveFact(visibility, visibilityErr, id)
			if list := withdrawals[id]; len(list) > 0 {
				agent["withdrawn_agent_messages"] = list
			}
			if attention, ok := agent["worker_attention"].(*workerAttention); ok {
				session := strings.TrimPrefix(id, "pi:")
				offer, err := readHandoffOffers(visibility, session)
				if agent["archive"] != "active" || handoffAnnotation(visibility, session).To != "" || err != nil ||
					attention.HandoffID != "" && (offer.Offer == nil || offer.Offer.Key != attention.HandoffID) {
					delete(agent, "worker_attention")
				}
			}
			if list := people[id]; len(list) > 0 && agent["archive"] == "active" {
				agent["people"] = list
			}
			if agent["archive"] == "active" && r.Header.Get(archiveAfterTurnHeader) == "1" {
				if reason := controller.afterTurnArchiveProblem(id, readAfterTurnArchive(visibility, id)); reason != "" {
					agent["archive_after_turn_problem"] = reason
				}
			}
			if agent["archive"] == "archived" {
				if at := archivedAt(visibility, id); at != "" {
					agent["archived_at"] = at
				}
			}
			if mark, ok := marks.Marks[id]; ok {
				agent["turn_mark"] = mark
			}
			if choice, ok := marks.Sections[id]; ok {
				agent["agent_section"] = choice
			}
			if wakesErr == nil && agent["archive"] == "active" {
				if pending := snapshotWakes(wakes, id); len(pending) > 0 {
					agent["wakes"] = pending
				}
			}
		}
		// A turn that ended in an error is read from the branch of a Pi that
		// runs now, where the person can still act on it, and a turn Pi never
		// finished from the branch of a resting one: its Pi stopped mid-turn,
		// for example when the daemon restarted for an upgrade. The branch
		// scan reads the whole file (again only after a change), so a closed
		// or archived conversation's is not read at all.
		readable := map[string]nativeSession{}
		for _, session := range sessions {
			if session.state == "readable" {
				readable["pi:"+session.id] = session
			}
		}
		// The branches read here also tell whether an AI provider refuses the
		// person's sign-in now.
		scans := []branchScan{}
		questionDetailBudget := 512 << 10
		for _, raw := range agents {
			agent := raw.(map[string]any)
			session, ok := readable[agent["agent_id"].(string)]
			live := agent["process"] == "terminal_observed_live" || agent["process"] == "daemon_managed_live"
			rest, _ := agent["rest"].(map[string]any)
			asleep := rest != nil && rest["awake"] != true && agent["archive"] == "active"
			var scan branchScan
			ok = ok && (live || asleep)
			if ok {
				if facts != nil {
					scan, ok = facts.sessions.branch(session.path, cfg.UID)
				} else {
					scan, ok = scanBranchFile(session.path, cfg.UID)
				}
			}
			if ok {
				// An assigned store's refusal must never put the personal
				// composer or sign-in flow into recovery.
				if !insidePath(session.path, filepath.Join(nativeHome, subscriptionHistoryRoot)) {
					scans = append(scans, scan)
				}
				if agent["archive"] == "active" {
					// An empty result from a complete scan closes the list. An
					// omitted projection cannot close it: Pi may be appending.
					agent["open_questions"] = []openQuestion{}
				}
				if len(scan.questions) > 0 && agent["archive"] == "active" {
					var pending map[string]string
					if controller != nil {
						pending = controller.questionAnswers(session.id)
					}
					questions := snapshotQuestions(scan.questions, true, &questionDetailBudget, pending)
					if questionAnswerPendingOptIn {
						markSnapshotQuestionsAnswerPending(questions, pending)
					}
					running, known := agent["run_active"].(bool)
					if !known {
						running = live
					}
					if questionBeforeTurnOptIn {
						markSnapshotQuestions(scan, questions, running)
					}
					var queued map[string][]questionExchange
					if controller != nil {
						queued = controller.questionClarifications(session.id)
					}
					projectQuestionThreads(questions, scan.questions, queued, running, &questionDetailBudget)
					if len(questions) > 0 {
						agent["open_questions"] = questions
					}
				}
			}
			if ok && scan.turnError {
				// The agent's section choice describes a reply; a turn that
				// ended in an error has none, and it is not hidden by a choice
				// once Pi stops and the failure is no longer read.
				delete(agent, "agent_section")
				if live {
					agent["failure"] = "turn_error"
				}
			}
			if undelivered[agent["agent_id"].(string)] && agent["archive"] == "active" {
				agent["failure"] = "undelivered"
			}
			// Also while typing has woken Pi and the person's message has not
			// reached it: the cut turn is still the last thing in history.
			if ok && rest != nil && agent["archive"] == "active" && scan.turnCut {
				agent["interrupted_turn"] = true
			}
			// The turn's answer, by which the browser knows a turn ended that
			// the person may not have seen, however it missed the turn's event.
			if ok && scan.reply != "" && scan.replyAt > 0 && agent["archive"] == "active" {
				reply := map[string]any{"id": scan.reply, "at": time.UnixMilli(scan.replyAt).UTC().Format(time.RFC3339Nano)}
				if replyLineOptIn {
					if line := replyLines.firstLine(session.path, cfg.UID, scan.reply); line != "" {
						reply["first_line"] = line
					}
				}
				agent["last_reply"] = reply
				if waiting, ok := agent["waiting_on"].([]waitingProcess); ok && waitReplies[session.id] == scan.reply && ownsLiveWakeWait(waiting, scan.turnAt, scan.replyAt) && agent["failure"] == nil && !scan.turnCut {
					agent["reply_wait"] = "live"
				}
			}
			if waiting, has := agent["waiting_on"].([]waitingProcess); has {
				markWaitsBeforeTurn(waiting, scan.turnAt)
				agent["waiting_on"] = displayWaiting(waiting)
			}
		}
		// A place with conversations gets its Git summary, for the top bar's
		// chip and the rail's merged mark, within its own bounded budget.
		if len(usedPlaces) > 0 {
			started := time.Now()
			placeCtx, stopPlaces := context.WithTimeout(r.Context(), 1500*time.Millisecond)
			var placeWork sync.WaitGroup
			var placeMu sync.Mutex
			placeSlots := make(chan struct{}, 4)
			for _, p := range usedPlaces {
				view := placeViews[p.ID]
				if view == nil {
					continue
				}
				placeWork.Add(1)
				go func() {
					defer placeWork.Done()
					placeSlots <- struct{}{}
					defer func() { <-placeSlots }()
					summary, moved, ok := placeGitSummary(placeCtx, nativeHome, p)
					placeMu.Lock()
					defer placeMu.Unlock()
					if ok {
						view["git_summary"] = summary
					}
					if moved != nil {
						view["branch_moved"] = *moved
					}
				}()
			}
			placeWork.Wait()
			stopPlaces()
			diagnostic.Phase(r.Context(), "worktree_git", started)
		}
		// Archive completeness concerns native history, not its membership in
		// today's workspace catalog. In particular, trashing a workspace leaves
		// Pi's readable histories in place; restoring it maps them back again.
		orphanArchive := false
		if visibilityErr == nil {
			nativeState := make(map[string]string, len(sessions))
			for _, session := range sessions {
				nativeState["pi:"+session.id] = session.state
			}
			for id := range visibility.Conversations {
				if archiveFact(visibility, nil, id) == "archived" && nativeState[id] != "readable" {
					orphanArchive = true
					break
				}
			}
		}
		// Only advertise birth time when the browser can also decide whether
		// these workspaces have a conversation. Keep the ordinary rows on
		// partial reads, but don't treat missing rows as proof of absence.
		if birthOptIn {
			complete := historyErr == nil && historyComplete && visibilityErr == nil && !orphanArchive
			if complete {
				for _, session := range sessions {
					if _, listed := placeByPath[session.cwd]; !listed {
						unlistedHistory.accountFor(nativeHome, idByPath, session.cwd)
					}
				}
			}
			for _, raw := range workspaces {
				ws := raw.(map[string]any)
				if !complete || unlistedHistory.uncertain[ws["workspace_id"].(string)] {
					delete(ws, "directory_created_at")
				}
			}
		}
		// Native observations are not journal-atomic. If an observable native
		// change arrived during discovery, leave an explicit resnapshot signal
		// *after* the controller cursor instead of silently consuming it.
		if journal != nil {
			if beforeNative != afterNative {
				journal.appendSnapshotRaceInvalidation(beforeNative)
			}
			for _, id := range waitResample {
				journal.appendEvent("snapshot.invalidated", id, map[string]string{"reason": "source_changed"})
			}
		}
		expected := opaque("wid_", cfg.QualifiedSubject())
		display := "GitHub user " + cfg.Subject
		if !subject.GitHub(cfg.Subject) {
			// A local person's id is never shown (ADR 0041), and the name
			// they chose to be shown by is the gateway's. The account name
			// is theirs too, and the daemon knows it.
			display = cfg.Username
		}
		gh := <-ghDone
		ghState := gh.State
		switch ghState {
		case "connected", "disconnected", "expired", "partial", "pending", "unreachable", "verifying":
		default:
			ghState = "unknown"
		}
		// The person's own login, for "Kirjautunut käyttäjänä …"; only a
		// login gh works with is named.
		nativeGitHub := map[string]any{"state": ghState}
		if (ghState == "connected" || ghState == "partial") && gh.Login != "" {
			nativeGitHub["login"] = gh.Login
		}
		// The token's scopes, for the GitHub card's workflow permission:
		// null when the check could not read them.
		if ghState == "connected" {
			if gh.Scopes != nil {
				nativeGitHub["scopes"] = gh.Scopes
			} else {
				nativeGitHub["scopes"] = nil
			}
		}
		// Why the state is unknown, so the page can say it.
		if ghState == "unknown" {
			switch gh.Reason {
			case nativegh.ReasonChecking, nativegh.ReasonTimeout, nativegh.ReasonGitHubError, nativegh.ReasonUnrecognized:
				nativeGitHub["reason"] = gh.Reason
			}
		}
		// The host's own retry of an outage: the page says it is trying,
		// and warns once the retry is over.
		if ghState == "unreachable" && gh.Attempt > 0 && !gh.Since.IsZero() && !gh.NextAt.IsZero() {
			nativeGitHub["retry"] = map[string]any{"attempt": min(gh.Attempt, 100000), "attempts": nativegh.RetryAttempts, "since": gh.Since.UTC().Format(time.RFC3339), "next_at": gh.NextAt.UTC().Format(time.RFC3339)}
		}
		githubOrgs := controller.githubOrgs()
		if orgs := githubOrgs.list(); len(orgs) > 0 {
			restricted := make([]map[string]string, 0, len(orgs))
			for _, o := range orgs {
				row := map[string]string{"owner": o.Owner, "restriction": o.Kind}
				if githubOrgs.canRenewCLI(r, cfg.Provider, "restricted_"+o.Kind, o.clientID) || cfg.Provider == subject.ProviderGitHub && o.Kind == "saml" && o.clientID != "" && o.clientID == r.Header.Get(githubSiteClientHeader) {
					row["reconnect_repository"] = o.Repo
				}
				restricted = append(restricted, row)
			}
			nativeGitHub["restricted_orgs"] = restricted
		}
		// Local workspace writes are available only with a confirmed source.
		// A missing source still gets a valid but unusable observation token.
		userToken := opaque("obs_", snapID+":user")
		writeState := "read_only"
		if observation.State == "present" || observation.State == "empty" || observation.State == "partial" && observation.Error == "" {
			nativeCfg := cfg
			nativeCfg.Home = nativeHome // synthetic snapshots must not observe the runner's real home
			if fd, s, err := workspaceSource(nativeCfg); err == nil {
				userToken = workspaceUserToken(nativeCfg, s)
				writeState = "enabled"
				unix.Close(fd)
			}
		}
		body := map[string]any{"schema_version": 1, "snapshot_id": snapID, "captured_at": at, "server_instance_id": instance, "event_cursor": eventCursor, "oldest_replay_cursor": oldestCursor, "user_observation_token": userToken, "write_state": writeState, "identity": map[string]string{"web_identity_id": expected, "display_name": display}, "sources": []any{fact("filesystem", state), fact("annotation", func() string {
			if visibilityErr != nil {
				return "unavailable"
			}
			return "confirmed"
		}()), fact("pi_history", func() string {
			if historyErr != nil {
				return "unavailable"
			}
			if orphanArchive {
				return "unknown"
			}
			return "confirmed"
		}()), fact("daemon_owner", "unknown")}, "workspaces": workspaces, "agents": agents, "operations": []any{}, "command_ledger": map[string]any{"epoch": instance, "max_entries": 10000, "max_age_seconds": 86400, "entries": []any{}}, "auth": map[string]any{"provider": cfg.Provider, "provider_account_id": cfg.Subject, "native_github": nativeGitHub, "ai_refused": aiRefusals(nativeHome, scans)}}
		if controller != nil {
			if controller.claudeEnd != nil && r.Header.Get(claudeEndHeader) == "1" {
				now := time.Now()
				end := controller.claudeEnd.observe(controller.life, false, false)
				if end.State != "" {
					var sessionFacts *sessionFileFacts
					if facts != nil {
						sessionFacts = facts.sessions
					}
					recent := recentClaudeUse(r.Context(), now, scans, sessions, nativeHome, cfg.UID, sessionFacts)
					body["auth"].(map[string]any)["claude_sign_in_end"] = claudeEndView{end, recent}
				}
			}
			if u := controller.upgradeView(); u != nil {
				body["upgrade"] = u
			}
		}
		if wireAdditionsOptIn && controller != nil {
			if subscriptions, err := readWorkspaceSubscriptionRecords(nativeHome); err == nil {
				if state := controller.subscriptionState(subscriptions, observation); state != nil {
					body["workspace_subscriptions"] = state
				}
				if len(subscriptions.SignIns) != 0 {
					for _, raw := range agents {
						controller.projectSubscription(subscriptions, raw.(map[string]any))
					}
				}
			}
		}
		b, err := json.Marshal(body)
		if err == nil && !wantsWireAdditions(r) {
			b = projectLegacyWire(b)
		}
		if err != nil || len(b) > MaxSnapshotBytes {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Add("Vary", replyLineHeader)
		w.Header().Add("Vary", archiveAfterTurnHeader)
		w.Header().Add("Vary", messageWithdrawnHeader)
		w.Header().Add("Vary", questionBeforeTurnHeader)
		w.Header().Add("Vary", questionAnswerPendingHeader)
		w.Header().Add("Vary", workerAttentionHeader)
		w.Header().Add("Vary", wireAdditionsHeader)
		w.Header().Add("Vary", workspaceBirthHeader)
		w.Header().Add("Vary", claudeEndHeader)
		w.Header().Set("Content-Length", strconv.Itoa(len(b)))
		w.WriteHeader(200)
		_, _ = w.Write(b)
	})
}

// settledRead reads one of the person's state files, again when a write
// replaced it during the read: the reader refuses a file whose name moved to
// a new inode mid-read, and a snapshot taken while rows are archived one
// after another would otherwise show every conversation's archive unknown.
func settledRead[T any](home string, read func(string) (T, error)) (T, error) {
	v, err := read(home)
	for try := 0; err != nil && try < 2; try++ {
		v, err = read(home)
	}
	return v, err
}
