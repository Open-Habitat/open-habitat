//go:build linux

package daemon

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/deathsig"
	"golang.org/x/sys/unix"
)

// The composer's `/` list is Pi's own `get_commands`: extension commands,
// prompt templates and skills, filtered by Pi's project trust exactly as the
// conversation's own Pi would be (project_trust_linux.go). A running Pi
// answers it. Without one, a short-lived list-only Pi (`--no-session`) is
// started in the workspace as the person, asked once and ended: it starts no conversation and writes no session, so reading still
// never starts a conversation's Pi (Jari, 2026-10-19). Nothing is cached.

const WorkspaceCommandsPath = "/api/v1/workspaces/commands"

// commandHelperTimeout bounds one list-only Pi, start included. Pi's own
// start takes about a second.
const commandHelperTimeout = 15 * time.Second

// commandHelpers bounds concurrent list-only Pi processes per daemon. One whose
// page has gone still holds its place until Pi answers.
var commandHelpers = make(chan struct{}, 4)

// Pi's llama manager explicitly refuses RPC mode. MCP, in contrast, has RPC
// status/subcommands using the dialogs and notifications we already relay.
// Keep the native inventory intact; the composer hides terminal-only entries.
var terminalOnlyCommands = map[string]bool{"llama": true}

func commandListView(source string, commands []piCommand) map[string]any {
	list := make([]map[string]any, 0, len(commands))
	for _, command := range commands {
		if command.Source == "extension" && (command.Name == "oh-conversation-recap" || command.Name == piReloadCommand || strings.HasPrefix(command.Name, nativeTitleCommandPrefix)) {
			continue // internal daemon commands are not composer entries
		}
		if len(list) >= maxPiCommands {
			break
		}
		entry := map[string]any{"name": command.Name, "description": command.Description, "source": command.Source, "scope": command.Scope, "terminal_only": command.Source == "extension" && terminalOnlyCommands[command.Name]}
		list = append(list, entry)
	}
	return map[string]any{"schema_version": 1, "answered_by": source, "commands": list}
}

// conversationCommands answers from the conversation's running Pi, or from a
// list-only Pi in its working directory when none runs.
func (c *ConversationController) conversationCommands(w http.ResponseWriter, r *http.Request, id string) {
	if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	running := s != nil && !notRunning(s) && s.state != "stopping" && s.state != "uncertain" && !s.rpc.overflow.Load()
	workspace := ""
	if s != nil {
		workspace = s.workspace
	}
	c.mu.Unlock()
	if running {
		commands, err := s.rpc.readCatalog(r.Context())
		if err != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		view := commandListView("running", commands)
		view["start_page"] = c.readStartPage(workspace, commands)
		historyJSON(w, view)
		return
	}
	if s == nil {
		origin, err := peekBrowserOrigin(c.home, id)
		if err != nil {
			snapshotError(w, 404, "resource_not_found")
			return
		}
		workspace = origin.Workspace
	}
	c.helperCommands(w, r, workspace)
}

// readCatalog is a best-effort observation, not a command whose acceptance
// must be settled. Never queue behind a prompt write or end the session on a
// missing reply. The slot stays registered until Pi answers (even if HTTP
// gave up), so a late reply cannot be mistaken for another RPC's response.
func (p *piRPC) readCatalog(ctx context.Context) ([]piCommand, error) {
	reply, err := p.startCatalogRead()
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	select {
	case frame := <-reply:
		var result struct {
			Success bool            `json:"success"`
			Data    json.RawMessage `json:"data"`
		}
		if json.Unmarshal(frame, &result) == nil && result.Success && !p.closing.Load() && !p.overflow.Load() {
			if commands, ok := parsePiCommands(result.Data); ok {
				return commands, nil
			}
		}
	case <-ctx.Done():
	case <-p.done:
	}
	return nil, errors.New("Pi command list unavailable")
}

func (p *piRPC) startCatalogRead() (<-chan json.RawMessage, error) {
	unavailable := errors.New("Pi command list unavailable")
	if !p.acquireRequest(time.Time{}) {
		return nil, unavailable
	}
	defer p.releaseRequest()
	if !p.writeMu.TryLock() {
		return nil, unavailable
	}
	defer p.writeMu.Unlock()
	if p.poisoned.Load() || p.closing.Load() || p.overflow.Load() {
		return nil, unavailable
	}
	id, ok := uuid()
	if !ok {
		return nil, unavailable
	}
	p.bashMu.Lock()
	if p.catalogID != "" {
		p.bashMu.Unlock()
		return nil, unavailable
	}
	reply := make(chan json.RawMessage, 1)
	p.catalogID, p.catalogReply = id, reply
	p.bashMu.Unlock()
	if p.in.SetWriteDeadline(time.Now().Add(50*time.Millisecond)) == nil {
		frame := []byte(fmt.Sprintf("{\"id\":%q,\"type\":\"get_commands\"}\n", id))
		n, err := p.in.Write(frame)
		if err == nil && n == len(frame) {
			return reply, nil
		}
		if n != 0 {
			// An incomplete frame must not be joined to the next request.
			p.poisoned.Store(true)
			p.endInput("a partial command catalog request to Pi")
		}
	}
	p.bashMu.Lock()
	p.catalogID, p.catalogReply = "", nil
	p.bashMu.Unlock()
	return nil, unavailable
}

func (p *piRPC) takeCatalogReply(frame json.RawMessage) chan json.RawMessage {
	p.bashMu.Lock()
	defer p.bashMu.Unlock()
	if p.catalogID == "" {
		return nil
	}
	var head struct {
		ID      string `json:"id"`
		Command string `json:"command"`
	}
	if json.Unmarshal(frame, &head) != nil || head.ID != p.catalogID || head.Command != "get_commands" {
		return nil
	}
	reply := p.catalogReply
	p.catalogID, p.catalogReply = "", nil
	return reply
}

// WorkspaceCommands answers a new conversation's `/` list, before it has a Pi.
func (c *ConversationController) WorkspaceCommands() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(c.cfg, c.trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		q := r.URL.Query()
		id := q.Get("workspace_id")
		if r.Method != http.MethodGet || r.URL.Path != WorkspaceCommandsPath || r.URL.EscapedPath() != WorkspaceCommandsPath || r.ContentLength > 0 || len(r.TransferEncoding) != 0 || len(q) != 1 || len(q["workspace_id"]) != 1 || !idPattern.MatchString(id) || r.URL.RawQuery != "workspace_id="+id {
			snapshotError(w, 400, "invalid_request")
			return
		}
		c.helperCommands(w, r, id)
	})
}

func (c *ConversationController) helperCommands(w http.ResponseWriter, r *http.Request, workspaceID string) {
	if c.runtime == nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	select {
	case commandHelpers <- struct{}{}:
		defer func() { <-commandHelpers }()
	default:
		snapshotError(w, 429, "capacity_exceeded")
		return
	}
	ws, _, err := c.workspaceFD(workspaceID)
	if err != nil {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	defer ws.Close()
	c.mu.Lock()
	prefix, err := c.piArgs()
	c.mu.Unlock()
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(commandHelperTimeout + 5*time.Second))
	commands, ok := c.listCommands(r.Context(), prefix, ws)
	if !ok {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	view := commandListView("helper", commands)
	view["start_page"] = c.readStartPage(workspaceID, commands)
	historyJSON(w, view)
}

// listCommands runs the list-only Pi as a helper of this daemon. A page that
// leaves does not end it: Pi takes its locks while it starts, and sending the
// first message is what usually ends this request.
func (c *ConversationController) listCommands(ctx context.Context, prefix []string, workspace *os.File) ([]piCommand, bool) {
	ctx, cancel := piHelperContext(ctx, commandHelperTimeout)
	defer cancel()
	return listOnlyPi(ctx, c.runtime.Node, prefix, c.home, workspace, []string{agentPath(c.home), "USER=" + c.cfg.Username}, c.ownHelper)
}

// startCommandHelper starts the list-only helper with a stdout pipe owned by
// the caller. Cmd.Wait closes a StdoutPipe it created, which can discard a
// reply the helper already wrote and exited on before the reader consumes it.
func startCommandHelper(cmd *exec.Cmd) (io.ReadCloser, error) {
	stdout, stdoutW, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	cmd.Stdout = stdoutW
	if err := deathsig.Start(cmd, syscall.SIGKILL); err != nil {
		_ = stdout.Close()
		_ = stdoutW.Close()
		return nil, err
	}
	_ = stdoutW.Close()
	return stdout, nil
}

// listOnlyPi runs `pi --mode rpc --no-session` in the held workspace
// directory, asks `get_commands` and ends the process group. Pi's stderr goes
// to the null device; only the correlated reply is read. own, when given,
// is told the helper's PID for as long as the kernel keeps that number for
// this child, and returns what to call when that ends.
func listOnlyPi(ctx context.Context, node string, prefix []string, home string, workspace *os.File, env []string, own func(pid int) (forget func())) ([]piCommand, bool) {
	args := append(append([]string{}, prefix...), "--mode", "rpc", "--no-session")
	args = append(args, projectTrustArgs(home, "", workspace)...)
	cmd := exec.Command(node, args...)
	cmd.ExtraFiles = []*os.File{workspace}
	cmd.Dir = fmt.Sprintf("/proc/%d/fd/%d", os.Getpid(), workspace.Fd())
	cmd.Env = append(append([]string(nil), env...), "HOME="+home)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, false
	}
	stdout, err := startCommandHelper(cmd)
	if err != nil {
		return nil, false
	}
	defer stdout.Close()
	pid := cmd.Process.Pid
	forget := func() {}
	if own != nil {
		forget = own(pid)
	}
	exited := make(chan struct{})
	go func() {
		// Learn of the exit without reaping: until Wait below, the kernel
		// cannot give this number to another process.
		for unix.Waitid(unix.P_PID, pid, nil, unix.WEXITED|unix.WNOWAIT, nil) == unix.EINTR {
		}
		forget()
		_ = cmd.Wait()
		close(exited)
	}()
	defer func() {
		_ = stdin.Close()
		_ = syscall.Kill(-pid, syscall.SIGTERM)
		select {
		case <-exited:
		case <-time.After(2 * time.Second):
			_ = syscall.Kill(-pid, syscall.SIGKILL)
			<-exited
		}
	}()
	type result struct {
		commands []piCommand
		ok       bool
	}
	done := make(chan result, 1)
	go func() {
		if _, err := stdin.Write([]byte(`{"id":"oh-list","type":"get_commands"}` + "\n")); err != nil {
			done <- result{}
			return
		}
		scanner := bufio.NewScanner(stdout)
		scanner.Buffer(make([]byte, 4096), 1<<20)
		for scanner.Scan() {
			var response struct {
				ID      string          `json:"id"`
				Type    string          `json:"type"`
				Command string          `json:"command"`
				Success bool            `json:"success"`
				Data    json.RawMessage `json:"data"`
			}
			if json.Unmarshal(scanner.Bytes(), &response) != nil || response.Type != "response" || response.ID != "oh-list" {
				continue // Pi's own events before the reply
			}
			if !response.Success || response.Command != "get_commands" {
				done <- result{}
				return
			}
			commands, ok := parsePiCommands(response.Data)
			done <- result{commands, ok}
			return
		}
		done <- result{}
	}()
	select {
	case got := <-done:
		return got.commands, got.ok
	case <-ctx.Done():
		return nil, false
	case <-exited:
		select {
		case got := <-done:
			return got.commands, got.ok
		case <-time.After(500 * time.Millisecond):
			return nil, false
		}
	}
}
