//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"path/filepath"
	"slices"
)

// Protected Microsoft connections (ADR 0049) live in the person's secrets
// companion, not in this catalog: the daemon holds no account, grant or
// choice of theirs. All it does is name the relay in Pi's mcp.json, where
// conversations and workers alike find it, while the person has the
// experiment on. The entry is a way to ask, not a permission; without it the
// companion's use socket answers the same UID just the same.
const microsoftProtectedServer = "ms-protected"

func microsoftProtectedEntry(relay string) map[string]any {
	return map[string]any{
		"command":     relay,
		"args":        []string{"mcp-relay", "microsoft-protected"},
		"description": "SharePoint and Outlook through the person's protected Microsoft connections. Start from list_connections; personal permissions and the site's Microsoft 365 ceiling both apply. If the site refuses an action, tell the person and do not try a different route.",
	}
}

func microsoftProtectedCalendarSkill() SkillAccount {
	return SkillAccount{Address: "Protected Microsoft", Label: "Outlook calendar", Kinds: []string{"calendar"}, Body: `For Outlook calendar reads, start with the protected Microsoft relay (` + "`ms-protected`" + `): call
` + "`list_connections`" + ` to match the person's account and organisation. Use the
matching protected connection even if the same account has an older Microsoft
connection below. If ` + "`calendar_read`" + ` is missing from its granted switches,
report missing Microsoft consent; if granted but not allowed, ask the person
to choose Calendar reading in Settings → Data for agents. Do not use the older
connection in either case, or retry there after a protected refusal.
Use ` + "`list_events`" + `, ` + "`read_event`" + ` and ` + "`calendar_availability`" + ` with the person's time zone.
A partial result cannot establish that the person is free. The protected
calendar is read-only.`}
}

// ownsMicrosoftProtected recognises the entry by what it runs, so one the
// person made under the same name is left alone.
func ownsMicrosoftProtected(raw json.RawMessage) bool {
	var entry struct {
		Command string   `json:"command"`
		Args    []string `json:"args"`
	}
	return raw != nil && json.Unmarshal(raw, &entry) == nil && filepath.Base(entry.Command) == "open-habitat" && slices.Equal(entry.Args, []string{"mcp-relay", "microsoft-protected"})
}

// SyncMicrosoftProtected makes mcp.json name the relay exactly when on.
func SyncMicrosoftProtected(ctx context.Context, env Env, on bool) error {
	if on && (env.Relay == "" || !filepath.IsAbs(env.Relay)) {
		return ToolFailed
	}
	piMCPNative.Lock()
	defer piMCPNative.Unlock()
	root, servers, err := microsoftPiServers(env)
	if err != nil {
		return err
	}
	want, _ := json.Marshal(microsoftProtectedEntry(env.Relay))
	changed, present := false, false
	for name, raw := range servers {
		switch {
		case on && name == microsoftProtectedServer && sameEntry(raw, want):
			present = true
		case ownsMicrosoftProtected(raw):
			delete(servers, name)
			changed = true
		case folded(name) == folded(microsoftProtectedServer) && on:
			return ToolFailed // the person's own server has the name
		}
	}
	if on && !present {
		servers[microsoftProtectedServer] = want
		changed = true
	}
	if !changed {
		return nil
	}
	return writePiServers(ctx, env, "register", root, servers)
}
