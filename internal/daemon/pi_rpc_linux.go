//go:build linux

package daemon

import (
	"bufio"
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/deathsig"
)

// The release binary is the root-owned, read-only source: no persistent
// per-user prompt copy or settings mutation can drift from the product.
//
//go:embed host-context.md
var hostContext string

// helpersContext is the helper recipe for conversation launches.
//
//go:embed helpers-context.md
var helpersContext string

// multiplayerContext tells the agent how other people's messages reach it
// (ADR 0038) in every managed conversation launch.
//
//go:embed multiplayer-context.md
var multiplayerContext string

//go:embed agent-title-context.md
var agentTitleContext string

//go:embed handoff-context.md
var handoffContext string

//go:embed question-pages-context.md
var questionPagesContext string

func personalHandoffContext(home string, launchWorkspace string, multiplayer bool) string {
	text := launchText(home, launchWorkspace)
	if launchWorkspace != "" && !multiplayer {
		text += handoffContext
	}
	return text + interfaceContext(home)
}

// launchText is the guide and the conditional parts, before the person's
// interface part that every launch ends with. Only a conversation launch
// (create, resume, held) gets the helper recipe.
func launchText(home, launchWorkspace string) string {
	if launchWorkspace == "" {
		return hostContext
	}
	text := hostContext + helpersContext + agentTitleContext
	text += multiplayerContext + questionPagesContext
	return text
}

// Pi appends named sections after project files. When published site text is
// present, prepend Habitat and the text to the native addendum instead: it
// comes before the personal addendum and the personal/project AGENTS files.
// This hook preserves APPEND_SYSTEM.md; the CLI's --append-system-prompt
// would replace it. JSON string literals keep site content out of JS code.
func habitatPromptExtension(context, site string) string {
	statement := "event.systemPromptOptions.sections.open_habitat = "
	if site != "" {
		context = sitePromptAddendum(context, site)
		statement = "event.systemPromptOptions.appendSystemPrompt = "
	}
	literal, _ := json.Marshal(context)
	statement += string(literal)
	if site != "" {
		statement += " + event.systemPromptOptions.appendSystemPrompt"
	}
	return "export default function(pi) { pi.on('before_agent_start', (event) => { " + statement + "; }); }\n"
}

// piRPC is a private, bounded native-protocol transport. The daemon's fresh
// browser-owned controller uses it; it does not fence a terminal TUI.
// A caller must not expose it as an agent capability until that fence exists.
type piRPC struct {
	reloadManaged                                bool // this child launched in the managed trust domain
	assigned                                     bool // independent native sign-in; not repaired by personal login
	processParentID, processWorkspace            string
	processSocket, processDir, processGeneration string
	cmd                                          *exec.Cmd
	processStartTicks                            uint64 // kernel identity captured at launch, with pid
	in, out                                      *os.File
	requestOnce                                  sync.Once
	requestSlot                                  chan struct{} // one ordinary correlated request; does not guard close
	writeMu                                      sync.Mutex    // serializes stdin deadlines and writes, not receipts
	receiptWaitMu                                sync.Mutex    // never held across a pipe write
	receiptWait                                  *piReceiptWait
	frames                                       chan json.RawMessage // correlated responses only
	framesMu                                     sync.RWMutex         // guards frames close against late replies
	framesClosed                                 bool
	events                                       chan json.RawMessage // bounded native events, consumed separately
	overflow                                     atomic.Bool          // an event was lost: never report acceptance as certain
	done                                         chan struct{}        // reader done, NOT process exit proof
	exited                                       chan struct{}        // direct child reaped independently of pipe EOF
	closing                                      atomic.Bool
	closeMu                                      sync.Mutex // archive/stop/restart join one native termination
	closeErr                                     error
	stoppingOutput                               chan struct{} // drain without publishing while Pi settles writes
	// The person asked for this stop; the companion records it in the
	// native branch so no later wake overrules it (wake_linux.go).
	personStop atomic.Bool
	// The daemon stops this Pi because the daemon itself is stopping: a turn
	// Pi aborts on the way down was cut by the restart, not by the person, and
	// the companion records so in the native branch (scanBranch).
	restartStop atomic.Bool
	launched    int64 // Unix ms before Pi started: earlier process starts belong to an earlier Pi
	poisoned    atomic.Bool
	// A `bash` reply arrives only when its command ends, long after other
	// correlated requests. Its ID is registered here before the write, and the
	// reader routes that one response through the event drain, past the
	// ordinary request queue (bashMu), so publication cannot overtake output.
	bashMu      sync.Mutex
	bashReplies map[string]chan json.RawMessage
	// A `compact` reply arrives when Pi's summary is written; it goes
	// straight to its waiter (compaction_linux.go), also guarded by bashMu.
	compactReplies map[string]chan json.RawMessage
	catalogID      string // at most one read in flight, also guarded by bashMu
	catalogReply   chan json.RawMessage
	eventsDrained  chan struct{} // controller consumed all queued native events
	// The recap extension's last reported outcome (recap-extension.mjs). Pi
	// writes it before the prompt's response, and read is sequential, so the
	// requester sees it once that response arrives.
	recapMu   sync.Mutex
	recapNote *recapExtensionOutcome
	// The rewind extension's answer (rewind-extension.mjs), the same way.
	rewindNote   *rewindOutcome
	titleCommand string
	titleNote    nativeTitleOutcome // protected by recapMu, like the other extension results
	// Why this daemon itself ended Pi's input, if it did: closing stdin
	// makes Pi shut down, which the exit watcher otherwise only sees as an
	// unasked end. The first cause wins (endInput).
	endMu             sync.Mutex
	endCause          string
	stderrDiagnostics *piDiagnostics
}

// A full event queue makes the reader wait for the controller, and Pi waits
// for its stdout in turn (rpc-mode backpressure). Only a controller that has
// stopped consuming for this long poisons the channel.
var piEventStall = 30 * time.Second

// endInput closes Pi's stdin, which ends Pi, and records why. The cause is
// daemon-authored, never native text: it reaches the service log and the
// agent's catch-up (restEnv).
func (p *piRPC) endInput(cause string) {
	p.endMu.Lock()
	if p.endCause == "" {
		p.endCause = cause
	}
	p.endMu.Unlock()
	_ = p.in.Close()
}

func (p *piRPC) inputEndCause() string {
	p.endMu.Lock()
	defer p.endMu.Unlock()
	return p.endCause
}

// launchPiRPC is a fixture bridge. The production controller requires a fresh
// ownership ID and workspace descriptor. Resume is refused entirely.
func launchPiRPC(binary, home, cwd, sessionFile string, env []string) (*piRPC, error) {
	return launchPiRPCWithOwnership(binary, home, cwd, sessionFile, env, nil)
}

// launchPiRPCWithOwnership is an internal fixture-level bridge. Production
// uses launchPiRPCCommand with a checked workspace descriptor.
func launchPiRPCWithOwnership(binary, home, cwd, sessionFile string, env []string, owner *piOwnership) (*piRPC, error) {
	if home == "" || cwd == "" || binary == "" || !filepath.IsAbs(binary) || !filepath.IsAbs(home) || !filepath.IsAbs(cwd) || os.Geteuid() == 0 {
		return nil, errors.New("invalid Pi launch context or UID")
	}
	if sessionFile != "" {
		return nil, errors.New("resume requires native owner reconciliation")
	}
	return launchPiRPCCommand(binary, nil, home, cwd, env, owner, nil, "")
}

// launchPiRPCCommand only creates a fresh session. The generated ID is passed
// to Pi's --session-id (not --session, which can reopen an existing writer).
func launchPiRPCCommand(binary string, prefix []string, home, cwd string, env []string, owner *piOwnership, workspace *os.File, launchWorkspace string) (*piRPC, error) {
	return launchPiRPCSession(binary, prefix, home, cwd, env, owner, workspace, "", launchWorkspace)
}

// Only the reconciled continuation path supplies a native session file.
func launchPiRPCSession(binary string, prefix []string, home, cwd string, env []string, owner *piOwnership, workspace *os.File, sessionFile, launchWorkspace string) (*piRPC, error) {
	return launchPiRPCSessionWithHolder(binary, prefix, home, cwd, env, owner, workspace, sessionFile, launchWorkspace, multiplayerLaunch{}, "")
}

func launchPiRPCSessionWithHolder(binary string, prefix []string, home, cwd string, env []string, owner *piOwnership, workspace *os.File, sessionFile, launchWorkspace string, policy multiplayerLaunch, siteText string) (*piRPC, error) {
	args := append(append([]string{}, prefix...), "--mode", "rpc")
	model := ""
	if owner != nil {
		var err error
		model, err = readMultiplayerModel(home, owner.id)
		if err != nil {
			return nil, err
		}
		if model != "" && launchWorkspace == "" {
			return nil, errors.New("auxiliary multiplayer launch is not supported")
		}
	}
	if model != policy.model {
		return nil, errors.New("conversation history does not match its inference policy")
	}
	if sessionFile != "" {
		rel, err := filepath.Rel(home, sessionFile)
		if err != nil || (model == "" && strings.HasPrefix(rel, multiplayerHistoryRoot+string(filepath.Separator))) {
			return nil, errors.New("conversation history does not match its inference binding")
		}
	}
	if model != "" {
		// The personal Claude bridge and background-model helper are not
		// part of this runtime. Keep only the shipped turn/tool hooks.
		args = nil
		if len(prefix) > 0 {
			args = append(args, prefix[0])
		}
		for i := 1; i+1 < len(prefix); i++ {
			if prefix[i] != "--extension" {
				continue
			}
			ext := prefix[i+1]
			switch filepath.Base(ext) {
			case "ai-rule-extension.mjs":
				// The companion starts turns here too, on the operator's key.
				args = append(args, "--extension", filepath.Join(filepath.Dir(ext), operatorRuleExtension))
			case "process-extension.mjs", "microsoft-permission.mjs", "tool-order-extension.mjs", "tool-outcome-extension.mjs":
				args = append(args, "--extension", ext)
			}
			if strings.HasSuffix(ext, "/@aliou/pi-processes/extensions/processes/index.ts") {
				args = append(args, "--extension", ext)
			}
			i++
		}
		args = append(args, "--mode", "rpc")
	}
	// Only the person's own managed conversation opts in, not an auxiliary
	// settled-history fixture writer or the separate multiplayer runtime.
	managed := ""
	if launchWorkspace != "" && model == "" {
		managed = heldManagedWorkspace(home, cwd, workspace)
		if managed != "" && !leaveToPi(home, managed) {
			args = append(args, "--approve")
		}
	}
	if owner != nil {
		if owner.file == nil || !sessionIDPattern.MatchString(owner.id) {
			return nil, errors.New("Pi owner unavailable")
		}
		if sessionFile != "" {
			args = append(args, "--session", sessionFile)
		} else {
			args = append(args, "--session-id", owner.id)
		}
	}
	cmd := exec.Command(binary, args...)
	if workspace != nil {
		if owner == nil {
			return nil, errors.New("workspace requires ownership")
		}
		cmd.ExtraFiles = []*os.File{owner.file, workspace}
		// os/exec chdirs before installing ExtraFiles in the child. Resolve
		// the parent's held descriptor while Start is in progress instead.
		cmd.Dir = fmt.Sprintf("/proc/%d/fd/%d", os.Getpid(), workspace.Fd())
	} else {
		cmd.Dir = cwd
	}
	if owner != nil && workspace == nil {
		if owner.file == nil {
			return nil, errors.New("Pi owner lock unavailable")
		}
		// ExtraFiles preserves the lock across daemon crash for the child lifetime.
		cmd.ExtraFiles = []*os.File{owner.file}
	}
	cmd.Env = make([]string, 0, len(env)+4)
	assigned := false
	for _, entry := range env {
		if entry == "OH_WORKSPACE_SUBSCRIPTION=1" {
			assigned = true
		}
		key, _, _ := strings.Cut(entry, "=")
		switch key {
		case "OPEN_HABITAT_CONVERSATION_ID", "OPEN_HABITAT_WORKSPACE_ID", "OPEN_HABITAT_LAUNCH_GENERATION", "OPEN_HABITAT_SHOW_TICKET", "TASKFLEET_PI_TRUST_DEFAULT", "TASKFLEET_MODEL_RESOLVER", "OH_TASKFLEET_ROUTER":
			continue
		}
		cmd.Env = append(cmd.Env, entry)
	}
	// Keep provider discovery and package installs live. Pi's pinned RPC mode
	// already skips the TUI's update checks; set its narrow version opt-out too.
	cmd.Env = append(cmd.Env, "HOME="+home, "PI_SKIP_VERSION_CHECK=1")
	if router := selectedTaskfleet(); router != "" && !assigned {
		if st, e := os.Lstat(router); e != nil || !st.Mode().IsRegular() || st.Mode().Perm()&0111 == 0 {
			return nil, errors.New("guarded Taskfleet launcher unavailable in the selected runtime")
		}
		cmd.Env = append(cmd.Env, "OH_TASKFLEET_ROUTER="+router)
	}
	if managed != "" && !assigned {
		cmd.Env = append(cmd.Env, taskfleetManagedTrustEnv)
	}
	if launchWorkspace != "" && model == "" && !assigned {
		cmd.Env = append(cmd.Env, taskfleetModelResolverEnv)
	}
	// Broker-created accounts have no login shell, and Pi's children inherit
	// this environment: tmux, as Taskfleet starts it for its workers, takes
	// its pane shell from SHELL before the account's nologin. The browser
	// terminal and editor set the same shell.
	cmd.Env = append(cmd.Env, "SHELL="+terminalShell)
	if owner != nil && !assigned && taskfleetCreatorSessionIDPattern.MatchString(owner.id) {
		cmd.Env = append(cmd.Env, "TASKFLEET_CREATOR_SESSION=pi:"+owner.id)
	}
	processDir, err := os.MkdirTemp("", "oh-process-")
	if err != nil {
		return nil, err
	}
	cleanupProcessDir := true
	defer func() {
		if cleanupProcessDir {
			_ = os.RemoveAll(processDir)
		}
	}()
	if model != "" {
		extension, pi, err := prepareMultiplayerPi(processDir, home, cwd, policy.provider, model)
		if err != nil {
			return nil, err
		}
		cmd.Args = append(append(cmd.Args, extension...), pi...)
		cmd.Env = append(cmd.Env, "PI_CODING_AGENT_DIR="+processDir, "OH_MULTIPLAYER_MODEL="+model, "OH_MULTIPLAYER_PROVIDER="+policy.provider)
	}
	contextPath := filepath.Join(processDir, "host-context.mjs")
	text := personalHandoffContext(home, launchWorkspace, model != "")
	if assigned {
		text = hostContext + interfaceContext(home)
	}
	contextExtension := habitatPromptExtension(text, siteText)
	if err := os.WriteFile(contextPath, []byte(contextExtension), 0400); err != nil {
		return nil, err
	}
	cmd.Args = append(cmd.Args, "--extension", contextPath)
	if launchWorkspace != "" && model == "" && !assigned {
		slackPath, err := installSlackExtension(home, processDir)
		if err != nil {
			return nil, err
		}
		if slackPath != "" {
			cmd.Args = append(cmd.Args, "--extension", slackPath)
		}
	}
	processSocket := filepath.Join(processDir, "bridge.sock")
	generation, ok := uuid()
	if !ok {
		return nil, errors.New("process generation unavailable")
	}
	var titleCommand string
	if launchWorkspace != "" {
		// Use a per-launch command name so a typed slash command cannot
		// accidentally take the daemon's native title path.
		privateID, ok := uuid()
		if !ok {
			return nil, errors.New("title command unavailable")
		}
		titleCommand = nativeTitleCommandPrefix + privateID
		titlePath := filepath.Join(processDir, "title-extension.mjs")
		if err := os.WriteFile(titlePath, []byte("const titleCommand = "+strconv.Quote(titleCommand)+";\n"+titleExtension), 0400); err != nil {
			return nil, err
		}
		cmd.Args = append(cmd.Args, "--extension", titlePath)
	}
	// Auxiliary native writers hold ownership but are not controller
	// launches. Only create/resume/held supply an explicit workspace context.
	if launchWorkspace != "" {
		if owner == nil || workspace == nil || !idPattern.MatchString(launchWorkspace) {
			return nil, errors.New("launch context unavailable")
		}
		cmd.Env = append(cmd.Env, "OPEN_HABITAT_CONVERSATION_ID=pi:"+owner.id,
			"OPEN_HABITAT_WORKSPACE_ID="+launchWorkspace, "OPEN_HABITAT_LAUNCH_GENERATION="+generation,
			// The companion rereads the membership record at every call of a
			// full-rights participant's run (ADR 0038 section 4), so a revoked
			// grant blocks the next call even if the revoke message was lost.
			// It removes the variable from its environment at load.
			"OPEN_HABITAT_MEMBERS_RECORD="+filepath.Join(home, ".local", "state", "open-habitat", membershipFile))
	}

	cmd.Env = append(cmd.Env, "OH_PROCESS_SOCKET="+processSocket)
	for i, arg := range prefix {
		if i > 0 && prefix[i-1] == "--extension" && strings.HasSuffix(arg, "/@aliou/pi-processes/extensions/processes/index.ts") {
			cmd.Env = append(cmd.Env, "OH_PROCESS_PACKAGE="+filepath.Clean(filepath.Join(filepath.Dir(arg), "../../package.json")))
		}
	}
	stderrR, stderrW, stderrDone, stderrDiagnostics, err := piDiagnosticPipe()
	if err != nil {
		return nil, err
	}
	defer stderrW.Close()
	started := false
	defer func() {
		if !started {
			stderrR.Close()
		}
	}()
	cmd.Stderr = stderrW
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	outR, outW, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	inR, inW, err := os.Pipe()
	if err != nil {
		outR.Close()
		outW.Close()
		return nil, err
	}
	cmd.Stdout, cmd.Stdin = outW, inR
	p := &piRPC{reloadManaged: managed != "", assigned: assigned, stderrDiagnostics: stderrDiagnostics, launched: time.Now().UnixMilli(), processWorkspace: cwd, processSocket: processSocket, processDir: processDir, processGeneration: generation, cmd: cmd, in: inW, out: outR, frames: make(chan json.RawMessage, 8), events: make(chan json.RawMessage, 128), eventsDrained: make(chan struct{}), done: make(chan struct{}), exited: make(chan struct{}), stoppingOutput: make(chan struct{})}
	p.titleCommand = titleCommand
	if owner != nil {
		p.processParentID = owner.id
	}
	if err = deathsig.Start(cmd, syscall.SIGKILL); err != nil {
		inR.Close()
		inW.Close()
		outR.Close()
		outW.Close()
		return nil, err
	}
	if cmd.Process != nil {
		p.processStartTicks = readProcStartTicks(cmd.Process.Pid)
	}
	cleanupProcessDir = false
	inR.Close()
	outW.Close()
	started = true
	go func() {
		_ = cmd.Wait()
		// Drain final diagnostics, but never wait on a detached inheritor's EOF.
		_ = stderrR.SetReadDeadline(time.Now().Add(100 * time.Millisecond))
		<-stderrDone
		stderrDiagnostics.markReaped()
		stderrR.Close()
		close(p.exited)
	}()
	go p.read()
	return p, nil
}

// Pi echoes the prompt's image payload in user message events before the
// bounded notification reduction. Leave room for base64, text and framing.
const piFrameLimit = (promptAttachmentLimit+2)/3*4 + 4<<20
const maxPiRequestTimeout = 7 * time.Minute

// promptRequestTimeout bounds one prompt's write and acknowledgement. Pi's
// pinned stdin reader (modes/rpc/jsonl.js) appends each 64 KiB chunk to one
// string and searches the whole of it for the newline again, so taking in a
// frame costs time that grows with the square of its size: a 100 MiB image
// batch (a 140 MB frame) took 27 s on the larger ARM host and more than two minutes on the
// smaller test server, whose two-minute deadline cut every such send off
// (Jari 9.11.2026). The budget grows the same way, to about six minutes for
// the largest admitted batch; Pi still answers small prompts within 15 s.
func promptRequestTimeout(images []piAttachmentImage) time.Duration {
	var imageBytes int
	for _, image := range images {
		imageBytes += len(image.Data)
	}
	scale := float64(imageBytes) / float64(7<<20)
	return min(15*time.Second+time.Duration(scale*scale*float64(time.Second)), maxPiRequestTimeout)
}

// closeFrames ends the correlated response channel exactly once, without racing
// a response the event drain still holds after the native output has ended.
func (p *piRPC) closeFrames() {
	p.framesMu.Lock()
	defer p.framesMu.Unlock()
	if !p.framesClosed {
		p.framesClosed = true
		close(p.frames)
	}
}

// sendFrame queues a correlated response, or reports that the channel can no
// longer accept it. Caller must not send once the reader has ended.
func (p *piRPC) sendFrame(frame json.RawMessage) bool {
	p.framesMu.RLock()
	defer p.framesMu.RUnlock()
	if p.framesClosed {
		return false
	}
	select {
	case p.frames <- frame:
		return true
	default:
		return false
	}
}

// read never waits for inherited stdout EOF to reap Pi. Closing the read FD
// breaks a blocked read even when a detached native tool retained its writer.
func (p *piRPC) read() {
	defer close(p.done)
	defer p.closeFrames()
	defer close(p.events)
	reader := bufio.NewReaderSize(p.out, 64<<10)
	for {
		line, err := readPiFrame(reader, piFrameLimit)
		if err != nil {
			if err != io.EOF {
				p.overflow.Store(true)
				// A closed descriptor is this daemon's own cleanup, not a frame.
				if !errors.Is(err, os.ErrClosed) {
					p.endInput("an unreadable or oversized frame from Pi")
				}
			}
			break
		}
		if p.closing.Load() {
			continue // let the writer finish even when the controller no longer consumes events
		}
		line = bytes.TrimSuffix(line, []byte{'\r'})
		if !json.Valid(line) {
			p.overflow.Store(true)
			p.endInput("a malformed frame from Pi")
			break
		}
		if len(line) > 1<<20 {
			bounded, ok := boundedPiFrame(line)
			if !ok {
				p.overflow.Store(true)
				p.endInput("an oversized frame from Pi that must arrive whole")
				return
			}
			line = bounded
		}
		frame := append(json.RawMessage(nil), line...)
		var envelope struct {
			Type string `json:"type"`
		}
		if json.Unmarshal(frame, &envelope) != nil || envelope.Type == "" {
			p.overflow.Store(true)
			p.endInput("a frame from Pi without a type")
			break
		}
		var failure struct {
			Type    string `json:"type"`
			Error   string `json:"error"`
			Success *bool  `json:"success"`
			Message struct {
				Role         string `json:"role"`
				StopReason   string `json:"stopReason"`
				ErrorMessage string `json:"errorMessage"`
			} `json:"message"`
		}
		if json.Unmarshal(frame, &failure) == nil {
			if failure.Type == "response" && failure.Success != nil && !*failure.Success {
				_, _ = (&storageDiagnostics{operation: "pi_response"}).Write([]byte(failure.Error))
			}
			if failure.Type == "message_end" && failure.Message.Role == "assistant" && failure.Message.StopReason == "error" {
				_, _ = (&storageDiagnostics{operation: "pi_message_persistence"}).Write([]byte(failure.Message.ErrorMessage))
			}
		}
		if envelope.Type == "extension_ui_request" {
			if p.noteRecapOutcome(frame) || p.noteRewindOutcome(frame) || p.noteTitleOutcome(frame) {
				continue
			}
			p.noteReceiptDialog(frame)
		} else if envelope.Type == "agent_settled" {
			p.noteReceiptSettlement()
		}
		queue := p.events
		if envelope.Type == "response" {
			if reply := p.takeCatalogReply(frame); reply != nil {
				reply <- frame
				continue
			}
			if reply := p.takeCompactReply(frame); reply != nil {
				reply <- frame // buffered for its one reply
				continue
			}
			queue = p.frames
			if p.isBashReply(frame) || isClearReply(frame) {
				// Completion follows its output through the same ordered queue.
				// Otherwise runBash can publish history before drain consumes
				// the last delta, resurrecting an already-saved live card. A
				// clear is reconciled at its place among Pi's queue events.
				queue = p.events
			}
		}
		select {
		case queue <- frame:
			continue
		default:
		}
		// The claude bridge releases a whole tool call's argument deltas at
		// once, thousands of frames within a second, faster than the
		// controller publishes them. Wait for it rather than drop or poison:
		// Pi waits for its stdout in turn. Dropping a frame could lose the
		// only evidence of prompt acceptance or settlement, so a controller
		// that stops consuming still poisons the channel.
		stall := time.NewTimer(piEventStall)
		select {
		case queue <- frame:
			stall.Stop()
		case <-p.stoppingOutput:
			stall.Stop()
		case <-stall.C:
			p.overflow.Store(true)
			p.endInput(fmt.Sprintf("Habitat stopped reading Pi's events for %s", piEventStall))
			return
		}
	}
	// Even a clean EOF is not proof of a completed prompt. A concurrent request
	// sees a closed channel and reports uncertainty. Pi closed its output
	// itself here, so closing its input causes nothing.
	_ = p.in.Close()
}

// boundedPiFrame reduces a notification frame over 1 MiB to what the
// controller reads from it: its type and the identity of its message, tool
// call or stream event. A frame can legitimately grow that large: an
// image-bearing steer, a long tool result, a large tool call's arguments in
// toolcall_end, message_end and tool_execution_start, or an aggregate end
// event. The content stays in Pi's native history, which the browser reloads.
// A response, UI request or queue update is needed whole, so it fails closed.
func boundedPiFrame(line []byte) ([]byte, bool) {
	var echo struct {
		Type    string `json:"type"`
		Message *struct {
			Role       string          `json:"role"`
			ToolCallID string          `json:"toolCallId"`
			ToolName   string          `json:"toolName"`
			IsError    bool            `json:"isError"`
			StopReason string          `json:"stopReason"`
			CustomType string          `json:"customType"`
			Content    json.RawMessage `json:"content"`
		} `json:"message"`
		ToolCallID string `json:"toolCallId"`
		ToolName   string `json:"toolName"`
		IsError    bool   `json:"isError"`
		Assistant  *struct {
			Type         string `json:"type"`
			ContentIndex int    `json:"contentIndex"`
			ID           string `json:"id"`
			ToolName     string `json:"toolName"`
			ToolCall     *struct {
				ID   string `json:"id"`
				Name string `json:"name"`
			} `json:"toolCall"`
		} `json:"assistantMessageEvent"`
	}
	if json.Unmarshal(line, &echo) != nil || !safeNativeType(echo.Type) {
		return nil, false
	}
	switch echo.Type {
	case "response", "extension_ui_request", "queue_update":
		return nil, false
	case "agent_end", "turn_end":
		out, _ := json.Marshal(map[string]string{"type": echo.Type})
		return out, true
	}
	out := map[string]any{"type": echo.Type}
	set := func(m map[string]any, key, value string) {
		if value != "" {
			m[key] = value
		}
	}
	if m := echo.Message; m != nil {
		message := map[string]any{}
		set(message, "role", m.Role)
		set(message, "toolCallId", m.ToolCallID)
		set(message, "toolName", m.ToolName)
		set(message, "stopReason", m.StopReason)
		set(message, "customType", m.CustomType)
		if m.Role == "toolResult" {
			message["isError"] = m.IsError
		}
		out["message"] = message
		if echo.Type == "message_start" && m.Role == "user" {
			// An image-bearing steer: its text still tells which queued
			// message Pi delivered (pi_unanswered_linux.go).
			if text, ok := piUserText(m.Content); ok {
				message["content"] = []map[string]string{{"type": "text", "text": text}}
			}
		}
	}
	set(out, "toolCallId", echo.ToolCallID)
	set(out, "toolName", echo.ToolName)
	if echo.Type == "tool_execution_end" || echo.Type == "tool_execution_update" {
		out["isError"] = echo.IsError
	}
	if a := echo.Assistant; a != nil {
		event := map[string]any{"type": a.Type, "contentIndex": a.ContentIndex}
		set(event, "id", a.ID)
		set(event, "toolName", a.ToolName)
		if a.ToolCall != nil {
			event["toolCall"] = map[string]string{"id": a.ToolCall.ID, "name": a.ToolCall.Name}
		}
		out["assistantMessageEvent"] = event
	}
	bounded, _ := json.Marshal(out)
	if len(bounded) > 1<<20 {
		if m, ok := out["message"].(map[string]any); ok {
			delete(m, "content")
		}
		bounded, _ = json.Marshal(out)
	}
	if len(bounded) > 1<<20 {
		bounded, _ = json.Marshal(map[string]string{"type": echo.Type})
	}
	return bounded, true
}

// Native aggregate end events contain all messages from a run, including
// several image-bearing steers. Drain those echoes without retaining an
// unbounded line. Pi serializes the event type first; other oversized frames
// still poison the channel rather than silently losing receipt evidence.
func readPiFrame(reader *bufio.Reader, limit int) ([]byte, error) {
	var line []byte
	discardKind := ""
	for {
		part, err := reader.ReadSlice('\n')
		if discardKind == "" {
			if len(line)+len(part) <= limit {
				line = append(line, part...)
			} else {
				prefix := line
				if len(prefix) == 0 {
					prefix = part
				}
				decoder := json.NewDecoder(bytes.NewReader(prefix))
				opening, _ := decoder.Token()
				key, _ := decoder.Token()
				var kind string
				if opening != json.Delim('{') || key != "type" || decoder.Decode(&kind) != nil || (kind != "agent_end" && kind != "turn_end") {
					return nil, errors.New("oversized native frame")
				}
				discardKind, line = kind, nil
			}
		}
		if err == bufio.ErrBufferFull {
			continue
		}
		if err != nil {
			return nil, err
		}
		if discardKind != "" {
			return json.Marshal(map[string]string{"type": discardKind})
		}
		return bytes.TrimSuffix(line, []byte{'\n'}), nil
	}
}

type piReply struct {
	Choice       *piStartupChoice
	Accepted     bool
	Handled      bool // Pi consumed a prompt without starting a run for it
	RecapCommand bool
	Commands     []piCommand
	Steering     []string
	FollowUp     []string
}

// A slash command can await its UI before Pi emits its prompt receipt. A
// deferred native turn can similarly hold the old abort receipt after the
// stopped turn settles. Allow bounded human time for those dialogs, then give
// Pi its ordinary receipt budget again.
const piReceiptDialogBudget = 30 * time.Minute

type piReceiptWait struct {
	dialogsOpen bool
	pending     map[string]bool
	timeout     time.Duration
	deadline    time.Time
	limit       time.Time
	changed     chan struct{}
}

func (w *piReceiptWait) until() time.Time {
	if len(w.pending) != 0 || w.deadline.After(w.limit) {
		return w.limit
	}
	return w.deadline
}

// After settlement, a pending abort no longer owns new dialogs. Pi may still
// wait for deferred extension actions before acknowledging it; those questions
// need time for the owner to answer, unlike dialogs Stop itself cancels.
func (p *piRPC) noteReceiptSettlement() {
	p.receiptWaitMu.Lock()
	defer p.receiptWaitMu.Unlock()
	if w := p.receiptWait; w != nil {
		w.dialogsOpen = true
	}
}

// Register before forwarding the event, so an immediately answered dialog is
// already known. Notifications and unknown methods do not extend the wait.
func (p *piRPC) noteReceiptDialog(frame json.RawMessage) {
	var q struct {
		ID     string `json:"id"`
		Method string `json:"method"`
	}
	if json.Unmarshal(frame, &q) != nil || len(q.ID) == 0 || len(q.ID) > 200 {
		return
	}
	switch q.Method {
	case "editor", "select", "confirm", "input":
	default:
		return
	}
	p.receiptWaitMu.Lock()
	defer p.receiptWaitMu.Unlock()
	if w := p.receiptWait; w != nil && w.dialogsOpen && len(w.pending) < maxConversationCommands && time.Now().Before(w.until()) {
		w.pending[q.ID] = true
	}
}

// A prompt can hold the slot while a person answers. Other callers must not
// wait that long: some hold controller-wide locks while making an RPC.
func (p *piRPC) acquireRequest(deadline time.Time) bool {
	p.requestOnce.Do(func() { p.requestSlot = make(chan struct{}, 1) })
	if deadline.IsZero() {
		select {
		case p.requestSlot <- struct{}{}:
			return true
		default:
			return false
		}
	}
	timer := time.NewTimer(time.Until(deadline))
	defer timer.Stop()
	select {
	case p.requestSlot <- struct{}{}:
		if time.Now().Before(deadline) {
			return true
		}
		p.releaseRequest()
	case <-timer.C:
	}
	return false
}

func (p *piRPC) releaseRequest() { <-p.requestSlot }

func (p *piRPC) requestQueue(kind, message string, timeout time.Duration, images ...piAttachmentImage) (piReply, error) {
	return p.requestReceipt(kind, message, timeout, false, nil, images...)
}

// Only an interactive prompt with an answer route gets the human wait. Keep
// internal prompt calls (reload, recap and rewind) on their ordinary deadline.
func (p *piRPC) requestInteractivePrompt(message string, timeout time.Duration, images ...piAttachmentImage) (piReply, error) {
	return p.requestReceipt("prompt", message, timeout, true, nil, images...)
}

type piAbortDialogs struct {
	ready <-chan struct{}
	take  func() []string
}

func (p *piRPC) abortRun(dialogs piAbortDialogs) (bool, error) {
	reply, err := p.requestReceipt("abort", "", 30*time.Second, false, &dialogs)
	return reply.Accepted, err
}

// requestReceipt serializes ordinary correlated requests and waits for Pi's
// acknowledgement. After writing, a missing reply is uncertain, not a
// rejection: callers must never retry the prompt automatically. The controller
// drains native events separately; overflow poisons the transport.
func (p *piRPC) requestReceipt(kind, message string, timeout time.Duration, allowDialog bool, abortDialogs *piAbortDialogs, images ...piAttachmentImage) (piReply, error) {
	return p.requestReceiptWithContext(kind, message, timeout, allowDialog, abortDialogs, "", images...)
}

func (p *piRPC) requestReceiptWithContext(kind, message string, timeout time.Duration, allowDialog bool, abortDialogs *piAbortDialogs, showSession string, images ...piAttachmentImage) (piReply, error) {
	if kind != "get_state" && kind != "prompt" && kind != "steer" && kind != "follow_up" && kind != "clear_queue" && kind != "abort" && kind != "abort_bash" && kind != "set_session_name" && kind != "get_commands" && kind != "set_model" && kind != "set_thinking_level" {
		return piReply{}, errors.New("unsupported Pi RPC request")
	}
	if ((kind == "prompt" || kind == "steer" || kind == "follow_up") && (message == "" || len(message) > 65536)) || (kind == "set_session_name" && (message == "" || len(message) > 200)) {
		return piReply{}, errors.New("invalid prompt")
	}
	if timeout <= 0 || timeout > maxPiRequestTimeout {
		return piReply{}, errors.New("invalid timeout")
	}
	deadline := time.Now().Add(timeout) // includes queueing, write and acknowledgement
	if !p.acquireRequest(deadline) {
		return piReply{}, errPiRequestBusy
	}
	defer p.releaseRequest()
	if p.poisoned.Load() || p.closing.Load() || p.overflow.Load() {
		return piReply{}, errors.New("Pi acceptance uncertain: channel closed")
	}
	id, ok := uuid()
	if !ok {
		return piReply{}, errors.New("request ID unavailable")
	}
	if kind == "prompt" && showSession != "" && p.processSocket != "" {
		clear := p.stageShowPrompt(showSession, message, id, deadline)
		defer clear()
	}
	wire := map[string]any{"id": id, "type": kind}
	if len(images) > 0 {
		wire["images"] = images
	}
	if kind == "prompt" || kind == "steer" || kind == "follow_up" {
		wire["message"] = message
	}
	if kind == "set_session_name" {
		wire["name"] = message
	}
	if kind == "set_model" {
		var choice piStartupChoice
		if json.Unmarshal([]byte(message), &choice) != nil || choice.Model == "" || !piConversationProvider(choice.Provider) {
			return piReply{}, errors.New("invalid model choice")
		}
		wire["provider"], wire["modelId"] = choice.Provider, choice.Model
	}
	if kind == "set_thinking_level" {
		if !validThinking(message) {
			return piReply{}, errors.New("invalid thinking level")
		}
		wire["level"] = message
	}
	b, _ := json.Marshal(wire)
	b = append(b, '\n')
	p.writeMu.Lock()
	if !time.Now().Before(deadline) {
		p.writeMu.Unlock()
		return piReply{}, errPiRequestBusy
	}
	var changed <-chan struct{}
	if allowDialog || abortDialogs != nil {
		wait := &piReceiptWait{dialogsOpen: kind == "prompt", pending: make(map[string]bool), timeout: timeout, deadline: deadline, limit: deadline.Add(piReceiptDialogBudget), changed: make(chan struct{}, 1)}
		p.receiptWaitMu.Lock()
		p.receiptWait = wait
		p.receiptWaitMu.Unlock()
		changed = wait.changed
		defer func() {
			p.receiptWaitMu.Lock()
			p.receiptWait = nil
			p.receiptWaitMu.Unlock()
		}()
	}
	err := p.writeRequest(kind, b, deadline)
	p.writeMu.Unlock()
	if err != nil {
		return piReply{}, err
	}
	// Pinned Pi processes stdin lines in order. Its abort handler marks an
	// active run aborted synchronously before awaiting idle. Only after writing
	// that command may we release dialog waiters, without waiting for the receipt
	// that those same waiters can block. Later dialogs can also block settlement.
	var dialogsReady <-chan struct{}
	if abortDialogs != nil {
		dialogsReady = abortDialogs.ready
	}
	timer := time.NewTimer(time.Until(deadline))
	defer timer.Stop()
	for {
		select {
		case <-dialogsReady:
			for _, id := range abortDialogs.take() {
				if err := p.respondUI(id, "", nil, true); err != nil {
					return piReply{}, err
				}
			}
		case frame, open := <-p.frames:
			if !open {
				p.poisoned.Store(true)
				return piReply{}, errors.New("Pi acceptance uncertain: output closed")
			}
			var response struct {
				ID      string          `json:"id"`
				Type    string          `json:"type"`
				Command string          `json:"command"`
				Success *bool           `json:"success"`
				Data    json.RawMessage `json:"data"`
			}
			if json.Unmarshal(frame, &response) != nil || response.Type != "response" || response.ID != id || response.Command != kind || response.Success == nil || p.poisoned.Load() || p.closing.Load() || p.overflow.Load() {
				p.poisoned.Store(true)
				p.endInput("an unexpected reply from Pi to " + kind)
				return piReply{}, errors.New("Pi acceptance uncertain: unexpected frame")
			}
			if !*response.Success {
				return piReply{}, nil
			}
			result := piReply{Accepted: true}
			if kind == "prompt" {
				var data struct {
					Disposition string `json:"disposition"`
				}
				result.Handled = json.Unmarshal(response.Data, &data) == nil && data.Disposition == "handled"
			}
			if kind == "get_state" {
				var data struct {
					Model *struct {
						ID       string `json:"id"`
						Provider string `json:"provider"`
					} `json:"model"`
					Thinking string `json:"thinkingLevel"`
				}
				if json.Unmarshal(response.Data, &data) == nil && data.Model != nil && len(data.Model.ID) > 0 && len(data.Model.ID) <= 160 && piConversationProvider(data.Model.Provider) && validThinking(data.Thinking) {
					result.Choice = &piStartupChoice{Provider: data.Model.Provider, Model: data.Model.ID, Thinking: data.Thinking}
				}
			}
			if kind == "get_commands" {
				commands, ok := parsePiCommands(response.Data)
				if !ok {
					return piReply{}, errors.New("Pi command list unavailable")
				}
				for _, command := range commands {
					if command.Name == "oh-conversation-recap" && command.Source == "extension" {
						result.RecapCommand = true
					}
				}
				result.Commands = commands
			}
			if kind == "clear_queue" {
				var data struct {
					Steering []string `json:"steering"`
					FollowUp []string `json:"followUp"`
				}
				if json.Unmarshal(response.Data, &data) != nil || data.Steering == nil || data.FollowUp == nil || len(data.Steering)+len(data.FollowUp) > 128 {
					p.poisoned.Store(true)
					return piReply{}, errors.New("Pi clear result uncertain: invalid queue")
				}
				for _, text := range append(append([]string{}, data.Steering...), data.FollowUp...) {
					if len(text) > 65536 {
						p.poisoned.Store(true)
						return piReply{}, errors.New("Pi clear result uncertain: oversized text")
					}
				}
				result.Steering, result.FollowUp = data.Steering, data.FollowUp
			}
			return result, nil
		case <-changed:
			if p.poisoned.Load() || p.closing.Load() || p.overflow.Load() {
				return piReply{}, errors.New("Pi acceptance uncertain: channel closed")
			}
			p.receiptWaitMu.Lock()
			timer.Reset(time.Until(p.receiptWait.until()))
			p.receiptWaitMu.Unlock()
		case <-timer.C:
			p.receiptWaitMu.Lock()
			if p.receiptWait != nil {
				if remaining := time.Until(p.receiptWait.until()); remaining > 0 {
					timer.Reset(remaining)
					p.receiptWaitMu.Unlock()
					continue
				}
			}
			p.poisoned.Store(true)
			p.receiptWaitMu.Unlock()
			// Pi's abort receipt follows waitForIdle. A slow tool can outlive
			// this deadline: stop issuing commands but leave stdin open so
			// Pi may finish its native history instead of shutting down on EOF.
			// Close still owns eventual process cleanup on service shutdown.
			if kind != "abort" {
				p.endInput(fmt.Sprintf("no reply from Pi to %s within %s", kind, timeout))
			}
			return piReply{}, errors.New("Pi acceptance uncertain: timeout")
		}
	}
}

// writeRequest requires writeMu; only a partial JSON object proves that Pi
// did not receive the request, even as the last line at EOF.
func (p *piRPC) writeRequest(kind string, b []byte, deadline time.Time) error {
	if p.poisoned.Load() || p.closing.Load() || p.overflow.Load() {
		return errors.New("Pi acceptance uncertain: channel closed")
	}
	if err := p.in.SetWriteDeadline(deadline); err != nil {
		p.poisoned.Store(true)
		return errors.New("Pi acceptance uncertain: write deadline unavailable")
	}
	select {
	case <-p.done:
		p.poisoned.Store(true)
		return errors.New("Pi acceptance uncertain: output closed")
	default:
	}
	n, err := p.in.Write(b)
	if err != nil || n != len(b) || p.closing.Load() {
		p.poisoned.Store(true)
		p.endInput("a failed write of " + kind + " to Pi")
		if n < len(b)-1 {
			return errPiNotReceived
		}
		return errors.New("Pi acceptance uncertain: incomplete write")
	}
	return nil
}

// close is bounded even if a detached tool inherited stdout. It does not
// claim that the tool stopped, nor that Pi settled its native history. The
// service's cgroup cleanup handles remaining processes on daemon stop/crash.
func (p *piRPC) close() error { return p.closeMode(false) }

// closeForArchive refuses to end Pi while its companion reports that a
// process-tool process did not stop. Archive has already stopped the agreed
// instances and needs Pi reaped only after its manager confirms them ended.
func (p *piRPC) closeForArchive() error { return p.closeMode(true) }

func (p *piRPC) closeMode(requireProcessesStopped bool) (result error) {
	p.closeMu.Lock()
	defer p.closeMu.Unlock()
	if p.closing.Load() {
		return p.closeErr // a repeated SIGTERM forces pinned Pi to exit immediately
	}
	defer func() {
		if p.closing.Load() {
			p.closeErr = result
		}
	}()
	processesStopped := true
	// Stop detached groups through their native owner before closing RPC.
	if !p.closing.Load() && p.processSocket != "" {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		var reply struct {
			Result    string            `json:"result"`
			Remaining []json.RawMessage `json:"remaining"`
		}
		shutdown := map[string]any{"op": "shutdown", "person": p.personStop.Load(), "restart": p.restartStop.Load()}
		if requireProcessesStopped {
			shutdown["archive"] = true
		}
		err := p.processRequest(ctx, shutdown, &reply)
		cancel()
		noCompanion := err != nil && (errors.Is(err, syscall.ENOENT) || errors.Is(err, syscall.ECONNREFUSED) || err.Error() == "extension_missing")
		if err != nil && !noCompanion || reply.Result != "" && reply.Result != "stopped" {
			processesStopped = false
			if requireProcessesStopped {
				return errors.New("Pi termination unknown: processes did not stop")
			}
		}
	}
	p.closing.Store(true)
	if p.stoppingOutput != nil {
		close(p.stoppingOutput)
	}
	defer os.RemoveAll(p.processDir)
	if p.in != nil {
		_ = p.in.Close()
	}
	if p.out != nil {
		defer p.out.Close()
	}
	// A negative PID could name a recycled, unrelated group once Pi has
	// been reaped. Signal only the identity-safe direct child handle.
	if p.cmd != nil && p.cmd.Process != nil {
		_ = p.cmd.Process.Signal(syscall.SIGTERM)
	}
	select {
	case <-p.exited:
	// Pinned Pi drains credential writes on shutdown. Once refresh starts,
	// Pi allows it 15 seconds independent of the cancelled request.
	case <-time.After(17 * time.Second):
		if p.cmd != nil && p.cmd.Process != nil {
			_ = p.cmd.Process.Kill()
		}
		select {
		case <-p.exited:
		case <-time.After(100 * time.Millisecond):
			return errors.New("Pi termination unknown: direct child not reaped")
		}
	}
	// Keep stdout open until exit, then break a read even if a detached
	// inheritor still holds the other end. EPIPE during shutdown could end
	// Pi before its protected asynchronous credential write drains.
	if p.out != nil {
		_ = p.out.Close()
	}
	select {
	case <-p.done:
	case <-time.After(100 * time.Millisecond):
		return errors.New("Pi termination unknown: output reader not stopped")
	}
	if !processesStopped {
		return errors.New("Pi termination unknown: processes did not stop")
	}
	return errors.New("Pi termination unknown: native tools and history not reconciled")
}

// request preserves the original prompt/get_state caller interface.
// errPiNotReceived is a request that never reached Pi whole: Pi did not
// receive it, and the child is ending.
var errPiNotReceived = errors.New("Pi did not receive the request: incomplete write")
var errPiRequestBusy = errors.New("Pi is busy: request not sent")

func (p *piRPC) request(kind, message string, timeout time.Duration, images ...piAttachmentImage) (bool, error) {
	reply, err := p.requestQueue(kind, message, timeout, images...)
	return reply.Accepted, err
}

// respondUI writes a Pi extension reply without a correlated acknowledgement.
// Only the stdin write is serialized: Pi can need this before it can reply
// to the command. Even a complete write is not delivery proof.
func (p *piRPC) respondUI(id, kind string, value any, cancel bool) error {
	p.writeMu.Lock()
	defer p.writeMu.Unlock()
	wire := map[string]any{"type": "extension_ui_response", "id": id}
	if cancel {
		wire["cancelled"] = true
	} else if kind == "confirm" || kind == "permission" {
		wire["confirmed"] = value
	} else {
		wire["value"] = value
	}
	b, _ := json.Marshal(wire)
	b = append(b, '\n')
	failed := p.writeRequest("extension_ui_response", b, time.Now().Add(4*time.Second)) != nil || p.overflow.Load()
	p.receiptWaitMu.Lock()
	if w := p.receiptWait; w != nil && (w.pending[id] || failed) {
		if !failed {
			delete(w.pending, id)
			w.deadline = time.Now().Add(w.timeout)
		}
		// A failed write can leave stdout open (for example an inherited
		// pipe), so wake the waiter even if the reader has not exited.
		select {
		case w.changed <- struct{}{}:
		default:
		}
	}
	p.receiptWaitMu.Unlock()
	if failed {
		return errors.New("Pi UI response uncertain")
	}
	return nil
}
