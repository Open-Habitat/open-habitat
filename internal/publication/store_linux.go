package publication

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"sync"
	"syscall"
)

// Store keeps publication records in dir (or in memory if dir is empty).
// It shares the address registry's mutex: saving a record, committing the
// reference and pruning must not interleave with another registry update.
// Keep the mutex across the durable writes as well as the cache changes.
type Store struct {
	mu      *sync.Mutex
	dir     string
	cache   map[string]*Record
	reading int
}

const (
	// Publishing reads the entire item; only this many at once.
	frozenReaders  = 2
	frozenCacheMax = 64
)

func NewStore(dir string, mu *sync.Mutex) *Store {
	return &Store{dir: dir, mu: mu}
}

func frozenFileName(id, digest string) string {
	return id + "." + digest + ".json"
}

// SaveLocked writes rec durably and answers its digest. A store
// without a file keeps records in memory only. Call under mu, so a prune
// cannot remove a record between its write and the address naming it.
func (s *Store) SaveLocked(rec Record) (string, error) {
	data, err := json.Marshal(rec)
	if err != nil {
		return "", err
	}
	if len(data) > ManifestBytes {
		return "", errors.New("publication record too large")
	}
	sum := sha256.Sum256(data)
	digest := hex.EncodeToString(sum[:])
	if dir := s.dir; dir != "" {
		if err := os.Mkdir(dir, 0700); err != nil && !errors.Is(err, os.ErrExist) {
			return "", err
		}
		if info, err := os.Lstat(dir); err != nil || !privateFrozenDir(info) {
			return "", errors.New("publication record directory is not private")
		}
		f, err := os.CreateTemp(dir, ".frozen-*")
		if err != nil {
			return "", err
		}
		defer os.Remove(f.Name())
		if err = f.Chmod(0600); err == nil {
			_, err = f.Write(data)
		}
		if err == nil {
			err = f.Sync()
		}
		if closeErr := f.Close(); err == nil {
			err = closeErr
		}
		if err == nil {
			err = os.Rename(f.Name(), filepath.Join(dir, frozenFileName(rec.Address, digest)))
		}
		if err == nil {
			err = syncDir(dir)
		}
		if err != nil {
			return "", err
		}
	}
	s.cacheLocked(digest, &rec)
	return digest, nil
}

func privateFrozenDir(info os.FileInfo) bool {
	stat, ok := info.Sys().(*syscall.Stat_t)
	return ok && info.IsDir() && info.Mode().Perm() == 0700 && stat.Uid == uint32(os.Getuid())
}

func (s *Store) cacheLocked(digest string, rec *Record) {
	if s.cache == nil {
		s.cache = map[string]*Record{}
	}
	// A store with files can always read a record again; one without has
	// nowhere else to keep it.
	if s.dir != "" && len(s.cache) >= frozenCacheMax {
		clear(s.cache)
	}
	s.cache[digest] = rec
}

// Load returns the record named by ref, or false if it cannot be verified.
// A loaded record belongs to the store; callers must not modify it.
func (s *Store) Load(ref Ref) (*Record, bool) {
	if !digestPattern.MatchString(ref.Digest) {
		return nil, false
	}
	s.mu.Lock()
	rec, ok := s.cache[ref.Digest]
	s.mu.Unlock()
	if ok {
		return rec, rec.Address == ref.Key.Address && rec.Item == ref.Key.item()
	}
	dir := s.dir
	if dir == "" {
		return nil, false
	}
	path := filepath.Join(dir, frozenFileName(ref.Key.Address, ref.Digest))
	info, err := os.Lstat(path)
	if err != nil || !privateRecordFile(info) {
		return nil, false
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, false
	}
	data, err := io.ReadAll(io.LimitReader(f, ManifestBytes+1))
	f.Close()
	if err != nil || len(data) > ManifestBytes {
		return nil, false
	}
	if sum := sha256.Sum256(data); hex.EncodeToString(sum[:]) != ref.Digest {
		return nil, false
	}
	d := json.NewDecoder(bytes.NewReader(data))
	d.DisallowUnknownFields()
	rec = &Record{}
	if d.Decode(rec) != nil || !rec.valid(ref.Key) {
		return nil, false
	}
	s.mu.Lock()
	s.cacheLocked(ref.Digest, rec)
	s.mu.Unlock()
	return rec, true
}

// PruneLocked removes records not named by refs. The caller holds the shared
// mutex and must not call this if it cannot read the address registry.
func (s *Store) PruneLocked(refs []Ref) {
	keep := map[string]bool{}
	names := map[string]bool{}
	for _, ref := range refs {
		if ref.Digest != "" {
			keep[ref.Digest] = true
			names[frozenFileName(ref.Key.Address, ref.Digest)] = true
		}
	}
	for digest := range s.cache {
		if !keep[digest] {
			delete(s.cache, digest)
		}
	}
	dir := s.dir
	if dir == "" {
		return
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, e := range entries {
		if !names[e.Name()] {
			_ = os.Remove(filepath.Join(dir, e.Name()))
		}
	}
}

func privateRecordFile(info os.FileInfo) bool {
	stat, ok := info.Sys().(*syscall.Stat_t)
	return ok && info.Mode().IsRegular() && info.Mode().Perm() == 0600 && stat.Uid == uint32(os.Getuid())
}

func syncDir(dir string) error {
	d, err := os.Open(dir)
	if err != nil {
		return err
	}
	defer d.Close()
	return d.Sync()
}
