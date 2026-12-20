//go:build linux

package daemon

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"golang.org/x/sys/unix"
)

// ACP v1 (schema 1.32.0 subset), newline-delimited JSON-RPC over stdio. Keep the reader independent
// of writes: an agent may request permission and continue sending updates.
const acpVersion = 1
const acpFrameLimit = 8 << 20

var errACPEnded = errors.New("ACP stream ended")

type acpFault struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

func (e *acpFault) Error() string { return "ACP request refused" }

type acpFrame struct {
	Version string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method,omitempty"`
	Params  json.RawMessage `json:"params,omitempty"`
	Result  json.RawMessage `json:"result,omitempty"`
	Error   *acpFault       `json:"error,omitempty"`
}

type agyChild struct {
	cmd          *exec.Cmd
	in, out      *os.File
	done, reaped chan struct{}
	once         sync.Once
	closing      atomic.Bool
	processMu    sync.Mutex // PID remains reserved until Wait under this lock
	waited       bool
	exitErr      error // published by closing reaped
}

type acpPeer struct {
	*agyChild
	writes  chan []byte
	mu      sync.Mutex
	next    uint64
	pending map[string]func(acpFrame)
}

func launchACP(binary, home, username, cwd string, ws *os.File) (*acpPeer, error) {
	child, err := launchAGY(binary, home, username, cwd, fmt.Sprintf("/proc/%d/fd/%d", os.Getpid(), ws.Fd()), "acp")
	if err != nil {
		return nil, err
	}
	p := &acpPeer{agyChild: child, writes: make(chan []byte, 8), pending: make(map[string]func(acpFrame))}
	go p.write()
	return p, nil
}

func launchAGY(binary, home, username, cwd, dir string, args ...string) (*agyChild, error) {
	if !filepath.IsAbs(binary) || filepath.Clean(binary) != binary {
		return nil, os.ErrNotExist
	}
	cmd := exec.Command(binary, args...)
	cmd.Dir = dir
	// No provider keys, Habitat routing, SSH agent, or interactive terminal.
	// The native runtime reads its own sign-in state from this person's profile.
	cmd.Env = []string{"HOME=" + home, "USER=" + username, "LOGNAME=" + username, "PWD=" + cwd, "PATH=/usr/local/bin:/usr/bin:/bin", "LANG=C.UTF-8"}
	// Linux desktop Secret Service is per UID. Use only its conventional
	// per-user bus, not an address inherited from an interactive shell.
	userRun := fmt.Sprintf("/run/user/%d", os.Geteuid())
	if st, err := os.Lstat(filepath.Join(userRun, "bus")); err == nil && st.Mode()&os.ModeSocket != 0 && st.Sys().(*syscall.Stat_t).Uid == uint32(os.Geteuid()) {
		cmd.Env = append(cmd.Env, "XDG_RUNTIME_DIR="+userRun, "DBUS_SESSION_BUS_ADDRESS=unix:path="+userRun+"/bus")
	}
	if args[0] != "acp" {
		cmd.Env = append(cmd.Env, "AGY_CLI_DISABLE_AUTO_UPDATE=true")
	}
	cmd.SysProcAttr = &syscall.SysProcAttr{Pdeathsig: syscall.SIGKILL, Setpgid: true}
	outR, outW, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	defer outW.Close()
	inR, inW, err := os.Pipe()
	if err != nil {
		outR.Close()
		return nil, err
	}
	defer inR.Close()
	cmd.Stdout, cmd.Stdin = outW, inR
	p := &agyChild{cmd: cmd, in: inW, out: outR, done: make(chan struct{}), reaped: make(chan struct{})}
	started := make(chan error, 1)
	go func() {
		// Linux Pdeathsig follows the spawning thread, not just the daemon.
		// Keep that thread alive until the direct child has been reaped.
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		err := cmd.Start()
		started <- err
		if err == nil {
			p.wait()
		}
	}()
	if err = <-started; err != nil {
		outR.Close()
		inW.Close()
		return nil, err
	}
	return p, nil
}

func (p *agyChild) wait() {
	// Observe exit without reaping first. Kill residual processes in the
	// original group while the leader's PID still cannot be reused.
	var err error
	for {
		err = unix.Waitid(unix.P_PID, p.cmd.Process.Pid, nil, unix.WEXITED|unix.WNOWAIT, nil)
		if err != unix.EINTR {
			break
		}
	}
	p.processMu.Lock()
	if err == nil {
		_ = unix.Kill(-p.cmd.Process.Pid, unix.SIGKILL)
	}
	p.exitErr = p.cmd.Wait()
	p.waited = true
	p.processMu.Unlock()
	// Drain final complete frames, but don't wait for an escaped descendant.
	_ = p.out.SetReadDeadline(time.Now().Add(250 * time.Millisecond))
	close(p.reaped)
}

// Ordinary stops close stdin first so the native runtime can settle its
// own files. Bound the grace period; faults/timeouts use stop immediately.
func (p *agyChild) finish() {
	if !p.closing.CompareAndSwap(false, true) {
		return
	}
	_ = p.in.Close()
	time.AfterFunc(2*time.Second, p.stop)
}

func (p *agyChild) stop() {
	p.once.Do(func() {
		close(p.done)
		_ = p.in.Close()
		_ = p.out.Close()
		p.processMu.Lock()
		if !p.waited {
			_ = unix.Kill(-p.cmd.Process.Pid, unix.SIGKILL)
		}
		p.processMu.Unlock()
	})
}

func (p *acpPeer) write() {
	for {
		select {
		case <-p.done:
			return
		case data := <-p.writes:
			_ = p.in.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if _, err := p.in.Write(data); err != nil {
				p.stop()
				return
			}
		}
	}
}

func (p *acpPeer) emit(v any) bool {
	if p.closing.Load() {
		return false
	}
	data, err := json.Marshal(v)
	if err != nil || len(data) >= acpFrameLimit {
		return false
	}
	select {
	case <-p.done:
		return false
	default:
	}
	select {
	case p.writes <- append(data, '\n'):
		return true
	default:
		return false
	}
}

func (p *acpPeer) request(method string, params any, handle func(acpFrame)) bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.next++
	id := strconv.FormatUint(p.next, 10)
	frame := map[string]any{"jsonrpc": "2.0", "id": p.next, "method": method, "params": params}
	if !p.emit(frame) {
		return false
	}
	p.pending[id] = handle
	return true
}

// Apply a successful response on the reader before the next notification.
// A config response followed by config_option_update must not win over it.
func (p *acpPeer) call(ctx context.Context, method string, params any, deliver func(json.RawMessage) error) error {
	reply := make(chan error, 1)
	if !p.request(method, params, func(v acpFrame) {
		switch {
		case ctx.Err() != nil:
			reply <- ctx.Err()
		case v.Error != nil:
			reply <- v.Error
		case len(v.Result) == 0:
			reply <- errACPEnded
		default:
			reply <- deliver(v.Result)
		}
	}) {
		return errACPEnded
	}
	var err error
	select {
	case got := <-reply:
		return got
	case <-ctx.Done():
		err = ctx.Err()
	case <-p.done:
		err = errACPEnded
	}
	select {
	case got := <-reply:
		return got
	default:
		return err
	}
}

func (p *acpPeer) read(incoming func(acpFrame)) {
	defer func() {
		if !p.closing.Load() {
			p.stop()
		}
	}()
	reader := bufio.NewReaderSize(p.out, 32<<10)
	for {
		var data []byte
		for {
			part, err := reader.ReadSlice('\n')
			if len(data)+len(part) > acpFrameLimit || err != nil && err != bufio.ErrBufferFull {
				return
			}
			data = append(data, part...)
			if err == nil {
				break
			}
		}
		var v acpFrame
		if json.Unmarshal(data, &v) != nil || v.Version != "2.0" {
			return
		}
		if v.Method != "" {
			incoming(v)
			continue
		}
		p.mu.Lock()
		cb := p.pending[string(v.ID)]
		delete(p.pending, string(v.ID))
		p.mu.Unlock()
		if cb != nil {
			cb(v)
		}
	}
}

func (p *acpPeer) cancelled(id json.RawMessage) bool {
	return p.emit(map[string]any{"jsonrpc": "2.0", "id": id, "result": map[string]any{"outcome": map[string]string{"outcome": "cancelled"}}})
}
