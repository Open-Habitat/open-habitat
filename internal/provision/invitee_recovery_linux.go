//go:build linux

package provision

import (
	"encoding/json"
	"errors"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

// Keep one record per invitee. Owner operations and invitations neither
// depend on this file nor replace its links.
const inviteeRecoveryState = "sign-in-invitee-recoveries.json"

var (
	ErrRecoveryPersonNotFound  = errors.New("no committed binding for the account")
	ErrRecoveryPersonNotLocal  = errors.New("the account does not use local passkeys")
	ErrRecoveryPersonSuspended = errors.New("the account is not admitted for local recovery")
	ErrRecoveryPersonRemoving  = errors.New("the account is scheduled for removal")
	ErrRecoveryPersonDrift     = errors.New("the account is outside the identity pool")
	ErrRecoveryState           = errors.New("invitee recovery state is unreadable")
	ErrRecoveryOIDC            = errors.New("invitee recovery is disabled by organisation sign-in")
)

func readInviteeRecoveries(fd int, owner uint32) ([]grantFile, error) {
	if absent(fd, inviteeRecoveryState) {
		return []grantFile{}, nil
	}
	b, err := readAt(fd, inviteeRecoveryState, owner)
	if err != nil {
		return nil, ErrRecoveryState
	}
	var raw []json.RawMessage
	if json.Unmarshal(b, &raw) != nil || raw == nil || len(raw) > MaxRuntimeAdmission {
		return nil, ErrRecoveryState
	}
	grants := make([]grantFile, 0, len(raw))
	ids, hashes := map[string]bool{}, map[string]bool{}
	for _, row := range raw {
		g, err := decodeGrant(row)
		if err != nil || g.Kind != GrantRecovery || ids[g.ID] || hashes[g.Hash] {
			return nil, ErrRecoveryState
		}
		ids[g.ID], hashes[g.Hash] = true, true
		grants = append(grants, g)
	}
	return grants, nil
}

func writeInviteeRecoveries(fd int, grants []grantFile) error {
	if len(grants) > MaxRuntimeAdmission {
		return ErrInvalid
	}
	if err := unix.Unlinkat(fd, inviteeRecoveryState+".next", 0); err != nil && err != unix.ENOENT {
		return err
	}
	return replace(fd, inviteeRecoveryState, marshal(grants))
}

// Invitees are admitted through the runtime source. The switch controls
// making and accepting invitations, not access for people who joined.
func (a allowFile) inviteeAdmission(id string) string {
	for _, x := range a.Runtime {
		if x.ID == id {
			return x.State
		}
	}
	return ""
}

func planInviteeRecovery(fd int, owner uint32, cfg brokerConfig, a allowFile, l ledgerFile, g grantFile, person string, at time.Time) (grantFile, []grantFile, bool, error) {
	if a.OIDCAdmission {
		return grantFile{}, nil, false, ErrRecoveryOIDC
	}
	var b binding
	for _, candidate := range l.Bindings {
		if candidate.Username == person {
			b = candidate
			break
		}
	}
	switch {
	case b.ID == "":
		return grantFile{}, nil, false, ErrRecoveryPersonNotFound
	case !subject.Local(b.ID):
		return grantFile{}, nil, false, ErrRecoveryPersonNotLocal
	case a.removal(b.ID) != nil:
		return grantFile{}, nil, false, ErrRecoveryPersonRemoving
	case a.inviteeAdmission(b.ID) != "admitted":
		return grantFile{}, nil, false, ErrRecoveryPersonSuspended
	case b.UID < cfg.UIDMin || b.UID > cfg.UIDMax:
		return grantFile{}, nil, false, ErrRecoveryPersonDrift
	}
	grants, err := readInviteeRecoveries(fd, owner)
	if err != nil {
		return grantFile{}, nil, false, err
	}
	g.Kind, g.ID, g.Username = GrantRecovery, b.ID, b.Username
	keep := grants[:0]
	replaced := false
	for _, previous := range grants {
		if previous.ID == g.ID {
			replaced = previous.Redeemed == "" && at.Before(previous.expires())
		} else if a.inviteeAdmission(previous.ID) != "" {
			keep = append(keep, previous)
		}
	}
	return g, keep, replaced, nil
}
