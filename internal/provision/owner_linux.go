//go:build linux

package provision

import (
	"context"
	"errors"
	"os"
	"slices"

	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

var ErrLinkOwner = errors.New("subject is not a committed link owner or a revoked local binding")
var ErrOwnerOtherAdmission = errors.New("owner has another admission source; remove it through host apply first")

// LinkOwner names the exact binding root intends to revoke. Keeping the subject
// explicit makes a retry safe even after a new owner has joined.
type LinkOwner struct {
	Subject string `json:"subject"`
	Account string `json:"account"`
	Revoked bool   `json:"already_revoked"`
}

// InspectLinkOwner is root's read-only preflight; it grants no access.
func InspectLinkOwner(ctx context.Context, id string) (LinkOwner, error) {
	if os.Geteuid() != 0 {
		return LinkOwner{}, ErrInvalid
	}
	return changeLinkOwner(ctx, brokerState, 0, id, false)
}

// RevokeLinkOwner removes only root's link admission, preserving the ledger and
// native account. The caller must durably deny the subject in the gateway first,
// then ask the running broker to stop revoked listeners after this publication.
// This function is deliberately absent from the gateway's broker protocol.
func RevokeLinkOwner(ctx context.Context, id string) (LinkOwner, error) {
	if os.Geteuid() != 0 {
		return LinkOwner{}, ErrInvalid
	}
	return changeLinkOwner(ctx, brokerState, 0, id, true)
}

func changeLinkOwner(ctx context.Context, dir string, owner uint32, id string, apply bool) (LinkOwner, error) {
	if !subject.Local(id) {
		return LinkOwner{}, ErrLinkOwner
	}
	fd, err := lockedDir(ctx, dir, owner)
	if err != nil {
		return LinkOwner{}, err
	}
	defer unix.Close(fd)
	a, l, _, _, _, err := committedState(ctx, fd, owner)
	if err != nil {
		return LinkOwner{}, err
	}
	var result LinkOwner
	for _, b := range l.Bindings {
		if b.ID == id {
			result = LinkOwner{Subject: id, Account: b.Username, Revoked: a.revoked(id)}
			break
		}
	}
	if result.Subject == "" || (!a.linkAdmits(id) && !result.Revoked) {
		return LinkOwner{}, ErrLinkOwner
	}
	next := a
	next.Link = slices.DeleteFunc(slices.Clone(a.Link), func(x linkEntry) bool { return x.ID == id })
	if next.admits(id) {
		return LinkOwner{}, ErrOwnerOtherAdmission
	}
	if !apply || result.Revoked {
		return result, nil
	}
	if a.Epoch == ^uint64(0) {
		return LinkOwner{}, ErrInvalid
	}
	if err = ctx.Err(); err != nil {
		return LinkOwner{}, err
	}
	// End even an unused recovery grant before removing admission. A crash here
	// may require root to retry, but can never leave a link that revives this owner.
	if err = unix.Unlinkat(fd, grantState, 0); err != nil && err != unix.ENOENT {
		return LinkOwner{}, err
	}
	if err = durable(fd); err != nil {
		return LinkOwner{}, err
	}
	next.Epoch++
	next.Revoked = append(slices.Clone(a.Revoked), id)
	slices.Sort(next.Revoked)
	if err = replace(fd, "allowlist.json", marshal(next)); err != nil {
		return LinkOwner{}, err
	}
	return result, nil
}
