//go:build linux

package host

import (
	"context"
	"errors"
	"os"

	"github.com/open-habitat/open-habitat/internal/provision"
	"golang.org/x/sys/unix"
)

// RevokeLocalOwner is deliberate root maintenance, not a broker operation the
// gateway may request. The durable gateway deny replaces a site-wide fence:
// only this subject must close, and it stays closed across either process dying.
func RevokeLocalOwner(ctx context.Context, id string) (provision.LinkOwner, error) {
	lock, err := OpenOperationLock(ctx)
	if err != nil {
		return provision.LinkOwner{}, err
	}
	defer lock.Close()
	if b, e := readPrivateAt(lock.fd, "active.json", lock.owner); e == nil {
		var prior Operation
		if decodeOperation(b, &prior) != nil || prior.Status != "completed" || lock.matchReceipt(prior) != nil {
			return provision.LinkOwner{}, ErrRecovery
		}
	} else if !errors.Is(e, os.ErrNotExist) && e != unix.ENOENT {
		return provision.LinkOwner{}, e
	}
	return revokeLocalOwner(ctx, id, provision.InspectLinkOwner, provision.RevokeLinkOwner, control)
}

func revokeLocalOwner(ctx context.Context, id string, inspect, publish func(context.Context, string) (provision.LinkOwner, error), exchange func(context.Context, any, any) error) (provision.LinkOwner, error) {
	owner, err := inspect(ctx, id)
	if err != nil {
		return owner, err
	}
	var ack struct {
		OK bool `json:"ok"`
	}
	if err = exchange(ctx, map[string]any{"operation": "access_deny_local_owner", "subject": id}, &ack); err != nil || !ack.OK {
		return owner, ErrNativeApply
	}
	if owner, err = publish(ctx, id); err != nil {
		return owner, err
	}
	// The broker observes the new epoch and stops only the units its committed
	// revocation record names. Repeating after a lost reply repeats those stops.
	if err = stopRevoked(ctx, exchange); err != nil {
		return owner, err
	}
	return owner, nil
}
