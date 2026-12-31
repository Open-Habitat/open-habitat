//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"golang.org/x/sys/unix"
)

const WorkspaceSubscriptionsPath = "/api/v1/account/workspace-subscriptions"
const workspaceSubscriptionsLogin = WorkspaceSubscriptionsPath + "/login"
const workspaceSubscriptionsExperiment = experimental.WorkspaceSubscriptionsID
const subscriptionExperimentOff = "subscription_experiment_off"
const subscriptionWithheld = "subscription_withheld"

var subscriptionAttemptID = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)

type workspaceSubscriptionAttempt struct {
	ID              string `json:"id"`
	Status          string `json:"status"`
	UserCode        string `json:"user_code,omitempty"`
	VerificationURI string `json:"verification_uri,omitempty"`
	SubscriptionID  string `json:"subscription_id,omitempty"`
	Reason          string `json:"reason,omitempty"`
	cancel          context.CancelFunc
}

// FixtureSetSubscriptionMode supplies an experiment mode before serving a
// disposable host. It cannot change the shipped catalog or a real daemon.
func (c *ConversationController) FixtureSetSubscriptionMode(mode func() string) {
	if c.fixture {
		c.fixtureSubscriptionMode = mode
	}
}

func (c *ConversationController) subscriptionEnrolment() bool {
	return c.subscriptionPause() == ""
}

func (c *ConversationController) subscriptionPause() string {
	if c.fixtureSubscriptionMode != nil && c.runtime != nil {
		switch c.fixtureSubscriptionMode() {
		case "on":
			return ""
		case "off":
			return subscriptionExperimentOff
		}
	}
	if experimental.Withheld(workspaceSubscriptionsExperiment) {
		return subscriptionWithheld
	}
	if c.runtime != nil {
		if experimentOn(c.home, workspaceSubscriptionsExperiment) {
			return ""
		}
		if experimentAllowed(c.home, workspaceSubscriptionsExperiment) {
			return subscriptionExperimentOff
		}
	}
	return "subscription_enforcement_unavailable"
}

// WorkspaceSubscriptions accepts only the owner's daemon relay. Operational
// decisions below never depend on enabling the UI or on browser-sent labels.
func (c *ConversationController) WorkspaceSubscriptions() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if !c.trusted(r) {
			snapshotError(w, 403, "permission_denied")
			return
		}
		if r.URL.Path != r.URL.EscapedPath() || r.URL.ForceQuery || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		pause := c.subscriptionPause()
		if pause != "" && (pause != subscriptionWithheld || r.URL.Path != WorkspaceSubscriptionsPath) {
			snapshotError(w, 404, "experimental_feature_unavailable")
			return
		}
		switch {
		case r.URL.Path == WorkspaceSubscriptionsPath && r.Method == http.MethodGet && r.ContentLength == 0:
			c.workspaceSubscriptionsState(w)
		case r.URL.Path == WorkspaceSubscriptionsPath && r.Method == http.MethodPut:
			c.changeWorkspaceSubscription(w, r)
		case r.URL.Path == workspaceSubscriptionsLogin && r.Method == http.MethodPost:
			c.beginWorkspaceSubscription(w, r)
		case strings.HasPrefix(r.URL.Path, workspaceSubscriptionsLogin+"/") && r.ContentLength == 0 && (r.Method == http.MethodGet || r.Method == http.MethodDelete):
			c.workspaceSubscriptionAttempt(w, r)
		default:
			snapshotError(w, 400, "invalid_request")
		}
	})
}

func (c *ConversationController) workspaceSubscriptionsState(w http.ResponseWriter) {
	records, err := readWorkspaceSubscriptionRecords(c.home)
	if err != nil {
		snapshotError(w, 503, "subscription_enforcement_unavailable")
		return
	}
	state := c.subscriptionState(records, c.discover(c.cfg))
	if state == nil {
		snapshotError(w, 404, "experimental_feature_unavailable")
		return
	}
	historyJSON(w, state)
}

func (c *ConversationController) subscriptionState(records workspaceSubscriptionRecords, observation Discovery) map[string]any {
	pause := c.subscriptionPause()
	recovery := pause == subscriptionWithheld
	if pause != "" && (!recovery || len(records.SignIns) == 0) {
		return nil
	}
	used := make(map[string]bool)
	workspaces := []map[string]any{}
	for _, workspace := range observation.Entries {
		if !subscriptionListed(workspace) {
			continue
		}
		id := workspaceIDOf(c.nativeCfg(), workspace)
		choice, saved := records.Choices[id]
		if recovery && choice.SubscriptionID == "" {
			continue
		}
		row := map[string]any{"workspace_id": id, "choice": "personal", "revision": choice.Revision}
		switch {
		case choice.SubscriptionID != "":
			used[choice.SubscriptionID] = true
			row["choice"], row["subscription_id"] = "assigned", choice.SubscriptionID
		case !saved && len(records.SignIns) != 0:
			row["choice"] = "choose"
		}
		workspaces = append(workspaces, row)
	}
	if recovery && len(workspaces) == 0 {
		return nil
	}
	signIns := []map[string]string{}
	for id, signIn := range records.SignIns {
		if recovery && !used[id] {
			continue
		}
		status := "ready"
		if _, err := subscriptionAgentDir(c.home, signIn.Store, false); err != nil {
			status = "reconnect_required"
		}
		signIns = append(signIns, map[string]string{"id": id, "label": signIn.Label, "status": status, "usage": "unknown"})
	}
	sort.Slice(signIns, func(i, j int) bool { return signIns[i]["id"] < signIns[j]["id"] })
	state := map[string]any{"schema_version": 1, "subscriptions": signIns, "workspaces": workspaces}
	if recovery {
		state["recovery_only"] = true
	}
	return state
}

func (c *ConversationController) projectSubscription(records workspaceSubscriptionRecords, agent map[string]any) {
	id, _ := agent["agent_id"].(string)
	workspace, _ := agent["workspace_id"].(string)
	choice := records.Choices[workspace]
	if choice.Revision == 0 {
		return
	}
	origin, err := peekBrowserOrigin(c.home, strings.TrimPrefix(id, "pi:"))
	if err != nil || origin.AssignmentRevision != choice.Revision || origin.SubscriptionID != choice.SubscriptionID {
		agent["subscription"] = map[string]any{"send_state": "read_only", "reason": "subscription_history_read_only"}
		return
	}
	if choice.SubscriptionID != "" {
		signIn := records.SignIns[choice.SubscriptionID]
		view := map[string]any{"label": signIn.Label, "assignment_revision": choice.Revision, "send_state": "ready"}
		if problem := c.subscriptionPause(); problem != "" {
			view["send_state"], view["reason"] = "blocked", problem
		} else if _, err := subscriptionAgentDir(c.home, signIn.Store, false); err != nil {
			view["send_state"], view["reason"] = "blocked", "subscription_reconnect_required"
		}
		agent["subscription"] = view
	}
}

func subscriptionListed(w Workspace) bool {
	return w.Error == "" && w.Metadata != "error" && (w.Kind == "directory" || w.Kind == "git_main_worktree") && !dotWorkspaceName(w.Name)
}

func (c *ConversationController) subscriptionCheckout(id string, ws *os.File) (subscriptionCheckout, error) {
	observation := c.discover(c.cfg)
	for _, w := range observation.Entries {
		if w.Kind == "directory" && w.Error == "" && w.Metadata != "error" && workspaceIDOf(c.nativeCfg(), w) == id {
			if !workspaceMatches(int(ws.Fd()), w) {
				return subscriptionCheckout{}, errSubscriptionCheckout
			}
			return subscriptionCheckout{WorkspaceID: id, Device: w.dev, Inode: w.ino, Plain: true, Root: workspaceInode{w.dev, w.ino}}, nil
		}
	}
	return resolveSubscriptionCheckout(c.nativeCfg(), observation, id, ws)
}

// At first enrolment only, remember which checkouts already use the original
// sign-in. A later clone with the same remote has no such record.
func (c *ConversationController) existingPersonalChoices() (map[string]workspaceSignInAssignment, error) {
	d := c.discover(c.cfg)
	choices := make(map[string]workspaceSignInAssignment)
	if d.State == "missing" || d.State == "empty" {
		return choices, nil
	}
	if d.State != "present" {
		return nil, errSubscriptionCheckout
	}
	cfg := c.nativeCfg()
	src, _, err := workspaceSource(cfg)
	if err != nil {
		return nil, err
	}
	defer unix.Close(src)
	for _, w := range d.Entries {
		if w.Error != "" || w.Metadata == "error" || (w.Kind != "directory" && w.Kind != "git_main_worktree") {
			continue
		}
		id := workspaceIDOf(cfg, w)
		if _, duplicate := choices[id]; duplicate {
			return nil, errSubscriptionCheckout
		}
		device, inode := w.dev, w.ino
		if w.Kind == "git_main_worktree" {
			fd, st, err := openWorkspace(src, w.Name)
			if err != nil {
				return nil, err
			}
			common, err := subscriptionCommonDirectory(cfg, src, w, fd, st, worktreePlace{})
			unix.Close(fd)
			if err != nil {
				return nil, err
			}
			device, inode = uint64(common.Dev), common.Ino
		}
		choices[id] = workspaceSignInAssignment{Device: device, Inode: inode, Plain: w.Kind == "directory"}
	}
	return choices, nil
}

func (c *ConversationController) changeWorkspaceSubscription(w http.ResponseWriter, r *http.Request) {
	var input struct {
		WorkspaceID  string          `json:"workspace_id"`
		Expected     *uint64         `json:"expected_revision"`
		Subscription json.RawMessage `json:"subscription_id"`
	}
	var target string
	if !decodeSubscriptionJSON(r, &input) || !idPattern.MatchString(input.WorkspaceID) || input.Expected == nil || *input.Expected > maximumAssignmentRevision || json.Unmarshal(input.Subscription, &target) != nil || (string(input.Subscription) != "null" && !subscriptionID.MatchString(target)) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	ws, cwd, err := c.workspaceFD(input.WorkspaceID)
	if err != nil {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	defer ws.Close()
	c.mu.Lock()
	defer c.mu.Unlock()
	records, err := readWorkspaceSubscriptionRecords(c.home)
	if pause := c.subscriptionPause(); pause != "" &&
		(pause != subscriptionWithheld || target != "" || records.Choices[input.WorkspaceID].SubscriptionID == "") {
		snapshotError(w, 404, "experimental_feature_unavailable")
		return
	}
	checkout, checkoutErr := c.subscriptionCheckout(input.WorkspaceID, ws)
	if err != nil || checkoutErr != nil || checkout.WorkspaceID != input.WorkspaceID || !c.admits(ws, cwd) || len(records.SignIns) == 0 {
		snapshotError(w, 409, "subscription_enforcement_unavailable")
		return
	}
	if target != "" && records.SignIns[target].Store == "" {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	previous, known := records.Choices[checkout.WorkspaceID]
	if records.assignedCheckoutElsewhere(checkout) || previous.Revision != *input.Expected || (known && !previous.matchesCheckout(checkout)) {
		snapshotError(w, 409, "subscription_checkout_changed")
		return
	}
	if !known || previous.SubscriptionID != target {
		revision := previous.Revision
		if previous.SubscriptionID != target {
			if revision == maximumAssignmentRevision || c.subscriptionWorkspaceBusy(checkout.WorkspaceID) {
				snapshotError(w, 409, "subscription_workspace_busy")
				return
			}
			revision++
		}
		records.Choices[checkout.WorkspaceID] = workspaceSignInAssignment{Revision: revision, SubscriptionID: target, Device: checkout.Device, Inode: checkout.Inode, Plain: checkout.Plain}
		if records.save(c.home) != nil {
			snapshotError(w, 503, "subscription_enforcement_unavailable")
			return
		}
		if c.journal != nil {
			c.journal.appendInvalidation("")
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

// Caller holds c.mu, also held by the conversation launch path. Idle but
// live processes must stop too: they have already opened a credential store.
func (c *ConversationController) subscriptionWorkspaceBusy(workspace string) bool {
	d := c.discover(c.cfg)
	places := map[string]bool{workspace: true}
	for _, w := range d.Entries {
		if w.Kind == "git_main_worktree" && workspaceIDOf(c.nativeCfg(), w) == workspace {
			linked, ok := readWorktreePlaces(c.home, w, workspace)
			if !ok {
				return true
			}
			for _, place := range linked {
				places[place.ID] = true
			}
		}
	}
	for id := range places {
		if c.subscriptionHelperWork[id] > 0 {
			return true
		}
	}
	for _, s := range c.acpSessions {
		if places[s.workspace] {
			select {
			case <-s.released:
			default:
				return true
			}
		}
	}
	for _, s := range c.sessions {
		if liveChild(s) && (places[s.workspace] || s.worktreeOf == workspace) {
			return true
		}
	}
	ctx, cancel := context.WithTimeout(c.life, 3*time.Second)
	defer cancel()
	var paths []string
	for id := range places {
		dir, base, ok := terminalWorkspace(c.nativeCfg(), id)
		if !ok {
			continue
		}
		paths = append(paths, dir)
		if h := c.subscriptionTerminals; h != nil {
			for _, socket := range []string{h.socket(false), h.socket(true)} {
				if alive(socket) {
					rows, err := h.shells(ctx, socket, base)
					if err != nil || len(rows) > 0 {
						return true
					}
				}
			}
		}
	}
	if taskfleetBinary(c.home) != "" && len(paths) > 0 {
		runs, ok := listTaskfleetRuns(ctx, c.home)
		if !ok {
			return true
		}
		for _, run := range runs {
			if run.Status != "pending" && run.Status != "running" && !run.Supervisor.Alive {
				continue
			}
			for _, path := range paths {
				if run.SourceRepo == path || insidePath(run.WorktreePath, path) {
					return true
				}
			}
		}
	}
	return false
}

func decodeSubscriptionJSON(r *http.Request, target any) bool {
	if r.ContentLength < 2 || r.ContentLength > 512 || len(r.Header.Values("Content-Type")) != 1 || r.Header.Get("Content-Type") != "application/json" {
		return false
	}
	b, err := io.ReadAll(io.LimitReader(r.Body, 513))
	if err != nil || int64(len(b)) != r.ContentLength || !jsoncheck.NoDuplicates(b) {
		return false
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	return dec.Decode(target) == nil && dec.Decode(new(any)) == io.EOF
}

func subscriptionAgentDir(home, store string, create bool) (string, error) {
	if !subscriptionID.MatchString(store) {
		return "", errSubscriptionRecords
	}
	parent, err := stateDir(home, create)
	if err != nil {
		return "", err
	}
	defer unix.Close(parent)
	name := "pi-" + store
	if create {
		if err := unix.Mkdirat(parent, name, 0700); err != nil {
			return "", err
		}
	}
	fd, err := dir(unix.Openat2, parent, name, true)
	if err != nil {
		return "", err
	}
	defer unix.Close(fd)
	st, err := stat(fd)
	if err != nil || st.Uid != uint32(os.Geteuid()) || st.Mode&0777 != 0700 {
		return "", errSubscriptionRecords
	}
	return filepath.Join(home, ".local", "state", "open-habitat", name), nil
}

func (c *ConversationController) nativeSubscriptionAccount(parent context.Context, agentDir string) (string, error) {
	ctx, cancel := context.WithTimeout(parent, 5*time.Second)
	defer cancel()
	device := c.piDevice()
	device.agentDir = agentDir
	result, err := device.run(ctx, "subscription-account", func(PiDeviceEvent) {})
	if err != nil || result.Type != "account" {
		return "", errSubscriptionRecords
	}
	return result.accountID, nil
}

func (c *ConversationController) beginWorkspaceSubscription(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Intent       string          `json:"intent"`
		Label        json.RawMessage `json:"label"`
		Subscription json.RawMessage `json:"subscription_id"`
	}
	if !decodeSubscriptionJSON(r, &input) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	var label, target string
	switch {
	case input.Intent == "add" && input.Subscription == nil && json.Unmarshal(input.Label, &label) == nil && validSubscriptionRecordText(label, 80):
	case input.Intent == "reconnect" && input.Label == nil && json.Unmarshal(input.Subscription, &target) == nil && subscriptionID.MatchString(target):
	default:
		snapshotError(w, 400, "invalid_request")
		return
	}
	id, ok := uuid()
	if !ok {
		snapshotError(w, 503, "subscription_enforcement_unavailable")
		return
	}
	store := "sub_" + strings.ReplaceAll(id, "-", "")
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || (c.subscriptionAttempt != nil && c.subscriptionAttempt.cancel != nil) {
		snapshotError(w, 409, "subscription_workspace_busy")
		return
	}
	records, err := readWorkspaceSubscriptionRecords(c.home)
	if err != nil || (target == "" && len(records.SignIns) >= 32) {
		snapshotError(w, 503, "subscription_enforcement_unavailable")
		return
	}
	if target != "" && records.SignIns[target].Store == "" {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if c.siteRules.limits().Off("openai-codex", true) != "" || c.subscriptionInUse(records, target) {
		snapshotError(w, 409, "subscription_workspace_busy")
		return
	}
	path, err := subscriptionAgentDir(c.home, store, true)
	if err != nil {
		snapshotError(w, 503, "subscription_enforcement_unavailable")
		return
	}
	ctx, cancel := context.WithTimeout(c.life, 5*time.Minute)
	a := &workspaceSubscriptionAttempt{ID: id, Status: "pending", cancel: cancel}
	c.subscriptionAttempt = a
	writeWorkspaceSubscriptionAttempt(w, a)
	go c.finishWorkspaceSubscription(ctx, cancel, a, label, target, store, path)
}

func writeWorkspaceSubscriptionAttempt(w http.ResponseWriter, a *workspaceSubscriptionAttempt) {
	historyJSON(w, struct {
		SchemaVersion int `json:"schema_version"`
		*workspaceSubscriptionAttempt
	}{1, a})
}

func (c *ConversationController) workspaceSubscriptionAttempt(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimPrefix(r.URL.Path, workspaceSubscriptionsLogin+"/")
	c.mu.Lock()
	defer c.mu.Unlock()
	a := c.subscriptionAttempt
	if !subscriptionAttemptID.MatchString(id) || a == nil || a.ID != id {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if r.Method == http.MethodDelete && a.cancel != nil {
		a.cancel()
		a.Status, a.UserCode, a.VerificationURI = "cancelled", "", ""
	}
	writeWorkspaceSubscriptionAttempt(w, a)
}

func (c *ConversationController) subscriptionInUse(records workspaceSubscriptionRecords, id string) bool {
	if id == "" {
		return false
	}
	for workspace, choice := range records.Choices {
		if choice.SubscriptionID == id && c.subscriptionWorkspaceBusy(workspace) {
			return true
		}
	}
	return false
}

func (c *ConversationController) finishWorkspaceSubscription(ctx context.Context, cancel context.CancelFunc, a *workspaceSubscriptionAttempt, label, target, store, path string) {
	defer cancel()
	device := c.piDevice()
	device.agentDir = path
	result, err := device.run(ctx, "subscription-login", func(event PiDeviceEvent) {
		c.mu.Lock()
		defer c.mu.Unlock()
		if ctx.Err() == nil && a.Status == "pending" {
			a.Status, a.UserCode, a.VerificationURI = "code", event.UserCode, event.VerificationURI
		}
	})
	var personal, persisted string
	if err == nil && result.accountID != "" {
		persisted, err = c.nativeSubscriptionAccount(ctx, path)
		if err == nil {
			personal, err = c.nativeSubscriptionAccount(ctx, "")
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	a.cancel = nil
	a.UserCode, a.VerificationURI = "", ""
	if a.Status == "cancelled" || errors.Is(ctx.Err(), context.Canceled) {
		a.Status = "cancelled"
	} else if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		a.Status = "expired"
	} else if err != nil || !c.subscriptionEnrolment() || c.siteRules.limits().Off("openai-codex", true) != "" {
		a.Status, a.Reason = "refused", "subscription_enforcement_unavailable"
	} else if persisted == "" || result.accountID != persisted {
		a.Status, a.Reason = "refused", "subscription_identity_unverified"
	} else {
		a.Reason = c.commitWorkspaceSubscription(label, target, store, persisted, personal)
		if a.Reason == "" {
			if target == "" {
				target = store
			}
			a.Status, a.SubscriptionID = "connected", target
			if c.journal != nil {
				c.journal.appendInvalidation("")
			}
			return
		}
		a.Status = "refused"
	}
	// Only discard a staged native login when the current record proves it
	// was never published. A late filesystem failure may have committed it.
	if records, err := readWorkspaceSubscriptionRecords(c.home); err == nil {
		for _, signIn := range records.SignIns {
			if signIn.Store == store {
				return
			}
		}
		_ = os.RemoveAll(path)
	}
}

func (c *ConversationController) commitWorkspaceSubscription(label, target, store, account, personal string) string {
	records, err := readWorkspaceSubscriptionRecords(c.home)
	if err != nil {
		return "subscription_enforcement_unavailable"
	}
	old := records.SignIns[target]
	if target != "" && old.AccountID != account {
		return "subscription_identity_mismatch"
	}
	if account == personal {
		return "subscription_identity_duplicate"
	}
	for id, existing := range records.SignIns {
		if id != target && existing.AccountID == account {
			return "subscription_identity_duplicate"
		}
	}
	if c.subscriptionInUse(records, target) {
		return "subscription_workspace_busy"
	}
	if target == "" {
		if len(records.SignIns) >= 32 {
			return "subscription_enforcement_unavailable"
		}
		if len(records.SignIns) == 0 {
			records.Choices, err = c.existingPersonalChoices()
			if err != nil {
				return "subscription_enforcement_unavailable"
			}
		}
		target = store
	} else {
		label = old.Label
	}
	records.SignIns[target] = workspaceSignIn{Label: label, AccountID: account, Store: store}
	if records.save(c.home) != nil {
		return "subscription_enforcement_unavailable"
	}
	if old.Store != "" {
		if dir, err := subscriptionAgentDir(c.home, old.Store, false); err == nil {
			_ = os.RemoveAll(dir)
		}
	}
	return ""
}
