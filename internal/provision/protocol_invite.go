package provision

import (
	"encoding/json"

	"github.com/open-habitat/open-habitat/internal/invitation"
	"github.com/open-habitat/open-habitat/internal/subject"
)

const (
	OpInviteMint           = invitation.Mint
	OpInviteList           = invitation.List
	OpInviteRevoke         = invitation.Revoke
	GrantInvite            = "invite"
	GrantRevoked   Failure = "grant_revoked"
	InviteFull     Failure = "invite_full"
	MaxInvites             = 16
)

type InviteRequest = invitation.Request
type InviteRow = invitation.Row
type InviteReply = invitation.Reply

func validInviteID(s string) bool   { return invitation.ValidID(s) }
func validInviteNote(s string) bool { return invitation.ValidNote(s) }

func inviteOperation(op string) bool {
	return op == OpInviteMint || op == OpInviteList || op == OpInviteRevoke
}

func parseInviteRequest(raw map[string]json.RawMessage, r Request) (Request, error) {
	for k := range raw {
		switch k {
		case "version", "operation", "provider", "id", "invite":
		default:
			return Request{}, ErrInvalid
		}
	}
	if r.Version != 1 || r.Provider != subject.ProviderLocal || !subject.Local(r.ID) {
		return Request{}, ErrInvalid
	}
	switch r.Operation {
	case OpInviteList:
		if _, present := raw["invite"]; present {
			return Request{}, ErrInvalid
		}
	case OpInviteMint, OpInviteRevoke:
		x := r.Invite
		fields, err := object(raw["invite"], "id", "note", "administrator")
		if err != nil || x == nil || string(fields["administrator"]) != "true" && string(fields["administrator"]) != "false" {
			return Request{}, ErrInvalid
		}
		if r.Operation == OpInviteMint {
			if fields["id"] != nil || string(fields["note"]) == "null" || !validInviteNote(x.Note) {
				return Request{}, ErrInvalid
			}
		} else if !validInviteID(x.ID) || fields["note"] != nil || x.Administrator {
			return Request{}, ErrInvalid
		}
	}
	return r, nil
}

func parseInviteReply(raw map[string]json.RawMessage, r Reply) (Reply, error) {
	if len(raw) != 2 || r.Invites == nil {
		return Reply{}, ErrInvalid
	}
	p := r.Invites
	fields, err := objectSized(raw["invites"], MaxReply, "rows", "enabled", "secret")
	if err != nil || string(fields["enabled"]) != "true" && string(fields["enabled"]) != "false" {
		return Reply{}, ErrInvalid
	}
	rows, err := checkArray(fields["rows"], "rows")
	if err != nil || len(rows) > MaxInvites {
		return Reply{}, ErrInvalid
	}
	if fields["secret"] != nil && (!validGrantSecret(p.Secret) || !p.Enabled || len(rows) != 1 || p.Rows[0].State != "open") {
		return Reply{}, ErrInvalid
	}
	seen := map[string]bool{}
	for i, row := range p.Rows {
		f, err := object(rows[i], "id", "note", "administrator", "actor", "expires", "state")
		if err != nil || string(f["administrator"]) != "true" && string(f["administrator"]) != "false" || string(f["note"]) == "null" || !validInviteID(row.ID) || seen[row.ID] || !validInviteNote(row.Note) || !subject.Local(row.Actor) || !validStamp(row.Expires) {
			return Reply{}, ErrInvalid
		}
		switch row.State {
		case "open", "used", "revoked":
		default:
			return Reply{}, ErrInvalid
		}
		seen[row.ID] = true
	}
	return r, nil
}
