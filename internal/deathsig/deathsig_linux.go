//go:build linux

// Package deathsig starts child processes that must die with this process.
//
// Linux delivers a child's parent-death signal when the thread that forked
// it ends, not only when the whole process does, and Go ends an OS thread
// whenever a goroutine returns while still locked to it. A child started
// from an ordinary goroutine can therefore be killed by an unrelated
// goroutine that later borrowed the same thread and left it locked. Every
// such child is instead forked from a thread that is never released, so
// the signal can only mean what it is there for: this process is gone, and
// no orphan may survive it.
//
// Nothing else in the tree sets SysProcAttr.Pdeathsig; a test in this
// package refuses a second place.
package deathsig

import (
	"os/exec"
	"runtime"
	"sync"
	"syscall"
)

type request struct {
	cmd  *exec.Cmd
	done chan error
}

// A start can stall, for instance on an executable or directory whose file
// system has stopped answering. It then holds only its own keeper: a start
// that finds none idle gets a new one, up to maxKeepers.
const maxKeepers = 32

var (
	requests = make(chan request) // unbuffered: a send finds an idle keeper or none

	mu      sync.Mutex
	keepers int
)

// keeper never returns, so the thread it locks lives as long as the process.
func keeper(r request) {
	runtime.LockOSThread()
	for {
		r.done <- r.cmd.Start()
		r = <-requests
	}
}

// Start is cmd.Start with sig delivered to the child when this process
// dies. Other fields of cmd.SysProcAttr are kept.
func Start(cmd *exec.Cmd, sig syscall.Signal) error {
	if cmd.SysProcAttr == nil {
		cmd.SysProcAttr = &syscall.SysProcAttr{}
	}
	cmd.SysProcAttr.Pdeathsig = sig
	r := request{cmd, make(chan error, 1)}
	select {
	case requests <- r:
	default:
		mu.Lock()
		grow := keepers < maxKeepers
		if grow {
			keepers++
		}
		mu.Unlock()
		if grow {
			go keeper(r)
		} else {
			requests <- r
		}
	}
	return <-r.done
}

// Run is cmd.Run with sig delivered to the child when this process dies.
func Run(cmd *exec.Cmd, sig syscall.Signal) error {
	if err := Start(cmd, sig); err != nil {
		return err
	}
	return cmd.Wait()
}
