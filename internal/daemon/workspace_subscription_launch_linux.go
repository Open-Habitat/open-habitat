//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const subscriptionHistoryRoot = ".pi/agent/habitat-subscription-sessions"

const subscriptionUnsupported = "subscription_feature_unavailable"

func subscriptionProblem(w http.ResponseWriter, code string) {
	snapshotError(w, http.StatusConflict, code)
}

func subscriptionProblemMessage(code string) string {
	return map[string]string{
		subscriptionUnsupported:                "This action is not available in a workspace with a separate sign-in.",
		subscriptionExperimentOff:              "This workspace still uses a separate sign-in. Turn on Workspace subscriptions under Experimental features to send messages.",
		subscriptionWithheld:                   "This release does not offer workspace subscriptions. Move the workspace to your personal sign-in in Settings › AI › Subscriptions before starting a new conversation.",
		"subscription_checkout_changed":        "The workspace sign-in or checkout changed. Reload before sending.",
		"subscription_choice_required":         "Choose a sign-in for this workspace before starting AI work.",
		"subscription_history_read_only":       "This conversation belongs to a previous sign-in. Start a new conversation.",
		"subscription_transfer_unavailable":    "These conversations use different sign-ins. Habitat cannot transfer the text.",
		"subscription_reconnect_required":      "Check this workspace’s sign-in in Settings before retrying.",
		"subscription_enforcement_unavailable": "Habitat could not verify the workspace sign-in. Nothing was sent.",
		"subscription_workspace_busy":          "Stop conversations and other work in this workspace before changing its sign-in.",
		"subscription_identity_duplicate":      "This ChatGPT account is already in use.",
		"subscription_identity_mismatch":       "You signed in to a different ChatGPT account. The old sign-in was kept.",
		"subscription_identity_unverified":     "Pi did not confirm which ChatGPT account was added. Nothing changed.",
	}[code]
}

type workspaceSubscriptionRoute struct {
	choice workspaceSignInAssignment
	signIn workspaceSignIn
}

// subscriptionRoute uses the same pinned checkout as the child. Even when
// enrollment is paused, an already assigned checkout never becomes personal.
func (c *ConversationController) subscriptionRoute(workspace string, ws *os.File) (workspaceSubscriptionRoute, string) {
	r, err := readWorkspaceSubscriptionRecords(c.home)
	if err != nil {
		return workspaceSubscriptionRoute{}, "subscription_enforcement_unavailable"
	}
	if len(r.SignIns) == 0 {
		return workspaceSubscriptionRoute{}, ""
	}
	checkout, err := c.subscriptionCheckout(workspace, ws)
	if err != nil {
		return workspaceSubscriptionRoute{}, "subscription_checkout_changed"
	}
	choice, reason := r.choice(checkout)
	if reason == "subscription_choice_required" && c.subscriptionPause() == subscriptionWithheld {
		// An unassigned checkout has nothing to recover. Keep the personal
		// route after verification; never clear an assigned or changed one.
		reason = ""
	}
	return workspaceSubscriptionRoute{choice, r.SignIns[choice.SubscriptionID]}, reason
}

func (c *ConversationController) subscriptionRouteForWorkspace(workspace string) (workspaceSubscriptionRoute, string) {
	r, err := readWorkspaceSubscriptionRecords(c.home)
	if err != nil {
		return workspaceSubscriptionRoute{}, "subscription_enforcement_unavailable"
	}
	if len(r.SignIns) == 0 {
		return workspaceSubscriptionRoute{}, ""
	}
	ws, _, err := c.pinWorkspace(workspace)
	if err != nil {
		return workspaceSubscriptionRoute{}, "subscription_checkout_changed"
	}
	defer ws.Close()
	return c.subscriptionRoute(workspace, ws)
}

// subscriptionConversation uses durable origin, not whichever browser tab
// or provider selection happens to be current. It does not take c.mu and can
// be called both before reading transfer material and at final admission.
func (c *ConversationController) subscriptionConversation(id string) (workspaceSubscriptionRoute, string) {
	r, err := readWorkspaceSubscriptionRecords(c.home)
	if err != nil {
		return workspaceSubscriptionRoute{}, "subscription_enforcement_unavailable"
	}
	if len(r.SignIns) == 0 {
		return workspaceSubscriptionRoute{}, ""
	}
	origin, err := peekBrowserOrigin(c.home, strings.TrimPrefix(id, "pi:"))
	if err != nil {
		return workspaceSubscriptionRoute{}, "subscription_history_read_only"
	}
	ws, cwd, err := c.pinWorkspace(origin.Workspace)
	if err != nil || cwd != origin.Cwd {
		if ws != nil {
			ws.Close()
		}
		return workspaceSubscriptionRoute{}, "subscription_history_read_only"
	}
	defer ws.Close()
	route, problem := c.subscriptionRoute(origin.Workspace, ws)
	if problem == "" {
		problem = route.historyProblem(origin)
	}
	return route, problem
}

func (c *ConversationController) subscriptionConversationFeature(id string) string {
	route, problem := c.subscriptionConversation(id)
	if route.assigned() && problem == "" {
		return subscriptionUnsupported
	}
	return problem
}

func (c *ConversationController) subscriptionWorkspaceFeature(workspace string) string {
	route, problem := c.subscriptionRouteForWorkspace(workspace)
	if route.assigned() && problem == "" {
		return subscriptionUnsupported
	}
	return problem
}

type workspaceSubscriptionRefusal string

func (e workspaceSubscriptionRefusal) Error() string { return string(e) }

// A non-conversation helper cannot outlive an assignment change. Reserve
// the existing personal route before it reads inputs or starts a process.
func (c *ConversationController) reserveSubscriptionHelper(workspace string) (func(), error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if problem := c.subscriptionWorkspaceFeature(workspace); problem != "" {
		return nil, workspaceSubscriptionRefusal(problem)
	}
	return c.reserveSubscriptionHelperLocked(workspace), nil
}

func (c *ConversationController) reserveSubscriptionHelperLocked(workspace string) func() {
	if c.subscriptionHelperWork == nil {
		c.subscriptionHelperWork = map[string]int{}
	}
	c.subscriptionHelperWork[workspace]++
	return func() {
		c.mu.Lock()
		defer c.mu.Unlock()
		if c.subscriptionHelperWork[workspace]--; c.subscriptionHelperWork[workspace] == 0 {
			delete(c.subscriptionHelperWork, workspace)
		}
	}
}

func (c *ConversationController) subscriptionTransfer(from, to string) string {
	f, fProblem := c.subscriptionConversation(from)
	t, tProblem := c.subscriptionConversation(to)
	return subscriptionTransferProblem(f.choice, t.choice, fProblem == "", tProblem == "")
}

func (s workspaceSubscriptionRoute) assigned() bool { return s.choice.SubscriptionID != "" }

func (s workspaceSubscriptionRoute) historyProblem(origin browserOrigin) string {
	if origin.AssignmentRevision != s.choice.Revision || origin.SubscriptionID != s.choice.SubscriptionID {
		return "subscription_history_read_only"
	}
	return ""
}

func (s workspaceSubscriptionRoute) revisionProblem(revision *uint64) string {
	if revision == nil && !s.assigned() || revision != nil && *revision == s.choice.Revision {
		return ""
	}
	return "subscription_checkout_changed"
}

// subscriptionAgent selects one native directory, never a fallback credential.
// A personal start never checks the other account's login. A duplicate in the
// personal store blocks only this route, including after a personal reconnect.
func (c *ConversationController) subscriptionAgent(ctx context.Context, route workspaceSubscriptionRoute) (string, string) {
	if !route.assigned() {
		return "", ""
	}
	if problem := c.subscriptionPause(); problem != "" {
		return "", problem
	}
	if c.siteRules.limits().Off("openai-codex", true) != "" {
		return "", "subscription_enforcement_unavailable"
	}
	dir, err := subscriptionAgentDir(c.home, route.signIn.Store, false)
	if err != nil {
		return "", "subscription_reconnect_required"
	}
	account, err := c.nativeSubscriptionAccount(ctx, dir)
	if err != nil || account != route.signIn.AccountID {
		return "", "subscription_reconnect_required"
	}
	personal, err := c.nativeSubscriptionAccount(ctx, "")
	if err != nil || personal == account {
		return "", "subscription_reconnect_required"
	}
	return dir, ""
}

// launchWorkspacePi is the sole controller entry to a workspace Pi child.
// Callers hold mu through publication of the child (and assignment changes
// hold the same lock). Origin binds history to the route before Pi can write.
func (c *ConversationController) launchWorkspacePi(ctx context.Context, prefix []string, cwd string, env []string, owner *piOwnership, ws *os.File, sessionFile, workspace string, policy multiplayerLaunch, fresh, chat bool, expected *uint64) (*piRPC, string, error) {
	route, problem := c.subscriptionRoute(workspace, ws)
	if problem != "" {
		return nil, problem, nil
	}
	if route.assigned() && (!chat || policy.model != "") {
		return nil, subscriptionUnsupported, nil
	}
	origin, err := owner.browserOrigin()
	if err != nil {
		return nil, "", err
	}
	if fresh {
		if problem := route.revisionProblem(expected); problem != "" {
			return nil, problem, nil
		}
		if route.choice.Revision != 0 {
			origin.AssignmentRevision, origin.SubscriptionID = route.choice.Revision, route.choice.SubscriptionID
			if err = owner.writeOrigin(origin); err != nil {
				return nil, "", err
			}
		}
	} else if problem := route.historyProblem(origin); problem != "" {
		return nil, problem, nil
	}
	siteText := c.siteTextForLaunch()
	if route.assigned() {
		dir, problem := c.subscriptionAgent(ctx, route)
		if problem != "" {
			return nil, problem, nil
		}
		historyDir := filepath.Join(c.home, subscriptionHistoryRoot, route.choice.SubscriptionID)
		if sessionFile != "" && filepath.Dir(sessionFile) != historyDir {
			return nil, "subscription_history_read_only", nil
		}
		if err := os.MkdirAll(historyDir, 0700); err != nil {
			return nil, "subscription_enforcement_unavailable", nil
		}
		settings, err := setupSubscriptionTools(c.home, dir)
		if err != nil {
			return nil, "subscription_enforcement_unavailable", nil
		}
		env = append(env, settings...)
		prefix, problem = subscriptionPiArgs(prefix, historyDir)
		if problem != "" {
			return nil, problem, nil
		}
	} else if sessionFile != "" && insidePath(sessionFile, filepath.Join(c.home, subscriptionHistoryRoot)) {
		return nil, "subscription_history_read_only", nil
	}
	p, err := launchPiRPCSessionWithHolder(c.runtime.Node, prefix, c.home, cwd, env, owner, ws, sessionFile, workspace, policy, siteText)
	return p, "", err
}

func setupSubscriptionTools(home, dir string) ([]string, error) {
	// Never link auth.json, models.json, settings.json, sessions, packages or
	// executable extensions. They can select another provider, run a helper,
	// or load the original history. Copy only known native settings here.
	settings := map[string]string{"defaultProvider": "openai-codex"}
	if choice := storedPiStartupChoice(home); choice != nil && choice.Provider == "openai-codex" {
		settings["defaultModel"], settings["defaultThinkingLevel"] = choice.Model, choice.Thinking
	}
	if config, err := os.Open(filepath.Join(home, ".pi", "agent", "settings.json")); err == nil {
		var personal struct {
			Transport string `json:"transport"`
		}
		if data, err := io.ReadAll(io.LimitReader(config, 65537)); err == nil && len(data) <= 65536 && json.Unmarshal(data, &personal) == nil {
			switch personal.Transport {
			case "sse", "websocket", "auto":
				settings["transport"] = personal.Transport
			}
		}
		_ = config.Close()
	}
	encoded, _ := json.Marshal(settings)
	if err := writeSubscriptionToolFile(filepath.Join(dir, "settings.json"), encoded, 0600); err != nil {
		return nil, err
	}
	// Prose instructions and skills are shared.
	for _, name := range []string{"AGENTS.md", "SYSTEM.md", "APPEND_SYSTEM.md", "skills", "prompts", "themes"} {
		origin := filepath.Join(home, ".pi", "agent", name)
		target := filepath.Join(dir, name)
		if _, err := os.Lstat(origin); err == nil {
			if err := os.Symlink(origin, target); err != nil && !os.IsExist(err) {
				return nil, err
			}
		}
	}
	for _, name := range []string{"claude", "codex"} {
		path := filepath.Join(dir, name)
		if err := os.Mkdir(path, 0700); err != nil && !os.IsExist(err) {
			return nil, err
		}
		if st, err := os.Lstat(path); err != nil || !st.IsDir() || st.Mode().Perm() != 0700 {
			return nil, errSubscriptionRecords
		}
	}
	// Standalone Codex can use an OS keyring. The bound shell selects the
	// empty, private file store instead, even on a desktop with a keyring.
	if err := writeSubscriptionToolFile(filepath.Join(dir, "codex", "config.toml"), []byte("cli_auth_credentials_store = \"file\"\n"), 0600); err != nil {
		return nil, err
	}
	bin := filepath.Join(dir, "bin")
	if err := os.Mkdir(bin, 0700); err != nil && !os.IsExist(err) {
		return nil, err
	}
	if st, err := os.Lstat(bin); err != nil || !st.IsDir() || st.Mode().Perm() != 0700 {
		return nil, errSubscriptionRecords
	}
	guard := filepath.Join(bin, "taskfleet")
	if err := writeSubscriptionToolFile(guard, []byte("#!/bin/sh\nprintf '%s\\n' 'Taskfleet is unavailable in this workspace with a separate sign-in.' >&2\nexit 1\n"), 0700); err != nil {
		return nil, err
	}
	path := bin + ":" + strings.TrimPrefix(agentPath(home), "PATH=")
	if tools := agentCoreToolsDir(agentRelease(), agentSelectedRuntime()); tools != "" {
		// Use the pinned wrapper before any user-installed Pi launcher.
		path = bin + ":" + tools + ":" + strings.TrimPrefix(agentPath(home), "PATH=")
	}
	return []string{"PI_CODING_AGENT_DIR=" + dir, "CLAUDE_CONFIG_DIR=" + filepath.Join(dir, "claude"), "CODEX_HOME=" + filepath.Join(dir, "codex"), "OH_WORKSPACE_SUBSCRIPTION=1", "PATH=" + path}, nil
}

func writeSubscriptionToolFile(path string, data []byte, mode os.FileMode) error {
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, mode)
	if os.IsExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	_, err = f.Write(data)
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		_ = os.Remove(path)
	}
	return err
}

func subscriptionPiArgs(prefix []string, sessionDir string) ([]string, string) {
	args := append([]string(nil), prefix[0], "--no-extensions", "--session-dir", sessionDir)
	for i := 1; i < len(prefix); i++ {
		flag := prefix[i]
		if i+1 == len(prefix) {
			return nil, "subscription_enforcement_unavailable"
		}
		value := prefix[i+1]
		i++
		switch flag {
		case "--extension":
			switch filepath.Base(value) {
			case "ai-rule-extension.mjs", "process-extension.mjs", "microsoft-permission.mjs", "tool-order-extension.mjs", "tool-outcome-extension.mjs", "rewind-extension.mjs":
				args = append(args, flag, value)
			}
			if strings.HasSuffix(value, "/@aliou/pi-processes/extensions/processes/index.ts") || strings.HasSuffix(value, "/page-reader/extension.mjs") {
				args = append(args, flag, value)
			}
		case "--provider":
			if value != "openai-codex" {
				return nil, subscriptionUnsupported
			}
			args = append(args, flag, value)
		case "--model", "--thinking", "--skill":
			args = append(args, flag, value)
		}
	}
	return args, ""
}
