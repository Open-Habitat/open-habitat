//go:build linux

package daemon

import (
	"errors"
	"os"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

var errSubscriptionCheckout = errors.New("workspace sign-in cannot be resolved from this checkout")

// subscriptionCheckout names the Git common directory of an already pinned
// checkout. It is not a workspace ID supplied by the browser or a remote URL.
// A moved/replaced common directory must be reviewed as a changed checkout.
// Keep the workspace ID too, so loss of the proof never becomes personal.
type subscriptionCheckout struct {
	WorkspaceID string
	Device      uint64
	Inode       uint64
	Plain       bool           // no Git common directory yet
	Root        workspaceInode // pinned main workspace directory, also after git init
}

// resolveSubscriptionCheckout uses the same bidirectional Git registry proof
// as the worktree conversation launcher, additionally checking commondir. A
// .git file that merely points to a worktrees entry is insufficient: Git uses
// the commondir file in that entry to decide which repository it actually opens.
func resolveSubscriptionCheckout(cfg transport.Config, d Discovery, id string, checkout *os.File) (subscriptionCheckout, error) {
	if d.State != "present" || checkout == nil || !idPattern.MatchString(id) {
		return subscriptionCheckout{}, errSubscriptionCheckout
	}
	checkoutStat, err := stat(int(checkout.Fd()))
	if err != nil || checkoutStat.Uid != uint32(cfg.UID) || checkoutStat.Mode&unix.S_IFMT != unix.S_IFDIR {
		return subscriptionCheckout{}, errSubscriptionCheckout
	}
	src, _, err := workspaceSource(cfg)
	if err != nil {
		return subscriptionCheckout{}, errSubscriptionCheckout
	}
	defer unix.Close(src)

	var found subscriptionCheckout
	for _, workspace := range d.Entries {
		if workspace.Kind != "git_main_worktree" || workspace.Error != "" || workspace.Metadata == "error" {
			continue
		}
		wid := workspaceIDOf(cfg, workspace)
		var worktree worktreePlace
		if wid != id {
			places, ok := readWorktreePlaces(cfg.Home, workspace, wid)
			if !ok {
				return subscriptionCheckout{}, errSubscriptionCheckout
			}
			for _, place := range places {
				if place.ID != id {
					continue
				}
				if worktree.Entry != "" || uint64(checkoutStat.Dev) != place.dev || checkoutStat.Ino != place.ino {
					return subscriptionCheckout{}, errSubscriptionCheckout
				}
				worktree = place
			}
			if worktree.Entry == "" {
				continue
			}
		}
		if found.WorkspaceID != "" {
			return subscriptionCheckout{}, errSubscriptionCheckout
		}
		common, err := subscriptionCommonDirectory(cfg, src, workspace, int(checkout.Fd()), checkoutStat, worktree)
		if err != nil {
			return subscriptionCheckout{}, errSubscriptionCheckout
		}
		found = subscriptionCheckout{WorkspaceID: wid, Device: uint64(common.Dev), Inode: common.Ino, Root: workspaceInode{workspace.dev, workspace.ino}}
	}
	if found.WorkspaceID == "" {
		return subscriptionCheckout{}, errSubscriptionCheckout
	}
	return found, nil
}

func subscriptionCommonDirectory(cfg transport.Config, src int, workspace Workspace, checkout int, checkoutStat unix.Stat_t, worktree worktreePlace) (unix.Stat_t, error) {
	main, mainStat, err := openWorkspace(src, workspace.Name)
	if err != nil {
		return unix.Stat_t{}, err
	}
	defer unix.Close(main)
	if uint64(mainStat.Dev) != workspace.dev || mainStat.Ino != workspace.ino || mainStat.Uid != uint32(cfg.UID) || (worktree.Entry == "" && !same(mainStat, checkoutStat)) {
		return unix.Stat_t{}, errSubscriptionCheckout
	}
	common, err := dir(unix.Openat2, main, ".git", true)
	if err != nil {
		return unix.Stat_t{}, err
	}
	defer unix.Close(common)
	st, err := stat(common)
	if err != nil || st.Uid != uint32(cfg.UID) {
		return unix.Stat_t{}, errSubscriptionCheckout
	}
	// A separate commondir can also redirect the main checkout itself.
	if _, state := readSmall(unix.Openat2, common, "commondir", 16); state != "missing" {
		return unix.Stat_t{}, errSubscriptionCheckout
	}
	if worktree.Entry != "" {
		admin, err := dir(unix.Openat2, common, "worktrees/"+worktree.Entry, true)
		if err != nil {
			return unix.Stat_t{}, err
		}
		defer unix.Close(admin)
		a, err := stat(admin)
		if err != nil || a.Uid != uint32(cfg.UID) || !gitfileNames(checkout, worktree.Path, a) {
			return unix.Stat_t{}, errSubscriptionCheckout
		}
		rel, state := readSmall(unix.Openat2, admin, "commondir", 16)
		if state != "valid" || (string(rel) != "../..\n" && string(rel) != "../..") {
			return unix.Stat_t{}, errSubscriptionCheckout
		}
	}
	return st, nil
}
