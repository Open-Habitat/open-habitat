//go:build linux

package daemon

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"strings"
	"syscall"
	"time"
	"unicode"
)

// process-extension.mjs appends this in the old conversation when another
// conversation takes its Taskfleet runs over. Its content is the agent's, in
// English; the person reads Habitat's line built from the details.
const runsMovedMessageType = "oh-runs-moved"

// runsMoved is history.schema.json#/$defs/runsMoved.
type runsMovedFact struct {
	To      string         `json:"to"`
	ToTitle string         `json:"to_title,omitempty"`
	Runs    []runsMovedRun `json:"runs"`
}

type runsMovedRun struct {
	RunID string `json:"run_id"`
	Title string `json:"title,omitempty"`
}

type runsMovedStopped struct {
	ID        string `json:"id"`
	StartTime int64  `json:"startTime"`
}

func cleanLineTitle(title string) string {
	title = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return ' '
		}
		return r
	}, title)
	return prefixBytes(strings.TrimSpace(title), 200)
}

func nativeRunsMoved(e nativeEntry) (historyEntry, bool) {
	raw := e.Raw
	if e.Type == "message" {
		raw = e.Message
	} else if e.Type != "custom_message" {
		return historyEntry{}, false
	}
	var m struct {
		Role       string `json:"role"`
		CustomType string `json:"customType"`
		Display    bool   `json:"display"`
		Details    struct {
			To      string `json:"to"`
			ToTitle string `json:"to_title"`
			Runs    []struct {
				RunID string `json:"run_id"`
				Title string `json:"title"`
			} `json:"runs"`
		} `json:"details"`
	}
	if json.Unmarshal(raw, &m) != nil || m.CustomType != runsMovedMessageType || e.Type == "message" && m.Role != "custom" {
		return historyEntry{}, false
	}
	out := historyEntry{Key: e.ID, Timestamp: nativeTimestamp(e.Timestamp)}
	if !m.Display || !strings.HasPrefix(m.Details.To, "pi:") || !sessionIDPattern.MatchString(strings.TrimPrefix(m.Details.To, "pi:")) {
		return out, true
	}
	line := runsMovedFact{To: m.Details.To, ToTitle: cleanLineTitle(m.Details.ToTitle), Runs: []runsMovedRun{}}
	for _, r := range m.Details.Runs {
		if len(line.Runs) >= 20 || !taskfleetIDPattern.MatchString(r.RunID) {
			continue
		}
		line.Runs = append(line.Runs, runsMovedRun{RunID: r.RunID, Title: cleanLineTitle(r.Title)})
	}
	if len(line.Runs) == 0 {
		return out, true
	}
	out.Kind = "unknown"
	out.Content = historyContent{MediaType: "text/plain", Text: "", Complete: true}
	out.RunsMoved = &line
	return out, true
}

func runsMovedJSONString(s string) string {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(s)
	return strings.TrimSuffix(b.String(), "\n")
}

func runsMovedContent(to string, runs []runsMovedRun) string {
	names := make([]string, 0, len(runs))
	for _, r := range runs {
		if r.Title != "" {
			names = append(names, r.RunID+" "+runsMovedJSONString(r.Title))
		} else {
			names = append(names, r.RunID)
		}
	}
	return "[Open Habitat] These Taskfleet runs moved to another conversation (" + to + ") and are no longer yours: " + strings.Join(names, ", ") + ". Do not wait for them, answer them or land them."
}

func runsMovedDetails(lineID, to, toTitle string, runs []runsMovedRun, stopped []runsMovedStopped) map[string]any {
	items := make([]map[string]any, 0, len(runs))
	for _, r := range runs {
		item := map[string]any{"run_id": r.RunID}
		if r.Title != "" {
			item["title"] = r.Title
		}
		items = append(items, item)
	}
	details := map[string]any{"schema_version": 1, "id": lineID, "to": to, "runs": items}
	if toTitle != "" {
		details["to_title"] = toTitle
	}
	if len(stopped) > 0 {
		stops := make([]map[string]any, 0, len(stopped))
		for _, p := range stopped {
			stops = append(stops, map[string]any{"id": p.ID, "startTime": p.StartTime})
		}
		details["stopped_processes"] = stops
	}
	return details
}

// nativeBranchLeaf returns the active leaf of a stable, complete session file;
// an empty leaf means a file with only its header.
func nativeBranchLeaf(path string, uid int) (string, bool) {
	native := readNativeHeader(path, uid)
	if native.id == "" || native.state != "readable" {
		return "", false
	}
	parents := map[string]*string{}
	leaf := ""
	invalid, complete := false, false
	_, stable := readNativeStream(path, uid, func(r io.Reader) {
		tail, err := eachNativeLine(r, func(line []byte) bool {
			var rec struct {
				ID       string  `json:"id"`
				Type     string  `json:"type"`
				ParentID *string `json:"parentId"`
			}
			if json.Unmarshal(line, &rec) != nil {
				invalid = true
				return false
			}
			if rec.Type != "session" && entryIDPattern.MatchString(rec.ID) {
				leaf = rec.ID
				parents[rec.ID] = rec.ParentID
			}
			return true
		})
		complete = err == nil && len(tail) == 0 && !invalid
	})
	if !stable || !complete {
		return "", false
	}
	active := map[string]bool{}
	for node := leaf; node != ""; {
		if active[node] {
			return "", false
		}
		active[node] = true
		parent, found := parents[node]
		if !found {
			return "", false
		}
		if parent == nil {
			break
		}
		node = *parent
	}
	return leaf, true
}

func appendNativeRunsMoved(path string, uid int, leaf, lineID, to, toTitle string, runs []runsMovedRun, stopped []runsMovedStopped) bool {
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() {
		return false
	}
	if uid >= 0 {
		if owner, ok := fileOwner(info); !ok || owner != uid {
			return false
		}
	}
	parent := any(nil)
	if leaf != "" {
		parent = leaf
	}
	record := map[string]any{
		"type": "custom_message", "id": lineID, "parentId": parent,
		"timestamp":  time.Now().UTC().Format(time.RFC3339Nano),
		"customType": runsMovedMessageType, "display": true,
		"content": runsMovedContent(to, runs),
		"details": runsMovedDetails(lineID, to, toTitle, runs, stopped),
	}
	line, err := json.Marshal(record)
	if err != nil {
		return false
	}
	line = append(line, '\n')
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_APPEND|syscall.O_NOFOLLOW, 0)
	if err != nil {
		return false
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(info, opened) {
		return false
	}
	_, err = f.Write(line)
	return err == nil
}

func runsMovedLineID() string {
	var raw [8]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return ""
	}
	return hex.EncodeToString(raw[:])
}

func resolveWaitOperandID(op string, preRuns []nativeSpinoff, oldBare string) (string, bool) {
	if taskfleetIDPattern.MatchString(op) {
		return op, true
	}
	ids := resolveWaitOperands([]string{op}, preRuns, oldBare)
	if len(ids) != 1 {
		return "", false
	}
	return ids[0], true
}

// oldWaitOwnership is the evidence that a run left oldBare: before and after
// ownership, whether a takeover record moved it from oldBare, whether oldBare
// created it, and which runs this takeover took from oldBare.
type oldWaitOwnership struct {
	ownerBefore map[string]string
	ownerAfter  map[string]string
	previous    map[string]string
	creator     map[string]string
	touched     map[string]bool
}

func ownerSessionMap(runs []nativeSpinoff) map[string]string {
	out := make(map[string]string, len(runs))
	for _, r := range runs {
		out[r.ID] = r.ownerSession()
	}
	return out
}

func runsWithOwners(preRuns []nativeSpinoff, owners runOwners) []nativeSpinoff {
	out := make([]nativeSpinoff, len(preRuns))
	copy(out, preRuns)
	for i := range out {
		out[i].adoptedBy = ""
		if o, ok := owners.Runs[out[i].ID]; ok {
			out[i].adoptedBy = strings.TrimPrefix(o.Conversation, "pi:")
		}
	}
	return out
}

func (e oldWaitOwnership) known(id string) bool {
	_, ok := e.ownerAfter[id]
	return ok
}

func (e oldWaitOwnership) leftOld(id, oldBare string) bool {
	after, ok := e.ownerAfter[id]
	if !ok || after == oldBare {
		return false
	}
	if e.ownerBefore[id] == oldBare {
		return true
	}
	if e.previous[id] == oldBare {
		return true
	}
	return e.creator[id] == oldBare
}

// waitIDsMoved is the same decision for a wait whose operands were already
// resolved by the companion (a wrapped wait, or a named worker).
func waitIDsMoved(ids []string, e oldWaitOwnership, oldBare string) (allLeft, stays, known, touched bool) {
	if len(ids) == 0 {
		return false, false, false, false
	}
	known, allLeft = true, true
	for _, id := range ids {
		if !e.known(id) {
			known = false
			continue
		}
		if !e.leftOld(id, oldBare) {
			stays = true
			allLeft = false
		}
		if e.touched[id] {
			touched = true
		}
	}
	return allLeft && known && !stays, stays, known, touched
}

// waitOperandsMoved decides an automatic wait: all named runs are known and
// left oldBare, and at least one came from this takeover. A run that never
// belonged to oldBare keeps the wait alive, like one that stayed.
func waitOperandsMoved(command string, preRuns []nativeSpinoff, e oldWaitOwnership, oldBare string) (allLeft, stays, known, touched bool) {
	ops := taskfleetWaitOperands(command)
	if len(ops) == 0 {
		return false, false, false, false
	}
	known, allLeft = true, true
	for _, op := range ops {
		id, ok := resolveWaitOperandID(op, preRuns, oldBare)
		if !ok || !e.known(id) {
			known = false
			continue
		}
		if !e.leftOld(id, oldBare) {
			stays = true
			allLeft = false
		}
		if e.touched[id] {
			touched = true
		}
	}
	return allLeft && known && !stays, stays, known, touched
}

func movedBranchWaits(path string, uid int, preRuns []nativeSpinoff, e oldWaitOwnership, oldBare string) []runsMovedStopped {
	if path == "" {
		return nil
	}
	scan, ok := scanBranchFile(path, uid)
	if !ok {
		return nil
	}
	var stops []runsMovedStopped
	for _, p := range scan.open {
		allLeft, stays, known, touched := waitOperandsMoved(p.Command, preRuns, e, oldBare)
		if known && allLeft && !stays && touched {
			stops = append(stops, runsMovedStopped{ID: p.ID, StartTime: p.Start})
		}
	}
	return stops
}

func (c *ConversationController) nativePathForRunOwner(id string) string {
	return c.nativePathForQuestion(id)
}

func (c *ConversationController) appendRunsMovedLine(oldBare, lineID, destAgent string, runs []runsMovedRun, toTitle string, stopped []runsMovedStopped) bool {
	path := c.nativePathForRunOwner(oldBare)
	if path == "" || lineID == "" {
		return false
	}
	owner, err := acquirePiOwnership(c.home, oldBare)
	if err != nil {
		return false
	}
	defer func() { _ = owner.release() }()
	native := readNativeHeader(path, c.cfg.UID)
	if native.id != oldBare || native.state != "readable" {
		return false
	}
	if c.piWriter(path, native.cwd) != "not_observed" {
		return false
	}
	leaf, ok := nativeBranchLeaf(path, c.cfg.UID)
	if !ok {
		return false
	}
	return appendNativeRunsMoved(path, c.cfg.UID, leaf, lineID, destAgent, toTitle, runs, stopped)
}

func (c *ConversationController) runsMovedDestinationTitle(id string) string {
	c.mu.Lock()
	s := c.sessions[id]
	title := ""
	if s != nil {
		switch {
		case s.givenName != "":
			title = s.givenName
		case s.pendingName != "":
			title = s.pendingName
		case s.firstText != "":
			title = s.firstText
		}
	}
	c.mu.Unlock()
	if title != "" {
		return cleanLineTitle(title)
	}
	if path := c.nativePathForRunOwner(id); path != "" {
		native := readNativeHeader(path, c.cfg.UID)
		if native.id == id && native.state == "readable" {
			prompt, name := firstPrompt(native, c.cfg.UID), nativeNameDisplay(native, c.cfg.UID)
			if display, _ := sessionTitle(prompt, name); display != "" {
				return cleanLineTitle(display)
			}
		}
	}
	return ""
}

type oldWaitCleanup struct {
	ConversationID string `json:"conversation_id"`
	Outcome        string `json:"outcome"`
	LineWritten    bool   `json:"line_written"`
}

const takeoverCleanupBudget = 6 * time.Second

func runsMovedChunks(runs []runsMovedRun) [][]runsMovedRun {
	var chunks [][]runsMovedRun
	for len(runs) > 0 {
		n := min(20, len(runs))
		chunks = append(chunks, runs[:n])
		runs = runs[n:]
	}
	return chunks
}

func runsMovedChunkStops(index int, stopped []runsMovedStopped) []runsMovedStopped {
	if index == 0 && stopped != nil {
		return stopped
	}
	return []runsMovedStopped{}
}

func cleanupContext(deadline time.Time, limit time.Duration) (context.Context, context.CancelFunc) {
	at := time.Now().Add(limit)
	if deadline.Before(at) {
		at = deadline
	}
	return context.WithDeadline(context.Background(), at)
}

// writeRunsMovedLines leaves the line in chunks of at most 20 runs (a
// continuation chain can carry more than the command named), using the live
// companion or a native append when no Pi holds the conversation.
func (c *ConversationController) writeRunsMovedLines(deadline time.Time, rpc *piRPC, generation, oldBare, destAgent, destTitle string, runs []runsMovedRun, stopped []runsMovedStopped) bool {
	chunks := runsMovedChunks(runs)
	if len(chunks) == 0 {
		return false
	}
	allWritten := true
	for i, chunk := range chunks {
		lineID := runsMovedLineID()
		if lineID == "" {
			allWritten = false
			continue
		}
		stops := runsMovedChunkStops(i, stopped)
		wrote := false
		if rpc != nil {
			ctx, cancel := cleanupContext(deadline, 2*time.Second)
			var reply struct {
				Written bool `json:"written"`
			}
			err := rpc.processRequest(ctx, map[string]any{
				"op": "runs_moved", "session_id": oldBare, "generation": generation,
				"id": lineID, "to": destAgent, "to_title": destTitle, "runs": chunk, "stopped_processes": stops,
			}, &reply)
			cancel()
			wrote = err == nil && reply.Written
		}
		if !wrote {
			c.mu.Lock()
			s := c.sessions[oldBare]
			live := s != nil && !s.dead && liveChild(s)
			c.mu.Unlock()
			if !live {
				wrote = c.appendRunsMovedLine(oldBare, lineID, destAgent, chunk, destTitle, stops)
			}
		}
		if !wrote {
			allWritten = false
		}
	}
	return allWritten
}

// cleanupOldWaits stops the old conversations' automatic waits whose runs all
// moved, and leaves each old conversation a line naming the runs and where
// they went. A failure here never undoes the takeover; it is reported in the
// reply's old_waits.
func (c *ConversationController) cleanupOldWaits(preRuns []nativeSpinoff, preOwners map[string]runOwnerRecord, destAgent string, results []runTakeover) []oldWaitCleanup {
	destBare := strings.TrimPrefix(destAgent, "pi:")
	ownerBefore := ownerSessionMap(preRuns)
	previous := make(map[string]string, len(preOwners))
	for id, rec := range preOwners {
		previous[id] = strings.TrimPrefix(rec.Previous, "pi:")
	}
	creator := make(map[string]string, len(preRuns))
	for _, r := range preRuns {
		creator[r.ID] = creatorSession(r)
	}
	movedByOld := map[string][]runsMovedRun{}
	touchedByOld := map[string]map[string]bool{}
	order := []string{}
	for _, row := range results {
		if row.Outcome != "taken_over" {
			continue
		}
		old := strings.TrimPrefix(row.Previous, "pi:")
		if old == "" || row.Previous == "" {
			continue
		}
		if _, seen := movedByOld[old]; !seen {
			order = append(order, old)
			touchedByOld[old] = map[string]bool{}
		}
		movedByOld[old] = append(movedByOld[old], runsMovedRun{RunID: row.RunID, Title: cleanLineTitle(row.Title)})
		touchedByOld[old][row.RunID] = true
	}
	if len(order) == 0 {
		return nil
	}
	destTitle := c.runsMovedDestinationTitle(destBare)
	deadline := time.Now().Add(takeoverCleanupBudget)
	cleanups := make([]oldWaitCleanup, 0, len(order))
	for _, old := range order {
		oldBare := old
		oldAgent := "pi:" + oldBare
		runs := movedByOld[old]
		if !time.Now().Before(deadline) {
			cleanups = append(cleanups, oldWaitCleanup{ConversationID: oldAgent, Outcome: "unknown"})
			continue
		}
		outcome := "none"
		stopped := []runsMovedStopped{}
		ownersNow, ownerErr := readRunOwners(c.home)
		evidence := oldWaitOwnership{
			ownerBefore: ownerBefore,
			ownerAfter:  ownerBefore,
			previous:    previous,
			creator:     creator,
			touched:     touchedByOld[old],
		}
		if ownerErr == nil {
			evidence.ownerAfter = ownerSessionMap(runsWithOwners(preRuns, ownersNow))
		} else {
			outcome = "unknown"
		}
		rpc, generation := c.liveQuestionSession(oldBare)
		if rpc != nil {
			if ownerErr == nil {
				listCtx, cancel := cleanupContext(deadline, 2*time.Second)
				records, ok := rpc.archiveProcesses(listCtx)
				cancel()
				if !ok {
					outcome = "unknown"
				} else {
					var targets []archiveProcessStop
					unknown, failed := false, false
					for _, p := range records {
						if !archiveProcessLive(p.Status) {
							continue
						}
						if p.taskfleetWait {
							var allLeft, stays, known, touched bool
							if (p.Wait == "own" || p.runIDsKnown) && len(p.RunIDs) > 0 {
								allLeft, stays, known, touched = waitIDsMoved(p.RunIDs, evidence, oldBare)
							} else {
								allLeft, stays, known, touched = waitOperandsMoved(p.rawCommand, preRuns, evidence, oldBare)
							}
							if !known {
								unknown = true
								continue
							}
							if stays || !allLeft || !touched {
								continue
							}
							targets = append(targets, archiveProcessStop{ID: p.ID, Token: p.Token})
							continue
						}
						// A wait for another conversation's run, or a process
						// whose tree cannot be told apart, is not stopped here.
						// Naming a moved run, or being unable to read its runs,
						// still has to be said.
						if !p.runIDsKnown {
							unknown = true
						}
						for _, id := range p.RunIDs {
							if !evidence.known(id) || evidence.touched[id] || evidence.leftOld(id, oldBare) {
								unknown = true
							}
						}
					}
					if len(targets) > 0 {
						stopCtx, cancel := cleanupContext(deadline, 3*time.Second)
						reply, err := rpc.archiveStopWaits(stopCtx, targets)
						cancel()
						if err != nil || reply.Result == "refused" {
							failed = true
						} else {
							for _, p := range reply.Stopped {
								stopped = append(stopped, runsMovedStopped{ID: p.ID, StartTime: p.StartTime})
							}
							switch reply.Result {
							case "failed":
								failed = true
							case "stopped":
								if len(stopped) > 0 {
									outcome = "stopped"
								}
							}
						}
					}
					switch {
					case failed:
						outcome = "failed"
					case unknown:
						outcome = "unknown"
					}
				}
			}
		} else if ownerErr == nil {
			branchStops := movedBranchWaits(c.nativePathForRunOwner(oldBare), c.cfg.UID, preRuns, evidence, oldBare)
			stopped = append(stopped, branchStops...)
		}
		// Leave the line through the live companion, which records it for the
		// agent's next turn without starting one, or natively when no live Pi
		// holds the conversation.
		lineWritten := c.writeRunsMovedLines(deadline, rpc, generation, oldBare, destAgent, destTitle, runs, stopped)
		if !lineWritten && outcome == "none" {
			outcome = "unknown"
		}
		cleanups = append(cleanups, oldWaitCleanup{ConversationID: oldAgent, Outcome: outcome, LineWritten: lineWritten})
	}
	return cleanups
}
