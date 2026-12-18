//go:build linux

package host

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"reflect"
	"strings"

	"golang.org/x/sys/unix"
)

type taskfleetContinuation struct {
	Writer string `json:"legacy_writer"`
	SHA    string `json:"sha256"`
}

// Read user-owned evidence only as that user, with a bound even if replaced.
func readTaskfleetEvidence(path string, dest any) error {
	fd, e := unix.Open(path, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if e != nil {
		return e
	}
	f := os.NewFile(uintptr(fd), path)
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Mode != unix.S_IFREG|0600 || st.Nlink != 1 || st.Uid != uint32(os.Geteuid()) {
		return ErrTrust
	}
	b, e := io.ReadAll(io.LimitReader(f, 1<<20))
	if e != nil || len(b) == 1<<20 || strictJSON(b) != nil || json.Unmarshal(b, dest) != nil {
		return ErrTrust
	}
	return nil
}

func taskfleetLauncherMatches(path, digest string) bool {
	if !filepath.IsAbs(path) || filepath.Clean(path) != path || !digestRE.MatchString(digest) {
		return false
	}
	resolved, e := filepath.EvalSymlinks(path)
	if e != nil || resolved != path {
		return false
	}
	f, e := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0)
	if e != nil {
		return false
	}
	defer f.Close()
	st, e := f.Stat()
	if e != nil || !st.Mode().IsRegular() || st.Mode()&0111 == 0 || st.Size() > 256<<20 {
		return false
	}
	h := sha256.New()
	n, e := io.Copy(h, io.LimitReader(f, 256<<20))
	return e == nil && n == st.Size() && hex.EncodeToString(h.Sum(nil)) == digest
}

// TaskfleetHomeStep runs only as the mapped account. The Taskfleet gate holds
// admission during commit; reject any launcher the authenticated plan cannot
// retain (in particular, a path through a mutable Habitat selector).
func TaskfleetHomeStep(mode, legacy, oldSHA, newSHA string) bool {
	if os.Geteuid() == 0 || !digestRE.MatchString(oldSHA) || !digestRE.MatchString(newSHA) {
		return false
	}
	root := filepath.Join(os.Getenv("HOME"), ".taskfleet")
	if resolved, e := filepath.EvalSymlinks(root); e != nil || resolved != root || root != os.Getenv("TASKFLEET_HOME") {
		return false
	}
	format := filepath.Join(root, "formats", "4")
	marker := filepath.Join(root, ".worker-admission-inhibited")
	type partitionInhibit struct {
		Version      int                   `json:"version"`
		Continuation taskfleetContinuation `json:"continuation"`
		Launchers    map[string]string     `json:"launcher_sha256"`
	}
	type markerProof struct {
		Device, Inode uint64
		CTime         unix.Timespec
		Record        partitionInhibit
	}
	var commit partitionInhibit
	proof := filepath.Join(root, ".habitat-taskfleet-callback")
	markerIdentity := func(record partitionInhibit) (markerProof, bool) {
		var st unix.Stat_t
		if unix.Lstat(marker, &st) != nil || st.Mode != unix.S_IFREG|0600 || st.Uid != uint32(os.Geteuid()) {
			return markerProof{}, false
		}
		return markerProof{st.Dev, st.Ino, st.Ctim, record}, true
	}
	admitted := filepath.Join(format, ".habitat-admitted")
	if mode == "approved" {
		_, e := os.Lstat(marker)
		if !errors.Is(e, os.ErrNotExist) {
			return false
		}
		st, e := os.Lstat(admitted)
		return e == nil && st.Mode() == 0600
	}
	var current taskfleetContinuation
	if mode == "writer" || mode == "recover-writer" {
		e := readTaskfleetEvidence(marker, &commit)
		if e == nil {
			var recorded markerProof
			actual, ok := markerIdentity(commit)
			if !ok || commit.Version != 1 || readTaskfleetEvidence(proof, &recorded) != nil || !reflect.DeepEqual(recorded, actual) {
				fmt.Fprintln(os.Stderr, `{"schema_version":1,"error":{"code":"upgrade_recovery_unconfirmed"}}`)
				return false
			}
			current = commit.Continuation
		} else if mode == "recover-writer" || !errors.Is(e, os.ErrNotExist) {
			fmt.Fprintln(os.Stderr, `{"schema_version":1,"error":{"code":"upgrade_recovery_unconfirmed"}}`)
			return false // never recover the predecessor's unpartitioned inhibit
		} else if e = readTaskfleetEvidence(filepath.Join(format, "continuation.json"), &current); errors.Is(e, os.ErrNotExist) {
			current = taskfleetContinuation{legacy, oldSHA}
		} else if e != nil {
			return false
		}
		if current.SHA != oldSHA || !taskfleetLauncherMatches(current.Writer, oldSHA) || strings.ContainsAny(current.Writer, "\r\n") {
			return false
		}
		fmt.Println(current.Writer)
		return true
	}
	if mode != "commit" || readTaskfleetEvidence(marker, &commit) != nil || commit.Version != 1 || commit.Launchers == nil || commit.Continuation != (taskfleetContinuation{legacy, oldSHA}) {
		return false
	}
	actual, ok := markerIdentity(commit)
	if !ok {
		return false
	}
	b, e := json.Marshal(actual)
	if e != nil || !publishTaskfleetEvidence(proof, b) {
		return false
	}
	for path, sum := range commit.Launchers {
		if (sum != oldSHA && sum != newSHA) || !taskfleetLauncherMatches(path, sum) {
			// Taskfleet already verified the partition. Let it release its
			// inhibition so legacy work can continue while Habitat stays pending.
			if e := os.Remove(admitted); e != nil && !errors.Is(e, os.ErrNotExist) {
				return false
			}
			if dir, e := os.Open(format); e != nil {
				return false
			} else {
				e = dir.Sync()
				_ = dir.Close()
				if e != nil {
					return false
				}
			}
			fmt.Fprintln(os.Stderr, `{"schema_version":1,"error":{"code":"launcher_unverified"}}`)
			return true
		}
	}
	return publishTaskfleetEvidence(admitted, nil)
}

func publishTaskfleetEvidence(path string, value []byte) bool {
	directory := filepath.Dir(path)
	f, e := os.CreateTemp(directory, ".habitat-cutover-")
	if e != nil {
		return false
	}
	defer os.Remove(f.Name())
	_, writeErr := f.Write(value)
	e = f.Sync()
	closeErr := f.Close()
	if writeErr != nil || e != nil || closeErr != nil || os.Rename(f.Name(), path) != nil {
		return false
	}
	dir, e := os.Open(directory)
	if e != nil {
		return false
	}
	defer dir.Close()
	return dir.Sync() == nil
}
