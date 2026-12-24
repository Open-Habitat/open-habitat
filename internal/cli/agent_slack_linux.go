//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/slackgrant"
	"github.com/open-habitat/open-habitat/internal/slackread"
)

func agentSlackKey(args []string, stdin io.Reader, tr http.RoundTripper) (any, error) {
	invalid := func() (any, error) {
		return nil, usage("expected agent slack-key list|update|delete --origin HTTPS --session-file FILE; update requires --workspace T… --user U… --secret-file FILE (or -); delete requires --workspace T…")
	}
	if len(args) == 0 {
		return invalid()
	}
	method := map[string]string{"list": "GET", "update": "POST", "delete": "DELETE"}[args[0]]
	if method == "" {
		return invalid()
	}
	flags := map[string]string{}
	dry := false
	for i := 1; i < len(args); i++ {
		f := args[i]
		if f == "--dry-run" && method != "GET" && !dry {
			dry = true
			continue
		}
		switch f {
		case "--origin", "--session-file":
		case "--workspace":
			if method == "GET" {
				return invalid()
			}
		case "--user", "--secret-file":
			if method != "POST" {
				return invalid()
			}
		default:
			return invalid()
		}
		if flags[f] != "" || i+1 == len(args) || args[i+1] == "" {
			return invalid()
		}
		i++
		flags[f] = args[i]
	}
	origin := flags["--origin"]
	u, err := url.Parse(origin)
	if err != nil || u.Hostname() == "" || origin != "https://"+u.Host || flags["--session-file"] == "" || flags["--session-file"] == "-" {
		return invalid()
	}
	id := slackgrant.Identity{TeamID: flags["--workspace"], UserID: flags["--user"]}
	if method == "DELETE" && !integrationapps.ValidSlackWorkspaceID(id.TeamID) || method == "POST" && (!id.Valid() || flags["--secret-file"] == "") {
		return invalid()
	}
	if dry {
		return nil, &cliError{code: "dry_run_unsupported", message: "Slack token verification and local cutoff cannot be previewed; inspect slack-key list first", exit: 1}
	}
	// Like secrets status, this uses a trusted Settings session on a trusted
	// client, never the agent socket or a gateway capability in the agent home.
	raw, err := readProtectedInput(flags["--session-file"], nil, 1024)
	if err != nil {
		return nil, err
	}
	fields, ok := protectedFields(raw)
	var session, csrf string
	if !ok || len(fields) != 2 || json.Unmarshal(fields["session"], &session) != nil || json.Unmarshal(fields["csrf"], &csrf) != nil || !secretsSessionValue(session) || !secretsSessionValue(csrf) {
		return nil, usage("session file must be private JSON containing session and csrf")
	}
	var body []byte
	if method == "POST" {
		raw, err = readProtectedInput(flags["--secret-file"], stdin, 1007)
		if err != nil {
			return nil, err
		}
		token := strings.TrimSuffix(strings.TrimSuffix(string(raw), "\n"), "\r")
		if !slackgrant.ValidUserToken(token) {
			return nil, usage("protected input must contain one Slack User OAuth Token (xoxp-…)")
		}
		body, _ = json.Marshal(map[string]string{"action": "save", "team_id": id.TeamID, "user_id": id.UserID, "token": token})
	} else if method == "DELETE" {
		body, _ = json.Marshal(map[string]string{"team_id": id.TeamID})
	}
	req, err := http.NewRequest(method, origin+slackread.SettingsPath, bytes.NewReader(body))
	if err != nil {
		return invalid()
	}
	req.Header.Set("Origin", origin)
	req.Header.Set("X-Agent-Host-CSRF", csrf)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	req.AddCookie(&http.Cookie{Name: "__Host-agent-host", Value: session})
	if tr == nil {
		tr = statusTransport()
	}
	client := &http.Client{Transport: tr, Timeout: 45 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		return nil, system("slack_unavailable", "could not reach Habitat Settings; inspect the workspace list before retrying")
	}
	defer res.Body.Close()
	raw, err = io.ReadAll(io.LimitReader(res.Body, 8193))
	if err != nil || len(raw) > 8192 {
		return nil, system("slack_unavailable", "invalid Slack Settings response")
	}
	if res.StatusCode != 200 {
		var fail struct {
			Error struct {
				Code    string `json:"code"`
				Details struct {
					ExcessScopes []string `json:"excess_scopes"`
				} `json:"details"`
			} `json:"error"`
		}
		_ = json.Unmarshal(raw, &fail)
		switch fail.Error.Code {
		case "slack_excess_scopes":
			message := "Remove permissions beyond the allowed read scopes in Slack and reinstall the app"
			var names []string
			for _, scope := range fail.Error.Details.ExcessScopes[:min(len(fail.Error.Details.ExcessScopes), slackgrant.MaxReportedScopes)] {
				if slackgrant.ReportableScope(scope) {
					names = append(names, scope)
				}
			}
			if len(names) > 0 {
				message += "; extra scopes include: " + strings.Join(names, ", ")
			}
			return nil, &cliError{code: fail.Error.Code, message: message, exit: 1}
		case "slack_token_invalid", "slack_missing_scopes", "slack_identity_invalid", "slack_identity_changed", "slack_different_user", "slack_workspace_limit", "authentication_required", "origin_denied", "csrf_denied":
			return nil, &cliError{code: fail.Error.Code, message: "Habitat refused the Slack credential, workspace or session; check the read scopes and identity in Settings", exit: 1}
		case "slack_cutoff_unconfirmed", "slack_save_unconfirmed":
			return nil, system(fail.Error.Code, "inspect Settings; retry disconnect if cutoff is unconfirmed")
		default:
			return nil, system("slack_unavailable", "Habitat did not confirm the requested Slack operation")
		}
	}
	// Re-encode only known, validated metadata rather than printing raw replies.
	var view struct {
		Version    int  `json:"schema_version"`
		Available  bool `json:"available"`
		Workspaces []struct {
			slackgrant.Identity
			DisconnectPending bool `json:"disconnect_pending"`
			HandoffPending    bool `json:"handoff_pending,omitempty"`
		} `json:"workspaces"`
	}
	if json.Unmarshal(raw, &view) != nil || view.Version != 1 || view.Workspaces == nil || len(view.Workspaces) > 8 {
		return nil, system("invalid_agent_response", "Slack workspace list was not returned")
	}
	for _, w := range view.Workspaces {
		if !w.Identity.Valid() {
			return nil, system("invalid_agent_response", "Slack workspace identity was invalid")
		}
	}
	result := envelope(map[string]any{"available": view.Available, "workspaces": view.Workspaces})
	if method == "DELETE" {
		result["warnings"] = []string{"Local access removed; revoke the token separately in the Slack app settings."}
	}
	return result, nil
}

func agentSlackRead(args []string) (any, error) {
	q, err := parseSlackRead(args)
	if err != nil {
		return nil, err
	}
	b, _ := json.Marshal(q)
	data, err := exchangeAgentBody(http.MethodPost, slackread.AgentPath, b)
	if err != nil {
		return nil, err
	}
	var response struct {
		Result json.RawMessage `json:"result"`
	}
	if json.Unmarshal(data, &response) != nil || len(response.Result) == 0 {
		return nil, system("invalid_agent_response", "Slack result was not returned")
	}
	return envelope(map[string]any{"result": response.Result}), nil
}

func parseSlackRead(args []string) (slackread.Query, error) {
	q := slackread.Query{}
	invalid := func() (slackread.Query, error) {
		return slackread.Query{}, usage("expected agent slack channels|history|thread|search --workspace T… [--cursor CURSOR]; history requires --channel ID, thread also --thread TS, and search --query TEXT")
	}
	if len(args) == 0 {
		return invalid()
	}
	q.Operation = args[0]
	for i := 1; i < len(args); i++ {
		flags := map[string]*string{"--workspace": &q.TeamID, "--channel": &q.Channel, "--thread": &q.Thread, "--query": &q.Query, "--cursor": &q.Cursor}
		val := flags[args[i]]
		if val == nil || *val != "" || i+1 == len(args) || args[i+1] == "" {
			return invalid()
		}
		i++
		*val = args[i]
	}
	if !q.Valid() {
		return invalid()
	}
	return q, nil
}

func agentSlackKeyCommand(args []string) (any, error) { return agentSlackKey(args, os.Stdin, nil) }
