//go:build linux

package daemon

import (
	"bytes"
	"context"
	"errors"
	"os"
	"strconv"
	"time"
	"unicode/utf8"
	"unsafe"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

const (
	workspaceSettleDelay = 400 * time.Millisecond
	workspaceCloneProbe  = time.Second
	workspaceInitGrace   = 5 * time.Second
	workspaceCloneWindow = time.Hour
	workspacePendingMax  = 128
	workspaceWatchMask   = unix.IN_ONLYDIR | unix.IN_CREATE | unix.IN_DELETE | unix.IN_MOVED_FROM | unix.IN_MOVED_TO | unix.IN_MOVE_SELF | unix.IN_DELETE_SELF
)

// One watcher per daemon. The home watch sees src itself come and go; the
// source watch sees only immediate children, not writes inside repositories.
// Install before serving so a first snapshot cannot run ahead of registration.
func startWorkspaceWatch(ctx context.Context, cfg transport.Config, journal *eventJournal) {
	home, why := openWorkspaceHome(cfg.Home, cfg.UID, unix.Openat2)
	if why != "" {
		return
	}
	fd, err := unix.InotifyInit1(unix.IN_NONBLOCK | unix.IN_CLOEXEC)
	if err != nil {
		unix.Close(home)
		return
	}
	hw, err := watchWorkspaceDir(fd, home)
	if err != nil {
		unix.Close(fd)
		unix.Close(home)
		return
	}
	src, sw, err := watchWorkspaceSource(fd, home)
	if err != nil {
		unix.Close(fd)
		unix.Close(home)
		return
	}
	go watchWorkspaceChanges(ctx, journal, fd, home, hw, src, sw, seedWorkspaceCandidates(src, false))
}

func watchWorkspaceDir(fd, dirFD int) (int, error) {
	// Use the checked descriptor, not a second resolution of the name.
	return unix.InotifyAddWatch(fd, "/proc/self/fd/"+strconv.Itoa(dirFD), workspaceWatchMask)
}

func watchWorkspaceSource(fd, home int) (int, int, error) {
	src, err := dir(unix.Openat2, home, "src", false)
	if errors.Is(err, unix.ENOENT) {
		return -1, -1, nil
	}
	if err != nil {
		return -1, -1, err
	}
	wd, err := watchWorkspaceDir(fd, src)
	if err != nil {
		unix.Close(src)
		return -1, -1, err
	}
	return src, wd, nil
}

type workspaceCandidate struct {
	first     time.Time
	state     workspaceCloneState
	announced bool
}

func watchableWorkspaceName(name string) bool {
	return utf8.ValidString(name) && !dotWorkspaceName(name) && !reservedWorkspaceName(name)
}

func probeWorkspaceClone(src int, name string) (workspaceCloneState, error) {
	child, err := dir(unix.Openat2, src, name, true)
	if err != nil {
		return cloneUndecided, err
	}
	defer unix.Close(child)
	return observeWorkspaceClone(unix.Openat2, child), nil
}

// Register first, then look for clones that had already made their destination.
// A new source root may also have plain or still-unconfigured destinations.
func seedWorkspaceCandidates(src int, includeUndecided bool) map[string]workspaceCandidate {
	pending := make(map[string]workspaceCandidate)
	if src >= 0 {
		now := time.Now()
		_ = eachSourceEntry(src, func(entry os.DirEntry) {
			if len(pending) >= workspacePendingMax || !entry.IsDir() || !watchableWorkspaceName(entry.Name()) {
				return
			}
			state, err := probeWorkspaceClone(src, entry.Name())
			if err == nil && (state == clonePending || state == cloneVisibleUnsettled || includeUndecided && state == cloneUndecided) {
				pending[entry.Name()] = workspaceCandidate{first: now, state: state}
			}
		})
	}
	return pending
}

func watchWorkspaceChanges(ctx context.Context, journal *eventJournal, fd, home, hw, src, sw int, pending map[string]workspaceCandidate) {
	defer unix.Close(fd)
	defer unix.Close(home)
	closeSource := func() {
		if src >= 0 {
			_, _ = unix.InotifyRmWatch(fd, uint32(sw))
			unix.Close(src)
		}
	}
	defer closeSource()
	defer func() {
		// A lost watch cannot prove what changed. Leave one ordinary reread;
		// future requests and unrelated invalidations still work as before.
		if ctx.Err() == nil {
			journal.invalidateNative()
		}
	}()

	// Large transfers can go quiet under src itself. Probe only unsettled
	// destinations for a bounded time, and ask browsers to reread only
	// when an observation changes.
	var batch, probe time.Time
	if len(pending) > 0 {
		probe = time.Now().Add(workspaceCloneProbe)
	}
	dirty := false
	var buf [64 << 10]byte
	poll := []unix.PollFd{{Fd: int32(fd), Events: unix.POLLIN}}
	for ctx.Err() == nil {
		now := time.Now()
		next := batch
		if next.IsZero() {
			next = probe
		}
		if !next.IsZero() && !now.Before(next) {
			for name, candidate := range pending {
				state, err := probeWorkspaceClone(src, name)
				if err == nil {
					age := now.Sub(candidate.first)
					switch state {
					case cloneReady:
						dirty = true
					case clonePending:
						dirty = dirty || candidate.announced // retract an early plain-directory observation
						if age < workspaceCloneWindow {
							pending[name] = workspaceCandidate{first: candidate.first, state: state}
							continue
						}
					case cloneUndecided, cloneVisibleUnsettled:
						// No Git evidence could mean a plain directory. A configured
						// remote without a checkout could be fetching for much longer.
						// Both stay visible, but only the plain directory can be new.
						if candidate.announced && state != candidate.state || !candidate.announced && (age >= workspaceCloneProbe || candidate.state == clonePending) {
							dirty, candidate.announced = true, true
						}
						grace := workspaceInitGrace
						if state == cloneVisibleUnsettled {
							grace = workspaceCloneWindow
						}
						if age < grace {
							candidate.state = state
							pending[name] = candidate
							continue
						}
					}
				} else if !errors.Is(err, unix.ENOENT) {
					dirty = true // let discovery describe an inaccessible entry
				}
				delete(pending, name)
			}
			if dirty {
				journal.invalidateNative()
			}
			batch, probe, dirty = time.Time{}, time.Time{}, false
			if len(pending) > 0 {
				probe = now.Add(workspaceCloneProbe)
			}
			next = probe
		}
		wait := time.Second // bounds context cancellation, no filesystem read on idle
		if !next.IsZero() {
			wait = min(wait, time.Until(next))
		}
		n, err := unix.Poll(poll, max(0, int((wait+time.Millisecond-1)/time.Millisecond)))
		if ctx.Err() != nil {
			return
		}
		if err == unix.EINTR || n == 0 {
			continue
		}
		if err != nil || poll[0].Revents&(unix.POLLERR|unix.POLLHUP|unix.POLLNVAL) != 0 {
			return
		}
		size, err := unix.Read(fd, buf[:])
		if err == unix.EAGAIN || err == unix.EINTR {
			continue
		}
		if err != nil || size == 0 {
			return
		}
		reset := false
		for offset := 0; offset+unix.SizeofInotifyEvent <= size; {
			e := (*unix.InotifyEvent)(unsafe.Pointer(&buf[offset]))
			start := offset + unix.SizeofInotifyEvent
			offset = start + int(e.Len)
			if offset > size || e.Mask&unix.IN_Q_OVERFLOW != 0 {
				return
			}
			name := string(bytes.TrimRight(buf[start:offset], "\x00"))
			switch int(e.Wd) {
			case hw:
				if e.Mask&(unix.IN_MOVE_SELF|unix.IN_DELETE_SELF|unix.IN_IGNORED) != 0 {
					return
				}
				reset = reset || name == "src"
			case sw:
				if e.Mask&(unix.IN_MOVE_SELF|unix.IN_DELETE_SELF|unix.IN_IGNORED) != 0 {
					reset = true
					continue
				}
				if e.Mask&unix.IN_ISDIR == 0 || !watchableWorkspaceName(name) {
					continue
				}
				if e.Mask&(unix.IN_DELETE|unix.IN_MOVED_FROM) != 0 {
					delete(pending, name)
					dirty = true
				} else if len(pending) < workspacePendingMax {
					pending[name] = workspaceCandidate{first: time.Now()}
				} else {
					dirty = true // a fresh read still shows what is ready
				}
				if batch.IsZero() {
					batch = time.Now().Add(workspaceSettleDelay)
				}
			}
		}
		if reset {
			closeSource()
			src, sw, err = watchWorkspaceSource(fd, home)
			if err != nil {
				return
			}
			pending = seedWorkspaceCandidates(src, true)
			dirty, batch = true, time.Now().Add(workspaceSettleDelay)
		}
	}
}
