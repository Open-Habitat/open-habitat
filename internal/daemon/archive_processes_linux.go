//go:build linux

package daemon

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unicode"
	"unicode/utf8"
)

// archiveProcessStop is one exact process-tool instance the person agreed to
// stop, named by the record id and its start token.
type archiveProcessStop struct {
	ID    string `json:"id"`
	Token string `json:"process_token"`
}

// archiveProcessWire is the browser-facing process identity in archive
// requests, replies and refusal details (conversation-archive.schema.json).
type archiveProcessWire struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	CommandPreview string `json:"command_preview"`
	Directory      string `json:"directory,omitempty"`
	ProcessToken   string `json:"process_token"`
	Status         string `json:"status"`
}

// archiveProcessNative is what the companion reports for archive decisions.
type archiveProcessNative struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Command   string `json:"command"`
	Cwd       string `json:"cwd"`
	StartTime int64  `json:"startTime"`
	Status    string `json:"status"`
	AutoWait  bool   `json:"auto_wait"`
}

type archiveStopReply struct {
	Result    string                 `json:"result"`
	Processes []archiveProcessNative `json:"processes"`
	Stopped   []archiveProcessNative `json:"stopped"`
	Remaining []archiveProcessNative `json:"remaining"`
}

func archiveProcessLive(status string) bool {
	return status == "running" || status == "terminating" || status == "terminate_timeout"
}

func cleanProcessDirectory(dir string) string {
	if len(dir) > 4096 || !utf8.ValidString(dir) {
		return ""
	}
	for _, r := range dir {
		if unicode.IsControl(r) {
			return ""
		}
	}
	return dir
}

func cleanProcessName(name string) string {
	name = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return ' '
		}
		return r
	}, name)
	name = strings.TrimSpace(name)
	if name == "" {
		return "process"
	}
	return prefixBytes(name, 200)
}

func validArchiveProcessWire(p archiveProcessWire) bool {
	if !processIDPattern.MatchString(p.ID) || !utf8.ValidString(p.Name) || p.Name == "" || len(p.Name) > 200 ||
		len(p.CommandPreview) > 1000 || !utf8.ValidString(p.CommandPreview) || len(p.Directory) > 4096 || !utf8.ValidString(p.Directory) ||
		p.ProcessToken == "" || len(p.ProcessToken) > 200 {
		return false
	}
	switch p.Status {
	case "running", "terminating", "terminate_timeout", "exited", "killed":
		return true
	}
	return false
}

func validArchiveStopProcesses(list []archiveProcessStop) bool {
	if len(list) > 200 {
		return false
	}
	seen := map[string]bool{}
	for _, p := range list {
		if !processIDPattern.MatchString(p.ID) || p.Token == "" || len(p.Token) > 200 || seen[p.ID] {
			return false
		}
		seen[p.ID] = true
	}
	return true
}

func nativeArchiveProcessWire(r archiveProcessNative) archiveProcessWire {
	status := r.Status
	if status == "" {
		status = "running"
	}
	return archiveProcessWire{
		ID:             r.ID,
		Name:           prefixBytes(r.Name, 200),
		CommandPreview: commandPreview(r.Command),
		Directory:      cleanProcessDirectory(r.Cwd),
		ProcessToken:   "pt_" + strconv.FormatInt(r.StartTime, 10),
		Status:         status,
	}
}

func archiveWireList(records []archiveProcessNative) ([]archiveProcessWire, bool) {
	out := make([]archiveProcessWire, 0, len(records))
	for _, r := range records {
		if !processIDPattern.MatchString(r.ID) || !utf8.ValidString(r.Name) || r.Name == "" || r.StartTime < 1 || r.StartTime > 8640000000000000 || !archiveProcessLive(r.Status) && r.Status != "exited" && r.Status != "killed" {
			return nil, false
		}
		w := nativeArchiveProcessWire(r)
		if !validArchiveProcessWire(w) {
			return nil, false
		}
		out = append(out, w)
	}
	return out, true
}

// archiveProcesses reads the companion's exact process records for an archive
// decision. A missing companion or a Pi that is not running owns no managed
// process; an ambiguous or malformed answer is unknown, never empty.
func (p *piRPC) archiveProcesses(ctx context.Context) ([]processRecord, bool) {
	select {
	case <-p.exited:
		return nil, true
	default:
	}
	var reply struct {
		Records  []nativeProcess `json:"records"`
		Protocol int             `json:"protocol"`
	}
	if err := p.processRequest(ctx, map[string]any{"op": "list", "for_archive": true}, &reply); err != nil {
		if errors.Is(err, syscall.ENOENT) || errors.Is(err, syscall.ECONNREFUSED) || err.Error() == "extension_missing" {
			return nil, true
		}
		return nil, false
	}
	if reply.Protocol != 1 || reply.Records == nil || len(reply.Records) > 200 {
		return nil, false
	}
	records := make([]processRecord, 0, len(reply.Records))
	for _, r := range reply.Records {
		if !processIDPattern.MatchString(r.ID) || !utf8.ValidString(r.Name) || r.Name == "" || r.Start < 1 || r.Start > 8640000000000000 {
			return nil, false
		}
		switch r.Status {
		case "running", "terminating", "terminate_timeout", "exited", "killed":
		default:
			return nil, false
		}
		records = append(records, processRecord{
			ID:          r.ID,
			Name:        prefixBytes(r.Name, 200),
			Preview:     commandPreview(r.Command),
			Token:       "pt_" + strconv.FormatInt(r.Start, 10),
			Status:      r.Status,
			Start:       r.Start,
			Wakes:       r.Wakes,
			RunIDs:      r.RunIDs,
			autoWait:    r.AutoWait,
			rawCommand:  r.Command,
			runIDsKnown: r.RunIDsKnown != nil && *r.RunIDsKnown,
		})
	}
	return records, true
}

func (p *piRPC) archiveStop(ctx context.Context, agreed []archiveProcessStop) (archiveStopReply, error) {
	return p.archiveStopRequest(ctx, agreed, false)
}

// archiveStopWaits stops exact automatic wait instances in the companion
// without the archive fence and without touching work processes.
func (p *piRPC) archiveStopWaits(ctx context.Context, agreed []archiveProcessStop) (archiveStopReply, error) {
	return p.archiveStopRequest(ctx, agreed, true)
}

func (p *piRPC) archiveStopRequest(ctx context.Context, agreed []archiveProcessStop, waitsOnly bool) (archiveStopReply, error) {
	var reply archiveStopReply
	// The companion's own archive_stop items carry the start token as
	// `token`; the browser contract calls it `process_token`.
	processes := make([]struct {
		ID    string `json:"id"`
		Token string `json:"token"`
	}, 0, len(agreed))
	for _, a := range agreed {
		processes = append(processes, struct {
			ID    string `json:"id"`
			Token string `json:"token"`
		}{ID: a.ID, Token: a.Token})
	}
	request := map[string]any{"op": "archive_stop", "processes": processes}
	if waitsOnly {
		request["waits_only"] = true
	}
	if err := p.processRequest(ctx, request, &reply); err != nil {
		return reply, err
	}
	if reply.Result != "stopped" && reply.Result != "refused" && reply.Result != "failed" {
		return reply, errors.New("invalid archive stop reply")
	}
	return reply, nil
}

// releaseArchive lets a live Pi start processes again after an archive
// refused or failed after stopping. Best effort: the Pi may already be gone.
func (p *piRPC) releaseArchive() {
	if p.closing.Load() || p.processSocket == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	_ = p.processRequest(ctx, map[string]string{"op": "archive_release"}, nil)
	cancel()
}

// processStopOutcome is the common result of stopping a conversation's live
// process-tool instances, shared by archive and handoff.
type processStopOutcome struct {
	kind      string // stopped, refused, failed, unknown
	refused   []archiveProcessWire
	stopped   []archiveProcessWire // work processes only, named to the person
	waits     []stoppedTaskfleetWait
	remaining []archiveProcessWire
}

type stoppedTaskfleetWait struct {
	process archiveProcessWire
	runIDs  []string // empty if any operand could not be resolved
	// wrapped means the command was more than a plain wait: what the script
	// would have done after the wait has not begun, and the successor must
	// be told the command and directory rather than assume a plain wait.
	wrapped bool
}

// archiveProcessListing is the companion's live process-tool instances split
// into work processes (which need agreement) and automatic Taskfleet waits.
type archiveProcessListing struct {
	live []processRecord
	work []processRecord
}

func listArchiveProcesses(ctx context.Context, rpc *piRPC) (archiveProcessListing, bool) {
	pctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	records, ok := rpc.archiveProcesses(pctx)
	cancel()
	if !ok {
		return archiveProcessListing{}, false
	}
	var list archiveProcessListing
	for _, p := range records {
		if !archiveProcessLive(p.Status) {
			continue
		}
		list.live = append(list.live, p)
		if !p.autoWait {
			list.work = append(list.work, p)
		}
	}
	return list, true
}

func archiveProcessAgreementMissing(list archiveProcessListing, agreedList []archiveProcessStop) bool {
	agreed := map[string]string{}
	for _, a := range agreedList {
		agreed[a.ID] = a.Token
	}
	for _, p := range list.work {
		if agreed[p.ID] != p.Token {
			return true
		}
	}
	return false
}

func cleanedProcessWire(list []archiveProcessWire, includeDirectory bool) []archiveProcessWire {
	if includeDirectory {
		return list
	}
	out := append([]archiveProcessWire{}, list...)
	for i := range out {
		out[i].Directory = ""
	}
	return out
}

func stopListedProcessesForArchive(ctx context.Context, rpc *piRPC, agreedList []archiveProcessStop, list archiveProcessListing, includeDirectory bool) processStopOutcome {
	clean := func(list []archiveProcessWire) []archiveProcessWire {
		return cleanedProcessWire(list, includeDirectory)
	}
	if archiveProcessAgreementMissing(list, agreedList) {
		return processStopOutcome{kind: "refused", refused: clean(archiveRecordsWire(list.work))}
	}
	if len(list.live) == 0 {
		return processStopOutcome{kind: "stopped", stopped: []archiveProcessWire{}}
	}
	sctx, cancel := context.WithTimeout(ctx, 25*time.Second)
	reply, err := rpc.archiveStop(sctx, agreedList)
	cancel()
	if err != nil {
		return processStopOutcome{kind: "unknown"}
	}
	switch reply.Result {
	case "refused":
		wire, valid := archiveWireList(reply.Processes)
		if !valid {
			return processStopOutcome{kind: "unknown"}
		}
		return processStopOutcome{kind: "refused", refused: clean(wire)}
	case "failed", "stopped":
		stoppedWire, validStopped := archiveWireList(reply.Stopped)
		remainingWire, validRemaining := archiveWireList(reply.Remaining)
		if !validStopped || !validRemaining {
			return processStopOutcome{kind: "unknown"}
		}
		out := processStopOutcome{kind: reply.Result, stopped: []archiveProcessWire{}, remaining: clean(remainingWire)}
		for i, p := range clean(stoppedWire) {
			r := reply.Stopped[i]
			if !r.AutoWait {
				out.stopped = append(out.stopped, p)
				continue
			}
			ids := taskfleetWait(r.Command)
			if len(ids) == 0 {
				// Use live observations to resolve names, but only for the
				// exact stopped instance. Unknown waits stay visible to the successor.
				for _, live := range list.live {
					if live.ID == r.ID && live.Start == r.StartTime && live.rawCommand == r.Command && live.runIDsKnown {
						ids = live.RunIDs
						break
					}
				}
			}
			wrapped := len(taskfleetWaitOperands(r.Command)) == 0
			out.waits = append(out.waits, stoppedTaskfleetWait{process: p, runIDs: ids, wrapped: wrapped})
		}
		return out
	default:
		return processStopOutcome{kind: "unknown"}
	}
}

// stopProcessesForArchive lists the companion's exact instances, requires
// agreement for every live work process, and stops all live instances
// (work with SIGTERM, automatic waits with SIGKILL).
func stopProcessesForArchive(ctx context.Context, rpc *piRPC, agreedList []archiveProcessStop, includeDirectory bool) processStopOutcome {
	list, ok := listArchiveProcesses(ctx, rpc)
	if !ok {
		return processStopOutcome{kind: "unknown"}
	}
	return stopListedProcessesForArchive(ctx, rpc, agreedList, list, includeDirectory)
}
