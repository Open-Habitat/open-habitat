package integrations

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"sort"
	"strconv"

	"golang.org/x/sys/unix"
)

const (
	microsoftPinIntent  = "copy.json"
	microsoftPinReceipt = "user.open-habitat-pin-entry"
)

// The intent is small and immutable. A resumed copy can reuse only verified
// files from the exact same quote, binding and private staging directory.
type microsoftPinCopyIntent struct {
	Quote [sha256.Size]byte
	Nonce string
}

func microsoftPinStageName(nonce string) string { return "copying-" + nonce }

func microsoftPinReadIntent(state int) (microsoftPinCopyIntent, error) {
	var intent microsoftPinCopyIntent
	f, err := microsoftPinReadAt(state, microsoftPinIntent)
	if err != nil {
		return intent, err
	}
	defer f.Close()
	const limit = 512
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return intent, err
	}
	d := json.NewDecoder(bytes.NewReader(data))
	d.DisallowUnknownFields()
	if len(data) > limit || d.Decode(&intent) != nil || d.Decode(new(any)) != io.EOF || !microsoftPinHex(intent.Nonce, 16) {
		return microsoftPinCopyIntent{}, errMicrosoftPinLocal
	}
	return intent, nil
}

// Make a name visible only after its content and metadata are durable. A
// crash or quota error during a payload or journal write leaves no partial
// name to clean up, and the link can never replace an existing name.
func microsoftPinLinkComplete(dir int, name string, write func(*os.File) error) error {
	fd, err := microsoftPinOpen(dir, ".", unix.O_TMPFILE|unix.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	f := os.NewFile(uintptr(fd), name)
	defer f.Close()
	if err := write(f); err != nil {
		return err
	}
	if err := f.Sync(); err != nil {
		return err
	}
	// AT_EMPTY_PATH would require CAP_DAC_READ_SEARCH; resolve only our own
	// descriptor to link the unnamed inode as the home owner instead.
	if err := unix.Linkat(unix.AT_FDCWD, "/proc/self/fd/"+strconv.Itoa(fd), dir, name, unix.AT_SYMLINK_FOLLOW); err != nil {
		return err
	}
	return unix.Fsync(dir)
}

func microsoftPinFillStage(ctx context.Context, home, state int, q microsoftPinQuote,
	space func(int) (uint64, uint64, error), admit func() (uint64, error),
	download func(microsoftPinItem, io.Writer) ([32]byte, error), progress func(int, int)) (microsoftPinCopyJournal, error) {
	j := microsoftPinNewJournal(q)
	var identity any = j
	if len(q.reuse) != 0 {
		identity = struct {
			Journal microsoftPinCopyJournal
			Reuse   map[string]microsoftFetchReceipt
		}{j, q.reuse}
	}
	data, err := json.Marshal(identity)
	if err != nil {
		return j, err
	}
	fingerprint := sha256.Sum256(data)
	intent, err := microsoftPinReadIntent(state)
	if errors.Is(err, unix.ENOENT) {
		if _, err := admit(); err != nil {
			return j, err
		}
		var nonce [16]byte
		if _, err := rand.Read(nonce[:]); err != nil {
			return j, err
		}
		intent = microsoftPinCopyIntent{Quote: fingerprint, Nonce: hex.EncodeToString(nonce[:])}
		if err := microsoftPinLinkComplete(state, microsoftPinIntent, func(f *os.File) error { return json.NewEncoder(f).Encode(intent) }); err != nil {
			return j, err
		}
	} else if err != nil {
		return j, err
	}
	if intent.Quote != fingerprint {
		return j, errMicrosoftPinChanged
	}
	// A failed intent link can be visible without having flushed its parent.
	if err := unix.Fsync(state); err != nil {
		return j, err
	}
	j.Nonce = intent.Nonce
	room, block, err := space(home)
	if err != nil {
		return j, err
	}
	// Leave room for metadata even on a resume that has paid for all the
	// payload. The remaining-peak check below protects larger allocations.
	if room < 8*block {
		return j, errMicrosoftPinRoom
	}
	cloud, err := microsoftPinMkdir(home, "cloud", true, 0o022)
	if err != nil {
		return j, err
	}
	defer unix.Close(cloud)
	var dest unix.Stat_t
	if err := unix.Fstatat(cloud, q.destination, &dest, unix.AT_SYMLINK_NOFOLLOW); !errors.Is(err, unix.ENOENT) {
		if err == nil {
			return j, unix.EEXIST
		}
		return j, err
	}

	stage, err := microsoftPinMkdir(state, microsoftPinStageName(j.Nonce), true, 0o077)
	if err != nil {
		return j, err
	}
	defer unix.Close(stage)
	remaining, _ := q.plan.reuseAllocation(block, nil)
	for _, e := range q.plan.entries {
		if q.reuse[e.ID].Path != "" {
			remaining += ((4096 + block - 1) / block) * block
		}
	}
	budget := uint64(microsoftFetchHashLimit)
	credited := make(map[int]uint64, len(q.reuse))
	staged := 0
	mark := func(e microsoftPinCopyEntry) {
		if e.Version != "" {
			staged++
			progress(staged, q.plan.files)
		}
	}
	missing := make([]int, 0, len(j.Entries))
	for i, e := range j.Entries {
		if err := ctx.Err(); err != nil {
			return j, err
		}
		digest, err := microsoftPinStagedDigest(stage, j.Nonce, e)
		if errors.Is(err, errMicrosoftPinLocal) && q.reuse[e.ID].matches(q.key, q.binding, e) {
			returned, restoreErr := microsoftPinReturnMoved(home, stage, q.reuse[e.ID], e)
			if restoreErr != nil {
				return j, errors.Join(err, restoreErr)
			}
			if returned {
				err = unix.ENOENT
			}
		}
		if errors.Is(err, unix.ENOENT) {
			if microsoftFetchVerified(ctx, home, q, e, &budget) {
				credited[i] = microsoftFetchCredit(e, block)
				remaining -= credited[i]
			}
			missing = append(missing, i)
			continue
		}
		if err != nil {
			return j, err
		}
		if receipt := q.reuse[e.ID]; receipt.matches(q.key, q.binding, e) && digest == receipt.Digest {
			if err := microsoftPinFlushMove(home, stage, receipt, e); err != nil {
				return j, err
			}
		}
		j.Digests[i] = digest
		mark(e)
		remaining -= e.allocation(block)
	}
	requireRoom := func() error {
		if err := ctx.Err(); err != nil {
			return err
		}
		room, _, err := space(home)
		if err == nil && remaining > room {
			return errMicrosoftPinRoom
		}
		return err
	}
	// Keep fetched names available while slow cloud transfers run. Directory
	// order is preserved and only files credited for reuse move to the end.
	sort.SliceStable(missing, func(i, j int) bool {
		_, left := credited[missing[i]]
		_, right := credited[missing[j]]
		return !left && right
	})
	for _, i := range missing {
		if err := requireRoom(); err != nil {
			return j, err
		}
		e := j.Entries[i]
		credit, reuse := credited[i]
		if reuse {
			moved, err := microsoftPinReuseFile(ctx, home, stage, q, j.Nonce, e)
			if err != nil {
				return j, err
			}
			if moved {
				j.Digests[i] = q.reuse[e.ID].Digest
				mark(e)
				remaining -= e.allocation(block) - credit
				continue
			}
			// The quoted source changed. Leave it where it is and make
			// room for a fresh verified copy before starting that download.
			remaining += credit
			if err := requireRoom(); err != nil {
				return j, err
			}
		}
		if j.Digests[i], err = microsoftPinStageEntry(state, stage, j.Nonce, e, download); err != nil {
			return j, err
		}
		mark(e)
		remaining -= e.allocation(block)
	}
	if err := requireRoom(); err != nil {
		return j, err
	}
	if !microsoftPinHasNonce(stage, j.Nonce) {
		if err := unix.Fsetxattr(stage, microsoftPinNonce, []byte(j.Nonce), unix.XATTR_CREATE); err != nil {
			return j, err
		}
	}
	return j, nil
}

// Receipt metadata follows the inode. Binding it to the transaction and
// entry prevents a renamed or restored file claiming a different item's slot.
func microsoftPinEntryBinding(nonce string, e microsoftPinCopyEntry) [sha256.Size]byte {
	data, _ := json.Marshal(e) // strings and an integer only
	return sha256.Sum256(append([]byte(nonce), data...))
}

func microsoftPinStagedDigest(stage int, nonce string, e microsoftPinCopyEntry) (string, error) {
	if e.Version == "" {
		fd, err := microsoftPinDir(stage, e.Path, 0o077)
		if err != nil {
			return "", err
		}
		defer unix.Close(fd)
		if !microsoftPinManagedFolder(fd, nonce, e.ID) {
			return "", errMicrosoftPinLocal
		}
		return "", nil
	}
	f, err := microsoftPinReadAt(stage, e.Path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	var receipt [sha256.Size * 2]byte
	n, err := unix.Fgetxattr(int(f.Fd()), microsoftPinReceipt, receipt[:])
	binding := microsoftPinEntryBinding(nonce, e)
	if err != nil || n != len(receipt) || !bytes.Equal(receipt[:sha256.Size], binding[:]) {
		return "", errMicrosoftPinLocal
	}
	digest := hex.EncodeToString(receipt[sha256.Size:])
	if err := microsoftPinVerifyFile(stage, e, digest); err != nil {
		return "", err
	}
	return digest, nil
}
