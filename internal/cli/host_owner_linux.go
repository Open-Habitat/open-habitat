//go:build linux

package cli

import (
	"context"
	"errors"
	"time"

	"github.com/open-habitat/open-habitat/internal/host"
	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/subject"
)

var inspectLinkOwner = provision.InspectLinkOwner
var revokeLocalOwner = host.RevokeLocalOwner

func hostOwnerCommand(args []string) (any, error) {
	const shape = "expected host owner revoke <local:subject> [--dry-run]; find the subject with admin access list --json"
	if len(args) < 2 || args[0] != "revoke" || !subject.Local(args[1]) || len(args) > 3 || len(args) == 3 && args[2] != "--dry-run" {
		return nil, usage(shape)
	}
	if signInLink.euid() != 0 {
		return nil, system("permission_denied", "root required to revoke a link owner's access")
	}
	_, source, err := signInLink.site("/etc/open-habitat/site.json")
	if err != nil {
		return nil, hostError(err)
	}
	if source != host.SignInLocal && source != host.SignInOIDC {
		return nil, &cliError{code: "sign_in_source_not_local", message: "owner revocation requires a local sign-in installation", exit: 1}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	dry := len(args) == 3
	call := revokeLocalOwner
	if dry {
		call = inspectLinkOwner
	}
	owner, err := call(ctx, args[1])
	if err != nil {
		switch {
		case errors.Is(err, provision.ErrLinkOwner):
			return nil, &cliError{code: "not_link_owner", message: "subject is not a committed link owner or a previously revoked local owner; inspect admin access list --json", exit: 1}
		case errors.Is(err, provision.ErrOwnerOtherAdmission):
			return nil, &cliError{code: "owner_other_admission", message: "another source admits this owner; remove that admission through host apply first, then retry", exit: 1}
		default:
			return nil, system("owner_revocation_incomplete", "owner revocation could not finish; access may already be denied; inspect host check and the broker journal, then retry this exact subject (never substitute the new owner); no Linux account or files were deleted")
		}
	}
	data := map[string]any{"subject": owner.Subject, "account": owner.Account, "already_revoked": owner.Revoked, "account_preserved": true, "files_preserved": true}
	if dry {
		return envelope(map[string]any{"dry_run": true, "would": []any{map[string]any{"action": "revoke", "resource": "local-owner-access", "input": data, "known_effects": []string{"end Habitat sessions", "end outstanding recovery link", "remove link admission", "stop Habitat daemon and sockets; preserve Linux account and files"}}}}), nil
	}
	data["revoked"] = true
	return envelope(data), nil
}
