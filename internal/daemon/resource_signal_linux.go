//go:build linux

package daemon

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"os"
	"strconv"
	"sync"

	"golang.org/x/sys/unix"
)

var resourceSignalSupported = sync.OnceValue(func() bool {
	fd, err := unix.PidfdOpen(os.Getpid(), 0)
	if err != nil {
		return false
	}
	_ = unix.Close(fd)
	return true
})

// ResourceSignalChild is the private pi-processes syscall adapter. FD 3 is
// inherited from the native spawner and refers to its original child's proc
// directory. A PID argument alone conveys no authority, even within one UID.
func ResourceSignalChild(out io.Writer, pidText, ticksText string) int {
	pid, err := strconv.Atoi(pidText)
	ticks, ticksErr := strconv.ParseUint(ticksText, 10, 64)
	if err != nil || pid <= 1 || pid > procMaxPID || ticksErr != nil || ticks == 0 {
		return 2
	}
	fmt.Fprintf(out, "{\"result\":%q}\n", signalResourceChild(3, pid, os.Getppid(), uint32(os.Geteuid()), ticks))
	return 0
}

func signalResourceChild(directory, pid, parent int, uid uint32, ticks uint64) string {
	var fs unix.Statfs_t
	err := unix.Fstatfs(directory, &fs)
	if errors.Is(err, unix.ESRCH) || errors.Is(err, unix.ENOENT) {
		return "already_ended"
	}
	if parent <= 1 || err != nil || fs.Type != unix.PROC_SUPER_MAGIC {
		return "refused"
	}
	fd, err := unix.PidfdOpen(pid, 0)
	if err != nil {
		// Linux can return EINVAL for the dead leader of a still-live
		// process group. Only the original directory can settle that case.
		if _, readErr := readAtBounded(directory, "stat", 8<<10); errors.Is(readErr, unix.ESRCH) || errors.Is(readErr, unix.ENOENT) {
			return "already_ended"
		}
		return "refused"
	}
	defer unix.Close(fd)

	status, err := readAtBounded(directory, "status", 32<<10)
	if errors.Is(err, unix.ESRCH) || errors.Is(err, unix.ENOENT) {
		return "already_ended"
	}
	if err != nil || !sameProcUID(status, uid) {
		return "refused"
	}
	// Read through the *launch* descriptor AFTER pidfd_open. Proc directory
	// descriptors never rebind to a different process (even one with the
	// same PID AND start tick). If this read sees the original still live,
	// the pidfd can only refer to that instance, or an already dead one.
	stat, err := readAtBounded(directory, "stat", 8<<10)
	if errors.Is(err, unix.ESRCH) || errors.Is(err, unix.ENOENT) {
		return "already_ended"
	}
	s, ok := parseProcStatLine(stat)
	if err != nil || !ok || !bytes.HasPrefix(stat, []byte(strconv.Itoa(pid)+" (")) || s.startTicks != ticks || s.ppid != parent || s.pgrp != pid {
		return "refused"
	}
	if s.state == 'Z' || s.state == 'X' || s.state == 'x' {
		return "already_ended"
	}
	switch err := unix.PidfdSendSignal(fd, unix.SIGTERM, nil, 0); {
	case err == nil:
		return "pending"
	case errors.Is(err, unix.ESRCH):
		return "already_ended"
	default:
		return "refused"
	}
}

func sameProcUID(status []byte, uid uint32) bool {
	for _, line := range bytes.Split(status, []byte{'\n'}) {
		if !bytes.HasPrefix(line, []byte("Uid:")) {
			continue
		}
		fields := bytes.Fields(line[4:])
		if len(fields) != 4 {
			return false
		}
		for _, raw := range fields {
			v, err := strconv.ParseUint(string(raw), 10, 32)
			if err != nil || uint32(v) != uid {
				return false
			}
		}
		return true
	}
	return false
}
