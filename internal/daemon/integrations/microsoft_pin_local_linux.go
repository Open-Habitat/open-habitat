package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"strings"

	"golang.org/x/sys/unix"
	"golang.org/x/text/cases"
	"golang.org/x/text/unicode/norm"
)

const (
	microsoftPinLocalEntries  = 12000
	microsoftPinRetainedLimit = 64
)

var errMicrosoftPinRetainedFull = errors.New("Microsoft folder recovery area needs attention")

type microsoftPinLocalFile struct {
	Size   uint64
	Digest string
}

type microsoftPinLocalTree struct {
	Files   map[string]microsoftPinLocalFile
	Names   map[string]string
	Blocked []string
}

// A fresh description of what actually exists, even after an empty Graph
// delta. Unsupported entries stay where they are and are not candidates for
// upload or cleanup. Exhausting a budget invalidates the entire scan.
func microsoftPinScanLocal(ctx context.Context, live int) (microsoftPinLocalTree, error) {
	tree := microsoftPinLocalTree{Files: make(map[string]microsoftPinLocalFile), Names: make(map[string]string)}
	left := microsoftPinLocalEntries
	bytes := uint64(microsoftPinTreeLimit)
	fold := cases.Fold()
	var walk func(int, string, int) error
	walk = func(dir int, prefix string, depth int) error {
		entries, err := microsoftPinDirEntries(dir, left+1)
		if err != nil {
			return err
		}
		left -= len(entries)
		if left < 0 {
			return errMicrosoftPinScanLimit
		}
		names := make(map[string]int, len(entries))
		for _, e := range entries {
			names[fold.String(norm.NFKC.String(e.Name()))]++
		}
		for _, e := range entries {
			if err := ctx.Err(); err != nil {
				return err
			}
			name := e.Name()
			rel := prefix + name
			canonical := fold.String(norm.NFKC.String(name))
			tree.Names[fold.String(norm.NFKC.String(rel))] = rel
			if depth > 32 || len(rel) > 1024 || !microsoftPinComponent(name) || !microsoftPinComponent(canonical) || names[canonical] != 1 {
				tree.Blocked = append(tree.Blocked, rel)
				continue
			}
			if e.IsDir() {
				child, err := microsoftPinDir(dir, name, 0o077)
				if microsoftPinUnscannable(err) {
					tree.Blocked = append(tree.Blocked, rel)
					continue
				}
				if err != nil {
					return err
				}
				err = walk(child, rel+"/", depth+1)
				unix.Close(child)
				if err != nil {
					return err
				}
				continue
			}
			file, err := microsoftPinHashLocal(ctx, dir, name, &bytes, nil)
			if microsoftPinUnscannable(err) {
				tree.Blocked = append(tree.Blocked, rel)
				continue
			}
			if err != nil {
				return err
			}
			tree.Files[rel] = file
		}
		return nil
	}
	if err := walk(live, "", 1); err != nil {
		return microsoftPinLocalTree{}, err
	}
	return tree, nil
}

func microsoftPinDirEntries(dir, limit int) ([]os.DirEntry, error) {
	// A new open description starts at offset zero and doesn't change the
	// caller's offset. Readdir(-1) could allocate without bound.
	fd, err := microsoftPinOpen(dir, ".", unix.O_RDONLY|unix.O_DIRECTORY, 0)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(fd), ".")
	defer f.Close()
	entries, err := f.ReadDir(limit)
	if errors.Is(err, io.EOF) {
		err = nil
	}
	return entries, err
}

func microsoftPinUnscannable(err error) bool {
	return errors.Is(err, unix.ENOENT) || errors.Is(err, unix.ENOTDIR) || errors.Is(err, unix.ELOOP) ||
		errors.Is(err, unix.EXDEV) || errors.Is(err, unix.EACCES) || errors.Is(err, errMicrosoftPinLocal)
}

// Hash the same open inode before and after the read, and check that its
// name still names it. This detects a changing source, not a promise that a
// writer won't modify it after the check. Publication must retain that inode.
func microsoftPinHashLocal(ctx context.Context, dir int, name string, budget *uint64, snapshot io.Writer) (microsoftPinLocalFile, error) {
	f, err := microsoftPinReadRegular(dir, name, 0o022)
	if err != nil {
		return microsoftPinLocalFile{}, err
	}
	defer f.Close()
	var before, after, named unix.Stat_t
	if err := unix.Fstat(int(f.Fd()), &before); err != nil {
		return microsoftPinLocalFile{}, err
	}
	if before.Size < 0 || before.Size > microsoftPinDownloadLimit {
		return microsoftPinLocalFile{}, errMicrosoftPinLocal
	}
	size := uint64(before.Size)
	if size > *budget {
		return microsoftPinLocalFile{}, errMicrosoftPinScanLimit
	}
	*budget -= size
	sum := sha256.New()
	w := io.Writer(sum)
	if snapshot != nil {
		w = io.MultiWriter(w, snapshot)
	}
	buf := make([]byte, 32<<10)
	var count uint64
	for {
		if err := ctx.Err(); err != nil {
			return microsoftPinLocalFile{}, err
		}
		n, err := f.Read(buf)
		count += uint64(n)
		if count > size {
			return microsoftPinLocalFile{}, errMicrosoftPinLocal
		}
		if _, e := w.Write(buf[:n]); e != nil {
			return microsoftPinLocalFile{}, e
		}
		if err == io.EOF {
			break
		}
		if err != nil {
			return microsoftPinLocalFile{}, err
		}
	}
	if err := unix.Fstat(int(f.Fd()), &after); err != nil {
		return microsoftPinLocalFile{}, err
	}
	if err := unix.Fstatat(dir, name, &named, unix.AT_SYMLINK_NOFOLLOW); err != nil {
		return microsoftPinLocalFile{}, err
	}
	if count != size || before.Mtim != after.Mtim || before.Ctim != after.Ctim || before.Size != after.Size ||
		named.Ino != after.Ino || named.Dev != after.Dev || named.Ctim != after.Ctim || named.Nlink != 1 {
		return microsoftPinLocalFile{}, errMicrosoftPinLocal
	}
	return microsoftPinLocalFile{size, hex.EncodeToString(sum.Sum(nil))}, nil
}

type microsoftPinRetained struct {
	Path, Name string
	Changed    bool
}

// A displaced inode may still be writable. Never age it out or remove it
// based on its digest. Bound new retention by the number of records; space
// is independently checked by home quota. The owner can recover the copy
// by moving it out, which preserves outstanding writes to that inode.
func microsoftPinRetainedCopies(ctx context.Context, state int, pin string, inspect bool) ([]microsoftPinRetained, error) {
	const limit = 2*microsoftPinLocalEntries + 2*microsoftPinRetainedLimit + 32
	entries, err := microsoftPinDirEntries(state, limit+1)
	if err != nil {
		return nil, err
	}
	if len(entries) > limit {
		return nil, errMicrosoftPinScanLimit
	}
	var result []microsoftPinRetained
	budget := uint64(microsoftPinRetainedLimit) * microsoftPinDownloadLimit
	for _, e := range entries {
		name, index := strings.CutSuffix(e.Name(), ".json")
		if !index || !strings.HasPrefix(name, "retained-") {
			continue
		}
		var st unix.Stat_t
		fileErr := unix.Fstatat(state, name, &st, unix.AT_SYMLINK_NOFOLLOW)
		if fileErr != nil && !errors.Is(fileErr, unix.ENOENT) {
			return nil, fileErr
		}
		if fileErr != nil && inspect {
			continue
		}
		r, err := microsoftPinReadRefresh(state, e.Name(), pin)
		if err != nil {
			return nil, err
		}
		if fileErr != nil {
			// The reconciler has already settled its active refresh. The
			// owner moved this copy out; retire only the metadata index.
			if err := microsoftPinUnlinkPrivate(state, e.Name()); err != nil {
				return nil, err
			}
			continue
		}
		changed := r.LocalEdit
		if inspect && !changed {
			f, err := microsoftPinHashLocal(ctx, state, name, &budget, nil)
			if err != nil && !microsoftPinUnscannable(err) {
				return nil, err
			}
			changed = err != nil || f.Digest != r.BeforeDigest
		}
		result = append(result, microsoftPinRetained{r.Entry.Path, name, changed})
	}
	return result, nil
}
