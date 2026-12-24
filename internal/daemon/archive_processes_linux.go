//go:build linux

package daemon

import (
	"context"
	"errors"
	"strconv"
	"syscall"
	"time"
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
	ProcessToken   string `json:"process_token"`
	Status         string `json:"status"`
}

// archiveProcessNative is what the companion reports for archive decisions.
type archiveProcessNative struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Command   string `json:"command"`
	StartTime int64  `json:"startTime"`
	Status    string `json:"status"`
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

func validArchiveProcessWire(p archiveProcessWire) bool {
	if !processIDPattern.MatchString(p.ID) || !utf8.ValidString(p.Name) || p.Name == "" || len(p.Name) > 200 ||
		len(p.CommandPreview) > 1000 || !utf8.ValidString(p.CommandPreview) || p.ProcessToken == "" || len(p.ProcessToken) > 200 {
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
	if err := p.processRequest(ctx, map[string]string{"op": "list"}, &reply); err != nil {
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
		waitByRuns := r.RunIDsKnown != nil && *r.RunIDsKnown && len(r.RunIDs) > 0
		records = append(records, processRecord{
			ID:            r.ID,
			Name:          prefixBytes(r.Name, 200),
			Preview:       commandPreview(r.Command),
			Token:         "pt_" + strconv.FormatInt(r.Start, 10),
			Status:        r.Status,
			Start:         r.Start,
			Wakes:         r.Wakes,
			RunIDs:        r.RunIDs,
			taskfleetWait: len(taskfleetWait(r.Command)) > 0 || waitByRuns,
		})
	}
	return records, true
}

func (p *piRPC) archiveStop(ctx context.Context, agreed []archiveProcessStop) (archiveStopReply, error) {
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
	if err := p.processRequest(ctx, map[string]any{"op": "archive_stop", "processes": processes}, &reply); err != nil {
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
