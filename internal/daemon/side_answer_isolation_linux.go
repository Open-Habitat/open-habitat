//go:build linux

package daemon

import (
	"bytes"
	_ "embed"
	"errors"
	"io"
	"os"
	"path/filepath"
	"syscall"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
)

// The side run starts from an agent directory of its own inside the temporary
// side-answer directory. It holds only what is needed to reach the model: the
// provider definitions, the Pi sign-in and the Claude sign-in. Everything else
// of the person's Pi and Claude setup (packages, hooks, plugins, MCP servers,
// settings and bridge configuration) stays out, and the bridge's state and
// Claude's transcripts live in the same temporary directory, so removing the
// side answer's directory removes all of them.

//go:embed side-answer-extension.mjs
var sideAnswerExtension []byte

const (
	sideAgentSettings  = "settings.json"
	sidePolicyFileName = "side-policy.mjs"
	sideSignInLimit    = 4 << 20
)

func writeSidePrivateFile(path string, data []byte) error {
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY|syscall.O_NOFOLLOW, 0600)
	if err != nil {
		return err
	}
	_, werr := f.Write(data)
	if werr == nil {
		werr = f.Chmod(0600)
	}
	cerr := f.Close()
	if werr != nil {
		_ = os.Remove(path)
		return werr
	}
	if cerr != nil {
		_ = os.Remove(path)
		return cerr
	}
	return nil
}

// readSideSource reads an owned regular file without following a link. A
// missing file is reported as absent, not as an error.
func readSideSource(path string, private bool) ([]byte, bool, error) {
	info, err := os.Lstat(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	if !info.Mode().IsRegular() || info.Mode()&os.ModeSymlink != 0 {
		return nil, false, errors.New("side answer sign-in is not a regular file")
	}
	if owner, ok := fileOwner(info); !ok || owner != os.Geteuid() {
		return nil, false, errors.New("side answer sign-in owner mismatch")
	}
	if (private && info.Mode().Perm()&0077 != 0) || info.Size() > sideSignInLimit {
		return nil, false, errors.New("side answer sign-in is not private")
	}
	f, err := os.OpenFile(path, os.O_RDONLY|syscall.O_NOFOLLOW, 0)
	if err != nil {
		return nil, false, err
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(info, opened) {
		return nil, false, errors.New("side answer sign-in changed")
	}
	data, err := io.ReadAll(io.LimitReader(f, sideSignInLimit+1))
	if err != nil || len(data) > sideSignInLimit {
		return nil, false, errors.New("side answer sign-in unreadable")
	}
	return data, true, nil
}

// linkSideSignIn exposes a sign-in file to the side run through a link inside
// the temporary directory. Pi's auth store writes in place under a lock that
// resolves the link, so a refreshed token reaches the original. A writer that
// replaces the link (Claude Code's atomic write) is handled by reconcileSideSignIn.
func linkSideSignIn(source, link string) ([]byte, bool, error) {
	seeded, exists, err := readSideSource(source, true)
	if err != nil || !exists {
		return nil, exists, err
	}
	if err := os.Symlink(source, link); err != nil {
		return nil, false, err
	}
	return seeded, true, nil
}

func copySideProviderConfig(source, dest string) error {
	data, exists, err := readSideSource(source, false)
	if err != nil || !exists {
		return err
	}
	return writeSidePrivateFile(dest, data)
}

func writeSidePrivateReplacing(path string, data []byte) error {
	dir := filepath.Dir(path)
	tmp, err := os.CreateTemp(dir, ".side-sign-in-*")
	if err != nil {
		return err
	}
	name := tmp.Name()
	cleanup := true
	defer func() {
		if cleanup {
			_ = os.Remove(name)
		}
	}()
	if err := tmp.Chmod(0600); err != nil {
		_ = tmp.Close()
		return err
	}
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := os.Rename(name, path); err != nil {
		return err
	}
	cleanup = false
	return nil
}

func reconcileSideSignIn(linkPath, sourcePath string, seeded []byte) {
	info, err := os.Lstat(linkPath)
	if err != nil || info.Mode()&os.ModeSymlink != 0 || !info.Mode().IsRegular() {
		return
	}
	sideData, exists, err := readSideSource(linkPath, true)
	if err != nil || !exists || bytes.Equal(sideData, seeded) {
		return
	}
	current, exists, err := readSideSource(sourcePath, true)
	if err != nil || !exists || !bytes.Equal(current, seeded) {
		// A newer original (for example another sign-in refresh) wins.
		return
	}
	if err := writeSidePrivateReplacing(sourcePath, sideData); err != nil {
		diagnostic.New(os.Stderr, "daemon").Warn("side_answer_sign_in", "outcome", "failed", "reason", "side_answer_sign_in_reconcile_failed")
	}
}

func prepareSideAnswerIsolation(home, sideDir string) (agentDir, claudeDir string, reconcile func(), err error) {
	agentDir = filepath.Join(sideDir, "agent")
	if err := os.Mkdir(agentDir, 0700); err != nil {
		return "", "", nil, err
	}
	if err := os.Chmod(agentDir, 0700); err != nil {
		return "", "", nil, err
	}
	if err := writeSidePrivateFile(filepath.Join(agentDir, sideAgentSettings), []byte("{\"defaultProjectTrust\":\"never\"}\n")); err != nil {
		return "", "", nil, err
	}
	piAuth := filepath.Join(home, ".pi", "agent", "auth.json")
	piAuthLink := filepath.Join(agentDir, "auth.json")
	piSeeded, hasPiAuth, err := linkSideSignIn(piAuth, piAuthLink)
	if err != nil {
		return "", "", nil, err
	}
	if err := copySideProviderConfig(filepath.Join(home, ".pi", "agent", "models.json"), filepath.Join(agentDir, "models.json")); err != nil {
		return "", "", nil, err
	}

	claudeDir = filepath.Join(sideDir, "claude")
	if err := os.Mkdir(claudeDir, 0700); err != nil {
		return "", "", nil, err
	}
	if err := os.Chmod(claudeDir, 0700); err != nil {
		return "", "", nil, err
	}
	if err := writeSidePrivateFile(filepath.Join(claudeDir, ".claude.json"), []byte("{\"hasCompletedOnboarding\":true}\n")); err != nil {
		return "", "", nil, err
	}
	claudeCred := filepath.Join(home, ".claude", ".credentials.json")
	claudeCredLink := filepath.Join(claudeDir, ".credentials.json")
	claudeSeeded, hasClaudeCred, err := linkSideSignIn(claudeCred, claudeCredLink)
	if err != nil {
		return "", "", nil, err
	}

	reconcile = func() {
		if hasPiAuth {
			reconcileSideSignIn(piAuthLink, piAuth, piSeeded)
		}
		if hasClaudeCred {
			reconcileSideSignIn(claudeCredLink, claudeCred, claudeSeeded)
		}
	}
	return agentDir, claudeDir, reconcile, nil
}

func writeSideAnswerPolicy(sideDir string) (string, error) {
	path := filepath.Join(sideDir, sidePolicyFileName)
	if err := writeSidePrivateFile(path, sideAnswerExtension); err != nil {
		return "", err
	}
	return path, nil
}
