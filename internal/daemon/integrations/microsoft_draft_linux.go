//go:build linux

package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"strings"
)

func (m *microsoft) saveDraft(ctx context.Context, env Env, d mailDraft) (savedDraft, error) {
	if !m.native.TryLock() {
		return savedDraft{}, draftNotReady
	}
	defer m.native.Unlock()
	account, err := (&Catalog{env: env}).accountKey(m, d.Address, d.Tenant)
	if err != nil {
		return savedDraft{}, draftUnavailable
	}
	binding, err := microsoftBinding(env, account)
	if err != nil {
		return savedDraft{}, draftUnavailable
	}
	account = binding.Account
	server, _, err := microsoftServerOf(env, account)
	if err != nil || server.areas["mail"] == "" {
		return savedDraft{}, draftUnavailable
	}
	n, err := microsoftReadNative(env, account)
	if err != nil || !microsoftGranted(strings.Fields(n.mcpAllowed))["Mail.ReadWrite"] {
		return savedDraft{}, draftUnavailable
	}
	adapter, ok := env.Tool("microsoft-native")
	if !ok {
		return savedDraft{}, draftUnavailable
	}
	pin := n.pin(account)
	if !pin.valid() {
		return savedDraft{}, draftUnavailable
	}
	// Use the very same binding and cache as the mail MCP. No concurrent
	// refresh from the MCP, no new authorization level and no shared-write route.
	resume, err := m.pause(ctx)
	if err != nil {
		return savedDraft{}, draftNotReady
	}
	defer resume()
	cmd, ok := microsoftMCPCommand(env, MicrosoftApp{ClientID: n.mcpClient, TenantID: n.mcpTenant}, microsoftMCPDir+"/"+account, n.mcpAllowed, pin)
	if !ok {
		return savedDraft{}, draftUnavailable
	}
	cmd.Path, cmd.Args = adapter, []string{"mail-draft"}
	return withDraftReceipt(ctx, env.Home, microsoftMCPDir, microsoftName(d.Address, n.mcpTenant), d, func(mark string, repeat bool, _ draftReceipt) (savedDraft, error) {
		if ctx.Err() != nil {
			return savedDraft{}, draftNotReady
		}
		if check, err := microsoftBinding(env, account); err != nil || check.Key != binding.Key {
			return savedDraft{}, draftNotReady
		}
		request := map[string]any{
			"client_id": n.mcpClient, "tenant_id": n.mcpTenant,
			"mark": mark, "repeat": repeat,
		}
		if pin.home != "" {
			request["home_account_id"] = pin.home
		} else {
			request["address"] = pin.username
		}
		if !repeat {
			request["draft"] = d
		}
		data, _ := json.Marshal(request)
		out, err := env.runBounded(ctx, cmd, bytes.NewReader(data), 8192)
		var ans struct{ State, ID string }
		if err != nil || json.Unmarshal(out, &ans) != nil {
			return savedDraft{}, draftUnknown
		}
		switch ans.State {
		case "not_attempted":
			return savedDraft{}, draftNotReady
		case "not_found":
			return savedDraft{}, draftGone
		case "ok":
			if validDraftMicrosoftID(ans.ID) {
				return savedDraft{ID: ans.ID, Mailbox: "Drafts"}, nil
			}
		}
		return savedDraft{}, draftUnknown
	})
}
