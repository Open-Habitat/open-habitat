//go:build linux

package daemon

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"

	"golang.org/x/sys/unix"
)

// Pi's project trust guards a folder's own skills, prompts, settings, MCP
// servers and extensions (`.agents/skills`, `.pi/…`). RPC mode cannot show
// Pi's trust prompt, so without a saved decision Pi silently skips them, and
// a browser-only person never gets the skills committed in their own
// repositories. A workspace under the person's ~/src is theirs: their agent
// already runs code there, and Pi's trust does not limit what tools can do.
// So conversations and the composer's list-only Pi in such a directory start
// with Pi's own one-run `--approve` (Jari 11.11.2026). Nothing is written to
// Pi's trust store; elsewhere Pi's default stands.
//
// `--approve` outranks every saved decision, so a person's own explicit
// "do not trust" saved in ~/.pi/agent/trust.json for the directory or the
// nearest ancestor is honoured by leaving the flag out: Pi then applies that
// saved decision itself. So is a store this read cannot judge.
//
// The core runtime's `pi` launcher (runtime/core/agent-bin/pi) applies the
// same rule to its own working directory unless given an explicit trust flag.
// Taskfleet supplies that flag for unattended workers based on the source
// checkout, not the new worktree. Habitat opts in at managed launch sites.

// maxTrustStore bounds the read of Pi's trust store.
const maxTrustStore = 1 << 20

// projectTrustArgs returns Pi's `--approve` for a launch in the held
// directory when it lies below the person's ~/src. The held descriptor's path
// is what Pi's process gets as its working directory; cwd is the directory Pi
// is told about (a continued session's own cwd), so both must be inside.
func projectTrustArgs(home, cwd string, held *os.File) []string {
	dir := heldManagedWorkspace(home, cwd, held)
	if dir == "" || leaveToPi(home, dir) {
		return nil
	}
	return []string{"--approve"}
}

// This is an inherited default, not an explicit Pi approval. Taskfleet
// rechecks the run's source against the person's saved decisions every launch.
const taskfleetManagedTrustEnv = "TASKFLEET_PI_TRUST_DEFAULT=approve"

func heldManagedWorkspace(home, cwd string, held *os.File) string {
	if held == nil {
		return ""
	}
	dir, err := os.Readlink(fmt.Sprintf("/proc/self/fd/%d", held.Fd()))
	if err != nil || !managedWorkspaceDir(home, dir) {
		return ""
	}
	if cwd != "" {
		resolved, err := filepath.EvalSymlinks(cwd)
		if err != nil || resolved != dir {
			return ""
		}
	}
	return dir
}

// dir must be the canonical launch directory, not a caller-supplied path.
func managedWorkspaceDir(home, dir string) bool {
	if !filepath.IsAbs(home) {
		return false
	}
	src, err := filepath.EvalSymlinks(filepath.Join(home, "src"))
	return err == nil && belowDir(dir, src)
}

func belowDir(p, root string) bool {
	return filepath.IsAbs(p) && filepath.Clean(p) == p && p != root && insidePath(p, root)
}

// leaveToPi reports whether the nearest decision Pi saved for dir or an
// ancestor is false, read the way Pi reads its store (canonical directory
// keys, closest wins), or whether the store exists but cannot be read here:
// Pi rewrites it in place under its own lock, so a read can see a partial
// file. Either way the flag stays out and Pi decides from its own read.
func leaveToPi(home, dir string) bool {
	// Never let an unexpected special file wait for a writer on an HTTP
	// control path (or on a new launch).
	f, err := os.OpenFile(filepath.Join(home, ".pi", "agent", "trust.json"), os.O_RDONLY|unix.O_NONBLOCK, 0)
	if errors.Is(err, fs.ErrNotExist) {
		return false
	}
	if err != nil {
		return true
	}
	defer f.Close()
	if info, err := f.Stat(); err != nil || !info.Mode().IsRegular() {
		return true
	}
	b, err := io.ReadAll(io.LimitReader(f, maxTrustStore+1))
	if err != nil || len(b) > maxTrustStore {
		return true
	}
	b = trimBOM(b)
	var saved map[string]*bool
	if json.Unmarshal(b, &saved) != nil || saved == nil {
		return true
	}
	for p := dir; ; p = filepath.Dir(p) {
		if v := saved[p]; v != nil {
			return !*v
		}
		if p == filepath.Dir(p) {
			return false
		}
	}
}

func trimBOM(b []byte) []byte {
	if len(b) >= 3 && b[0] == 0xef && b[1] == 0xbb && b[2] == 0xbf {
		return b[3:]
	}
	return b
}
