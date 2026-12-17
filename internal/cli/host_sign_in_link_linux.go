//go:build linux

package cli

import (
	"bytes"
	"context"
	"errors"
	"net"
	"os"
	"path/filepath"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/host"
	"github.com/open-habitat/open-habitat/internal/provision"
)

// signInLinkHost is what `host sign-in-link` reaches on the host: root's
// site file, the broker's state and the journal. Tests replace it; the
// command itself has no flag or environment override for any of them.
type signInLinkHost struct {
	euid    func() int
	site    func(path string) (origin string, local bool, err error)
	preview func(ctx context.Context, suggested string) (provision.SignInGrant, error)
	mint    func(ctx context.Context, suggested string) (provision.SignInGrant, error)
	// invoker is the account that ran sudo, the name a setup link suggests.
	invoker func() string
	record  func(line []byte) error
}

var signInLink = signInLinkHost{
	euid: os.Geteuid,
	site: func(path string) (string, bool, error) {
		s, e := host.LoadSite(path)
		if e != nil {
			return "", false, e
		}
		return s.Gateway.Origin, s.PasskeySignIn(), nil
	},
	preview: provision.PreviewSignInGrant,
	mint:    provision.MintSignInGrant,
	invoker: func() string { return os.Getenv("SUDO_USER") },
	record:  journalRecord,
}

// journalRecord writes one line into the system journal through its native
// socket, under the product's identifier. The broker's journal carries what
// the broker did; a link is minted by this command, which no unit runs, so
// it records that itself. The line never carries the link.
func journalRecord(line []byte) error {
	c, e := net.DialTimeout("unixgram", "/run/systemd/journal/socket", 2*time.Second)
	if e != nil {
		return e
	}
	defer c.Close()
	_ = c.SetDeadline(time.Now().Add(2 * time.Second))
	_, e = c.Write(append(append([]byte("PRIORITY=6\nSYSLOG_IDENTIFIER=open-habitat\nMESSAGE="), bytes.TrimRight(line, "\n")...), '\n'))
	return e
}

// hostSignInLinkCommand mints root's one-time sign-in link (ADR 0041) and
// prints it. The link is the only copy of its secret: the broker keeps a
// hash, and nothing here logs it.
func hostSignInLinkCommand(args []string) (any, error) {
	const shape = "expected host sign-in-link [--site /absolute/site.json] [--dry-run]"
	path, dry, sited := "/etc/open-habitat/site.json", false, false
	for i := 0; i < len(args); i++ {
		switch args[i] {
		case "--site":
			if sited || i+1 >= len(args) || !filepath.IsAbs(args[i+1]) || filepath.Clean(args[i+1]) != args[i+1] || args[i+1] == "/" {
				return nil, usage(shape)
			}
			i++
			path, sited = args[i], true
		case "--dry-run":
			if dry {
				return nil, usage("--dry-run given twice; " + shape)
			}
			dry = true
		default:
			return nil, usage(shape)
		}
	}
	h := signInLink
	if h.euid() != 0 {
		return nil, system("permission_denied", "root required: a sign-in link gives its holder an account, so only root makes one")
	}
	origin, local, e := h.site(path)
	if e != nil {
		return nil, hostError(e)
	}
	if !local {
		return nil, &cliError{code: "sign_in_source_not_local", message: "this installation signs people in through GitHub (gateway.sign_in is not local), so a sign-in link would open nothing; nothing was written", exit: 1}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	failed := func(e error) error {
		if errors.Is(e, provision.ErrGrantOwnerDrift) {
			return &cliError{code: "owner_binding_drift", message: "the owner's account is outside the installation's identity pool; nothing was written; inspect it with host check", exit: 1}
		}
		if errors.Is(e, provision.ErrGrantWrite) {
			return system("sign_in_link_uncertain", "writing the new link failed part-way and no link was handed out; an earlier link may or may not still work; fix the storage fault the system journal names and run host sign-in-link again, which settles it")
		}
		return system("broker_state_unavailable", "cannot use the broker's state: it is missing, mid-change or held by another operation; nothing was written; run host check, and apply the site first on a new installation")
	}
	if dry {
		g, e := h.preview(ctx, h.invoker())
		if e != nil {
			return nil, failed(e)
		}
		data := map[string]any{"dry_run": true, "kind": g.Kind, "valid_minutes": int(provision.GrantLifetime / time.Minute), "would_replace_earlier_link": g.Replaced}
		if g.Kind == provision.GrantRecovery {
			data["account"] = g.Account
		} else if g.Suggested != "" {
			data["suggested_account"] = g.Suggested
		}
		return envelope(data), nil
	}
	g, e := h.mint(ctx, h.invoker())
	if e != nil {
		return nil, failed(e)
	}
	data := map[string]any{
		"kind":                  g.Kind,
		"link":                  origin + "/setup#" + g.Secret,
		"expires_at":            g.Expires,
		"valid_minutes":         int(provision.GrantLifetime / time.Minute),
		"single_use":            true,
		"replaced_earlier_link": g.Replaced,
	}
	if g.Kind == provision.GrantRecovery {
		data["account"] = g.Account
	} else if g.Suggested != "" {
		data["suggested_account"] = g.Suggested
	}
	out := envelope(data)
	warnings := []any{map[string]any{"code": "link_is_a_credential", "message": "whoever opens this link first gets the account.", "fix_suggestion": "Open it yourself now, send it to nobody else, and run host sign-in-link again if it may have leaked: a new link ends this one."}}
	var line bytes.Buffer
	fields := []any{"outcome", "minted", "grant", g.Kind, "replaced", g.Replaced, "expires", g.Expires}
	if g.Account != "" {
		fields = append(fields, "user", g.Account)
	}
	diagnostic.New(&line, "host").Info("sign_in_link", fields...)
	if h.record(line.Bytes()) != nil {
		warnings = append(warnings, map[string]any{"code": "journal_unavailable", "message": "the link was made, but the system journal did not take the record of it.", "fix_suggestion": "Note this command in your own change record; the broker's journal still records the link's use."})
	}
	out["warnings"] = warnings
	return out, nil
}
