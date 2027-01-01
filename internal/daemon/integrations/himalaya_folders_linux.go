//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"slices"
	"strings"

	"golang.org/x/sys/unix"
)

var mailRoles = []string{"inbox", "drafts", "archive", "sent", "trash"}

func validMailRole(role string) bool { return slices.Contains(mailRoles, role) }

// A server role is evidence; a stored native alias fills a missing role.
// Keep multiple reported matches visible rather than guessing between them.
func imapFolders(data []byte, a PasswordAccount) ([]mailFolder, bool) {
	var reply struct {
		Mailboxes []struct {
			Name       string
			Attributes []string
		}
	}
	if json.Unmarshal(data, &reply) != nil || reply.Mailboxes == nil {
		return nil, false
	}
	out := make([]mailFolder, 0, len(reply.Mailboxes))
	reported := map[string]bool{}
	for _, m := range reply.Mailboxes {
		if m.Name == "" || !draftHeader(m.Name, 512) || slices.ContainsFunc(m.Attributes, func(s string) bool { return strings.EqualFold(s, `\Noselect`) || strings.EqualFold(s, `\NonExistent`) }) {
			continue
		}
		item := mailFolder{ID: m.Name, Name: m.Name}
		for _, role := range mailRoles {
			if role == "inbox" && strings.EqualFold(m.Name, "INBOX") || slices.ContainsFunc(m.Attributes, func(s string) bool { return strings.EqualFold(s, `\`+role) }) {
				reported[role] = true
				item.Roles = append(item.Roles, role)
			}
		}
		out = append(out, item)
	}
	for i := range out {
		for _, role := range mailRoles[1:] {
			if !reported[role] && a.Mailboxes[role] == out[i].Name {
				out[i].Roles = append(out[i].Roles, role)
			}
		}
	}
	return out, true
}

func (h *himalaya) setMailboxRole(ctx context.Context, env Env, address, role, name string) error {
	a, err := h.read(env, address)
	if err != nil {
		return err
	}
	tool, ok := env.Tool("himalaya")
	if !ok {
		return ToolFailed
	}
	path := procPath(env.Home, splitPath(himalayaDir)...) + "/" + address + ".toml"
	probe, cancel := context.WithTimeout(ctx, mailReadBudget)
	defer cancel()
	data, err := env.runBounded(probe, Command{Path: tool, Args: []string{"--config", path, "--account", address, "--log-level", "off", "imap", "list", "--all", "--json"}}, nil, 128<<10)
	folders, ok := imapFolders(data, PasswordAccount{})
	if err != nil || !ok {
		return ServerUnreachable
	}
	selectable := false
	for _, f := range folders {
		if slices.Contains(f.Roles, role) {
			return InvalidAccount
		}
		selectable = selectable || f.Name == name
	}
	if !selectable {
		return InvalidAccount
	}
	if a.Mailboxes == nil {
		a.Mailboxes = map[string]string{}
	}
	a.Mailboxes[role] = name
	dir, err := openHomeDir(env.Home, false, splitPath(himalayaDir)...)
	if err != nil {
		return err
	}
	defer unix.Close(dir)
	// LIST above already checked credential and selection. Do not involve SMTP.
	return h.install(probe, env, dir, a, true)
}
