//go:build linux

package cli

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"

	"github.com/open-habitat/open-habitat/internal/daemon"
)

func agentPlaceCommand(args []string) (any, error) {
	if len(args) == 0 || args[0] != "show" {
		return nil, usage("expected agent place show --current --target <name>; inspect --help")
	}
	var current, hasTarget, hasItem bool
	var target, item string
	for i := 1; i < len(args); i++ {
		switch args[i] {
		case "--current":
			if current {
				return nil, usage("duplicate --current")
			}
			current = true
		case "--target":
			if hasTarget {
				return nil, usage("duplicate --target")
			}
			i++
			if i == len(args) {
				return nil, usage("missing value for --target")
			}
			target, hasTarget = args[i], true
		case "--item-id":
			if hasItem {
				return nil, usage("duplicate --item-id")
			}
			i++
			if i == len(args) {
				return nil, usage("missing value for --item-id")
			}
			item, hasItem = args[i], true
		case "--dry-run":
			return nil, &cliError{code: "dry_run_unsupported", message: "show records a button in the current reply; run only when the person asks", exit: 1}
		default:
			return nil, usage(fmt.Sprintf("unknown flag %q; only --current, --target and --item-id are accepted", args[i]))
		}
	}
	if !current {
		return nil, usage("--current is required; you cannot show anything in another conversation")
	}
	if !daemon.ValidShowTarget(target) {
		return nil, usage(fmt.Sprintf("invalid --target %q; expected server-browser, server-browser-button, attach-file, model-picker, send-attachment or share-output", target))
	}
	if hasItem != (target == "share-output") {
		return nil, usage("--item-id is required for share-output and not allowed for other targets")
	}
	if !daemon.ValidShowItem(target, item) {
		return nil, usage(fmt.Sprintf("invalid --item-id %q; use the exact view_id or offer_id from this conversation", item))
	}
	path, err := agentRequestPath([]string{"conversation", "show", "--current"})
	if err != nil {
		return nil, err
	}
	ticket := os.Getenv("OPEN_HABITAT_SHOW_TICKET")
	if ticket == "" {
		return nil, &cliError{code: "owner_turn_required", message: "only the foreground bash tool in a turn begun by the person's own message can show a place; answer in words", exit: 1}
	}
	path = strings.Replace(path, daemon.AgentConversationPath, daemon.AgentShowPath, 1)
	request := map[string]string{"target": target, "ticket": ticket}
	if hasItem {
		request["item_id"] = item
	}
	body, _ := json.Marshal(request)
	data, err := exchangeAgentBody("POST", path, body)
	if err != nil {
		return nil, err
	}
	return envelope(map[string]any{"cli_version": version, "result": data}), nil
}
