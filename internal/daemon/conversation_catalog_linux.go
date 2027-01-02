//go:build linux

package daemon

import (
	"path/filepath"
	"strings"

	"github.com/open-habitat/open-habitat/internal/transport"
)

// Tracks places the regular conversation list cannot speak for. In particular,
// workers are deliberately not exposed as direct workspace conversations.
type unlistedWorktreeHistory struct {
	paths     map[string]string
	uncertain map[string]bool
}

func (u unlistedWorktreeHistory) accountFor(home string, ids map[string]string, cwd string) {
	if id := u.paths[cwd]; id != "" {
		u.uncertain[id] = true
		return
	}
	// A removed or no longer registered Habitat worktree still has its Pi
	// history. Its conventional container identifies the former workspace.
	src := filepath.Join(home, "src")
	if path, ok := strings.CutPrefix(cwd, src+"/"); ok {
		container, _, nested := strings.Cut(path, "/")
		if name, ok := strings.CutSuffix(container, "__worktrees"); ok && nested {
			if id := ids[filepath.Join(src, name)]; id != "" {
				u.uncertain[id] = true
			}
		}
	}
}

// conversationPlaces is shared by the rail and agent discovery: Taskfleet's
// worktrees are workers. Discovery already excludes worktree containers.
func conversationPlaces(cfg transport.Config, home string, observation Discovery, runs []nativeSpinoff, runsOK bool) (Discovery, map[string][]worktreePlace, map[string]worktreePlace, unlistedWorktreeHistory) {
	if runsOK {
		observation.Entries = filterTaskfleetWorkspaces(home, observation.Entries, runs)
	}
	placesOf := map[string][]worktreePlace{}
	byPath := map[string]worktreePlace{}
	unlisted := unlistedWorktreeHistory{paths: map[string]string{}, uncertain: map[string]bool{}}
	for _, entry := range observation.Entries {
		if entry.Kind != "git_main_worktree" || entry.Error != "" || entry.Metadata == "error" {
			continue
		}
		id := workspaceIDOf(cfg, entry)
		found, state := observeWorktreePlaces(home, entry, id)
		if state != worktreeRegistryComplete {
			unlisted.uncertain[id] = true
		}
		for _, p := range found {
			if runsOK && taskfleetOwned(runs, p.Path) {
				unlisted.paths[p.Path] = id
				continue
			}
			placesOf[p.WorkspaceID] = append(placesOf[p.WorkspaceID], p)
			byPath[p.Path] = p
		}
	}
	return observation, placesOf, byPath, unlisted
}
