//go:build linux

package daemon

import (
	"errors"
	"os"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

// formerWorkspaceOrigin recognizes only a browser origin recorded when this
// registered sibling checkout was a workspace. It does not alias workspace IDs
// for creation, editing or deletion: the caller must already hold an origin.
func formerWorkspaceOrigin(cfg transport.Config, home string, p worktreePlace, origin browserOrigin) bool {
	fd, ok := formerWorkspaceOriginFD(cfg, home, p, origin)
	if ok {
		unix.Close(fd)
	}
	return ok
}

func formerWorkspaceOriginFD(cfg transport.Config, home string, p worktreePlace, origin browserOrigin) (int, bool) {
	if origin.Cwd != p.Path || filepath.Dir(p.Path) != filepath.Join(home, "src") {
		return -1, false
	}
	fd, err := openPlace(home, p)
	if err != nil {
		return -1, false
	}
	state, id, _ := metadata(unix.Openat2, fd)
	if state == "error" || origin.Workspace != workspaceIDOf(cfg, Workspace{Name: filepath.Base(p.Path), WorkspaceID: id}) {
		unix.Close(fd)
		return -1, false
	}
	return fd, true
}

type browserOriginMarker interface {
	browserOrigin() (browserOrigin, error)
	markBrowser(string, string) error
}

// normalizeContinuationOrigin runs only under the native ownership fence and
// controller lock. A failed fsync may already have changed the marker: align
// the handle to verified readback, or restore the original after a torn write.
// A failed restoration remains an explicit refusal, never permission to start.
func normalizeContinuationOrigin(marker browserOriginMarker, origin *continuationOrigin, old *conversation) error {
	if origin.resolvedWorkspace == origin.Workspace {
		return nil
	}
	target := browserOrigin{Workspace: origin.resolvedWorkspace, Cwd: origin.Cwd}
	if err := marker.markBrowser(target.Workspace, target.Cwd); err != nil {
		observed, readErr := marker.browserOrigin()
		if readErr == nil && observed == target {
			if old != nil {
				old.workspace = target.Workspace
			}
		} else if readErr != nil || observed != origin.browserOrigin {
			err = errors.Join(err, marker.markBrowser(origin.Workspace, origin.Cwd))
		}
		return err
	}
	origin.Workspace = target.Workspace
	if old != nil {
		old.workspace = target.Workspace
	}
	return nil
}

// originWorkspaceFD preserves the old origin for continuation while resolving
// its checkout through today's bidirectional Git registry. Ownership, cwd and
// native-history proofs remain the continuation caller's responsibility.
func (c *ConversationController) originWorkspaceFD(origin browserOrigin) (*os.File, string, string, error) {
	ws, cwd, err := c.workspaceFD(origin.Workspace)
	if err == nil {
		return ws, cwd, origin.Workspace, nil
	}
	observation := c.discover(c.cfg)
	if observation.State != "present" {
		return nil, "", "", err
	}
	for _, entry := range observation.Entries {
		if entry.Metadata == "error" {
			continue
		}
		places, _ := readWorktreePlaces(c.home, entry, workspaceIDOf(c.cfg, entry))
		for _, p := range places {
			if fd, ok := formerWorkspaceOriginFD(c.cfg, c.home, p, origin); ok {
				ws := os.NewFile(uintptr(fd), "worktree")
				c.mu.Lock()
				admitted := c.admits(ws, p.Path)
				c.mu.Unlock()
				if !admitted {
					ws.Close()
					return nil, "", "", errors.New("workspace busy")
				}
				return ws, p.Path, p.ID, nil
			}
		}
	}
	return nil, "", "", errors.New("workspace unavailable")
}
