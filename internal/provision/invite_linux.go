//go:build linux

package provision

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"slices"
	"time"

	"github.com/open-habitat/open-habitat/internal/invitation"
	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

const inviteState = "sign-in-invites.json"
const InviteLifetime = invitation.Lifetime

// Keep a bounded tail of expired hashes so a late visitor gets an expiry
// message rather than an invalid-link message after the next invite is made.
const maxInviteRecords = 2 * MaxInvites

// Claim is the subject of the last creation attempt, written before any
// account work. Once that subject is bound, the grant is used even if a
// crash prevented writing Used. Removal records Used before dropping that
// binding, so a deleted person cannot make their invite live again.
type inviteGrant struct {
	ID            string `json:"id"`
	Hash          string `json:"hash"`
	Note          string `json:"note,omitempty"`
	Administrator bool   `json:"administrator"`
	Actor         string `json:"actor"`
	Expires       string `json:"expires"`
	Claim         string `json:"claim,omitempty"`
	Used          bool   `json:"used,omitempty"`
	Revoked       bool   `json:"revoked,omitempty"`
}

func readInvites(fd int, owner uint32) ([]inviteGrant, error) {
	if absent(fd, inviteState) {
		return []inviteGrant{}, nil
	}
	b, err := readAt(fd, inviteState, owner)
	if err != nil {
		return nil, err
	}
	var raw []json.RawMessage
	if json.Unmarshal(b, &raw) != nil || raw == nil || len(raw) > maxInviteRecords {
		return nil, ErrInvalid
	}
	out := make([]inviteGrant, 0, len(raw))
	ids, hashes, claims := map[string]bool{}, map[string]bool{}, map[string]bool{}
	for _, row := range raw {
		var g inviteGrant
		if decode(row, &g, "id", "hash", "note", "administrator", "actor", "expires", "claim", "used", "revoked") != nil {
			return nil, ErrInvalid
		}
		hash, err := hex.DecodeString(g.Hash)
		if !validInviteID(g.ID) || ids[g.ID] || err != nil || len(hash) != 32 || hex.EncodeToString(hash) != g.Hash || hashes[g.Hash] || !validInviteNote(g.Note) || !subject.Local(g.Actor) || !validStamp(g.Expires) || g.Claim != "" && (!subject.Local(g.Claim) || claims[g.Claim]) || g.Used && (g.Claim == "" || g.Revoked) {
			return nil, ErrInvalid
		}
		ids[g.ID], hashes[g.Hash], claims[g.Claim] = true, true, true
		out = append(out, g)
	}
	return out, nil
}

func writeInvites(fd int, grants []inviteGrant) error {
	if err := unix.Unlinkat(fd, inviteState+".next", 0); err != nil && err != unix.ENOENT {
		return err
	}
	return replace(fd, inviteState, marshal(grants))
}

func grantBinding(l ledgerFile, id string) bool {
	return id != "" && slices.ContainsFunc(l.Bindings, func(b binding) bool { return b.ID == id })
}

func (g inviteGrant) expires() time.Time { t, _ := time.Parse(time.RFC3339, g.Expires); return t }

func (g inviteGrant) row(l ledgerFile) InviteRow {
	state := "open"
	if g.Used || grantBinding(l, g.Claim) {
		state = "used"
	} else if g.Revoked {
		state = "revoked"
	}
	return InviteRow{ID: g.ID, Note: g.Note, Administrator: g.Administrator, Actor: g.Actor, Expires: g.Expires, State: state}
}

func (w Writer) handleInvite(ctx context.Context, r Request) Reply {
	if ctx == nil || !w.valid() {
		return failure(StateUnavailable)
	}
	if _, err := EncodeRequest(r); err != nil {
		return failure(Invalid)
	}
	fd, err := lockedDir(ctx, w.Dir, w.owner)
	if err != nil {
		return failure(StateUnavailable)
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	a, l, _, _, _, err := committedState(ctx, fd, w.owner)
	if err != nil || ctx.Err() != nil {
		return failure(StateUnavailable)
	}
	// The gateway checks the role; the broker independently checks current
	// admission and that the caller has a committed local binding.
	if !grantBinding(l, r.ID) || !a.admits(r.ID) || a.removal(r.ID) != nil {
		return failure(Denied)
	}
	grants, err := readInvites(fd, w.owner)
	if err != nil {
		return failure(StateUnavailable)
	}
	at := w.removalNow().UTC().Truncate(time.Second)
	reply := InviteReply{Rows: []InviteRow{}, Enabled: a.RuntimeAdmission}
	switch r.Operation {
	case OpInviteList:
		for _, g := range grants {
			if at.Before(g.expires()) {
				reply.Rows = append(reply.Rows, g.row(l))
			}
		}
	case OpInviteMint:
		if !a.RuntimeAdmission {
			return failure(RuntimeDisabled)
		}
		live, expired := 0, 0
		for _, g := range grants {
			if at.Before(g.expires()) {
				live++
			} else {
				expired++
			}
		}
		if live >= MaxInvites {
			return failure(InviteFull)
		}
		// Stored in mint order: evict only the oldest expired rows.
		grants = slices.DeleteFunc(grants, func(g inviteGrant) bool {
			if expired > MaxInvites && !at.Before(g.expires()) {
				expired--
				return true
			}
			return false
		})
		var secret [grantSecretBytes]byte
		var id [16]byte
		if _, err := rand.Read(secret[:]); err != nil {
			return failure(StateUnavailable)
		}
		if _, err := rand.Read(id[:]); err != nil {
			return failure(StateUnavailable)
		}
		g := inviteGrant{ID: hex.EncodeToString(id[:]), Hash: grantHash(secret[:]), Note: r.Invite.Note, Administrator: r.Invite.Administrator, Actor: r.ID, Expires: stamp(at.Add(InviteLifetime))}
		if slices.ContainsFunc(grants, func(x inviteGrant) bool { return x.ID == g.ID || x.Hash == g.Hash }) {
			return failure(StateUnavailable)
		}
		if ctx.Err() != nil || writeInvites(fd, append(grants, g)) != nil {
			return failure(StateUnavailable)
		}
		reply.Rows, reply.Secret = []InviteRow{g.row(l)}, base64.RawURLEncoding.EncodeToString(secret[:])
	case OpInviteRevoke:
		i := slices.IndexFunc(grants, func(g inviteGrant) bool { return g.ID == r.Invite.ID })
		if i < 0 {
			return failure(GrantInvalid)
		}
		g := &grants[i]
		if !at.Before(g.expires()) {
			return failure(GrantExpired)
		}
		if g.row(l).State == "used" {
			return failure(GrantUsed)
		}
		if !g.Revoked {
			g.Revoked = true
			if ctx.Err() != nil || writeInvites(fd, grants) != nil {
				return failure(StateUnavailable)
			}
		}
		reply.Rows = []InviteRow{g.row(l)}
	}
	out := Reply{Version: 1, Invites: &reply}
	if _, err := EncodeReply(out); err != nil {
		return failure(StateUnavailable)
	}
	return out
}

func persistInviteUse(fd int, owner uint32, id string) error {
	grants, err := readInvites(fd, owner)
	if err != nil {
		return err
	}
	for i, g := range grants {
		if g.Claim == id && !g.Used && !g.Revoked {
			grants[i].Used = true
			return writeInvites(fd, grants)
		}
	}
	return nil
}
