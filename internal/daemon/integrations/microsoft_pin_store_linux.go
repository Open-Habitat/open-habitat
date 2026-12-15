package integrations

import (
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"
)

var errMicrosoftPinLocal = errors.New("Microsoft folder copy needs local recovery")

const microsoftPinResolve = unix.RESOLVE_BENEATH | unix.RESOLVE_NO_SYMLINKS | unix.RESOLVE_NO_XDEV

func microsoftPinOpenHome(home string) (int, error) {
	if !filepath.IsAbs(home) || filepath.Clean(home) != home || home == "/" {
		return -1, errMicrosoftPinLocal
	}
	fd, err := unix.Openat2(unix.AT_FDCWD, home, &unix.OpenHow{
		Flags:   unix.O_RDONLY | unix.O_DIRECTORY | unix.O_CLOEXEC,
		Resolve: unix.RESOLVE_NO_SYMLINKS,
	})
	if err != nil {
		return -1, err
	}
	return microsoftPinOwned(fd, 0o022, false)
}

func microsoftPinOpen(fd int, name string, flags, mode uint64) (int, error) {
	return unix.Openat2(fd, name, &unix.OpenHow{Flags: flags | unix.O_CLOEXEC, Mode: mode, Resolve: microsoftPinResolve})
}

func microsoftPinOwned(fd int, forbidden uint32, regular bool) (int, error) {
	var st unix.Stat_t
	if err := unix.Fstat(fd, &st); err != nil {
		unix.Close(fd)
		return -1, err
	}
	if st.Uid != uint32(unix.Geteuid()) || st.Mode&forbidden != 0 || (regular && (st.Mode&unix.S_IFMT != unix.S_IFREG || st.Nlink != 1)) {
		unix.Close(fd)
		return -1, errMicrosoftPinLocal
	}
	return fd, nil
}

func microsoftPinDir(fd int, name string, forbidden uint32) (int, error) {
	d, err := microsoftPinOpen(fd, name, unix.O_RDONLY|unix.O_DIRECTORY, 0)
	if err != nil {
		return -1, err
	}
	return microsoftPinOwned(d, forbidden, false)
}

// Only the state parents and ~/cloud may already exist. In a copied tree a
// pre-existing name is an error, never a directory we start managing.
func microsoftPinMkdir(fd int, name string, allowExisting bool, forbidden uint32) (int, error) {
	err := unix.Mkdirat(fd, name, 0o700)
	if err != nil && !(allowExisting && errors.Is(err, unix.EEXIST)) {
		return -1, err
	}
	d, err := microsoftPinDir(fd, name, forbidden)
	if err != nil {
		return -1, err
	}
	// Also flush an existing name: a previous attempt may have returned
	// immediately after mkdir (or failed to flush that entry).
	if err := unix.Fsync(fd); err != nil {
		unix.Close(d)
		return -1, err
	}
	return d, nil
}

const microsoftPinStateBase = ".local/state/open-habitat/microsoft-pins"

func microsoftPinStateRel(key string) string {
	return microsoftPinStateBase + "/" + microsoftPinDestination(key)
}

func microsoftPinStateDir(home int, key string, create bool) (int, error) {
	open := microsoftPinDir
	if create {
		open = func(fd int, name string, forbidden uint32) (int, error) {
			return microsoftPinMkdir(fd, name, true, forbidden)
		}
	}
	fd := home
	for i, name := range strings.Split(microsoftPinStateRel(key), "/") {
		forbidden := uint32(0o022)
		if i >= 3 {
			forbidden = 0o077
		}
		next, err := open(fd, name, forbidden)
		if fd != home {
			unix.Close(fd)
		}
		if err != nil {
			return -1, err
		}
		fd = next
	}
	return fd, nil
}

func microsoftPinState(home int, key string, create bool) (int, error) {
	fd, err := microsoftPinStateDir(home, key, create)
	if err != nil {
		return -1, err
	}
	if err := unix.Flock(fd, unix.LOCK_EX|unix.LOCK_NB); err != nil {
		unix.Close(fd)
		return -1, err
	}
	// The slot may have been archived after open and before flock. Never
	// resume consent from the archived inode, even if its lease is free.
	if !microsoftPinAtSameDir(home, microsoftPinStateRel(key), fd, 0o077) {
		unix.Close(fd)
		return -1, errMicrosoftPinLocal
	}
	return fd, nil
}

// Holding an O_PATH descriptor lets us prove the type before opening for
// read, without racing a replacement with a FIFO or device.
func microsoftPinReadAt(dir int, name string) (*os.File, error) {
	return microsoftPinReadRegular(dir, name, 0o077)
}

func microsoftPinReadRegular(dir int, name string, forbidden uint32) (*os.File, error) {
	fd, err := microsoftPinOpen(dir, name, unix.O_PATH, 0)
	if err != nil {
		return nil, err
	}
	fd, err = microsoftPinOwned(fd, forbidden, true)
	if err != nil {
		return nil, err
	}
	defer unix.Close(fd)
	rd, err := unix.Open("/proc/self/fd/"+strconv.Itoa(fd), unix.O_RDONLY|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, err
	}
	return os.NewFile(uintptr(rd), name), nil
}

func microsoftPinParent(root int, path string) (int, string, func(), error) {
	slash := strings.LastIndexByte(path, '/')
	if slash < 0 {
		return root, path, func() {}, nil
	}
	// Re-open the parent under the pinned root so every intermediate lookup
	// has the same resolution rules.
	fd, err := microsoftPinDir(root, path[:slash], 0o077)
	return fd, path[slash+1:], func() { unix.Close(fd) }, err
}

func microsoftPinAtSameDir(parent int, name string, fd int, forbidden uint32) bool {
	d, err := microsoftPinDir(parent, name, forbidden)
	if err != nil {
		return false
	}
	defer unix.Close(d)
	var a, b unix.Stat_t
	return unix.Fstat(fd, &a) == nil && unix.Fstat(d, &b) == nil && a.Dev == b.Dev && a.Ino == b.Ino
}
