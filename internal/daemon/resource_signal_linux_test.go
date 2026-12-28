//go:build linux

package daemon

import (
	"bufio"
	"os"
	"os/exec"
	"os/signal"
	"strconv"
	"syscall"
	"testing"

	"golang.org/x/sys/unix"
)

func TestResourceChild(t *testing.T) {
	if os.Getenv("OH_STOP_TEST_CHILD") != "ignore" {
		return
	}
	signal.Ignore(syscall.SIGTERM)
	_, _ = os.Stdout.WriteString("ready\n")
	_, _ = bufio.NewReader(os.Stdin).ReadByte()
}

func TestResourceSignal(t *testing.T) {
	if !resourceSignalSupported() {
		t.Skip("kernel has no pidfd support")
	}
	uid := uint32(os.Geteuid())
	type fixture struct {
		cmd  *exec.Cmd
		fd   int
		tick uint64
	}
	start := func(ignore bool, group int) fixture {
		t.Helper()
		cmd := exec.Command("sleep", "25")
		var ready *bufio.Reader
		if ignore {
			cmd = exec.Command(os.Args[0], "-test.run=^TestResourceChild$")
			cmd.Env = append(os.Environ(), "OH_STOP_TEST_CHILD=ignore")
			pipe, err := cmd.StdoutPipe()
			if err != nil {
				t.Fatal(err)
			}
			ready = bufio.NewReader(pipe)
			in, err := cmd.StdinPipe()
			if err != nil {
				t.Fatal(err)
			}
			t.Cleanup(func() { _ = in.Close() })
		}
		cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true, Pgid: group}
		if err := cmd.Start(); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() {
			if cmd.ProcessState == nil {
				_ = cmd.Process.Kill()
				_ = cmd.Wait()
			}
		})
		if ready != nil {
			if line, err := ready.ReadString('\n'); err != nil || line != "ready\n" {
				t.Fatalf("child not ready: %q, %v", line, err)
			}
		}
		fd, err := unix.Open("/proc/"+strconv.Itoa(cmd.Process.Pid), unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = unix.Close(fd) })
		b, err := readAtBounded(fd, "stat", 8192)
		stat, ok := parseProcStatLine(b)
		if err != nil || !ok {
			t.Fatalf("stat: %s (%v)", b, err)
		}
		return fixture{cmd, fd, stat.startTicks}
	}
	stop := func(f fixture, pid, parent int, owner uint32, ticks uint64, want string) {
		t.Helper()
		if got := signalResourceChild(f.fd, pid, parent, owner, ticks); got != want {
			t.Fatalf("outcome %q, want %q", got, want)
		}
	}
	alive := func(f fixture) {
		t.Helper()
		fd, err := unix.PidfdOpen(f.cmd.Process.Pid, 0)
		if err != nil {
			t.Fatal(err)
		}
		defer unix.Close(fd)
		if n, err := unix.Poll([]unix.PollFd{{Fd: int32(fd), Events: unix.POLLIN}}, 0); err != nil || n != 0 {
			t.Fatalf("other child exited: %d %v", n, err)
		}
	}
	parent := os.Getpid()
	target := start(false, 0)
	groupMember := start(false, target.cmd.Process.Pid)
	other := start(false, 0)
	ignored := start(true, 0)
	stop(target, target.cmd.Process.Pid, parent, uid, target.tick+1, "refused")
	stop(target, target.cmd.Process.Pid, parent+1, uid, target.tick, "refused")
	stop(target, target.cmd.Process.Pid, parent, uid+1, target.tick, "refused")
	stop(target, other.cmd.Process.Pid, parent, uid, other.tick, "refused")
	stop(target, target.cmd.Process.Pid, parent, uid, target.tick, "pending")
	if err := target.cmd.Wait(); err == nil || target.cmd.ProcessState.Sys().(syscall.WaitStatus).Signal() != syscall.SIGTERM {
		t.Fatalf("expected target's SIGTERM exit: %v", err)
	}
	alive(groupMember)
	alive(other)
	stop(target, target.cmd.Process.Pid, parent, uid, target.tick, "already_ended")
	// Use a real pidfd for a living child while the launch descriptor points
	// to a reaped child. This is the dangerous side of a PID reuse without
	// changing pid_max, ns_last_pid, or any of the host's process settings.
	stop(target, other.cmd.Process.Pid, parent, uid, other.tick, "already_ended")
	alive(other)
	stop(ignored, ignored.cmd.Process.Pid, parent, uid, ignored.tick, "pending")
	alive(ignored)
}
