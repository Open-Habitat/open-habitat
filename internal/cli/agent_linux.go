//go:build linux

package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/user"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/chromeruntime"
	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/slackread"
	"github.com/open-habitat/open-habitat/internal/udssecure"
	"golang.org/x/sys/unix"
)

var agentIDPattern = regexp.MustCompile(`^pi:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
var launchPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
var workspacePattern = regexp.MustCompile(`^ws_[A-Za-z0-9_-]{8,64}$`)

func personalSocket() (string, error) {
	uid := os.Geteuid()
	if uid <= 0 {
		return "", &cliError{code: "peer_not_authorized", message: "agent commands require the person's non-root Unix user", exit: 1}
	}
	u, err := user.LookupId(strconv.Itoa(uid))
	if err != nil || u.Username == "" || strings.ContainsAny(u.Username, "/\\\x00") || u.Username == "." || u.Username == ".." {
		return "", system("identity_unavailable", "effective Unix account unavailable")
	}
	return "/run/open-habitat/users/" + u.Username + "/agent.sock", nil
}
func agentCommand(args []string) (any, error) {
	if len(args) > 0 {
		switch args[0] {
		case "calendar":
			return agentCalendarCommand(args[1:])
		case "site-api":
			return agentSiteAPICommand(args[1:])
		case "slack-key":
			return agentSlackKeyCommand(args[1:])
		case "slack":
			return agentSlackRead(args[1:])
		case "mail":
			return agentMailCommand(args[1:])
		}
	}
	if len(args) > 0 && strings.Contains(" question integration-login pi-login claude-login google-login ", " "+args[0]+" ") {
		return agentLoginCommand(args)
	}
	if len(args) > 0 && strings.Contains(" history history-block receipt process attachment ", " "+args[0]+" ") {
		return agentResourceCommand(args)
	}
	if len(args) > 0 && (args[0] == "integration" || args[0] == "integration-account" || args[0] == "credential" || args[0] == "code-host" || args[0] == "speech-key" || args[0] == "recap-settings") {
		return agentIntegrationCommand(args)
	}
	if len(args) > 0 && (args[0] == "workspace" || args[0] == "worktree" || args[0] == "trash" || args[0] == "repository" || args[0] == "clone") && !(args[0] == "workspace" && len(args) > 1 && args[1] == "list") {
		return agentWorkspaceCommand(args)
	}

	if len(args) > 0 && (args[0] == "conversation" || args[0] == "message" || args[0] == "queue" || args[0] == "turn" || args[0] == "title" || args[0] == "recap" || args[0] == "archive" || args[0] == "continuation" || args[0] == "handoff") {
		// Preserve the original positional/current read surface.
		if !(len(args) == 3 && args[0] == "conversation" && args[1] == "show" && (args[2] == "--current" || agentIDPattern.MatchString(args[2]))) {
			return agentConversationCommand(args)
		}
	}

	if len(args) > 0 && args[0] == "experimental" {
		return agentExperimentalCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "model" {
		return agentModelCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "browser" {
		return agentBrowserCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "notice" {
		return agentNoticeCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "section" {
		return agentSectionCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "place" {
		return agentPlaceCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "wake" {
		return agentWakeCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "schedule" {
		return agentScheduleCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "schedule-run" {
		return agentScheduleRunCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "run" {
		return agentRunCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "view" {
		return agentViewCommand(args[1:])
	}
	if len(args) > 0 && args[0] == "file" {
		return agentFileCommand(args[1:])
	}
	output := ""
	if len(args) == 4 && args[0] == "workspace" && args[1] == "list" && args[2] == "--output" {
		output = args[3]
		if output == "" || strings.TrimSpace(output) != output || (output != "-" && !strings.HasSuffix(output, ".jsonl")) {
			return nil, usage(fmt.Sprintf("invalid --output %q; expected a new FILE.jsonl or -; omit --output to print the result to stdout", output))
		}
		args = args[:2]
	}
	path, err := agentRequestPath(args)
	if err != nil {
		return nil, err
	}
	data, err := exchangeAgent(path)
	if err != nil {
		return nil, err
	}
	if output != "" {
		return writeWorkspaceOutput(output, data)
	}
	return envelope(map[string]any{"cli_version": version, "cli_commit": func() any { v, _ := buildProvenance(); return v }(), "result": data}), nil
}
func agentRequestPath(args []string) (string, error) {
	if len(args) == 2 && args[0] == "environment" && args[1] == "show" {
		return daemon.AgentEnvironmentPath, nil
	}
	if len(args) == 2 && args[0] == "workspace" && args[1] == "list" {
		return daemon.AgentWorkspacesPath, nil
	}
	if len(args) == 2 && args[0] == "work" && args[1] == "show" {
		return daemon.AgentWorkPath, nil
	}
	if len(args) < 3 || args[0] != "conversation" || args[1] != "show" {
		return "", usage(fmt.Sprintf("invalid agent arguments %q; expected environment show, workspace list [--output FILE.jsonl], work show, or conversation show <pi:UUID>|--current", args))
	}
	q := url.Values{}
	if len(args) == 3 && args[2] == "--current" {
		id, workspace, generation := os.Getenv("OPEN_HABITAT_CONVERSATION_ID"), os.Getenv("OPEN_HABITAT_WORKSPACE_ID"), os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION")
		if !agentIDPattern.MatchString(id) || !workspacePattern.MatchString(workspace) || !launchPattern.MatchString(generation) {
			return "", &cliError{code: "current_context_unavailable", message: "--current requires a daemon-launched Pi context; use an explicit pi:UUID outside it", exit: 1}
		}
		q.Set("id", id)
		q.Set("workspace_id", workspace)
		q.Set("generation", generation)
		q.Set("current", "true")
	} else if len(args) == 3 && agentIDPattern.MatchString(args[2]) {
		q.Set("id", args[2])
	} else {
		return "", usage(fmt.Sprintf("invalid conversation target %q; expected exactly one pi:UUID or --current, not both", args[2:]))
	}
	return daemon.AgentConversationPath + "?" + q.Encode(), nil
}
func exchangeAgent(path string) (json.RawMessage, error) { return exchangeAgentBody("GET", path, nil) }
func exchangeAgentBody(method, path string, input []byte) (json.RawMessage, error) {
	return exchangeAgentPayload(method, path, input, false)
}

func exchangeAgentPayload(method, path string, input []byte, binary bool) (json.RawMessage, error) {
	socket, err := personalSocket()
	if err != nil {
		return nil, err
	}
	if udssecure.Agent(socket, os.Geteuid()) != nil {
		return nil, system("agent_socket_untrusted", "own-user agent socket is missing or unsafe; ask the operator to check socket installation")
	}
	timeout := agentRequestTimeout(path)
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	conn, err := (&net.Dialer{}).DialContext(ctx, "unix", socket)
	if err != nil {
		return nil, system("agent_unavailable", "own daemon could not be reached")
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(timeout))
	uc, ok := conn.(*net.UnixConn)
	if !ok {
		return nil, system("agent_socket_untrusted", "unexpected socket transport")
	}
	raw, err := uc.SyscallConn()
	if err != nil {
		return nil, system("agent_socket_untrusted", "socket peer unavailable")
	}
	trusted := false
	err = raw.Control(func(fd uintptr) {
		cred, e := unix.GetsockoptUcred(int(fd), unix.SOL_SOCKET, unix.SO_PEERCRED)
		trusted = e == nil && cred.Uid == 0 && cred.Pid == 1
	})
	if err != nil || !trusted || udssecure.Agent(socket, os.Geteuid()) != nil {
		return nil, system("agent_socket_untrusted", "socket was not created by the system service manager")
	}
	req, _ := http.NewRequestWithContext(ctx, method, "http://unix"+path, bytes.NewReader(input))
	req.Close = true
	if input != nil {
		req.Header.Set("Content-Type", "application/json")
		if path == daemon.AgentAttachmentsPath {
			req.Header.Set("Content-Type", "application/octet-stream")
		}
	}
	tr := &http.Transport{DialContext: func(context.Context, string, string) (net.Conn, error) { return conn, nil }, DisableKeepAlives: true, MaxResponseHeaderBytes: 8192}
	defer tr.CloseIdleConnections()
	res, err := tr.RoundTrip(req)
	if err != nil {
		return nil, system("agent_unavailable", "daemon response unavailable")
	}
	defer res.Body.Close()
	maxReply := int64(4 << 20)
	if binary {
		maxReply = 20 << 20
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, maxReply+1))
	if binary && res.StatusCode == 200 {
		if err != nil || int64(len(body)) > maxReply {
			return nil, system("invalid_agent_response", "attachment response unavailable or too large")
		}
		return body, nil
	}
	if err != nil || int64(len(body)) > maxReply || !json.Valid(body) {
		return nil, system("invalid_agent_response", "daemon response is invalid or too large")
	}
	return agentJSONReply(method, path, res.StatusCode, res.Header.Get("Retry-After"), body)
}

func agentJSONReply(method, path string, status int, retryAfter string, body []byte) (json.RawMessage, error) {
	var wire struct {
		Version int `json:"schema_version"`
		Error   struct {
			Code    string          `json:"code"`
			Message string          `json:"message"`
			Details json.RawMessage `json:"details"`
		} `json:"error"`
	}
	if json.Unmarshal(body, &wire) != nil || wire.Version != 1 {
		return nil, system("invalid_agent_response", "unsupported daemon schema")
	}
	if status != 200 {
		if path == slackread.AgentPath && status == 429 {
			seconds, _ := strconv.Atoi(retryAfter)
			details, _ := json.Marshal(map[string]int{"retry_after_seconds": max(0, seconds)})
			return nil, &cliError{code: "slack_rate_limited", message: "Slack limited reads; wait and tell the person, do not poll", details: details, exit: 1}
		}
		route, _, _ := strings.Cut(path, "?")
		if wire.Error.Code == "site_rules_unavailable" && wire.Error.Message != "" {
			return nil, system(wire.Error.Code, wire.Error.Message)
		}
		if wire.Error.Code == siterules.CapabilityOff && wire.Error.Message != "" ||
			scheduleAgentPath(route) && wire.Error.Code == daemon.ScheduleModelInteractiveOnly && wire.Error.Message != "" ||
			method == "POST" && route == daemon.AgentFileOffersPath && wire.Error.Message != "" && fileOfferRefusal(wire.Error.Code) {
			return nil, &cliError{code: wire.Error.Code, message: wire.Error.Message, details: wire.Error.Details, exit: 1}
		}
		if route == daemon.AgentHandoffPath && (wire.Error.Code == "handoff_stale" || wire.Error.Code == "handoff_already_offered") {
			var details struct {
				Reason string `json:"reason"`
				Title  string `json:"title"`
			}
			if json.Unmarshal(wire.Error.Details, &details) == nil {
				message := "the person does not currently see a handoff card"
				if details.Reason == "visible" {
					message = fmt.Sprintf("the person currently sees the handoff card %q", details.Title)
				}
				return nil, &cliError{code: wire.Error.Code, message: message + "; inspect with agent handoff show --current --json", details: wire.Error.Details, exit: 1}
			}
		}
		if method == "POST" && strings.HasPrefix(route, daemon.AgentConversationsPath+"/") && strings.HasSuffix(route, "/archive") && route != path && wire.Error.Message != "" {
			exit := 1
			if status >= 500 {
				exit = 2
			}
			return nil, &cliError{code: wire.Error.Code, message: wire.Error.Message, details: wire.Error.Details, exit: exit}
		}
		err := agentResponseError(method, path, status, wire.Error.Code, wire.Error.Details)
		if e, ok := err.(*cliError); ok {
			switch wire.Error.Code {
			case "conversation_archived", "process_stop_required", "worker_stop_required", "sharing_end_required", "worker_state_unknown", "process_state_unknown", "archive_process_stop_failed", "archive_worker_stop_failed", "archive_pi_stop_failed", "archive_commit_failed":
				e.details = wire.Error.Details
			}
		}
		return nil, err
	}
	return json.RawMessage(body), nil
}

func agentRequestTimeout(path string) time.Duration {
	path, _, _ = strings.Cut(path, "?")
	timeout := 8 * time.Second
	if strings.HasPrefix(path, daemon.AgentAttachmentsPath) || strings.HasPrefix(path, daemon.AgentHistoryPath) || strings.HasPrefix(path, daemon.AgentConversationsPath) || path == daemon.AgentViewsPath {
		timeout = 65 * time.Second // Explicit native control/model calls; never replay.
	}
	if strings.HasPrefix(path, daemon.AgentTitlePath+"?") {
		timeout = 22 * time.Second
	}
	if path == daemon.AgentFileOffersPath {
		timeout = daemon.MaxFileOfferDuration + 35*time.Second // The copy, then what became of a following share.
	}
	if path == daemon.AgentRunsPath {
		timeout = 20 * time.Second // Taskfleet listing plus the old conversations' wait cleanup, which has a shared bounded deadline.
	}
	if path == daemon.AgentCredentialsPath || strings.HasPrefix(path, daemon.AgentCredentialsPath+"/") {
		timeout = 16 * time.Second
	}
	if path == daemon.AgentIntegrationsPath || path == daemon.AgentIntegrationAccountsPath || path == daemon.AgentIntegrationLoginPath || path == daemon.AgentIntegrationApprovalPath || path == daemon.AgentGiteaPath || path == daemon.AgentGitLabPath {
		timeout = 55 * time.Second // Includes native login replacement cleanup (up to 15s).
	}
	if path == daemon.AgentRecapSettingsPath {
		timeout = 16 * time.Second // Pi's settings helper has a 10-second deadline.
	}
	if path == daemon.AgentSpeechKeyPath {
		timeout = 25 * time.Second // Soniox is asked in up to two regions, 10s each.
	}
	if path == slackread.AgentPath {
		timeout = 20 * time.Second
	}
	if path == integrations.AgentMailDraftPath {
		timeout = 38 * time.Second
	}
	if path == integrations.AgentMailInboxesPath || path == integrations.AgentMailFoldersPath {
		timeout = 20 * time.Second
	}
	if path == daemon.AgentPiLoginPath {
		timeout = 25 * time.Second // Pi terminal refresh (15s) plus optional Claude presence (5s).
	}
	if path == daemon.AgentBrowserStartPath || path == daemon.AgentBrowserPath {
		timeout = 55 * time.Second // Allows the local package check, and on start the daemon's launch deadline.
	}
	if path == daemon.AgentModelsPath {
		timeout = 16 * time.Second // Native catalog lookup has a 12-second deadline.
	}
	if path == daemon.AgentHandoffPath {
		timeout = 28 * time.Second // Explicit choice: native catalog and optional Claude status.
	}
	if path == daemon.AgentSchedulesPath || strings.HasPrefix(path, daemon.AgentSchedulesPath+"/") {
		timeout = 35 * time.Second // Create checks the workspace; list reads run outcomes.
	}
	if path == daemon.AgentScheduleRunsPath {
		timeout = 60 * time.Second // A run starts Pi in a new conversation.
	}
	if strings.HasPrefix(path, daemon.AgentRepositoriesPath) || strings.HasPrefix(path, daemon.AgentRepositoryPath) || strings.HasPrefix(path, daemon.AgentCheckoutPath) {
		timeout = 45 * time.Second
	}
	if path == daemon.AgentWorkspaceOperationsPath || path == daemon.AgentClonesPath {
		timeout = 4 * time.Minute
	}
	return timeout
}

func fileOfferRefusal(code string) bool {
	return code == "file_offer_too_large" || code == "file_offer_storage_full" || code == "site_rules_unavailable"
}

func scheduleAgentPath(path string) bool {
	return path == daemon.AgentSchedulesPath || strings.HasPrefix(path, daemon.AgentSchedulesPath+"/") || path == daemon.AgentScheduleRunsPath
}

func agentResponseError(method, path string, status int, code string, rawDetails ...json.RawMessage) error {
	if path == daemon.AgentIntegrationAccountsPath {
		var message string
		switch code {
		case "credentials_rejected":
			message = "the reading server rejected the login; nothing was saved"
		case "server_unreachable":
			message = "could not reach the reading server; nothing was saved"
		case "smtp_credentials_rejected":
			message = "the sending server (SMTP) rejected the login; nothing was saved"
		case "smtp_server_unreachable":
			message = "could not reach the sending server (SMTP); nothing was saved"
		}
		if message != "" {
			return &cliError{code: code, message: message, exit: 1}
		}
	}
	if path == integrations.AgentMailDraftPath {
		if err := draftReplyError(code); err != nil {
			return err
		}
	}
	if path == slackread.AgentPath {
		switch code {
		case "slack_missing_scope":
			return &cliError{code: code, message: "the connected Slack token lacks the read scope for this operation", exit: 1}
		case "invalid_request":
			return usage("invalid Slack read arguments")
		default:
			return system("slack_unavailable", "Slack read unavailable; check the workspace in Settings → Data for agents and that iron is running")
		}
	}
	path, _, _ = strings.Cut(path, "?")
	if path == daemon.AgentWakesPath || strings.HasPrefix(path, daemon.AgentWakesPath+"/") {
		if e := wakeError(code); e != nil {
			return e
		}
	}
	if scheduleAgentPath(path) {
		if e := scheduleError(code); e != nil {
			return e
		}
	}
	if path == daemon.AgentViewsPath && code == "views_unavailable" {
		return &cliError{code: code, message: "this Open Habitat has no view origin, so the person's browser would show no view card; nothing was published; tell the person the page cannot be shown here and offer the files instead with agent file offer (they preview and download them)", exit: 1}
	}
	if path == daemon.AgentCredentialsPath && code == daemon.ProviderConflictCode {
		return &cliError{code: code, message: "another credential already occupies this provider route or its regional plan; remove it in Settings › AI before connecting the new plan", exit: 1}
	}
	if (path == daemon.AgentCredentialsPath || strings.HasPrefix(path, daemon.AgentCredentialsPath+"/")) && code == daemon.KeyKeptByProxyCode {
		where := "Settings › AI"
		if origin := daemon.SiteOrigin(); origin != "" {
			where += " at " + origin + "/settings/ai"
		}
		action := "save"
		if method == "DELETE" {
			action = "remove"
		}
		return &cliError{code: code, message: "this installation keeps provider API keys behind its key proxy, so nothing was written; ask the person to " + action + " the key in " + where + "; do not ask them to paste it into the conversation", exit: 1}
	}
	if route, _, _ := strings.Cut(path, "?"); route == daemon.AgentHandoffPath {
		switch code {
		case "handoff_unavailable":
			return &cliError{code: code, message: "handoff is available only in the current personal conversation with Conversation handoff enabled; continue here", exit: 1}
		case "handoff_model_unavailable":
			return &cliError{code: code, message: "the requested handoff model or thinking level is not available; no offer was published; check agent model list --json and do not substitute a different model", exit: 1}
		case "handoff_model_catalog_unavailable":
			return system(code, "the available models could not be checked; no offer was published")
		case "handoff_busy":
			return &cliError{code: code, message: "a new message is waiting; no offer was published; let that turn run before offering again", exit: 1}
		case "current_context_stale":
			return &cliError{code: code, message: "the current launch or its work changed; do not offer the previous turn's handoff", exit: 1}
		case "handoff_stale", "handoff_already_offered":
			return &cliError{code: code, message: "inspect what the person currently sees with agent handoff show --current --json; do not make a probe offer", exit: 1}
		}
	}
	if path == daemon.AgentTitlePath && code == "title_unavailable" {
		return &cliError{code: code, message: "this launch cannot title the conversation (scheduled run, background recap, or a rename waiting to be written)", exit: 1}
	}
	if path == daemon.AgentTitlePath && status >= 500 {
		return system("agent_unavailable", "native title result is unavailable; to retry, use the same title and key in this launch")
	}
	if strings.HasPrefix(path, daemon.AgentConversationsPath) && (strings.HasSuffix(path, "/send") || strings.HasSuffix(path, "/steer") || strings.HasSuffix(path, "/follow_up")) {
		if e := messageRefusal(code, rawDetails...); e != nil {
			return e
		}
	}
	if strings.HasPrefix(path, daemon.AgentConversationsPath) {
		if e := conversationRefusal(code); e != nil {
			return e
		}
	}
	if path == daemon.AgentExperimentalPath && code == "experimental_feature_unavailable" {
		return &cliError{code: code, message: "this release does not offer this experiment; nothing was changed; use agent experimental list to see availability", exit: 1}
	}
	if (strings.HasPrefix(path, daemon.AgentHistoryPath) || path == daemon.AgentViewsPath || path == daemon.AgentViewRemovePath || path == daemon.AgentFileOffersPath || path == daemon.AgentFileOfferRemovePath || strings.HasPrefix(path, daemon.AgentAttachmentsPath) || path == daemon.AgentCredentialsPath || strings.HasPrefix(path, daemon.AgentCredentialsPath+"/") || path == daemon.AgentIntegrationsPath || path == daemon.AgentIntegrationAccountsPath || path == daemon.AgentIntegrationLoginPath || path == daemon.AgentIntegrationApprovalPath || path == daemon.AgentGiteaPath || path == daemon.AgentGitLabPath || path == daemon.AgentSpeechKeyPath || path == daemon.AgentRecapSettingsPath || path == daemon.AgentExperimentalPath || path == daemon.AgentPiLoginPath || path == daemon.AgentClaudeLoginPath || path == daemon.AgentGoogleLoginPath || strings.HasPrefix(path, daemon.AgentConversationsPath) || path == daemon.AgentWorkspaceOperationsPath || path == daemon.AgentClonesPath || strings.HasPrefix(path, daemon.AgentRepositoryPath) || strings.HasPrefix(path, daemon.AgentRepositoriesPath) || strings.HasPrefix(path, daemon.AgentCheckoutPath)) && status >= 400 && status < 500 && code != "" {
		return &cliError{code: code, message: "daemon refused personal operation; inspect input and native state; do not replay uncertain work", exit: 1}
	}
	if path == daemon.AgentBrowserPath || path == daemon.AgentBrowserStartPath || strings.SplitN(path, "?", 2)[0] == daemon.AgentBrowserRequestPath {
		switch code {
		case "browser_request_pending":
			return &cliError{code: code, message: "the first browser request is still open; let the person answer it or withdraw it from the conversation that asked before requesting again", exit: 1}
		case "window_unavailable":
			return &cliError{code: code, message: "the requested window no longer exists; read browser status for its current windows", exit: 1}
		case chromeruntime.Code:
			return &cliError{code: code, message: chromeruntime.Hint, exit: 1}
		case "browser_mode_changed":
			return &cliError{code: code, message: "the server browser rule changed; wait for the previous session to close before starting another", exit: 1}
		case "browser_nosave_unavailable":
			return system(code, "the server cannot start a disposable browser session without a running user service manager")
		case "site_rules_unavailable":
			return system(code, "the server browser rule could not be read; ask the administrator to check site rules")
		}
	}
	if path == daemon.AgentRunsPath && code == "run_owners_full" {
		return &cliError{code: code, message: "the person's record of taken-over runs is full of runs that still exist; nothing was changed; hand some runs back to the conversations that created them, or let them end, then run the command again", exit: 1}
	}
	if path == daemon.AgentRunsPath && code == "taskfleet_unavailable" {
		return &cliError{code: code, message: "Taskfleet is not installed for this account, so there is no run to take over; nothing was changed", exit: 1}
	}
	if path == daemon.AgentRunsPath && code == "handoff_in_progress" {
		return &cliError{code: code, message: "this conversation is handing off; inspect ownership in the successor once it opens; nothing was changed", exit: 1}
	}
	if path == daemon.AgentRunsPath && code == "conversation_archived" {
		return &cliError{code: code, message: "this conversation is archived; take over the run in an active conversation; nothing was changed", exit: 1}
	}
	if path == daemon.AgentShowPath {
		switch code {
		case "owner_turn_required":
			return &cliError{code: code, message: "only the current foreground tool in a turn begun by the person's own message can show a place; answer in words", exit: 1}
		case "show_already_offered":
			return &cliError{code: code, message: "this turn already recorded one Show button; answer in words", exit: 1}
		case "show_output_not_found":
			return &cliError{code: code, message: "that output was not offered in this conversation; use its own offer ID here or answer in words", exit: 1}
		case "show_outcome_unknown":
			return system(code, "the Show button may already be recorded; do not retry or claim it opened; answer in words")
		}
	}
	if path == daemon.AgentSectionPath && code == "conversation_not_running" {
		return &cliError{code: code, message: "the conversation's turn is not running; choose the section during your own turn, after writing the reply it describes", exit: 1}
	}
	switch code {
	case "host_maintenance":
		return system("host_maintenance", "host maintenance fence is closed or unavailable; no native operation was attempted")
	case "current_context_stale", "conversation_not_found", "invalid_arguments", "peer_not_authorized", "conversation_not_running", "idempotency_conflict", "invalid_request", "model_unavailable", "thinking_unsupported":
		return &cliError{code: code, message: "daemon rejected the request; inspect command input and current native state", exit: 1}
	}
	if method != "GET" {
		return system("agent_unavailable", "native operation failed or is uncertain; inspect native state before acting; do not replay automatically")
	}
	return system("agent_unavailable", "daemon could not read native state")
}
func writeWorkspaceOutput(path string, data json.RawMessage) (any, error) {
	var list struct {
		Workspaces []map[string]any `json:"workspaces"`
	}
	if json.Unmarshal(data, &list) != nil {
		return nil, system("invalid_agent_response", "workspace result could not be decoded")
	}
	out, err := writeRowsOutput(path, list.Workspaces)
	if err == nil && path != "-" {
		var wire map[string]json.RawMessage
		if json.Unmarshal(data, &wire) == nil {
			for _, key := range []string{"state", "user_observation_token", "annotation_state"} {
				if v, ok := wire[key]; ok {
					out.(map[string]any)["data"].(map[string]any)[key] = v
				}
			}
		}
	}
	return out, err
}
func encodeRows(w io.Writer, rows []map[string]any) error {
	encoder := json.NewEncoder(w)
	for _, row := range rows {
		row["schema_version"] = 1
		if encoder.Encode(row) != nil {
			return system("io_output", "result export failed")
		}
	}
	return nil
}

func writeRowsOutput(path string, rows []map[string]any) (any, error) {
	if path == "-" {
		return stdoutExport(func(w io.Writer) error { return encodeRows(w, rows) }), nil
	}
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if os.IsExist(err) {
		return nil, &cliError{code: "already_exists", message: "output file exists; choose a new path, use --output - for JSONL, or omit --output to print the result to stdout", exit: 1}
	}
	if err != nil {
		return nil, system("io_output", "output file could not be created")
	}
	complete := false
	defer func() {
		f.Close()
		if !complete {
			os.Remove(path)
		}
	}()
	if err := encodeRows(f, rows); err != nil {
		return nil, err
	}
	if f.Close() != nil {
		return nil, system("io_output", "result export could not be closed")
	}
	complete = true
	absolute, _ := filepath.Abs(path)
	return envelope(map[string]any{"path": absolute, "count": len(rows), "format": "jsonl", "cli_version": version}), nil
}
