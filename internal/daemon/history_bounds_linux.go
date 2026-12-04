//go:build linux

package daemon

import (
	"container/heap"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
)

// Discovery reads a tree the person's agents write freely: Pi makes one
// directory per working directory, so every worker in a new worktree adds
// one. The bounds keep each read's time and memory finite on a huge or
// hostile tree. Reaching one never fails discovery: the most recently
// changed directories and files are read up to the bound and the rest is
// counted as omitted, because one directory too many must not take every
// conversation away.
//
// Listing a directory is cheap next to reading a header (measured warm at
// about 25 µs per directory of three files), so the directory bound equals
// the file bound: a directory's mtime moves only when a file is created in
// it, and a long-lived conversation in a directory with no new session for
// weeks must still be found by its file's own mtime.
const (
	historyDirBound   = 4096
	historyFileBound  = 4096
	historyEntryBound = 1 << 16
	// historyWatchBound counts inotify watches on session directories, the
	// root included; watches are a per-user kernel resource shared with the
	// person's other tools.
	historyWatchBound = 512
)

// historyWatchRerank is how often, in nanoseconds, a partial watch set is
// ranked again; a ranking costs one discovery listing. Tests shorten it.
var historyWatchRerank atomic.Int64

func init() { historyWatchRerank.Store(int64(time.Minute)) }

// historyOmission says what one discovery read left out. Dirs and Files are
// counts of what was seen and not read; Listing means the entry bound stopped
// the listing itself, so more may exist than was counted.
type historyOmission struct {
	Dirs, Files, Unreadable int
	Listing                 bool
	// omittedIDs are the session IDs named by omitted files' names (Pi's
	// "<time>_<id>.jsonl"): a kept file with the same ID cannot prove it
	// is the only one, so discovery refuses it as it refuses duplicates.
	omittedIDs map[string]bool
}

func (o historyOmission) any() bool {
	return o.Dirs > 0 || o.Files > 0 || o.Listing || o.Unreadable > 0
}

// reasons names what made the read partial as fixed words, never paths.
func (o historyOmission) reasons() string {
	var b []string
	if o.Dirs > 0 {
		b = append(b, "directories")
	}
	if o.Files > 0 {
		b = append(b, "files")
	}
	if o.Listing {
		b = append(b, "entries")
	}
	if o.Unreadable > 0 {
		b = append(b, "unreadable")
	}
	return strings.Join(b, ",")
}

type historyCandidate struct {
	path string
	mod  int64
}

// newer orders by mtime, then by path so the choice is deterministic.
func (a historyCandidate) newer(b historyCandidate) bool {
	if a.mod != b.mod {
		return a.mod > b.mod
	}
	return a.path < b.path
}

// newestFirst pops the most recently changed directory.
type newestFirst []historyCandidate

func (h newestFirst) Len() int           { return len(h) }
func (h newestFirst) Less(i, j int) bool { return h[i].newer(h[j]) }
func (h newestFirst) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *newestFirst) Push(x any)        { *h = append(*h, x.(historyCandidate)) }
func (h *newestFirst) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

// oldestFirst keeps the newest files with the oldest on top to be dropped.
type oldestFirst []historyCandidate

func (h oldestFirst) Len() int           { return len(h) }
func (h oldestFirst) Less(i, j int) bool { return h[j].newer(h[i]) }
func (h oldestFirst) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *oldestFirst) Push(x any)        { *h = append(*h, x.(historyCandidate)) }
func (h *oldestFirst) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

type historyLimits struct{ dirs, files, entries int }

var defaultHistoryLimits = historyLimits{historyDirBound, historyFileBound, historyEntryBound}

// historyLimitsOverride lets a test lower the bounds; nil uses the defaults.
var historyLimitsOverride atomic.Pointer[historyLimits]

func currentHistoryLimits() historyLimits {
	if l := historyLimitsOverride.Load(); l != nil {
		return *l
	}
	return defaultHistoryLimits
}

// sessionIDFromName is the lowercase ID in Pi's session file name, or "".
func sessionIDFromName(path string) string {
	name := strings.TrimSuffix(filepath.Base(path), ".jsonl")
	if len(name) < 36 || !sessionIDPattern.MatchString(name[len(name)-36:]) {
		return ""
	}
	return strings.ToLower(name[len(name)-36:])
}

// sessionFilePaths lists the session files discovery reads, in path order
// (the order discovery always had), and what the bounds left out. A
// subdirectory the person cannot read is skipped and counted; other listing
// failures are errors. Symlinks are never followed.
func sessionFilePaths(root string, limits historyLimits) ([]string, historyOmission, error) {
	files, _, om, err := walkHistoryTree(root, limits)
	if err != nil {
		return nil, om, err
	}
	paths := make([]string, 0, len(files))
	for _, c := range files {
		paths = append(paths, c.path)
	}
	// Walk order: a directory's entries sorted by name, so "a/x" precedes
	// "a-b/y" as it did under filepath.WalkDir.
	sort.Slice(paths, func(i, j int) bool {
		return strings.ReplaceAll(paths[i], "/", "\x00") < strings.ReplaceAll(paths[j], "/", "\x00")
	})
	return paths, om, nil
}

// walkHistoryTree lists the root, then its subdirectories newest first up to
// the directory bound, keeping the newest session files up to the file bound.
// It returns the kept files and the listed subdirectories, each with its
// mtime.
func walkHistoryTree(root string, limits historyLimits) ([]historyCandidate, []historyCandidate, historyOmission, error) {
	var om historyOmission
	dirs := &newestFirst{}
	files := &oldestFirst{}
	var listed []historyCandidate
	examined := 0
	list := func(dir string) error {
		f, err := os.OpenFile(dir, os.O_RDONLY|syscall.O_DIRECTORY|syscall.O_NOFOLLOW|syscall.O_CLOEXEC, 0)
		if err != nil {
			return err
		}
		defer f.Close()
		for !om.Listing {
			entries, err := f.ReadDir(256)
			for _, e := range entries {
				if examined++; examined > limits.entries {
					om.Listing = true
					break
				}
				if e.Type()&os.ModeSymlink != 0 {
					continue
				}
				isDir := e.IsDir()
				if !isDir && (!e.Type().IsRegular() || filepath.Ext(e.Name()) != ".jsonl") {
					continue
				}
				info, err := e.Info()
				if err != nil {
					continue
				}
				c := historyCandidate{filepath.Join(dir, e.Name()), info.ModTime().UnixNano()}
				if isDir {
					heap.Push(dirs, c)
					continue
				}
				heap.Push(files, c)
				if files.Len() > limits.files {
					dropped := heap.Pop(files).(historyCandidate)
					om.Files++
					if id := sessionIDFromName(dropped.path); id != "" {
						if om.omittedIDs == nil {
							om.omittedIDs = map[string]bool{}
						}
						om.omittedIDs[id] = true
					}
				}
			}
			if errors.Is(err, io.EOF) {
				return nil
			}
			if err != nil {
				return err
			}
		}
		return nil
	}
	if err := list(root); err != nil {
		return nil, nil, om, err
	}
	for dirs.Len() > 0 && !om.Listing && len(listed) < limits.dirs {
		c := heap.Pop(dirs).(historyCandidate)
		if err := list(c.path); err != nil {
			// A directory the person cannot read, or one that vanished or
			// became a symlink, is skipped; anything else (descriptors, I/O)
			// fails discovery as before rather than passing off a partial
			// read as the whole tree.
			if !errors.Is(err, fs.ErrPermission) && !errors.Is(err, fs.ErrNotExist) && !errors.Is(err, syscall.ELOOP) && !errors.Is(err, syscall.ENOTDIR) {
				return nil, nil, om, err
			}
			om.Unreadable++
			continue
		}
		listed = append(listed, c)
	}
	om.Dirs = dirs.Len()
	return *files, listed, om, nil
}

// sessionWatchDirs chooses the session directories the watcher registers,
// at most limit, by their latest activity: the newest of the directory's own
// mtime and its session files' mtimes, so a long-lived conversation in a
// directory without new sessions stays live. A tree past the bound is
// watched in part rather than not at all, and the second result says so.
func sessionWatchDirs(root string, limit int) ([]string, bool, error) {
	files, listed, om, err := walkHistoryTree(root, currentHistoryLimits())
	if err != nil {
		return nil, false, err
	}
	activity := map[string]int64{}
	for _, d := range listed {
		activity[d.path] = d.mod
	}
	for _, f := range files {
		if dir := filepath.Dir(f.path); f.mod > activity[dir] {
			if _, ok := activity[dir]; ok {
				activity[dir] = f.mod
			}
		}
	}
	ranked := make([]historyCandidate, 0, len(activity))
	for path, mod := range activity {
		ranked = append(ranked, historyCandidate{path, mod})
	}
	sort.Slice(ranked, func(i, j int) bool { return ranked[i].newer(ranked[j]) })
	partial := om.Dirs > 0 || om.Listing || om.Unreadable > 0 || len(ranked) > limit
	if len(ranked) > limit {
		ranked = ranked[:limit]
	}
	out := make([]string, 0, len(ranked))
	for _, c := range ranked {
		out = append(out, c.path)
	}
	return out, partial, nil
}

// historyBoundState remembers, per home, what was last logged so a poll
// every few seconds does not repeat the same line; out receives the
// diagnostics, and tests replace it.
var historyBoundState = struct {
	sync.Mutex
	last map[string]historyBoundLogged
	out  io.Writer
}{last: map[string]historyBoundLogged{}, out: os.Stderr}

type historyBoundLogged struct {
	bounds string
	at     time.Time
}

const historyBoundRepeat = 15 * time.Minute

// noteHistoryOmission logs once when a read becomes partial, again when its
// reasons change or every historyBoundRepeat while it lasts, and once when
// discovery is complete again. The record names the bounds reached and the
// counts left out, never a path.
func noteHistoryOmission(home, user string, om historyOmission, limits historyLimits) {
	now := time.Now()
	bounds := om.reasons()
	historyBoundState.Lock()
	prev, seen := historyBoundState.last[home]
	switch {
	case bounds == "" && !seen:
		historyBoundState.Unlock()
		return
	case bounds == "":
		delete(historyBoundState.last, home)
	case seen && prev.bounds == bounds && now.Sub(prev.at) < historyBoundRepeat:
		historyBoundState.Unlock()
		return
	default:
		historyBoundState.last[home] = historyBoundLogged{bounds, now}
	}
	out := historyBoundState.out
	historyBoundState.Unlock()
	log := diagnostic.New(out, "daemon")
	if bounds == "" {
		log.Info("history_discovery", "outcome", "complete", "user", user)
		return
	}
	log.Warn("history_discovery", "outcome", "partial", "reasons", bounds,
		"omitted_directories", om.Dirs, "omitted_files", om.Files, "unreadable_directories", om.Unreadable,
		"limit_directories", limits.dirs, "limit_files", limits.files, "limit_entries", limits.entries, "user", user)
}
