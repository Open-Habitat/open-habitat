//go:build linux

package ironproxy

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// iron v0.61.0 binds its listeners itself and takes neither an inherited
// descriptor nor a Unix socket for them, so the address cannot be handed over
// already bound. The address is therefore published only after the kernel's
// table shows that every listener on its port belongs to iron's own process.
var (
	errNotListening = errors.New("iron is not listening yet")
	// ErrPortTaken means a socket not owned by iron listens on one of iron's
	// ports: whoever it is would receive what is sent there.
	ErrPortTaken = errors.New("iron port is held by another process")
)

// listenerInodes maps the port of each listening TCP socket to the inodes of
// the sockets listening on it, on any address.
func listenerInodes() (map[int][]string, error) {
	out := map[int][]string{}
	found := false
	for _, name := range []string{"/proc/net/tcp", "/proc/net/tcp6"} {
		f, err := os.Open(name)
		if errors.Is(err, os.ErrNotExist) && name == "/proc/net/tcp6" {
			continue
		}
		if err != nil {
			return nil, err
		}
		found = true
		sc := bufio.NewScanner(f)
		sc.Scan() // header
		for sc.Scan() {
			fields := strings.Fields(sc.Text())
			if len(fields) < 10 || fields[3] != "0A" { // 0A is LISTEN
				continue
			}
			_, hexPort, ok := strings.Cut(fields[1], ":")
			if !ok {
				continue
			}
			port, err := strconv.ParseUint(hexPort, 16, 16)
			if err != nil {
				continue
			}
			out[int(port)] = append(out[int(port)], fields[9])
		}
		err = sc.Err()
		f.Close()
		if err != nil {
			return nil, err
		}
	}
	if !found {
		return nil, errors.New("no TCP table")
	}
	return out, nil
}

// socketInodes is the set of socket inodes the process holds open.
func socketInodes(pid int) (map[string]bool, error) {
	dir := "/proc/" + strconv.Itoa(pid) + "/fd"
	ents, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	set := map[string]bool{}
	for _, e := range ents {
		target, err := os.Readlink(filepath.Join(dir, e.Name()))
		if err != nil {
			continue
		}
		if inode, ok := strings.CutPrefix(target, "socket:["); ok {
			set[strings.TrimSuffix(inode, "]")] = true
		}
	}
	return set, nil
}

// checkListeners reports nil only when each address's port has at least one
// listener and every listener on it is a socket of process pid.
func checkListeners(pid int, addrs ...string) error {
	// The table first: a listener in it already existed when the descriptors
	// are read next, so iron's own is never missing from them.
	table, err := listenerInodes()
	if err != nil {
		return err
	}
	mine, err := socketInodes(pid)
	if err != nil {
		return err
	}
	for _, addr := range addrs {
		_, p, err := net.SplitHostPort(addr)
		if err != nil {
			return err
		}
		port, err := strconv.Atoi(p)
		if err != nil {
			return err
		}
		inodes := table[port]
		if len(inodes) == 0 {
			return fmt.Errorf("%w on %s", errNotListening, addr)
		}
		for _, inode := range inodes {
			if !mine[inode] {
				return fmt.Errorf("%w: %s", ErrPortTaken, addr)
			}
		}
	}
	return nil
}

// awaitListeners waits until iron listens on addrs and returns nil only if all
// of those listeners are its own. It refuses at once when a port is held by
// anyone else, and gives up when iron has exited (exited closes) or the time
// is out.
func awaitListeners(ctx context.Context, pid int, exited <-chan struct{}, timeout time.Duration, addrs ...string) error {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	for {
		err := checkListeners(pid, addrs...)
		if err == nil || !errors.Is(err, errNotListening) {
			return err
		}
		select {
		case <-exited:
			return errors.New("iron exited before listening")
		case <-ctx.Done():
			return err
		case <-time.After(50 * time.Millisecond):
		}
	}
}
