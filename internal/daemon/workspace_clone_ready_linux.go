//go:build linux

package daemon

import (
	"bufio"
	"bytes"
	"errors"
	"strings"

	"golang.org/x/sys/unix"
)

type workspaceCloneState uint8

const (
	cloneUndecided workspaceCloneState = iota // could be a plain directory or Git has not written its remote yet
	clonePending
	cloneReady
	cloneVisibleUnsettled // clone-like, but must remain visible as an ordinary workspace
)

const managedCloneConfig = "openhabitat.managedClone=true"

// An indexless, unborn native repository may be a completed workspace.
// Before Git writes refs, only a Habitat-started clone can be distinguished
// from git init followed by git remote add. With refs but no index, an
// index lock distinguishes a checkout in progress from clone --no-checkout.
func observeWorkspaceClone(op openFunction, child int) workspaceCloneState {
	gd, err := dir(op, child, ".git", true)
	if err != nil {
		return cloneUndecided
	}
	defer unix.Close(gd)
	var st unix.Stat_t
	if err := unix.Fstatat(gd, "index", &st, unix.AT_SYMLINK_NOFOLLOW); err == nil {
		return cloneReady
	} else if !errors.Is(err, unix.ENOENT) {
		return cloneUndecided
	}
	config, state := readSmall(op, gd, "config", 64<<10)
	if state != "valid" {
		return cloneUndecided
	}
	head, _ := readSmall(op, gd, "HEAD", 512)
	remote, upstream, managed := cloneConfig(config, head)
	if !remote {
		return cloneUndecided
	}
	if !errors.Is(unix.Fstatat(gd, "reftable", &st, unix.AT_SYMLINK_NOFOLLOW), unix.ENOENT) {
		return cloneUndecided // cannot establish whether the refs are unborn
	}
	unborn := emptyCloneRefs(op, gd)
	if unborn && upstream {
		return cloneReady
	}
	if (!unborn || managed) && unix.Fstatat(gd, "index.lock", &st, unix.AT_SYMLINK_NOFOLLOW) == nil {
		return clonePending // a checkout may already have written some files
	}
	names, err := readDirNames(child, 2)
	if err != nil || len(names) != 1 || names[0] != ".git" {
		return cloneReady
	}
	if unborn && managed {
		return clonePending
	}
	// Visible, but keep watching: a native clone can look the same for
	// the whole fetch, before it installs the checkout lock.
	return cloneVisibleUnsettled
}

// Read only the clone settings Git writes into its local config. Do not
// follow includes, remote URLs or configured commands.
func cloneConfig(config, head []byte) (remote, upstream, managed bool) {
	ref, symbolic := strings.CutPrefix(strings.TrimSpace(string(head)), "ref: refs/heads/")
	branchSection := `[branch "` + ref + `"]`
	section := ""
	var tracking string
	var merge bool
	remotes := map[string]bool{}
	scanner := bufio.NewScanner(bytes.NewReader(config))
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if strings.HasPrefix(line, "[") {
			section = line
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key, value = strings.ToLower(strings.TrimSpace(key)), strings.TrimSpace(value)
		if name, ok := strings.CutPrefix(section, `[remote "`); ok && key == "url" && value != "" {
			if name, ok := strings.CutSuffix(name, `"]`); ok {
				remotes[name] = true
			}
		}
		if section == "[openhabitat]" && key == "managedclone" {
			managed = value == "true"
		}
		if symbolic && section == branchSection {
			switch key {
			case "remote":
				tracking = value
			case "merge":
				merge = value == "refs/heads/"+ref
			}
		}
	}
	return len(remotes) > 0, merge && remotes[tracking], scanner.Err() == nil && managed
}

func emptyCloneRefs(op openFunction, gd int) bool {
	var st unix.Stat_t
	if !errors.Is(unix.Fstatat(gd, "reftable", &st, unix.AT_SYMLINK_NOFOLLOW), unix.ENOENT) {
		return false
	}
	packed, state := readSmall(op, gd, "packed-refs", 64<<10)
	if state == "valid" {
		for _, line := range bytes.Split(packed, []byte("\n")) {
			if len(line) > 0 && line[0] != '#' {
				return false
			}
		}
	} else if state != "missing" {
		return false
	}
	refs, err := dir(op, gd, "refs", true)
	if err != nil {
		return errors.Is(err, unix.ENOENT)
	}
	defer unix.Close(refs)
	budget := 256
	return noRefFiles(refs, 0, &budget)
}
