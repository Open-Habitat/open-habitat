//go:build linux

package daemon

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unsafe"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

// watchNativeHistory publishes invalidations, not file contents. The existing
// history reader remains the only path that validates and projects Pi entries.
// Watching the ancestors also handles a sessions directory created after login.
func watchNativeHistory(ctx context.Context, cfg transport.Config, journal *eventJournal, ready chan<- bool) {
	watchNativeHistoryWithInit(ctx, cfg, journal, ready, unix.InotifyInit1)
}

func watchNativeHistoryWithInit(ctx context.Context, cfg transport.Config, journal *eventJournal, ready chan<- bool, initWatch func(int) (int, error)) {
	started := func(ok bool) {
		if ready != nil {
			ready <- ok
		}
	}
	fd, err := initWatch(unix.IN_NONBLOCK | unix.IN_CLOEXEC)
	if err != nil {
		started(false)
		journal.appendInvalidation("")
		return
	}
	defer unix.Close(fd)
	roots := []string{filepath.Join(cfg.Home, historyRoot), filepath.Join(cfg.Home, multiplayerHistoryRoot), filepath.Join(cfg.Home, subscriptionHistoryRoot)}
	watched := map[string]int{}
	byWD := map[int]string{}
	// Past the watch bound only the most recently active directories are
	// watched, and a write in an unwatched one sends no event, so the choice
	// is ranked again every historyWatchRerank while it is partial.
	partial := false
	var rankedAt time.Time
	// desired lists what to watch. IN_DONT_FOLLOW and ownership checks
	// prevent redirecting the watcher into another user's tree.
	desired := func() ([]string, bool) {
		rankedAt = time.Now()
		paths := []string{cfg.Home, filepath.Join(cfg.Home, ".pi"), filepath.Join(cfg.Home, ".pi/agent")}
		for _, path := range paths {
			info, err := os.Lstat(path)
			if os.IsNotExist(err) {
				break
			}
			if err != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
				return nil, false
			}
			if owner, ok := fileOwner(info); !ok || owner != cfg.UID {
				return nil, false
			}
		}
		partial = false
		for _, root := range roots {
			if info, e := os.Lstat(root); e == nil && info.IsDir() && info.Mode()&os.ModeSymlink == 0 {
				dirs, more, e := sessionWatchDirs(root, historyWatchBound-1)
				if e != nil {
					return nil, false
				}
				partial = partial || more
				paths = append(paths, root)
				paths = append(paths, dirs...)
			} else if !os.IsNotExist(e) {
				return nil, false
			}
		}
		return paths, true
	}
	add := func(paths []string) bool {
		for _, path := range paths {
			if _, exists := watched[path]; exists {
				continue
			}
			var below, isRoot bool
			for _, root := range roots {
				below = below || strings.HasPrefix(path, root+string(filepath.Separator))
				isRoot = isRoot || path == root
			}
			info, e := os.Lstat(path)
			if os.IsNotExist(e) {
				if below {
					// A session directory removed since the listing; the
					// rest of the ranked list is still watched, and the
					// next ranking repairs the set.
					partial = true
					continue
				}
				break
			}
			if e != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
				return false
			}
			if owner, ok := fileOwner(info); !ok || owner != cfg.UID {
				return false
			}
			mask := uint32(unix.IN_CREATE | unix.IN_MOVED_TO | unix.IN_DELETE | unix.IN_MOVED_FROM | unix.IN_DELETE_SELF | unix.IN_MOVE_SELF | unix.IN_ONLYDIR | unix.IN_DONT_FOLLOW)
			if isRoot || below {
				mask |= unix.IN_MODIFY | unix.IN_CLOSE_WRITE | unix.IN_ATTRIB
			}
			wd, err := unix.InotifyAddWatch(fd, path, mask)
			if below && errors.Is(err, unix.ENOENT) {
				partial = true
				continue
			}
			if err != nil {
				return false
			}
			watched[path] = wd
			byWD[wd] = path
		}
		return true
	}
	// A removed watch descriptor can be reused by inotify; rebuild the set
	// rather than assuming old path registrations still cover the new tree.
	rebuild := func(paths []string) bool {
		for _, wd := range watched {
			_, _ = unix.InotifyRmWatch(fd, uint32(wd))
		}
		clear(watched)
		clear(byWD)
		return add(paths)
	}
	register := func() bool {
		paths, ok := desired()
		return ok && add(paths)
	}
	if !register() {
		started(false)
		journal.appendInvalidation("")
		return
	}
	started(true)
	var buf [64 << 10]byte
	for ctx.Err() == nil {
		poll := []unix.PollFd{{Fd: int32(fd), Events: unix.POLLIN}}
		n, e := unix.Poll(poll, 1000)
		if ctx.Err() != nil {
			return
		}
		if e == unix.EINTR {
			continue
		}
		if e != nil || n > 0 && poll[0].Revents&(unix.POLLERR|unix.POLLHUP|unix.POLLNVAL) != 0 {
			journal.appendInvalidation("")
			return
		}
		if partial && time.Since(rankedAt) >= time.Duration(historyWatchRerank.Load()) {
			// A failed ranking keeps the current watches and tries again at
			// the next interval: on the accounts that need it, it runs every
			// minute, and one transient failure must not end live updates.
			if paths, ok := desired(); !ok {
				partial = true
			} else if !sameWatchSet(paths, watched) {
				if !rebuild(paths) {
					partial = true
				}
				// A write made before its directory was watched is fetched.
				journal.invalidateNative()
			}
		}
		if n == 0 {
			continue
		}
		size, e := unix.Read(fd, buf[:])
		if e == unix.EAGAIN {
			continue
		}
		if e != nil || size == 0 {
			journal.appendInvalidation("")
			return
		}
		changed, dirs := false, false
		agents := map[string]bool{}
		global := false
		for offset := 0; offset+unix.SizeofInotifyEvent <= size; {
			event := (*unix.InotifyEvent)(unsafe.Pointer(&buf[offset]))
			offset += unix.SizeofInotifyEvent + int(event.Len)
			if offset > size {
				journal.appendInvalidation("")
				return
			}
			if event.Mask&unix.IN_Q_OVERFLOW != 0 {
				// Queue overflow loses filenames, not the watch registrations.
				// Rebuild and invalidate everything, then continue observing.
				dirs, global, changed = true, true, true
				break
			}
			if event.Mask&(unix.IN_DELETE_SELF|unix.IN_MOVE_SELF) != 0 {
				dirs = true
			}
			parent := byWD[int(event.Wd)]
			name := string(bytes.TrimRight(buf[offset-int(event.Len):offset], "\x00"))
			// Ancestor watches only track creation of the native session tree,
			// never unrelated writes in the user's home or Pi configuration.
			if parent == cfg.Home && name != ".pi" || parent == filepath.Join(cfg.Home, ".pi") && name != "agent" || parent == filepath.Join(cfg.Home, ".pi/agent") && name != filepath.Base(historyRoot) && name != filepath.Base(multiplayerHistoryRoot) && name != filepath.Base(subscriptionHistoryRoot) {
				continue
			}
			if event.Mask&unix.IN_ISDIR != 0 {
				dirs = true
			}
			if event.Mask&(unix.IN_CREATE|unix.IN_MODIFY|unix.IN_CLOSE_WRITE|unix.IN_MOVED_TO|unix.IN_DELETE|unix.IN_MOVED_FROM|unix.IN_ATTRIB) != 0 {
				changed = true
				if event.Mask&unix.IN_ISDIR == 0 && filepath.Ext(name) == ".jsonl" && parent != "" && parent != cfg.Home && parent != filepath.Join(cfg.Home, ".pi") && parent != filepath.Join(cfg.Home, ".pi/agent") {
					session := readNativeHeader(filepath.Join(parent, name), cfg.UID)
					if session.id != "" {
						agents["pi:"+session.id] = true
					} else {
						global = true
					}
				} else if event.Mask&unix.IN_ISDIR != 0 || parent == cfg.Home || parent == filepath.Join(cfg.Home, ".pi") || parent == filepath.Join(cfg.Home, ".pi/agent") {
					global = true
				}
			}
		}
		if dirs {
			paths, ok := desired()
			if !ok || !rebuild(paths) {
				journal.appendInvalidation("")
				return
			}
		}
		if dirs || global {
			journal.invalidateNative()
		} else if changed {
			for agent := range agents {
				journal.invalidateNativeAgent(agent)
			}
		}
	}
}

func sameWatchSet(paths []string, watched map[string]int) bool {
	if len(paths) != len(watched) {
		return false
	}
	for _, path := range paths {
		if _, found := watched[path]; !found {
			return false
		}
	}
	return true
}
