//go:build linux

package daemon

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"sort"
	"syscall"
	"time"
)

// handoffQuestionWire is one open question moved to a successor. Its key is
// kept so answers and quote links made in the source keep naming the same
// question in the successor.
type handoffQuestionWire struct {
	EntryKey    string           `json:"entry_key"`
	OpenedAt    string           `json:"opened_at,omitempty"`
	Text        string           `json:"text"`
	Options     []string         `json:"options,omitempty"`
	Details     string           `json:"details,omitempty"`
	Effects     []string         `json:"effects,omitempty"`
	Recommended *int             `json:"recommended,omitempty"`
	Ready       []preparedAnswer `json:"ready,omitempty"`
	Offers      []string         `json:"offers,omitempty"`
}

type handoffQuestionKeyWire struct {
	EntryKey string `json:"entry_key"`
}

type handoffOpeningQuestion struct {
	EntryKey string   `json:"entry_key"`
	Text     string   `json:"text"`
	Options  []string `json:"options,omitempty"`
}

func handoffQuestionWires(questions []openQuestion) []handoffQuestionWire {
	out := make([]handoffQuestionWire, 0, len(questions))
	for _, q := range questions {
		if q.Withdrawn != "" {
			continue
		}
		out = append(out, handoffQuestionWire{
			EntryKey: q.EntryKey, OpenedAt: q.OpenedAt, Text: q.Text,
			Options: append([]string{}, q.Options...),
			Details: q.Details, Effects: append([]string(nil), q.Effects...),
			Recommended: q.Recommended,
			Ready:       append([]preparedAnswer(nil), q.Ready...),
			Offers:      append([]string(nil), q.Offers...),
		})
	}
	return out
}

func handoffOpeningQuestions(questions []openQuestion) []handoffOpeningQuestion {
	out := make([]handoffOpeningQuestion, 0, len(questions))
	for _, q := range questions {
		if q.Withdrawn != "" {
			continue
		}
		out = append(out, handoffOpeningQuestion{EntryKey: q.EntryKey, Text: q.Text, Options: append([]string(nil), q.Options...)})
	}
	return out
}

func openQuestionsAt(path string, uid int) ([]openQuestion, bool) {
	scan, ok := scanBranchFile(path, uid)
	if !ok {
		return nil, false
	}
	open := make([]openQuestion, 0, len(scan.questions))
	for _, q := range scan.questions {
		if q.Withdrawn == "" {
			open = append(open, q)
		}
	}
	return open, true
}

func (c *ConversationController) nativePathForQuestion(id string) string {
	c.mu.Lock()
	if s := c.sessions[id]; s != nil && s.historyPath != "" {
		path := s.historyPath
		c.mu.Unlock()
		return path
	}
	c.mu.Unlock()
	histories, err := nativeSessions(c.nativeCfg())
	if err != nil {
		return ""
	}
	for _, native := range histories {
		if native.id == id && native.state == "readable" {
			return native.path
		}
	}
	return ""
}

// liveQuestionSession returns a live child and its generation for a companion
// write. Nil means the conversation has no live Pi to write through.
func (c *ConversationController) liveQuestionSession(id string) (*piRPC, string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[id]
	if s == nil || s.dead || !liveChild(s) || s.rpc == nil {
		return nil, ""
	}
	return s.rpc, s.rpc.processGeneration
}

func (p *piRPC) handoffQuestionsOpen(ctx context.Context, id, generation, handoffID, from string, questions []handoffQuestionWire) (bool, []string) {
	var reply struct {
		Written bool     `json:"written"`
		Keys    []string `json:"keys"`
	}
	err := p.processRequest(ctx, map[string]any{
		"op": "handoff_questions_open", "session_id": id, "generation": generation,
		"handoff_id": handoffID, "from": from, "questions": questions,
	}, &reply)
	return err == nil && reply.Written, reply.Keys
}

func (p *piRPC) handoffQuestionsClose(ctx context.Context, id, generation, handoffID, movedTo string, keys []string) bool {
	questions := make([]handoffQuestionKeyWire, 0, len(keys))
	for _, key := range keys {
		questions = append(questions, handoffQuestionKeyWire{EntryKey: key})
	}
	var reply struct {
		Written bool `json:"written"`
	}
	err := p.processRequest(ctx, map[string]any{
		"op": "handoff_questions_close", "session_id": id, "generation": generation,
		"handoff_id": handoffID, "moved_to": movedTo, "questions": questions,
	}, &reply)
	return err == nil && reply.Written
}

// nativeQuestionTrail reads the active leaf and which moved open records the
// native file already holds, for the crash path where no live Pi can append.
func nativeQuestionTrail(path string, uid int, from, handoffID string) (leaf string, moved map[string]bool, ok bool) {
	moved = map[string]bool{}
	native := readNativeHeader(path, uid)
	if native.id == "" || native.state != "readable" {
		return "", moved, false
	}
	invalid, complete := false, false
	parents := map[string]*string{}
	movedKeys := map[string]string{}
	_, stable := readNativeStream(path, uid, func(r io.Reader) {
		tail, err := eachNativeLine(r, func(line []byte) bool {
			var rec struct {
				ID         string          `json:"id"`
				Type       string          `json:"type"`
				ParentID   *string         `json:"parentId"`
				CustomType string          `json:"customType"`
				Data       json.RawMessage `json:"data"`
			}
			if json.Unmarshal(line, &rec) != nil {
				invalid = true
				return false
			}
			if rec.Type != "session" && entryIDPattern.MatchString(rec.ID) {
				leaf = rec.ID
				parents[rec.ID] = rec.ParentID
			}
			if rec.Type == "custom" && rec.CustomType == openQuestionType {
				var data struct {
					Action    string `json:"action"`
					EntryKey  string `json:"entry_key"`
					MovedFrom string `json:"moved_from"`
					HandoffID string `json:"handoff_id"`
				}
				if json.Unmarshal(rec.Data, &data) == nil && data.Action == "open" && data.MovedFrom == from && data.HandoffID == handoffID {
					key := rec.ID
					if entryIDPattern.MatchString(data.EntryKey) {
						key = data.EntryKey
					}
					if entryIDPattern.MatchString(key) {
						movedKeys[rec.ID] = key
					}
				}
			}
			return true
		})
		complete = err == nil && len(tail) == 0 && !invalid
	})
	if !stable || !complete {
		return "", moved, false
	}
	active := map[string]bool{}
	for node := leaf; node != ""; {
		if active[node] {
			return "", moved, false
		}
		active[node] = true
		parent, found := parents[node]
		if !found {
			return "", moved, false
		}
		if parent == nil {
			break
		}
		node = *parent
	}
	for id, key := range movedKeys {
		if active[id] {
			moved[key] = true
		}
	}
	return leaf, moved, true
}

func appendNativeQuestionRecord(path string, uid int, leaf string, data map[string]any) bool {
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() {
		return false
	}
	if uid >= 0 {
		if owner, ok := fileOwner(info); !ok || owner != uid {
			return false
		}
	}
	var raw [8]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return false
	}
	var parent any
	if leaf != "" {
		parent = leaf
	}
	record := map[string]any{
		"type": "custom", "id": hex.EncodeToString(raw[:]), "parentId": parent,
		"timestamp":  time.Now().UTC().Format(time.RFC3339Nano),
		"customType": openQuestionType, "data": data,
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

func appendMovedQuestion(path string, uid int, leaf string, q handoffQuestionWire, from, handoffID string) bool {
	options := q.Options
	if options == nil {
		options = []string{}
	}
	data := map[string]any{
		"schema_version": 1, "action": "open", "entry_key": q.EntryKey,
		"moved_from": from, "handoff_id": handoffID, "text": q.Text,
		"options": options,
	}
	if q.OpenedAt != "" {
		data["opened_at"] = q.OpenedAt
	}
	if q.Details != "" {
		data["details"] = q.Details
	}
	if len(q.Effects) > 0 {
		data["effects"] = q.Effects
	}
	if q.Recommended != nil {
		data["recommended"] = *q.Recommended
	}
	if len(q.Ready) > 0 {
		data["ready"] = q.Ready
	}
	if len(q.Offers) > 0 {
		data["offers"] = q.Offers
	}
	return appendNativeQuestionRecord(path, uid, leaf, data)
}

func appendMovedQuestionClose(path string, uid int, leaf, key, movedTo, handoffID string) bool {
	return appendNativeQuestionRecord(path, uid, leaf, map[string]any{
		"schema_version": 1, "action": "close", "entry_key": key,
		"moved_to": movedTo, "reason": "moved", "handoff_id": handoffID,
	})
}

// moveHandoffQuestions writes the source's open questions into the
// successor's native branch and then closes them in the source with the
// successor named. Both steps are idempotent; a failed write leaves the
// source's question open so the archive still refuses.
func (c *ConversationController) moveHandoffQuestions(from, to string, link handoffLink) bool {
	sourcePath := c.nativePathForQuestion(from)
	destPath := c.nativePathForQuestion(to)
	if sourcePath == "" || destPath == "" || sourcePath == destPath {
		return false
	}
	sourceRPC, sourceGeneration := c.liveQuestionSession(from)
	destRPC, destGeneration := c.liveQuestionSession(to)
	// A side without a live daemon child is written under its Pi ownership
	// fence and only when no other writer is observed, as archive does.
	type questionFence struct{ id, path string }
	var fences []questionFence
	if sourceRPC == nil {
		fences = append(fences, questionFence{from, sourcePath})
	}
	if destRPC == nil {
		fences = append(fences, questionFence{to, destPath})
	}
	sort.Slice(fences, func(i, j int) bool { return fences[i].id < fences[j].id })
	var owners []*piOwnership
	defer func() {
		for _, owner := range owners {
			_ = owner.release()
		}
	}()
	for _, fence := range fences {
		owner, err := acquirePiOwnership(c.home, fence.id)
		if err != nil {
			return false
		}
		owners = append(owners, owner)
		native := readNativeHeader(fence.path, c.cfg.UID)
		if native.id != fence.id || native.state != "readable" {
			return false
		}
		if c.piWriter(fence.path, native.cwd) != "not_observed" {
			return false
		}
	}
	open, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok {
		return false
	}
	if len(open) == 0 {
		return true
	}
	wires := handoffQuestionWires(open)
	keys := make([]string, 0, len(wires))
	written := map[string]bool{}
	for _, wire := range wires {
		keys = append(keys, wire.EntryKey)
		written[wire.EntryKey] = true
	}
	// Write every open question to the successor first. A retry skips records
	// already there, by moved_from and handoff_id.
	if destRPC != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		ok, _ := destRPC.handoffQuestionsOpen(ctx, to, destGeneration, link.Key, from, wires)
		cancel()
		if !ok {
			_, moved, trailOK := nativeQuestionTrail(destPath, c.cfg.UID, from, link.Key)
			if !trailOK {
				return false
			}
			for _, key := range keys {
				if !moved[key] {
					return false
				}
			}
		}
	} else {
		leaf, moved, ok := nativeQuestionTrail(destPath, c.cfg.UID, from, link.Key)
		if !ok {
			return false
		}
		destOpen, ok := openQuestionsAt(destPath, c.cfg.UID)
		if !ok {
			return false
		}
		destCount := len(destOpen)
		missing := 0
		for _, wire := range wires {
			if !moved[wire.EntryKey] {
				missing++
			}
		}
		if destCount+missing > maxOpenQuestions {
			return false
		}
		for _, wire := range wires {
			if moved[wire.EntryKey] {
				continue
			}
			if !appendMovedQuestion(destPath, c.cfg.UID, leaf, wire, from, link.Key) {
				return false
			}
			destCount++
			// The next record answers at the entry just appended.
			leaf, moved, ok = nativeQuestionTrail(destPath, c.cfg.UID, from, link.Key)
			if !ok || !moved[wire.EntryKey] {
				return false
			}
		}
	}
	if _, moved, ok := nativeQuestionTrail(destPath, c.cfg.UID, from, link.Key); !ok || len(moved) == 0 {
		return false
	}
	// Only then close the source questions written to the successor, naming
	// the destination so the old conversation shows where they went.
	stillOpen, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok {
		return false
	}
	remaining := make([]string, 0, len(stillOpen))
	for _, q := range stillOpen {
		if written[q.EntryKey] {
			remaining = append(remaining, q.EntryKey)
		}
	}
	if len(remaining) == 0 {
		after, ok := openQuestionsAt(sourcePath, c.cfg.UID)
		return ok && len(after) == 0
	}
	if sourceRPC != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		writtenOK := sourceRPC.handoffQuestionsClose(ctx, from, sourceGeneration, link.Key, to, remaining)
		cancel()
		if !writtenOK {
			return false
		}
	} else {
		leaf, _, ok := nativeQuestionTrail(sourcePath, c.cfg.UID, from, link.Key)
		if !ok {
			return false
		}
		for _, key := range remaining {
			if !appendMovedQuestionClose(sourcePath, c.cfg.UID, leaf, key, to, link.Key) {
				return false
			}
			leaf, _, ok = nativeQuestionTrail(sourcePath, c.cfg.UID, from, link.Key)
			if !ok {
				return false
			}
		}
	}
	after, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	return ok && len(after) == 0
}

func (c *ConversationController) moveHandoffQuestionsWithRetry(from, to string, link handoffLink) bool {
	for attempt := 0; attempt < 3; attempt++ {
		if c.moveHandoffQuestions(from, to, link) {
			return true
		}
		if attempt < 2 {
			time.Sleep(50 * time.Millisecond)
		}
	}
	return false
}
