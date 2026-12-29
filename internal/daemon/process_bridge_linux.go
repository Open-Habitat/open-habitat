//go:build linux

package daemon

import (
	"bufio"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"net"
	"os"
	"path/filepath"
	"time"

	"golang.org/x/sys/unix"
)

//go:embed process-extension.mjs
var processExtension []byte

//go:embed schedule-model-scope.mjs
var scheduleScopeExtension []byte

//go:embed schedule-memory.mjs
var scheduleMemoryExtension []byte

//go:embed schedule-memory-admission.mjs
var scheduleMemoryAdmissionExtension []byte

var errStaleProcess = errors.New("stale process")

// procLaunchIdentity is one live pi-processes instance the companion attests
// from its own spawn, with the kernel start ticks captured at creation. Its
// pid is also its detached process group leader.
type procLaunchIdentity struct {
	PID        int
	PGID       int
	StartTime  int64
	StartTicks uint64
	HasTicks   bool
	ProcessID  string
	StopKey    string
}

// processLaunchIdentities reads only the bounded launch identities of the
// companion's live managed process groups. A missing or malformed bridge is
// unknown, never an error for the caller's process sweep.
func (p *piRPC) processLaunchIdentities(ctx context.Context) []procLaunchIdentity {
	if p == nil || p.processSocket == "" {
		return nil
	}
	var reply struct {
		Protocol  int `json:"protocol"`
		Processes []struct {
			ID         string `json:"id"`
			PID        int    `json:"pid"`
			PGID       int    `json:"pgid"`
			StartTime  int64  `json:"start_time"`
			StartTicks *int64 `json:"start_ticks"`
			Status     string `json:"status"`
			StopKey    string `json:"stop_key"`
		} `json:"processes"`
	}
	if err := p.processRequest(ctx, map[string]string{"op": "resource_identities"}, &reply); err != nil || reply.Protocol != 1 || reply.Processes == nil || len(reply.Processes) > 200 {
		return nil
	}
	out := make([]procLaunchIdentity, 0, len(reply.Processes))
	for _, r := range reply.Processes {
		switch r.Status {
		case "running", "terminating", "terminate_timeout":
		default:
			continue
		}
		if !processIDPattern.MatchString(r.ID) || r.PID <= 1 || r.PID > procMaxPID || r.PGID != r.PID || r.StartTime <= 0 || r.StartTime > 8640000000000000 {
			return nil
		}
		id := procLaunchIdentity{PID: r.PID, PGID: r.PGID, StartTime: r.StartTime, ProcessID: r.ID}
		if r.Status == "running" && resourceOperationPattern.MatchString(r.StopKey) {
			id.StopKey = r.StopKey
		}
		if r.StartTicks != nil {
			if *r.StartTicks <= 0 || *r.StartTicks > 9007199254740991 {
				return nil
			}
			id.StartTicks, id.HasTicks = uint64(*r.StartTicks), true
		}
		out = append(out, id)
	}
	return out
}

// The socket is never supplied by the browser. Peer PID fences even another
// same-UID Pi child; the fresh 0700 service-private directory fences other users.
func (p *piRPC) dialProcesses(ctx context.Context) (*net.UnixConn, error) {
	if p.processSocket == "" || p.cmd == nil || p.cmd.Process == nil || p.closing.Load() {
		return nil, errors.New("bridge unavailable")
	}
	select {
	case <-p.exited:
		return nil, errors.New("Pi exited")
	default:
	}
	conn, err := (&net.Dialer{}).DialContext(ctx, "unix", p.processSocket)
	if err != nil {
		return nil, err
	}
	u := conn.(*net.UnixConn)
	raw, err := u.SyscallConn()
	if err != nil {
		u.Close()
		return nil, err
	}
	var cred *unix.Ucred
	var peerErr error
	err = raw.Control(func(fd uintptr) { cred, peerErr = unix.GetsockoptUcred(int(fd), unix.SOL_SOCKET, unix.SO_PEERCRED) })
	if err != nil || peerErr != nil || cred == nil || int(cred.Uid) != os.Geteuid() || int(cred.Pid) != p.cmd.Process.Pid {
		u.Close()
		return nil, errors.New("bridge peer denied")
	}
	return u, nil
}

func (p *piRPC) processRequest(ctx context.Context, request any, result any) error {
	conn, err := p.dialProcesses(ctx)
	if err != nil {
		return err
	}
	defer conn.Close()
	stopClose := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stopClose()
	deadline, ok := ctx.Deadline()
	if !ok {
		deadline = time.Now().Add(5 * time.Second)
	}
	_ = conn.SetDeadline(deadline)
	if err := json.NewEncoder(conn).Encode(request); err != nil {
		return err
	}
	scanner := bufio.NewScanner(conn)
	scanner.Buffer(make([]byte, 4096), 256*1024)
	if !scanner.Scan() {
		return errors.New("bridge reply unavailable")
	}
	var reply struct {
		OK    bool            `json:"ok"`
		Error string          `json:"error"`
		Data  json.RawMessage `json:"data"`
	}
	if json.Unmarshal(scanner.Bytes(), &reply) != nil {
		return errors.New("invalid bridge reply")
	}
	if !reply.OK {
		if reply.Error == "stale_process" {
			return errStaleProcess
		}
		if reply.Error == "duplicate_owner" {
			return errors.New("duplicate_owner")
		}
		if reply.Error == "extension_missing" {
			return errors.New("extension_missing")
		}
		return errors.New("bridge unavailable")
	}
	if result != nil {
		return json.Unmarshal(reply.Data, result)
	}
	return nil
}

// watchProcesses carries invalidation hints, never retained log data. A lost
// connection changes no process authority; clients resnapshot (and also poll).
func (c *ConversationController) watchProcesses(s *conversation) {
	if s.rpc.processSocket == "" {
		return
	}
	for {
		select {
		case <-s.rpc.exited:
			return
		case <-time.After(500 * time.Millisecond):
		}
		ctx, cancel := context.WithTimeout(context.Background(), time.Second)
		conn, err := s.rpc.dialProcesses(ctx)
		cancel()
		if err != nil {
			if s.rpc.closing.Load() {
				return
			}
			continue
		}
		_ = conn.SetWriteDeadline(time.Now().Add(time.Second))
		if json.NewEncoder(conn).Encode(map[string]string{"op": "watch"}) != nil {
			conn.Close()
			continue
		}
		scanner := bufio.NewScanner(conn)
		scanner.Buffer(make([]byte, 4096), 8192)
		for scanner.Scan() {
			var hint struct {
				Kind string `json:"kind"`
				ID   string `json:"process_id"`
			}
			if json.Unmarshal(scanner.Bytes(), &hint) != nil || (hint.Kind != "process.changed" && hint.Kind != "process.output") {
				break
			}
			if hint.ID != "" && !processIDPattern.MatchString(hint.ID) {
				break
			}
			c.mu.Lock()
			valid := !c.closed && !s.dead && c.sessions[s.id] == s
			c.mu.Unlock()
			if !valid {
				conn.Close()
				return
			}
			if c.journal != nil {
				payload := map[string]any{"owner_generation": s.rpc.processGeneration}
				if hint.ID != "" {
					payload["process_id"] = hint.ID
				}
				c.journal.appendEvent(hint.Kind, "pi:"+s.id, payload)
				if hint.Kind == "process.changed" {
					c.journal.appendInvalidation("pi:" + s.id)
				}
			}
		}
		conn.Close()
	}
}

func installProcessExtension(dir string) (string, error) {
	// Other live Pi children can lazily import the module while this child
	// starts. Publish a whole file, and do not make an ordinary launch depend
	// on this optional module's installation; a scope request fails closed.
	if d, err := os.Open(dir); err == nil {
		_ = writePersonalFile(d, "schedule-model-scope.mjs", scheduleScopeExtension)
		_ = writePersonalFile(d, "schedule-memory.mjs", scheduleMemoryExtension)
		_ = writePersonalFile(d, "schedule-memory-admission.mjs", scheduleMemoryAdmissionExtension)
		_ = writePersonalFile(d, "side-answer-extension.mjs", sideAnswerExtension)
		_ = d.Close()
	}
	path := filepath.Join(dir, "process-extension.mjs")
	return path, os.WriteFile(path, processExtension, 0600)
}
