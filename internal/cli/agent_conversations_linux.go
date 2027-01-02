//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

var worktreeCLIName = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,39}$`)
var archiveWorkerFlag = regexp.MustCompile(`^[0-9a-hjkmnp-tv-z]{26}:([0-9]{1,6})$`)

type conversationRequest struct {
	method, path, output string
	body                 []byte
}

func agentConversationCommand(args []string) (any, error) {
	req, err := parseConversationRequest(args)
	if err != nil {
		return nil, err
	}
	return runConversationRequest(req, exchangeAgentBody)
}

// FixtureHandoffOffer runs the production CLI command with the synthetic
// host's own-UID socket exchange instead of the installed systemd listener.
func FixtureHandoffOffer(args []string, exchange func(string, string, []byte) (json.RawMessage, error)) error {
	req, err := parseConversationRequest(append([]string{"handoff", "create"}, args...))
	if err != nil {
		return err
	}
	_, err = runConversationRequest(req, exchange)
	return err
}

func runConversationRequest(req conversationRequest, exchange func(string, string, []byte) (json.RawMessage, error)) (any, error) {
	data, err := exchange(req.method, req.path, req.body)
	if err != nil {
		return nil, err
	}
	if err := conversationOperationError(req.path, data); err != nil {
		return nil, err
	}
	if req.output != "" {
		var wire struct {
			Sessions []map[string]any `json:"sessions"`
		}
		if json.Unmarshal(data, &wire) != nil {
			return nil, system("invalid_agent_response", "invalid conversation list")
		}
		return writeRowsOutput(req.output, wire.Sessions)
	}
	result := envelope(map[string]any{"cli_version": version, "result": data})
	if req.method == "POST" && strings.HasPrefix(req.path, daemon.AgentHandoffPath+"?") {
		result["warnings"] = []string{"Only the person can start this conversation. Inspect with agent handoff show --current --json; retry a lost offer reply with the same key and content."}
	} else if strings.HasPrefix(req.path, daemon.AgentTitlePath+"?") {
		result["warnings"] = []string{"If the reply is lost, retry the same title with the same key in this launch. On title_given, leave the title alone."}
	} else if req.method == "POST" && (strings.HasSuffix(req.path, "/send") || strings.HasSuffix(req.path, "/steer") || strings.HasSuffix(req.path, "/follow_up")) {
		result["warnings"] = []string{"After a missing reply, run the same command with the same key and text: it answers with the message's outcome and never sends it twice; a new key sends a second message."}
	} else if req.method == "POST" && strings.HasSuffix(req.path, "/withdraw_message") {
		result["warnings"] = []string{"If the reply is lost, repeat the same withdrawal. A handed_off message cannot be withdrawn."}
	} else if req.method == "POST" && strings.Contains(req.path, "/archive?") {
		result["warnings"] = []string{"Finish the reply; a new turn, question or permission can keep the conversation open. Do not retry on a timer."}
	} else if req.method == "POST" {
		result["warnings"] = []string{"Do not automatically replay writes after a missing reply or 503; inspect conversation state. A missing receipt is not rejection."}
	}
	return result, nil
}

// The browser protocol encodes model-generation failures in a 200 reply.
// A CLI must not turn that explicit failure into a successful exit status.
func conversationOperationError(path string, data json.RawMessage) error {
	rename := strings.HasSuffix(path, "/name")
	if !rename && !strings.HasSuffix(path, "/recap") {
		return nil
	}
	var result struct {
		State  string `json:"state"`
		Reason string `json:"reason"`
	}
	if json.Unmarshal(data, &result) != nil {
		return system("invalid_agent_response", "invalid conversation result")
	}
	if result.State == "failed" {
		reason := ""
		// The daemon's fixed reason codes, never free text from the reply.
		if len(result.Reason) <= 40 && strings.Trim(result.Reason, "abcdefghijklmnopqrstuvwxyz_") == "" && result.Reason != "" {
			reason = " (reason: " + result.Reason + ")"
		}
		if rename {
			return system("native_operation_failed", "native title write failed"+reason+"; inspect the conversation before retrying")
		}
		return system("native_operation_failed", "native recap generation failed"+reason+"; inspect native state before requesting another model call")
	}
	return nil
}

// The per-command allowlist prevents ignored flags and implicit cross-conversation
// targets. Only operations with a separate native launch proof accept --current.
func parseConversationRequest(args []string) (conversationRequest, error) {
	req := conversationRequest{method: "POST"}
	if len(args) < 2 {
		return req, usage("expected an agent resource and verb; inspect agent --help")
	}
	key := args[0] + " " + args[1]
	allowed := ""
	action := ""
	switch key {
	case "conversation list":
		req.method = "GET"
		allowed = "--output"
	case "conversation create":
		allowed = "--workspace --title --provider --model --thinking --worktree --dry-run"
	case "conversation show":
		req.method = "GET"
		action = "status"
		allowed = "--conversation"
	case "conversation resume":
		action = "continue"
		allowed = "--conversation --dry-run"
	case "conversation stop":
		action = "stop"
		allowed = "--conversation --dry-run"
	case "conversation delete":
		action = "close"
		allowed = "--conversation --empty-only --dry-run"
	case "conversation update":
		action = "archive"
		allowed = "--conversation --workspace --title --archived --observation-token --previous-archive --stop-process --stop-worker --end-sharing --skip-workers --dry-run --current --after-turn"
	case "archive show":
		req.method = "GET"
		action = "archive"
		allowed = "--conversation"
	case "handoff create":
		allowed = "--current --title --preview --text-file --idempotency-key --provider --model --thinking"
	case "handoff show":
		req.method = "GET"
		allowed = "--current"
	case "continuation show":
		req.method = "GET"
		action = "eligibility"
		allowed = "--conversation"
	case "message create":
		action = "send"
		allowed = "--conversation --text-file --idempotency-key --delivery --quote --dry-run"
	case "message withdraw":
		action = "withdraw_message"
		allowed = "--conversation --message-id"
	case "queue show":
		req.method = "GET"
		action = "status"
		allowed = "--conversation"
	case "queue delete":
		action = "clear_queue"
		allowed = "--conversation --idempotency-key --held --dry-run"
	case "turn interrupt":
		action = "abort"
		allowed = "--conversation --idempotency-key --dry-run"
	case "title set":
		allowed = "--current --title --idempotency-key --dry-run"
	case "recap create":
		action = "recap"
		allowed = "--conversation --dry-run"
	case "recap show":
		req.method = "GET"
		action = "recap"
		allowed = "--conversation"
	default:
		return req, usage(fmt.Sprintf("unknown agent command %q; inspect agent --help", key))
	}
	values := map[string]string{}
	var stopProcesses, stopWorkers, endSharing []string
	for i := 2; i < len(args); i++ {
		flag := args[i]
		if !strings.Contains(" "+allowed+" ", " "+flag+" ") {
			return req, usage(fmt.Sprintf("unknown flag %q for %s", flag, key))
		}
		if flag != "--stop-process" && flag != "--stop-worker" && flag != "--end-sharing" {
			if _, ok := values[flag]; ok {
				return req, usage("duplicate " + flag)
			}
		}
		switch flag {
		case "--dry-run", "--empty-only", "--held", "--current", "--skip-workers", "--after-turn":
			values[flag] = "true"
			continue
		}
		i++
		if i == len(args) || (flag == "--archived" || flag == "--title" || flag == "--provider" || flag == "--model" || flag == "--thinking" || flag == "--stop-process" || flag == "--stop-worker" || flag == "--end-sharing") && strings.HasPrefix(args[i], "--") {
			return req, usage("missing value for " + flag)
		}
		if args[i] == "" || strings.TrimSpace(args[i]) != args[i] {
			return req, usage("empty or surrounding whitespace in " + flag)
		}
		if flag == "--stop-process" {
			stopProcesses = append(stopProcesses, args[i])
			continue
		}
		if flag == "--stop-worker" {
			stopWorkers = append(stopWorkers, args[i])
			continue
		}
		if flag == "--end-sharing" {
			endSharing = append(endSharing, args[i])
			continue
		}
		values[flag] = args[i]
	}
	if key == "conversation update" && (values["--current"] != "" || values["--after-turn"] != "") {
		if len(values) != 3 || values["--current"] == "" || values["--after-turn"] == "" || values["--archived"] != "true" || len(stopProcesses)+len(stopWorkers)+len(endSharing) != 0 {
			return req, usage("archiving after the reply requires --current --archived true --after-turn, without other update options")
		}
		if os.Getenv("TASKFLEET_RUN_ID") != "" {
			return req, usage("a Taskfleet worker cannot archive its conductor's conversation")
		}
		query, err := currentQuery()
		if err != nil {
			return req, err
		}
		req.path = daemon.AgentConversationsPath + "/" + strings.TrimPrefix(os.Getenv("OPEN_HABITAT_CONVERSATION_ID"), "pi:") + "/archive?" + query
		req.body = []byte(`{"archived":true}`)
		return req, nil
	}
	body := map[string]any{}
	if title, ok := values["--title"]; ok {
		if !daemon.ValidConversationTitle(title) {
			return req, usage("invalid --title; expected 1–160 UTF-8 bytes without control characters or surrounding whitespace")
		}
		body["name"] = title
		if key == "conversation update" {
			if values["--archived"] != "" || values["--previous-archive"] != "" || values["--observation-token"] != "" ||
				len(stopProcesses)+len(stopWorkers)+len(endSharing) > 0 || values["--skip-workers"] != "" {
				return req, usage("--title cannot be combined with archive options; run separate updates")
			}
			action = "name"
		}
	}
	req.path = daemon.AgentConversationsPath
	if key == "title set" {
		if values["--current"] == "" || values["--title"] == "" || !launchPattern.MatchString(values["--idempotency-key"]) {
			return req, usage("title set requires --current, --title and a UUID --idempotency-key")
		}
		// Taskfleet workers can inherit the conductor's launch tuple. It is
		// not their conversation to title.
		if os.Getenv("TASKFLEET_RUN_ID") != "" {
			return req, &cliError{code: "title_unavailable", message: "a Taskfleet worker must not title its conductor's conversation", exit: 1}
		}
		query, err := currentQuery()
		if err != nil {
			return req, err
		}
		req.path = daemon.AgentTitlePath + "?" + query
		body = map[string]any{"title": values["--title"], "idempotency_key": values["--idempotency-key"]}
	}
	if key == "handoff show" {
		if values["--current"] == "" {
			return req, usage("handoff show requires --current")
		}
		if os.Getenv("TASKFLEET_RUN_ID") != "" {
			return req, &cliError{code: "handoff_unavailable", message: "a Taskfleet worker cannot inspect its conductor's handoff", exit: 1}
		}
		query, err := currentQuery()
		if err != nil {
			return req, err
		}
		req.path = daemon.AgentHandoffPath + "?" + query
	}
	if key == "handoff create" {
		if values["--current"] == "" || values["--title"] == "" || values["--preview"] == "" || values["--text-file"] == "" || !launchPattern.MatchString(values["--idempotency-key"]) {
			return req, usage("handoff create requires --current, --title, --preview, --text-file FILE|- and a UUID --idempotency-key")
		}
		provider, model, thinking := values["--provider"], values["--model"], values["--thinking"]
		modelRequested := provider != "" || model != "" || thinking != ""
		if modelRequested && (provider == "" || model == "") {
			return req, usage("handoff model choice requires both --provider and --model; omit all three options to keep the current model")
		}
		if modelRequested && !daemon.ValidHandoffModelChoice(provider, model, thinking) {
			return req, usage(fmt.Sprintf("invalid handoff model choice: provider %q, model %q, thinking %q; use a native provider, catalog ID and optional thinking level from agent model list --json", provider, model, thinking))
		}
		if os.Getenv("TASKFLEET_RUN_ID") != "" {
			return req, &cliError{code: "handoff_unavailable", message: "a Taskfleet worker cannot offer a handoff for its conductor", exit: 1}
		}
		query, err := currentQuery()
		if err != nil {
			return req, err
		}
		reader := os.Stdin
		if file := values["--text-file"]; file != "-" {
			reader, err = os.Open(file)
			if err != nil {
				return req, system("io_input", "handoff prompt could not be opened")
			}
			defer reader.Close()
		}
		text, err := io.ReadAll(io.LimitReader(reader, daemon.MaxHandoffPrompt+1))
		if err != nil {
			return req, system("io_input", "handoff prompt could not be read")
		}
		if !daemon.ValidHandoffText(values["--preview"], string(text)) {
			return req, usage("expected a one-line UTF-8 preview (up to 360 bytes) and a nonempty UTF-8 prompt (up to 12000 bytes)")
		}
		req.path = daemon.AgentHandoffPath + "?" + query
		body = map[string]any{"title": values["--title"], "preview": values["--preview"], "prompt": string(text), "idempotency_key": values["--idempotency-key"]}
		if modelRequested {
			choice := map[string]string{"provider": provider, "model": model}
			if thinking != "" {
				choice["thinking"] = thinking
			}
			body["model_choice"] = choice
		}
	}
	if action != "" {
		id := values["--conversation"]
		if !agentIDPattern.MatchString(id) {
			return req, usage(fmt.Sprintf("invalid --conversation %q; required explicit own pi:UUID", id))
		}
		req.path += "/" + strings.TrimPrefix(id, "pi:") + "/" + action
	}
	if key == "conversation create" || key == "conversation update" {
		workspace := values["--workspace"]
		if !workspacePattern.MatchString(workspace) {
			return req, usage(fmt.Sprintf("invalid --workspace %q; expected ws_ ID from workspace list", workspace))
		}
		body["workspace_id"] = workspace
	}
	if key == "conversation create" {
		if values["--provider"] != "" && values["--model"] == "" {
			return req, usage("--provider requires --model; omit both to inherit native defaults")
		}
		for _, field := range []string{"provider", "model", "thinking"} {
			if v, ok := values["--"+field]; ok {
				body[field] = v
			}
		}
		if p, ok := values["--provider"]; ok && !conversationProvider(p) {
			return req, usage(fmt.Sprintf("invalid --provider %q; expected %s", p, strings.Join(providerregistry.IDs(), ", ")))
		}
		if model, ok := values["--model"]; ok && (!utf8.ValidString(model) || len(model) > 160 || strings.ContainsAny(model, "\x00\r\n")) {
			return req, usage(fmt.Sprintf("invalid --model %q; expected native catalog ID up to 160 UTF-8 bytes", model))
		}
		if thinking, ok := values["--thinking"]; ok {
			if values["--model"] == "" || !strings.Contains(" off minimal low medium high xhigh max ", " "+thinking+" ") {
				return req, usage("--thinking requires --model and a supported thinking level")
			}
		}
		if name, ok := values["--worktree"]; ok {
			if len(name) > 40 || !worktreeCLIName.MatchString(name) {
				return req, usage("invalid --worktree; expected 1–40 lowercase letters, digits or hyphens, starting alphanumeric")
			}
			body["new_worktree"] = map[string]string{"name": name}
		}
	}
	if key == "message create" || key == "queue delete" || key == "turn interrupt" {
		id := values["--idempotency-key"]
		if !launchPattern.MatchString(id) {
			return req, usage("--idempotency-key requires an explicit UUID; never use a new key to replay uncertain work")
		}
		body["command_id"] = id
	}
	if key == "message withdraw" {
		id := values["--message-id"]
		if !launchPattern.MatchString(id) {
			return req, usage("message withdraw requires the UUID --message-id from message create")
		}
		body["message_id"] = id
		if from := launchContext(); from != nil && os.Getenv("TASKFLEET_RUN_ID") == "" {
			body["from"] = from
		} else if os.Getenv("OPEN_HABITAT_CONVERSATION_ID") != "" || os.Getenv("OPEN_HABITAT_WORKSPACE_ID") != "" || os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION") != "" || os.Getenv("TASKFLEET_RUN_ID") != "" {
			return req, usage("only the sending conversation with live context, or the owner from a terminal outside a conversation, can withdraw a message")
		}
	}
	if key == "message create" {
		delivery := values["--delivery"]
		switch delivery {
		case "", "send":
		case "steer":
			req.path = strings.TrimSuffix(req.path, "send") + "steer"
		case "follow-up":
			req.path = strings.TrimSuffix(req.path, "send") + "follow_up"
		default:
			return req, usage(fmt.Sprintf("invalid --delivery %q; expected send, steer or follow-up", delivery))
		}
		file := values["--text-file"]
		if file == "" {
			return req, usage("--text-file FILE|- is required")
		}
		var reader io.Reader = os.Stdin
		if file != "-" {
			f, err := os.Open(file)
			if err != nil {
				return req, system("io_input", "message input could not be opened")
			}
			defer f.Close()
			reader = f
		}
		text, err := io.ReadAll(io.LimitReader(reader, 65537))
		if err != nil {
			return req, system("io_input", "message input could not be read")
		}
		if len(text) > 65536 || !utf8.Valid(text) || strings.TrimSpace(string(text)) == "" {
			return req, usage("message must be nonempty UTF-8, at most 65536 bytes")
		}
		body["message"] = string(text)
		if quote, ok := values["--quote"]; ok {
			if !launchPattern.MatchString(quote) {
				return req, usage(fmt.Sprintf("invalid --quote %q; expected the message_id of a message this conversation sent or received", quote))
			}
			body["quote"] = quote
		}
		// The daemon names the sender only from a live launch context; a
		// process outside one (a terminal, a script) is marked as an agent
		// outside the person's conversations.
		if from := launchContext(); from != nil {
			body["from"] = from
		}
	}
	if key == "queue delete" && values["--held"] != "" {
		req.path = strings.TrimSuffix(req.path, "clear_queue") + "cancel_held"
	}
	if key == "conversation delete" && values["--empty-only"] == "" {
		return req, usage("conversation delete requires --empty-only; native history is never deleted")
	}
	if action == "archive" && key == "conversation update" {
		archived := values["--archived"]
		if archived != "true" && archived != "false" {
			return req, usage(fmt.Sprintf("invalid --archived %q; expected true or false", archived))
		}
		previous := values["--previous-archive"]
		if previous != "active" && previous != "archived" {
			return req, usage(fmt.Sprintf("invalid --previous-archive %q; expected active or archived from archive show", previous))
		}
		token := values["--observation-token"]
		if len(token) < 8 || len(token) > 200 {
			return req, usage("--observation-token requires a fresh archive show token")
		}
		body["archived"] = archived == "true"
		body["previous_archive"] = previous
		body["observation_token"] = token
		if len(stopProcesses) > 0 || len(stopWorkers) > 0 || len(endSharing) > 0 || values["--skip-workers"] != "" {
			if archived != "true" {
				return req, usage("--stop-process, --stop-worker, --end-sharing and --skip-workers are only for archiving")
			}
		}
		if len(stopWorkers) > 0 && values["--skip-workers"] != "" {
			return req, usage("--stop-worker cannot be combined with --skip-workers")
		}
		if len(stopProcesses) > 0 {
			stops := make([]map[string]string, 0, len(stopProcesses))
			seen := map[string]bool{}
			for _, raw := range stopProcesses {
				id, tok, ok := strings.Cut(raw, ":")
				if !ok || !resourceProcess.MatchString(id) || tok == "" || len(tok) > 200 || seen[id] {
					return req, usage("--stop-process requires ordered proc_HEX:process_token from process list, once per instance")
				}
				seen[id] = true
				stops = append(stops, map[string]string{"id": id, "process_token": tok})
			}
			body["stop_processes"] = stops
		}
		if len(stopWorkers) > 0 {
			stops := make([]map[string]any, 0, len(stopWorkers))
			seen := map[string]bool{}
			for _, raw := range stopWorkers {
				m := archiveWorkerFlag.FindStringSubmatch(raw)
				if m == nil || seen[raw[:26]] {
					return req, usage("--stop-worker requires RUN_ID:ROUND from taskfleet run list, once per worker")
				}
				round, err := strconv.Atoi(m[1])
				if err != nil || round > 100000 {
					return req, usage("--stop-worker ROUND must be 0..100000")
				}
				seen[raw[:26]] = true
				stops = append(stops, map[string]any{"run_id": raw[:26], "round": round})
			}
			body["stop_workers"] = stops
		}
		if len(endSharing) > 0 {
			seen := map[string]bool{}
			for _, subj := range endSharing {
				if !subject.ValidQualified(subj) || seen[subj] {
					return req, usage("--end-sharing requires a qualified subject such as github:1001 from the archive refusal details, once per person")
				}
				seen[subj] = true
			}
			if len(seen) > 16 {
				return req, usage("--end-sharing accepts at most 16 people")
			}
			body["end_sharing"] = endSharing
		}
		if values["--skip-workers"] != "" {
			body["skip_workers"] = true
		}
	}
	if values["--dry-run"] != "" {
		return req, &cliError{code: "dry_run_unsupported", message: "conversation control is race-sensitive; inspect current state and safety observations, then apply explicitly", exit: 1}
	}
	if output, ok := values["--output"]; ok {
		if output != "-" && !strings.HasSuffix(output, ".jsonl") {
			return req, usage("--output requires a new FILE.jsonl or -; omit --output to print the result to stdout")
		}
		req.output = output
	}
	if len(body) > 0 {
		var encoded bytes.Buffer
		encoder := json.NewEncoder(&encoded)
		encoder.SetEscapeHTML(false)
		if encoder.Encode(body) != nil {
			return req, system("internal_encoding", "conversation input could not be encoded")
		}
		req.body = bytes.TrimSuffix(encoded.Bytes(), []byte("\n"))
		if key == "message create" && len(req.body) > 66000 {
			return req, usage("message exceeds the daemon's 66000-byte JSON-encoded limit; shorten the input file (escaped newlines and control characters also count)")
		}
	}
	return req, nil
}

// conversationRefusal words the daemon's definite conversation refusals so
// the person or agent knows the next step. Nothing was changed by any of them.
func conversationRefusal(code string) error {
	message := ""
	switch code {
	case "undelivered_messages":
		message = "not empty: the conversation holds a message that waits for Pi to start (conversation show lists it under held or held_others); nothing was deleted. Deliver it with conversation resume, or take it back with queue delete --held (the person's own text is returned, an agent's message is marked cancelled for its sender), then delete again"
	case "not_empty":
		message = "not empty: the conversation has had a turn or holds native history; nothing was deleted. Archive it instead (archive show, then conversation update --archived true)"
	case "conversation_busy":
		message = "the conversation's Pi is working or starting; nothing was changed. Read conversation show and try again once it is idle or stopped"
	case "no_native_history":
		message = "the conversation has no native history (its Pi never started or failed to start), so there is nothing to archive or continue; read conversation show (state, start_problem, held_others), then remove it with conversation delete --empty-only"
	case "process_stop_required", "worker_stop_required", "sharing_end_required":
		message = "the conversation has running processes, unfinished Taskfleet workers or a named helper working on a round, or shared participants or invitations, that need agreement; nothing was archived or stopped. The error details carry the exact workers (run_id, title, round and started_workers, the live workers below it that stop with it; a named helper's round is current or next as shown in details), processes (id and process_token) and participants (subject, display_name and whether joined or invited); repeat with --stop-process ID:TOKEN for each exact running process, --stop-worker RUN_ID:ROUND for each exact unfinished worker the person agrees to stop or each working helper round they agree to interrupt, and --end-sharing SUBJECT for each exact person whose access or invitation the person agrees to end; agreeing stops the worker together with the workers it started, an interrupted helper stays with its session and uncommitted changes, and restoring never brings back participants or invitations"
	case "archive_in_progress":
		message = "another archive of this conversation is already running; nothing was changed. Read archive show and try again when it settles"
	case "process_state_unknown":
		message = "the conversation's process state could not be read, so nothing was archived; try again shortly, or inspect agent process list --conversation pi:UUID"
	case "worker_state_unknown":
		message = "the conversation's Taskfleet worker state could not be read, so nothing was archived or stopped; the error details name any running processes (id and process_token) and people whose sharing ends (subject). Try again shortly, or repeat with --skip-workers together with --stop-process ID:TOKEN and --end-sharing SUBJECT for every one of those named, to archive without stopping any worker or interrupting any helper round"
	case "archive_process_stop_failed":
		message = "not every agreed process stopped; the conversation stays active and what stopped stays stopped. Inspect agent process list --conversation pi:UUID before trying again"
	case "archive_worker_stop_failed":
		message = "not every agreed worker stopped or helper round ended; the conversation stays active and what stopped stays stopped. Inspect taskfleet run list before trying again"
	case "archive_pi_stop_failed":
		message = "the agreed processes and workers stopped and helper rounds ended, but Pi's end could not be confirmed; the conversation stays active. Inspect conversation show before trying again"
	case "archive_commit_failed":
		message = "the agreed processes, workers, helper rounds and Pi stopped, but the archive could not be saved; the conversation stays active. Inspect conversation show before trying again"
	case "workspace_unavailable", "workspace_moved":
		message = "the conversation's workspace is gone, moved or busy being deleted, so Pi was not started; read workspace list, or remove a conversation without history with conversation delete --empty-only"
	default:
		return nil
	}
	return &cliError{code: code, message: message, exit: 1}
}

// messageRefusal words the definite refusals of message create: in each of
// them nothing was sent and the key is unspent, so the same command may be
// run again once what it names has changed.
func messageRefusal(code string, rawDetails ...json.RawMessage) error {
	message := ""
	switch code {
	case "message_not_admitted":
		message = "the conversation could not take the message now (its turn ended for a steer, a send while it works, Pi stopping or still busy starting); nothing was sent and the key is unspent: read conversation show, then run the command again with the same key and text, or with another --delivery"
	case "undelivered_messages":
		message = "the conversation holds earlier messages that are not delivered yet (its Pi is starting, could not start, or is compacting), and a message from an agent is never joined with them; nothing was sent and the key is unspent. If its Pi was stopped or had failed to start, this attempt tried to start it again; conversation show says whether it runs (state, start_problem, held, held_others). Once those messages have gone to Pi, run the command again with the same key and text; --delivery follow-up queues behind their turn"
	case "conversation_archived":
		message = "the conversation is archived, so it takes no messages; nothing was sent and the key is unspent. Restore it first if the person wants it used again (archive show, then conversation update --archived false), then run the command again with the same key and text"
		for _, raw := range rawDetails {
			var details struct {
				Successor *struct {
					AgentID string `json:"agent_id"`
					Title   string `json:"title"`
				} `json:"successor"`
			}
			if len(raw) == 0 || json.Unmarshal(raw, &details) != nil || details.Successor == nil ||
				!agentIDPattern.MatchString(details.Successor.AgentID) || strings.TrimSpace(details.Successor.Title) == "" {
				continue
			}
			s := details.Successor
			message = fmt.Sprintf("the conversation is archived after a handoff, so it takes no messages; nothing was sent and the key is unspent. The work went on in conversation %q (%s): send the message there with `open-habitat agent message create --conversation %s`, using the same key and text", s.Title, s.AgentID, s.AgentID)
			break
		}
	case "read_only_history":
		message = "the conversation has no Pi that Habitat may start (it was not started in Habitat, or its workspace is gone or moved), so nothing can be delivered to it; nothing was sent and the key is unspent. Read conversation list and workspace list; a retry will not help until that changes"
	case "quote_not_found":
		message = "the quoted message ID was not found among the messages this conversation sent or received, so nothing was sent and the key is unspent; a filtered or truncated result is the usual cause (print the result whole). Run the command again without --quote with the same key and text"
	default:
		return nil
	}
	return &cliError{code: code, message: message, exit: 1}
}

// launchContext is the daemon-launched Pi's own context from the
// environment, or nil when any part is missing or malformed.
func launchContext() map[string]string {
	id, workspace, generation := os.Getenv("OPEN_HABITAT_CONVERSATION_ID"), os.Getenv("OPEN_HABITAT_WORKSPACE_ID"), os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION")
	if !agentIDPattern.MatchString(id) || !workspacePattern.MatchString(workspace) || !launchPattern.MatchString(generation) {
		return nil
	}
	return map[string]string{"agent_id": id, "workspace_id": workspace, "generation": generation}
}
