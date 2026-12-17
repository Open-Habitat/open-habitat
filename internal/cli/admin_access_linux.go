//go:build linux

package cli

import (
	"fmt"
	"strconv"
	"strings"
)

type controlAccessEntry struct {
	ID            string          `json:"id"`
	Source        string          `json:"source"`
	State         string          `json:"state"`
	Username      string          `json:"username,omitempty"`
	LoginHint     string          `json:"login_hint,omitempty"`
	Actor         string          `json:"actor,omitempty"`
	At            string          `json:"at,omitempty"`
	LastSeen      string          `json:"last_seen,omitempty"`
	Administrator bool            `json:"administrator"`
	Denied        bool            `json:"denied"`
	Onboarding    *controlReceipt `json:"onboarding,omitempty"`
	SiteKeyCopy   *controlCopy    `json:"site_key_copy,omitempty"`
	// AdministratorRole is root's or a browser administrator's role,
	// granted or waiting for the sign-in that binds the id.
	AdministratorRole *struct {
		Source string `json:"source"`
		State  string `json:"state"`
		Actor  string `json:"actor,omitempty"`
		At     string `json:"at,omitempty"`
	} `json:"administrator_role,omitempty"`
	// TeamState and Teams are the latest sign-in's team answer.
	TeamState string   `json:"team_state,omitempty"`
	Teams     []string `json:"teams,omitempty"`
	// Removal is the person's scheduled removal: stage scheduled or
	// removing, the due time, who asked, a held removal's fixed reason and
	// what their daemon answered about their services.
	Removal *struct {
		Stage      string `json:"stage"`
		Due        string `json:"due"`
		Actor      string `json:"actor"`
		At         string `json:"at"`
		Reason     string `json:"reason,omitempty"`
		Disconnect string `json:"disconnect,omitempty"`
		Providers  []struct {
			Provider  string `json:"provider"`
			Revoked   int    `json:"revoked"`
			LocalOnly int    `json:"local_only"`
			Failed    int    `json:"failed"`
		} `json:"providers,omitempty"`
	} `json:"removal,omitempty"`
}

// controlTeam is one listed GitHub team whose active members may sign in.
type controlTeam struct {
	OrgID         string `json:"org_id"`
	Org           string `json:"org"`
	Slug          string `json:"slug"`
	Pinned        bool   `json:"pinned"`
	OperatorOwned bool   `json:"operator_owned,omitempty"`
	Actor         string `json:"actor,omitempty"`
	At            string `json:"at,omitempty"`
	UnavailableAt string `json:"unavailable_at,omitempty"`
}
type controlAccess struct {
	SchemaVersion    int                  `json:"schema_version"`
	Mode             string               `json:"mode"`
	RuntimeAdmission bool                 `json:"runtime_admission"`
	Teams            []controlTeam        `json:"teams"`
	Entries          []controlAccessEntry `json:"entries"`
}

// accessRejections are the gateway's fixed access refusals: the caller can
// act on each (exit 1). outcome_uncertain and unavailability are system
// errors (exit 2), never an empty result or a success.
var accessRejections = map[string]string{
	"runtime_admission_disabled": "runtime admission is switched off; set identities.runtime_admission in site.json and run host apply, or admit the id in identities.admission",
	"runtime_admission_full":     "the runtime admission list already has 256 entries; withdraw someone or move people into site.json",
	"admission_open":             "this installation admits anyone (admission \"any\"); the access list has no effect",
	"operator_owned":             "this GitHub id is admitted by site.json identities.admission; remove it there and run host apply",
	"binding_drift":              "the id's committed account failed verification; inspect it with host check before restoring",
	"github_sign_in_absent":      "this installation signs people in with passkeys (gateway.sign_in is local), so nobody admitted by GitHub id could sign in; nothing was changed; its owner comes from host sign-in-link",
	"github_user_not_found":      "GitHub has no user with that login or id",
	"github_not_user":            "that GitHub account is an organisation or bot, not a person",
	"access_refused":             "the broker refused the access change",
	"removal_pending":            "this person's removal is scheduled; cancel it with admin access cancel-removal before restoring access",
	"removal_started":            "the removal has begun deleting the person's data and can no longer be cancelled",
	"self_removal":               "an administrator cannot remove themselves",
	"login_mismatch":             "--login does not name this GitHub id; check it with admin access lookup",
}

func accessRejection(code string) (*cliError, bool) {
	if code == "operator_owned" {
		return usage(accessRejections[code]), true
	}
	if m, ok := accessRejections[code]; ok {
		return &cliError{code: code, message: m, exit: 1}, true
	}
	switch code {
	case "outcome_uncertain":
		return system("outcome_uncertain", "the change may or may not have taken effect; read admin access list before deciding to repeat it (nothing was retried)"), true
	case "github_lookup_unavailable":
		return system("github_lookup_unavailable", "GitHub's users API did not answer; nothing was changed"), true
	case "access_unavailable":
		return system("access_unavailable", "the access change could not be completed; inspect admin access list and gateway logs"), true
	}
	return nil, false
}

func readAccess() (controlAccess, error) {
	var v controlAccess
	if e := adminOperation("access_list", nil, &v); e != nil {
		return v, e
	}
	if v.SchemaVersion != 1 || v.Entries == nil || v.Mode != "allowlist" && v.Mode != "any" {
		return v, system("invalid_control_response", "gateway returned an invalid access list")
	}
	return v, nil
}

func accessEntryFor(v controlAccess, id string) *controlAccessEntry {
	for i := range v.Entries {
		if v.Entries[i].ID == id {
			return &v.Entries[i]
		}
	}
	return nil
}

func githubIDFlag(args []string, shape string) (string, bool, error) {
	id, dry := "", false
	for i := 0; i < len(args); i++ {
		switch args[i] {
		case "--github-id":
			if id != "" || i+1 >= len(args) {
				return "", false, usage(shape)
			}
			i++
			id = args[i]
		case "--dry-run":
			if dry {
				return "", false, usage("--dry-run given twice")
			}
			dry = true
		default:
			return "", false, usage(fmt.Sprintf("unknown option %q; %s", args[i], shape))
		}
	}
	n, e := strconv.ParseUint(id, 10, 64)
	if e != nil || n == 0 || strconv.FormatUint(n, 10) != id {
		return "", false, usage(fmt.Sprintf("invalid --github-id %q; expected the positive decimal id admin access lookup prints; %s", id, shape))
	}
	return id, dry, nil
}

// keepAccountFlag takes admin access remove's --keep-account out of args.
func keepAccountFlag(args []string) ([]string, bool, error) {
	rest, keep := []string{}, false
	for _, arg := range args {
		switch arg {
		case "--keep-account":
			if keep {
				return nil, false, usage("--keep-account given twice")
			}
			keep = true
		default:
			rest = append(rest, arg)
		}
	}
	return rest, keep, nil
}

func adminAccessCommand(args []string) (any, error) {
	const shape = "expected admin access list [--state allowed|joined|withdrawn|left|unconfirmed|removing], admin access lookup --login <github-login>, admin access add --github-id <id> [--dry-run], admin access remove --github-id <id> [--keep-account] [--dry-run], admin access remove-person --github-id <id> --login <github-login> [--now] [--dry-run] or admin access cancel-removal --github-id <id> [--dry-run]"
	if len(args) == 0 {
		return nil, usage(shape)
	}
	switch args[0] {
	case "list":
		state := ""
		if len(args) == 3 && args[1] == "--state" && (args[2] == "allowed" || args[2] == "joined" || args[2] == "withdrawn" || args[2] == "left" || args[2] == "unconfirmed" || args[2] == "removing") {
			state = args[2]
		} else if len(args) != 1 {
			return nil, usage("expected admin access list [--state allowed|joined|withdrawn|left|unconfirmed|removing]")
		}
		v, e := readAccess()
		if e != nil {
			return nil, e
		}
		if state != "" {
			kept := []controlAccessEntry{}
			for _, x := range v.Entries {
				// removing lists every person whose removal is scheduled
				// or under way; their state is withdrawn.
				if x.State == state || state == "removing" && x.Removal != nil {
					kept = append(kept, x)
				}
			}
			v.Entries = kept
		}
		return envelope(map[string]any{"mode": v.Mode, "runtime_admission": v.RuntimeAdmission, "teams": v.Teams, "entries": v.Entries, "count": len(v.Entries)}), nil
	case "lookup":
		if len(args) != 3 || args[1] != "--login" {
			return nil, usage("expected admin access lookup --login <github-login>")
		}
		var user struct {
			ID    string `json:"id"`
			Login string `json:"login"`
			Name  string `json:"name"`
			Type  string `json:"type"`
		}
		if e := adminOperation("access_lookup", map[string]any{"login": args[2]}, &user); e != nil {
			return nil, e
		}
		if user.ID == "" || user.Login == "" {
			return nil, system("invalid_control_response", "gateway returned an invalid GitHub account")
		}
		return envelope(user), nil
	case "add", "remove":
		rest, keep := args[1:], false
		if args[0] == "remove" {
			var e error
			if rest, keep, e = keepAccountFlag(args[1:]); e != nil {
				return nil, e
			}
		}
		shapeOne := "expected admin access " + args[0] + " --github-id <id> [--dry-run]"
		if args[0] == "remove" {
			shapeOne = "expected admin access remove --github-id <id> [--keep-account] [--dry-run]"
		}
		id, dry, e := githubIDFlag(rest, shapeOne)
		if e != nil {
			return nil, e
		}
		v, e := readAccess()
		if e != nil {
			return nil, e
		}
		current := accessEntryFor(v, id)
		if v.Mode == "any" {
			c, _ := accessRejection("admission_open")
			return nil, c
		}
		if args[0] == "remove" && current != nil && current.Source == "operator" {
			c, _ := accessRejection("operator_owned")
			return nil, c
		}
		if dry {
			return accessDryRun(args[0], id, v, current, keep)
		}
		operation := "access_add"
		input := map[string]any{"subject": id}
		if args[0] == "remove" {
			operation = "access_remove"
			if keep {
				input["keep_account"] = true
			}
		}
		var row controlAccessEntry
		if e = adminOperation(operation, input, &row); e != nil {
			return nil, e
		}
		if row.ID != id {
			return nil, system("invalid_control_response", "gateway returned an access entry for another id")
		}
		return envelope(map[string]any{"entry": row, "updated": true}), nil
	case "remove-person", "cancel-removal":
		return adminRemovalCommand(args)
	}
	return nil, usage(shape)
}

// adminRemovalCommand removes a person (ADR 0037) or cancels a removal.
// Removal signs the person out, disconnects their services and closes them
// out of the host now; their home is deleted for good after 14 days, or at
// once with --now. --login must name the id, as the browser's typed
// confirmation does.
func adminRemovalCommand(args []string) (any, error) {
	verb := args[0]
	shape := "expected admin access remove-person --github-id <id> --login <github-login> [--now] [--dry-run]"
	if verb == "cancel-removal" {
		shape = "expected admin access cancel-removal --github-id <id> [--dry-run]"
	}
	rest := []string{}
	login, now := "", false
	for i := 1; i < len(args); i++ {
		switch {
		case verb == "remove-person" && args[i] == "--login":
			if login != "" || i+1 >= len(args) {
				return nil, usage(shape)
			}
			i++
			login = strings.TrimPrefix(args[i], "@")
		case verb == "remove-person" && args[i] == "--now":
			if now {
				return nil, usage("--now given twice")
			}
			now = true
		default:
			rest = append(rest, args[i])
		}
	}
	id, dry, e := githubIDFlag(rest, shape)
	if e != nil {
		return nil, e
	}
	if verb == "remove-person" && !githubLogin(login) {
		return nil, usage(fmt.Sprintf("invalid --login %q; %s", login, shape))
	}
	v, e := readAccess()
	if e != nil {
		return nil, e
	}
	current := accessEntryFor(v, id)
	if v.Mode == "any" {
		c, _ := accessRejection("admission_open")
		return nil, c
	}
	if current != nil && current.Source == "operator" {
		c, _ := accessRejection("operator_owned")
		return nil, c
	}
	when := "grace"
	if now {
		when = "now"
	}
	if dry {
		effects := map[string]any{"current": current}
		switch {
		case verb == "cancel-removal" && (current == nil || current.Removal == nil):
			effects["effect"] = "no removal to cancel"
		case verb == "cancel-removal" && current.Removal.Stage == "removing":
			c, _ := accessRejection("removal_started")
			return nil, c
		case verb == "cancel-removal":
			effects["effect"] = "cancel the removal; access stays withdrawn and the account is unexpired"
		case current == nil || current.Username == "":
			effects["effect"] = "no account; the admission records are dropped"
		case now:
			effects["effect"] = "sign out, disconnect services and close out now, then delete the home and the account at once"
		default:
			effects["effect"] = "sign out, disconnect services and close out now; delete the home and the account after 14 days"
		}
		return envelope(map[string]any{"dry_run": true, "operation": verb, "github_id": id, "effects": effects, "unknown": []string{"broker_state_at_commit", "login_confirmation"}}), nil
	}
	operation, payload := "access_cancel_removal", map[string]any{"subject": id}
	if verb == "remove-person" {
		operation, payload = "access_remove_person", map[string]any{"subject": id, "login": login, "when": when}
	}
	var row controlAccessEntry
	if e = adminOperation(operation, payload, &row); e != nil {
		return nil, e
	}
	if row.ID != id {
		return nil, system("invalid_control_response", "gateway returned an access entry for another id")
	}
	return envelope(map[string]any{"entry": row, "updated": true}), nil
}

// accessDryRun reports what add or remove would do from the current list.
// The gateway rereads everything at commit; only the broker's reply is the
// outcome.
func accessDryRun(verb, id string, v controlAccess, current *controlAccessEntry, keep bool) (any, error) {
	effects := map[string]any{"current": current, "runtime_admission": v.RuntimeAdmission}
	unknown := []string{"broker_state_at_commit"}
	if verb == "add" {
		if current != nil && current.Source == "none" {
			current = nil
		}
		switch {
		case current != nil && current.Source == "operator":
			effects["effect"] = "already admitted by site.json"
		case current != nil && current.State != "withdrawn":
			effects["effect"] = "already admitted"
		case !v.RuntimeAdmission:
			c, _ := accessRejection("runtime_admission_disabled")
			return nil, c
		case current != nil:
			effects["effect"] = "restore to " + current.Username
			effects["restore_to"] = current.Username
			unknown = append(unknown, "binding_verification")
		default:
			// A bound id that neither source admits returns to its account.
			var users []controlUser
			if e := adminOperation("users", nil, &users); e != nil {
				return nil, e
			}
			effects["effect"] = "admit; the account is created at the person's first sign-in"
			for _, u := range users {
				if u.ID == id {
					effects["effect"] = "restore to " + u.Username
					effects["restore_to"] = u.Username
					unknown = append(unknown, "binding_verification")
				}
			}
			unknown = append(unknown, "github_account")
		}
		if current != nil && current.Denied {
			effects["ends_sessions"] = "leftover sessions from before the withdrawal are removed"
		}
	} else {
		switch {
		case current == nil:
			effects["effect"] = "nothing to withdraw"
		case current.State == "withdrawn":
			effects["effect"] = "already withdrawn"
		case current.Username != "":
			effects["ends_sessions"] = "every browser session, terminal and editor of this person ends"
			if keep {
				effects["effect"] = "withdraw web access and stop the daemon; the Unix account " + current.Username + " stays usable (SSH, cron, user manager, lingering) and its files stay"
			} else {
				effects["effect"] = "withdraw web access, stop the daemon, lock the Unix account " + current.Username + " (SSH key logins refused), end its user manager, lingering and processes; its files stay and a restore unlocks it"
			}
		default:
			effects["effect"] = "remove the never-used admission; nothing remains"
		}
	}
	return envelope(map[string]any{"dry_run": true, "would": []any{map[string]any{"action": verb, "resource": "site-access", "input": map[string]any{"github_id": id}, "known_effects": effects, "unknown_until_apply": unknown}}}), nil
}

// githubLogin is GitHub's login grammar: 1–39 ASCII letters, digits and
// single inner hyphens.
func githubLogin(s string) bool {
	if len(s) < 1 || len(s) > 39 || strings.HasPrefix(s, "-") || strings.HasSuffix(s, "-") || strings.Contains(s, "--") {
		return false
	}
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-') {
			return false
		}
	}
	return true
}
