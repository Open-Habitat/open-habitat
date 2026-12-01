//go:build linux

package cli

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"

	"github.com/open-habitat/open-habitat/internal/daemon"
)

// taskfleetRunIDPattern is a full Taskfleet run id. A takeover names exact
// runs, never a prefix or a helper's name that Taskfleet would resolve.
var taskfleetRunIDPattern = regexp.MustCompile(`^[0-9a-hjkmnp-tv-z]{26}$`)

// agentRunCommand takes runs over into the agent's own conversation:
// agent run update --current --run <id> [--run <id>…] [--dry-run]. The runs
// then show in this conversation's worker list as its own and leave the
// conversation that had them. Only the current conversation can take runs;
// there is no --conversation.
func agentRunCommand(args []string) (any, error) {
	if len(args) == 0 || args[0] != "update" {
		return nil, usage("expected agent run update --current --run RUN_ID [--run RUN_ID…]; inspect --help")
	}
	current, dryRun := false, false
	runs := []string{}
	seen := map[string]bool{}
	for i := 1; i < len(args); i++ {
		switch a := args[i]; a {
		case "--current":
			if current {
				return nil, usage("duplicate --current")
			}
			current = true
		case "--dry-run":
			if dryRun {
				return nil, usage("duplicate --dry-run")
			}
			dryRun = true
		case "--run":
			i++
			if i == len(args) {
				return nil, usage("missing value for --run")
			}
			id := args[i]
			if !taskfleetRunIDPattern.MatchString(id) {
				return nil, usage(fmt.Sprintf("invalid --run %q; expected a full 26-character Taskfleet run id (run_id in taskfleet run list), not a prefix or name", id))
			}
			if seen[id] {
				return nil, usage("duplicate --run " + id)
			}
			seen[id] = true
			runs = append(runs, id)
		default:
			return nil, usage(fmt.Sprintf("unknown run flag %q; only --current, --run and --dry-run are accepted", a))
		}
	}
	if !current {
		return nil, usage("--current is required; an agent takes runs over only into its own conversation")
	}
	if len(runs) == 0 {
		return nil, usage("at least one --run is required")
	}
	if len(runs) > 20 {
		return nil, usage("at most 20 --run per command")
	}
	path, err := agentRequestPath([]string{"conversation", "show", "--current"})
	if err != nil {
		return nil, err
	}
	path = strings.Replace(path, daemon.AgentConversationPath, daemon.AgentRunsPath, 1)
	body, _ := json.Marshal(map[string]any{"runs": runs, "dry_run": dryRun})
	data, err := exchangeAgentBody("POST", path, body)
	if err != nil {
		return nil, err
	}
	if err := runTakeoverRefusal(data); err != nil {
		return nil, err
	}
	return envelope(map[string]any{"cli_version": version, "result": data}), nil
}

// runTakeoverRefusal turns the daemon's all-or-nothing refusal into an
// error naming each refused run, so the agent can correct its list.
func runTakeoverRefusal(data json.RawMessage) error {
	var reply struct {
		Applied bool `json:"applied"`
		DryRun  bool `json:"dry_run"`
		Runs    []struct {
			RunID   string `json:"run_id"`
			Outcome string `json:"outcome"`
		} `json:"runs"`
	}
	if json.Unmarshal(data, &reply) != nil {
		return system("invalid_agent_response", "invalid run takeover reply")
	}
	var missing, refused []string
	for _, r := range reply.Runs {
		if !taskfleetRunIDPattern.MatchString(r.RunID) {
			return system("invalid_agent_response", "invalid run takeover reply")
		}
		switch r.Outcome {
		case "not_found":
			missing = append(missing, r.RunID)
		case "not_adoptable":
			refused = append(refused, r.RunID)
		case "taken_over", "unchanged":
		default:
			return system("invalid_agent_response", "invalid run takeover reply")
		}
	}
	if len(missing) == 0 && len(refused) == 0 {
		if !reply.Applied && !reply.DryRun {
			return system("invalid_agent_response", "invalid run takeover reply")
		}
		return nil
	}
	parts := []string{}
	if len(missing) > 0 {
		parts = append(parts, "not in your Taskfleet inventory: "+strings.Join(missing, ", "))
	}
	if len(refused) > 0 {
		parts = append(parts, "not a top-level worker a conversation can own (a fan-out unit follows its driver, a caller-owned run its caller): "+strings.Join(refused, ", "))
	}
	code := "run_not_found"
	if len(missing) == 0 {
		code = "run_not_adoptable"
	}
	return &cliError{code: code, message: "no run was taken over; " + strings.Join(parts, "; ") + "; run again without them", exit: 1}
}
