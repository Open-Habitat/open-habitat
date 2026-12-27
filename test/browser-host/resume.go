//go:build linux

package main

import (
	"errors"
	"net"
	"os"
	"regexp"
	"syscall"
	"time"
)

var browserHostTemp = regexp.MustCompile(`^/tmp/oh-browser-[0-9]+$`)

// A lab case may kill the host process and start a fresh process with its
// synthetic files. Never adopt a home other than the fixture's private one.
func browserHostHome(marker string, uid int, resume bool) (string, error) {
	if !resume {
		return os.MkdirTemp("/tmp", "oh-browser-")
	}
	if os.Getenv("BROWSER_HOST_LAB") != "1" || marker == "" {
		return "", errors.New("resume needs a lab host marker")
	}
	raw, err := os.ReadFile(marker)
	if err != nil {
		return "", err
	}
	path := string(raw)
	if !browserHostTemp.MatchString(path) {
		return "", errors.New("invalid lab host home")
	}
	st, err := os.Lstat(path)
	if err != nil {
		return "", err
	}
	if !st.IsDir() || st.Mode().Perm() != 0700 || int(st.Sys().(*syscall.Stat_t).Uid) != uid {
		return "", errors.New("lab host home is not private")
	}
	return path, nil
}

func listenFixtureSocket(path string, resume bool) (*net.UnixListener, error) {
	if resume {
		if conn, err := net.DialTimeout("unix", path, time.Second); err == nil {
			conn.Close()
			return nil, errors.New("old lab listener is still alive")
		} else if !errors.Is(err, syscall.ECONNREFUSED) && !errors.Is(err, os.ErrNotExist) {
			return nil, err
		}
		if err := os.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
			return nil, err
		}
	}
	return net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
}
