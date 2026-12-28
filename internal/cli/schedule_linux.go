//go:build linux

package cli

import (
	"encoding/json"
	"fmt"
	"io"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

var (
	scheduleIDArg   = regexp.MustCompile(`^sch_[0-9a-f]{16}$`)
	scheduleTimeArg = regexp.MustCompile(`^([01][0-9]|2[0-3]):[0-5][0-9]$`)
	scheduleModel   = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]{0,39}/[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}$`)
	scheduleDays    = map[string]bool{"mon": true, "tue": true, "wed": true, "thu": true, "fri": true, "sat": true, "sun": true}
)

// agentScheduleCommand manages the person's scheduled runs: agent schedule
// create|list|show|update|delete|due. Create runs in a conversation and
// records it as the maker; the others take the conversation when there is
// one and also work from the person's own terminal.
func agentScheduleCommand(args []string) (any, error) {
	if len(args) == 0 {
		return nil, usage("expected agent schedule create|list|show|update|delete|due; inspect --help")
	}
	verb, rest := args[0], args[1:]
	cadence := []string{"--every", "--days", "--day", "--time", "--zone"}
	allowed := map[string][]string{
		"create": append([]string{"--name", "--prompt-file", "--workspace", "--model", "--fallback-model", "--notify", "--conversation-mode", "--idempotency-key"}, cadence...),
		"list":   {"--workspace", "--output"},
		"show":   {},
		"update": append([]string{"--name", "--prompt-file", "--workspace", "--model", "--fallback-model", "--notify", "--conversation-mode", "--state"}, cadence...),
		"delete": {},
		"due":    {},
	}
	flags, known := allowed[verb]
	if !known {
		return nil, usage(fmt.Sprintf("unknown schedule command %q; expected create, list, show, update, delete or due", verb))
	}
	values := map[string]string{}
	id := ""
	for i := 0; i < len(rest); i++ {
		a := rest[i]
		switch {
		case a == "--dry-run":
			return nil, &cliError{code: "dry_run_unsupported", message: "a schedule is applied explicitly; repeat create with the same --idempotency-key to recover a lost reply, inspect with schedule list, and undo with schedule update --state paused or schedule delete", exit: 1}
		case a == "--current":
			// The conversation is taken from the launch context whenever
			// there is one; the flag is accepted for symmetry with wakes.
		case (verb == "show" || verb == "update" || verb == "delete") && id == "" && !strings.HasPrefix(a, "--"):
			if !scheduleIDArg.MatchString(a) {
				return nil, usage(fmt.Sprintf("invalid schedule id %q; expected sch_ and 16 hex digits from schedule list", a))
			}
			id = a
		default:
			ok := false
			for _, f := range flags {
				ok = ok || f == a
			}
			if !ok {
				return nil, usage(fmt.Sprintf("unknown flag %q for agent schedule %s", a, verb))
			}
			if _, dup := values[a]; dup {
				return nil, usage("duplicate " + a)
			}
			i++
			if i == len(rest) {
				return nil, usage("missing value for " + a)
			}
			values[a] = rest[i]
		}
	}
	if verb == "due" {
		data, err := exchangeAgentBody("POST", daemon.AgentSchedulesPath+"/due", []byte("{}"))
		if err != nil {
			return nil, err
		}
		return envelope(map[string]any{"cli_version": version, "result": data}), nil
	}
	if (verb == "show" || verb == "update" || verb == "delete") && id == "" {
		return nil, usage("missing schedule id; take it from schedule list")
	}
	body, err := scheduleBody(verb, values)
	if err != nil {
		return nil, err
	}
	path := daemon.AgentSchedulesPath
	if id != "" {
		path += "/" + id
	}
	cur, curErr := currentQuery()
	switch verb {
	case "create":
		if curErr != nil {
			return nil, &cliError{code: "current_context_unavailable", message: "schedule create runs in the person's Habitat conversation that asked for it, which it records as the schedule's maker; outside one, ask the person to make the request in a conversation", exit: 1}
		}
		path += "?" + cur
	case "list":
		if ws, ok := values["--workspace"]; ok {
			if !workspacePattern.MatchString(ws) {
				return nil, usage(fmt.Sprintf("invalid --workspace %q; expected a ws_ id from workspace list", ws))
			}
			path += "?workspace_id=" + url.QueryEscape(ws)
		}
	default:
		if curErr == nil {
			path += "?" + cur
		}
	}
	output := values["--output"]
	if output != "" && (strings.TrimSpace(output) != output || output != "-" && !strings.HasSuffix(output, ".jsonl")) {
		return nil, usage(fmt.Sprintf("invalid --output %q; expected a new FILE.jsonl or -", output))
	}
	var data json.RawMessage
	switch verb {
	case "list", "show":
		data, err = exchangeAgent(path)
	case "create":
		b, _ := json.Marshal(body)
		data, err = exchangeAgentBody("POST", path, b)
	case "update":
		b, _ := json.Marshal(body)
		data, err = exchangeAgentBody("PATCH", path, b)
	case "delete":
		data, err = exchangeAgentBody("DELETE", path, nil)
	}
	if err != nil {
		return nil, err
	}
	if output != "" {
		var list struct {
			Schedules []map[string]any `json:"schedules"`
		}
		if json.Unmarshal(data, &list) != nil {
			return nil, system("invalid_agent_response", "schedule list could not be decoded")
		}
		return writeRowsOutput(output, list.Schedules)
	}
	return envelope(map[string]any{"cli_version": version, "result": data}), nil
}

// scheduleBody checks the flags of create and update and builds the
// daemon's body.
func scheduleBody(verb string, values map[string]string) (map[string]any, error) {
	body := map[string]any{}
	if verb != "create" && verb != "update" {
		return body, nil
	}
	if name, ok := values["--name"]; ok {
		if !scheduleblock.ValidName(name) {
			return nil, usage(fmt.Sprintf("invalid --name %q; expected 1 to 80 bytes without quotes, angle brackets, control characters or surrounding spaces, such as README-tarkistus", name))
		}
		body["name"] = name
	}
	if file, ok := values["--prompt-file"]; ok {
		var reader io.Reader = os.Stdin
		if file != "-" {
			f, err := os.Open(file)
			if err != nil {
				return nil, system("io_input", "prompt input could not be opened")
			}
			defer f.Close()
			reader = f
		}
		text, err := io.ReadAll(io.LimitReader(reader, 8001))
		if err != nil {
			return nil, system("io_input", "prompt input could not be read")
		}
		if len(text) > 8000 || !utf8.Valid(text) || strings.TrimSpace(string(text)) == "" || strings.ContainsRune(string(text), 0) {
			return nil, usage("the prompt must be nonempty UTF-8, at most 8000 bytes: the instructions every run starts with, written so that an agent can follow them unattended")
		}
		body["prompt"] = string(text)
	}
	if ws, ok := values["--workspace"]; ok {
		if !workspacePattern.MatchString(ws) {
			return nil, usage(fmt.Sprintf("invalid --workspace %q; expected a ws_ id from workspace list", ws))
		}
		body["workspace_id"] = ws
	}
	if every, ok := values["--every"]; ok {
		switch every {
		case "daily", "weekdays", "weekly", "monthly":
		default:
			return nil, usage(fmt.Sprintf("invalid --every %q; expected daily, weekdays, weekly or monthly (daily is the finest step)", every))
		}
		body["every"] = every
	}
	if on, ok := values["--days"]; ok {
		days := strings.Split(on, ",")
		seen := map[string]bool{}
		for _, d := range days {
			if !scheduleDays[d] || seen[d] {
				return nil, usage(fmt.Sprintf("invalid --days %q; expected weekdays such as mon or mon,thu, each once", on))
			}
			seen[d] = true
		}
		body["on"] = days
	}
	if day, ok := values["--day"]; ok {
		n, err := strconv.Atoi(day)
		if err != nil || n < 1 || n > 28 {
			return nil, usage(fmt.Sprintf("invalid --day %q; expected a day of the month from 1 to 28", day))
		}
		body["day"] = n
	}
	if t, ok := values["--time"]; ok {
		if !scheduleTimeArg.MatchString(t) {
			return nil, usage(fmt.Sprintf("invalid --time %q; expected HH:MM on a 24-hour clock, such as 06:00", t))
		}
		body["time"] = t
	}
	if zone, ok := values["--zone"]; ok {
		if _, err := time.LoadLocation(zone); err != nil || zone == "" || zone == "Local" {
			return nil, usage(fmt.Sprintf("invalid --zone %q; expected an IANA zone such as Europe/Helsinki, so the wall-clock time stays the same across daylight saving", zone))
		}
		body["zone"] = zone
	}
	if model, ok := values["--model"]; ok {
		if model != "" && !scheduleModel.MatchString(model) {
			return nil, usage(fmt.Sprintf("invalid --model %q; expected PROVIDER/MODEL from model list, or an empty value for the person's default", model))
		}
		body["model"] = model
	}
	if fallback, ok := values["--fallback-model"]; ok {
		if fallback != "" && !scheduleModel.MatchString(fallback) {
			return nil, usage(fmt.Sprintf("invalid --fallback-model %q; expected PROVIDER/MODEL from model list, or an empty value to clear it", fallback))
		}
		body["fallback_model"] = fallback
	}
	if mode, ok := values["--conversation-mode"]; ok {
		if mode != "fresh" && mode != "continue" {
			return nil, usage(fmt.Sprintf("invalid --conversation-mode %q; expected fresh or continue", mode))
		}
		body["conversation_mode"] = mode
	}
	if notify, ok := values["--notify"]; ok {
		if notify != "always" && notify != "attention" {
			return nil, usage(fmt.Sprintf("invalid --notify %q; expected always (every finished run rises to Your turn) or attention (Quiet unless the run asks or fails)", notify))
		}
		body["notify"] = notify
	}
	if state, ok := values["--state"]; ok {
		if state != "active" && state != "paused" {
			return nil, usage(fmt.Sprintf("invalid --state %q; expected active or paused", state))
		}
		body["state"] = state
	}
	if key, ok := values["--idempotency-key"]; ok {
		if !launchPattern.MatchString(strings.ToLower(key)) {
			return nil, usage(fmt.Sprintf("invalid --idempotency-key %q; expected UUID; reuse it only for the same schedule", key))
		}
		body["idempotency_key"] = strings.ToLower(key)
	}
	if verb == "create" {
		for _, need := range []string{"name", "prompt", "every", "time", "zone"} {
			if _, ok := body[need]; !ok {
				return nil, usage("schedule create needs --name, --prompt-file, --every, --time and --zone (and --days for weekly, --day for monthly)")
			}
		}
	}
	if every, _ := body["every"].(string); verb == "create" || every != "" {
		_, on := body["on"]
		_, day := body["day"]
		if every == "weekly" && !on || every == "monthly" && !day || every != "weekly" && on || every != "monthly" && day {
			return nil, usage("--days goes with --every weekly and --day with --every monthly, and each needs its own")
		}
	}
	if verb == "update" && len(body) == 0 {
		return nil, usage("schedule update needs at least one change")
	}
	return body, nil
}

// agentScheduleRunCommand lists a schedule's runs or starts one now: agent
// schedule-run list (--schedule sch_… | --current) and schedule-run create
// --schedule sch_….
func agentScheduleRunCommand(args []string) (any, error) {
	if len(args) == 0 || args[0] != "list" && args[0] != "create" {
		return nil, usage("expected agent schedule-run list|create; inspect --help")
	}
	verb, rest := args[0], args[1:]
	values := map[string]string{}
	current := false
	for i := 0; i < len(rest); i++ {
		a := rest[i]
		switch {
		case a == "--dry-run":
			return nil, &cliError{code: "dry_run_unsupported", message: "a run starts a conversation at once; inspect schedule-run list first", exit: 1}
		case a == "--current" && verb == "list":
			if current {
				return nil, usage("duplicate --current")
			}
			current = true
		case a == "--schedule" || verb == "list" && (a == "--limit" || a == "--output"):
			if _, dup := values[a]; dup {
				return nil, usage("duplicate " + a)
			}
			i++
			if i == len(rest) {
				return nil, usage("missing value for " + a)
			}
			values[a] = rest[i]
		default:
			return nil, usage(fmt.Sprintf("unknown flag %q for agent schedule-run %s", a, verb))
		}
	}
	id, has := values["--schedule"]
	if has && !scheduleIDArg.MatchString(id) {
		return nil, usage(fmt.Sprintf("invalid --schedule %q; expected sch_ and 16 hex digits from schedule list", id))
	}
	q := url.Values{}
	if verb == "create" {
		if !has {
			return nil, usage("schedule-run create needs --schedule sch_…")
		}
		q.Set("schedule", id)
		data, err := exchangeAgentBody("POST", daemon.AgentScheduleRunsPath+"?"+q.Encode(), []byte("{}"))
		if err != nil {
			return nil, err
		}
		return envelope(map[string]any{"cli_version": version, "result": data}), nil
	}
	if has == current {
		return nil, usage("expected exactly one of --schedule sch_… or --current (the runs of the schedule this conversation is a run of)")
	}
	path := daemon.AgentScheduleRunsPath + "?"
	if has {
		q.Set("schedule", id)
	}
	if l, ok := values["--limit"]; ok {
		n, err := strconv.Atoi(l)
		if err != nil || n < 1 || n > 60 {
			return nil, usage(fmt.Sprintf("invalid --limit %q; expected 1 to 60", l))
		}
		q.Set("limit", l)
	}
	if current {
		cur, err := currentQuery()
		if err != nil {
			return nil, err
		}
		path += cur
		if len(q) > 0 {
			path += "&"
		}
	}
	path += q.Encode()
	output := values["--output"]
	if output != "" && (strings.TrimSpace(output) != output || output != "-" && !strings.HasSuffix(output, ".jsonl")) {
		return nil, usage(fmt.Sprintf("invalid --output %q; expected a new FILE.jsonl or -", output))
	}
	data, err := exchangeAgent(path)
	if err != nil {
		return nil, err
	}
	if output != "" {
		var list struct {
			Runs []map[string]any `json:"runs"`
		}
		if json.Unmarshal(data, &list) != nil {
			return nil, system("invalid_agent_response", "run list could not be decoded")
		}
		return writeRowsOutput(output, list.Runs)
	}
	return envelope(map[string]any{"cli_version": version, "result": data}), nil
}

// scheduleError explains the daemon's refusals of a schedule command.
func scheduleError(code string) error {
	messages := map[string]string{
		"schedule_limit_reached":   "the person already has as many active schedules as the administrator allows (20 unless set otherwise); nothing was changed; pause or delete one they no longer need, or tell the person",
		"site_disabled":            "the administrator has turned scheduled runs off on this Open Habitat; nothing was scheduled; tell the person",
		"idempotency_conflict":     "this --idempotency-key already names a different schedule; use a new key for a new schedule",
		"schedule_not_found":       "no schedule with this id; inspect schedule list",
		"workspace_not_found":      "no usable workspace with this id; inspect workspace list",
		"model_unavailable":        "the selected model or its credential is unavailable; inspect model list and ask the person before choosing another account",
		"fallback_model_conflict":  "the fallback model must be different from the schedule's own model; choose another or clear the fallback",
		"schedule_model_required":  "Pi has no unambiguous default in this workspace; choose an explicit --model PROVIDER/MODEL for this schedule",
		"run_in_progress":          "the schedule's previous run is still going; nothing was started; it can be followed in its conversation",
		"not_a_scheduled_run":      "this conversation is not a run of any schedule; use --schedule sch_… from schedule list",
		"current_context_required": "schedule create runs in the person's Habitat conversation that asked for it",
		"current_context_stale":    "this launch of the conversation has ended or been replaced; nothing was changed",
	}
	if m, ok := messages[code]; ok {
		return &cliError{code: code, message: m, exit: 1}
	}
	return nil
}
