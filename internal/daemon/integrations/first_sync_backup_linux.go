//go:build linux

package integrations

import (
	"context"
	"crypto/rand"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"time"

	"golang.org/x/sys/unix"
)

const (
	firstSyncBackupRoot = ".local/share/rclone/first-sync-backups"
	firstSyncChoice     = "first-sync-backup"
	backupDate          = "2006-01-02T15-04-05Z"
)

var backupChoiceName = regexp.MustCompile(`^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}Z-[A-Z2-7]{26}$`)

// freshBackupName chooses an unused child without creating it: rclone creates
// the backup path only if it saves something. The catalog serializes passes
// for a root; the random part also keeps distinct choices in the same second
// apart. Any existing entry, including a symlink, is left alone.
func freshBackupName(home, parent, prefix string) (string, error) {
	fd, err := openHomeDir(home, false, splitPath(parent)...)
	if errors.Is(err, os.ErrNotExist) {
		return prefix + rand.Text(), nil
	}
	if err != nil {
		return "", err
	}
	defer unix.Close(fd)
	for {
		name := prefix + rand.Text()
		var st unix.Stat_t
		switch err := unix.Fstatat(fd, name, &st, unix.AT_SYMLINK_NOFOLLOW); err {
		case nil:
			continue
		case unix.ENOENT:
			return name, nil
		default:
			return "", err
		}
	}
}

// hasFirstSyncChoice is used by the Microsoft recovery path, whose saved
// library selection is already permission to retry even without listings.
func hasFirstSyncChoice(home, work string) bool {
	fd, err := openHomeDir(home, false, splitPath(work)...)
	if err != nil {
		return false
	}
	defer unix.Close(fd)
	var st unix.Stat_t
	return unix.Fstatat(fd, firstSyncChoice, &st, unix.AT_SYMLINK_NOFOLLOW) == nil
}

// firstSyncBackup keeps the choice beside rclone's resume evidence, not in
// the backups. Each invocation gets a fresh child of the choice: an edit
// made between a stop and its retry can have the same relative filename.
// A legacy interruption has no choice ID; give its retry a new one without
// adopting or changing the old backup directory.
func firstSyncBackup(home, work, local string, resume bool, now time.Time) (string, error) {
	fd, err := openHomeDir(home, true, splitPath(work)...)
	if err != nil {
		return "", err
	}
	defer unix.Close(fd)
	root := filepath.Join(firstSyncBackupRoot, local)
	choice := ""
	if resume {
		data, err := readFileAt(fd, firstSyncChoice, 64)
		switch {
		case errors.Is(err, os.ErrNotExist):
		case err != nil:
			return "", err
		case !backupChoiceName.Match(data):
			return "", errUnsafeHome
		default:
			choice = string(data)
		}
	}
	if choice == "" {
		choice, err = freshBackupName(home, root, now.UTC().Format(backupDate)+"-")
		if err != nil {
			return "", err
		}
		if err := writeFileAt(fd, firstSyncChoice, []byte(choice), 0600); err != nil {
			return "", err
		}
	}
	bucket := filepath.Join(root, choice)
	attempt, err := freshBackupName(home, bucket, "pass-")
	if err != nil {
		return "", err
	}
	return filepath.Join(home, bucket, attempt), nil
}

// The explicitly chosen union prefers cloud versions and compares hashes
// once: initial copies can differ even with equal sizes and times. Ordinary
// passes never resync to repair corrupt/missing listings.
func runInitialBisync(ctx context.Context, env Env, c Command, work, local, service string, resume bool) error {
	if err := unmarkMirrored(env, work); err != nil {
		return err
	}
	backup, err := firstSyncBackup(env.Home, work, local, resume, time.Now())
	if err != nil {
		return err
	}
	if err := env.runInitialSync(ctx, initialBisyncCommand(c, backup), service); err != nil {
		return err
	}
	if fd, err := openHomeDir(env.Home, false, splitPath(work)...); err == nil {
		_ = unix.Unlinkat(fd, firstSyncChoice, 0)
		unix.Close(fd)
	}
	return nil
}

func initialBisyncCommand(c Command, backup string) Command {
	c.Args = append(c.Args, "--resync", "--resync-mode", "path2", "--compare", "size,modtime,checksum", "--backup-dir1", backup, "--retries", "1")
	return c
}
