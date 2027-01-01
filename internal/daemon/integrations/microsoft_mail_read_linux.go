//go:build linux

package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"strings"
)

// The caller holds native and has paused the relay for these cache reads:
// refreshing access can rotate the native credential, even for a Graph GET.
func (m *microsoft) readMailbox(ctx context.Context, env Env, account string, folders bool, result *mailboxRead) {
	if microsoftRulePauses(env, account) {
		result.Failure = "site_rule"
		return
	}
	binding, err := microsoftBinding(env, account)
	if err != nil {
		result.Failure = "account_unavailable"
		return
	}
	account = binding.Account
	server, _, err := microsoftServerOf(env, account)
	if err != nil || server.areas["mail"] == "" {
		result.Failure = "mail_unavailable"
		return
	}
	n, err := microsoftReadNative(env, account)
	if err != nil {
		result.Failure = "account_unavailable"
		return
	}
	grant := microsoftGranted(strings.Fields(n.mcpAllowed))
	if !grant["Mail.Read"] && !grant["Mail.ReadWrite"] {
		result.Failure = "read_not_granted"
		return
	}
	adapter, ok := env.Tool("microsoft-native")
	pin := n.pin(account)
	cmd, configured := microsoftMCPCommand(env, MicrosoftApp{ClientID: n.mcpClient, TenantID: n.mcpTenant}, microsoftMCPDir+"/"+account, n.mcpAllowed, pin)
	if !ok || !pin.valid() || !configured {
		result.Failure = "tool_unavailable"
		return
	}
	cmd.Path, cmd.Args = adapter, []string{"mail-read"}
	request := map[string]any{"client_id": n.mcpClient, "tenant_id": n.mcpTenant, "folders": folders}
	if pin.home != "" {
		request["home_account_id"] = pin.home
	} else {
		request["address"] = pin.username
	}
	body, _ := json.Marshal(request)
	data, err := env.runBounded(ctx, cmd, bytes.NewReader(body), 64<<10)
	var ans struct {
		State    string
		Messages []mailEnvelope
		Folders  []mailFolder
	}
	if microsoftRulePauses(env, account) {
		result.Failure = "site_rule"
		return
	}
	result.Failure = mailReadFailed(ctx)
	if err != nil || json.Unmarshal(data, &ans) != nil {
		return
	}
	switch ans.State {
	case "refused", "expired":
		result.Failure = "credentials_rejected"
	case "read_only":
		result.Failure = "read_not_granted"
	case "throttled", "no_mailbox", "access_refused", "outside_tenant":
		result.Failure = ans.State
	case "unreachable":
		result.Failure = "server_unreachable"
	case "ok":
		if folders && ans.Folders != nil && len(ans.Folders) <= len(mailRoles) {
			for _, f := range ans.Folders {
				if !validDraftMicrosoftID(f.ID) || !draftHeader(f.Name, 2048) || len(f.Roles) != 1 || !validMailRole(f.Roles[0]) {
					return
				}
			}
			result.Folders, result.Failure = &ans.Folders, ""
		} else if !folders && ans.Messages != nil && len(ans.Messages) <= 10 {
			for i, message := range ans.Messages {
				if !validDraftMicrosoftID(message.ID) {
					return
				}
				ans.Messages[i] = cleanMailEnvelope(message)
			}
			result.Messages, result.Failure = &ans.Messages, ""
		}
	}
}
