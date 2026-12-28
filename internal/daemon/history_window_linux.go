//go:build linux

package daemon

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"os"
	"strings"
	"time"
	"unicode/utf8"
)

// readNativeWindow hashes the native bytes for revision binding, but decodes
// only the active tail needed by the requested page. No cross-request index is
// kept. A before page includes its boundary as a shared-key witness.
func readNativeWindow(path string, uid int, beforeKey string, limit int) nativeSession {
	return readNativeWindowFor(path, uid, beforeKey, limit, "")
}

// Content selection follows the same active branch, hash and file stability
// checks as paging; it retains only the selected native entry for block reads.
func readNativeWindowFor(path string, uid int, beforeKey string, limit int, contentKey string) nativeSession {
	return readNativeWindowBounded(path, uid, beforeKey, limit, 0, contentKey)
}

// conversational is what a person counts as a message when scrolling back: their
// own prompts and the agent's visible replies. Tool calls, results, thinking-only
// steps and markers ride along without counting, so a page bounded by messages
// covers the same stretch of conversation however tool-heavy it is.
func conversational(e historyEntry) bool {
	if e.Kind == "user" {
		return true
	}
	// full is the reply's whole text; a block preview can be empty when long
	// thinking used up the preview budget.
	return e.Kind == "assistant" && strings.TrimSpace(e.full) != ""
}

// readNativeWindowBounded stops a page at whichever comes first: limit entries
// or, when messages > 0, the messages-th conversational entry. The before
// boundary is a witness and counts toward neither bound.
func readNativeWindowBounded(path string, uid int, beforeKey string, limit, messages int, contentKey string) nativeSession {
	return nativeWindow(path, uid, beforeKey, limit, messages, contentKey, true, nil)
}

// readNativeTail reads the newest limit visible entries of the active branch
// without hashing the file: a reader that answers from the tail and binds no
// revision reads only the tail.
func readNativeTail(path string, uid int, limit int) nativeSession {
	return settleNativeWindow(func() nativeSession { return nativeWindow(path, uid, "", limit, 0, "", false, nil) })
}

// readNativeActivity answers from the same append-tolerant branch tail as
// history paging. Optional snapshot enrichment need not scan or hash old turns.
func readNativeActivity(ctx context.Context, parent nativeSession, uid int) (time.Time, bool) {
	s := settleNativeWindow(func() nativeSession { return nativeWindow(parent.path, uid, "", 1, 0, "", false, ctx) })
	if ctx.Err() != nil || s.state != "readable" || s.id != parent.id || s.cwd != parent.cwd {
		return time.Time{}, false
	}
	if len(s.entries) == 0 {
		return time.Time{}, true
	}
	at, err := time.Parse(time.RFC3339Nano, s.entries[0].Timestamp)
	return at, err == nil
}

// unchangedNativeRevision reports whether the native file still has the
// revision a page was read at, without parsing it: the same owner, open and
// hash checks as nativeWindow, over the same bytes. A file that ends inside a
// record is never unchanged here: whether that record is still being written
// or was cut by a full quota is decided by a full read.
func unchangedNativeRevision(path string, uid int, revision string) bool {
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() < 1 {
		return false
	}
	if uid >= 0 {
		owner, ok := fileOwner(info)
		if !ok || owner != uid {
			return false
		}
	}
	f, err := os.Open(path)
	if err != nil {
		return false
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(info, opened) {
		return false
	}
	size := info.Size()
	var last [1]byte
	if _, err := f.ReadAt(last[:], size-1); err != nil || last[0] != '\n' {
		return false
	}
	hash := sha256.New()
	if _, err = io.CopyN(hash, f, size); err != nil {
		return false
	}
	return base64.RawURLEncoding.EncodeToString(hash.Sum(nil)[:18]) == revision
}

// nativeWindowReadHook runs after a window read has taken its bytes and before
// it checks the file again; tests append to the file there.
var nativeWindowReadHook func()

func nativeWindow(path string, uid int, beforeKey string, limit, messages int, contentKey string, hashed bool, activityCtx context.Context) nativeSession {
	var result nativeSession
	gone := func(reason string) nativeSession { return nativeSession{refusal: reason} }
	refuse := func(reason string) nativeSession {
		result.state, result.refusal = "corrupt", reason
		return result
	}
	if activityCtx != nil && activityCtx.Err() != nil {
		return gone("source_read_failed")
	}
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() < 1 {
		return gone("source_missing")
	}
	if uid >= 0 {
		owner, ok := fileOwner(info)
		if !ok || owner != uid {
			return gone("source_not_owned")
		}
	}
	f, err := os.Open(path)
	if err != nil {
		return gone("source_open_failed")
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(info, opened) {
		return gone("source_replaced")
	}
	// Pi only appends to a live session, one whole record per write, so the
	// bytes up to the size seen here are a complete history even while Pi
	// writes on: the read takes exactly them and later growth is the next
	// read's. Refusing growth made a long conversation unreadable whenever Pi
	// appended a tool step during the read (12.11.2026, 5 MiB, 30 of 30 reads
	// in a busy tool loop). Pi rewrites a file in place only when it loads
	// one, never while a turn appends; a shrunk or replaced file still fails.
	size := info.Size()
	if hashed {
		hash := sha256.New()
		if _, err = io.CopyN(hash, f, size); err != nil {
			return gone("source_shrank")
		}
		result.revision = base64.RawURLEncoding.EncodeToString(hash.Sum(nil)[:18])
	}
	result.path, result.state = path, "readable"
	header := readNativeHeader(path, uid)
	if header.id == "" {
		return refuse("header_unreadable")
	}
	result.id, result.cwd = header.id, header.cwd
	result.boundaryFound = beforeKey == ""
	result.entries = []historyEntry{}
	var target string
	var chain bool
	var leaf bool
	var broken bool
	var cut bool
	var stopped bool
	counted := 0
	seen := map[string]bool{}
	// Locate a bounded incomplete final record without loading the full history.
	// It is either a record Pi is still writing, which the file grows past
	// before this read ends, or one a full quota cut (decided below).
	var last [1]byte
	if _, err := f.ReadAt(last[:], size-1); err != nil {
		return gone("source_read_failed")
	}
	fragmentBad := false
	if last[0] != '\n' {
		end, err := lastNativeNewline(f, size)
		if err != nil {
			return gone("source_read_failed")
		}
		if end == 0 {
			return refuse("record_over_bound")
		}
		fragment := make([]byte, size-end)
		if _, err := f.ReadAt(fragment, end); err != nil {
			return gone("source_read_failed")
		}
		var value any
		err = json.Unmarshal(fragment, &value)
		fragmentBad = err == nil || err.Error() != "unexpected end of JSON input"
		size = end
		result.cutOff = true
	}
	var retries providerRetryLimits
	var retryProof providerRetryProof
	var silentMark silentNative
	var pending []silentNative
	var pendingHistory []historyEntry
	bookkeeping := 0
	pendingFact := func() *silentNative {
		if len(pending) == 0 {
			return nil
		}
		return &pending[len(pending)-1]
	}
	keepEntry := func(entry historyEntry) bool {
		if entry.Kind == "" {
			return true
		}
		if activityCtx != nil {
			result.entries = append(result.entries, entry)
			stopped = true
			return false
		}
		if contentKey != "" {
			if entry.Key != contentKey {
				return true
			}
			result.entries = append(result.entries, entry)
			stopped = true
			return false
		}
		if len(result.entries) >= limit+boolInt(beforeKey != "") || messages > 0 && counted >= messages {
			stopped = true
			return false
		}
		result.entries = append(result.entries, entry)
		if entry.Key != beforeKey && conversational(entry) {
			counted++
		}
		return true
	}
	// The reverse scan sees newer entries first. Hold a possible rule abort
	// until an older entry decides whether it follows the refusal, then keep
	// entries in newest-first order so the final reverse is chronological.
	var pendingAbort *historyEntry
	var heldBetween []historyEntry
	keep := func(entry historyEntry) bool {
		if entry.Kind == "" {
			return true
		}
		// Content and activity reads find their one entry directly; holding
		// an abort there would scan the whole history before returning it.
		if contentKey != "" || activityCtx != nil {
			return keepEntry(entry)
		}
		if pendingAbort != nil {
			if !entry.aiRule && !entry.aiRuleAbort && entry.Kind != "user" && entry.Kind != "assistant" && entry.Kind != "tool" {
				heldBetween = append(heldBetween, entry)
				return true
			}
			pending := *pendingAbort
			pendingAbort = nil
			if entry.aiRule {
				// The abort belongs to the rule refusal and is dropped.
				for _, e := range heldBetween {
					if !keepEntry(e) {
						heldBetween = nil
						return false
					}
				}
				heldBetween = nil
				return keepEntry(entry)
			}
			if !keepEntry(pending) {
				heldBetween = nil
				return false
			}
			for _, e := range heldBetween {
				if !keepEntry(e) {
					heldBetween = nil
					return false
				}
			}
			heldBetween = nil
			if entry.aiRuleAbort {
				e := entry
				pendingAbort = &e
				return true
			}
			return keepEntry(entry)
		}
		if entry.aiRuleAbort {
			e := entry
			pendingAbort = &e
			return true
		}
		return keepEntry(entry)
	}
	flushPendingAbort := func() bool {
		if pendingAbort == nil {
			return true
		}
		if stopped {
			pendingAbort, heldBetween = nil, nil
			return true
		}
		pending := *pendingAbort
		pendingAbort = nil
		if !keepEntry(pending) {
			heldBetween = nil
			return false
		}
		for _, e := range heldBetween {
			if !keepEntry(e) {
				heldBetween = nil
				return false
			}
		}
		heldBetween = nil
		return true
	}
	var source io.ReaderAt = f
	if activityCtx != nil {
		source = activityReadAt{activityCtx, f}
	}
	err = reverseLines(source, size, func(line []byte) bool {
		// Every decode below reads the slim record; the original line is
		// kept only for a content read, which serves the image itself.
		record, slim := slimNativeLine(line)
		var e struct {
			ID         string `json:"id"`
			Type       string `json:"type"`
			CustomType string `json:"customType"`
			Display    bool   `json:"display"`
			// Present, even as null, it makes a tree entry: a leaf at the
			// root (Palaa tähän before the first message) is a chain of one.
			ParentID json.RawMessage `json:"parentId"`
		}
		if json.Unmarshal(record, &e) != nil || !entryIDPattern.MatchString(e.ID) {
			broken = true
			cut = quotaCutRecord(line)
			return false
		}
		if seen[e.ID] {
			broken = true
			return false
		}
		seen[e.ID] = true
		if e.Type == "session" {
			return false
		}
		if !leaf {
			leaf = true
			chain = len(e.ParentID) > 0
			target = e.ID
		}
		if chain && e.ID != target {
			return true
		}
		if chain {
			// An absent parent ends the chain, as a null one does and as
			// the whole-file reader (decodeNativeStream) reads it.
			var parent *string
			if len(e.ParentID) > 0 && json.Unmarshal(e.ParentID, &parent) != nil {
				broken = true
				return false
			}
			if parent == nil {
				target = ""
			} else {
				target = *parent
			}
		}
		if e.Type == "compaction" && result.lastCompaction == "" {
			result.lastCompaction = e.ID
		}
		if e.ID == beforeKey {
			result.boundaryFound = true
		}
		var full nativeEntry
		if json.Unmarshal(record, &full) != nil {
			broken = true
			return false
		}
		full.Raw, full.slim = record, slim
		// Read retry proof even above a before-page boundary. An old
		// attempt's notice does not depend on loading its newer reply.
		var retryReply historyEntry
		if proof := nativeProviderRetry(full); activityCtx == nil && proof.Reply != "" {
			retryProof = proof
		}
		if retryProof.Reply == e.ID {
			retryReply = nativeBlocks(full)
			if resolvesProviderLimit(retryReply) {
				retries.record(retryProof)
			}
			retryProof = providerRetryProof{}
		}
		fact := silentFact(full)
		if silentMark.id == "" && fact.kind == "mark" {
			silentMark = fact
			return true
		}
		skipBookkeeping := silentMark.id != "" && fact.kind == "bookkeeping" && target != "" && bookkeeping < silentBookkeepingLimit
		if skipBookkeeping && !fact.usageWarning {
			bookkeeping++
			skipSilentBookkeeping(&silentMark, pendingFact(), fact)
			return true
		}
		var entry historyEntry
		if activityCtx != nil {
			role, display := "", e.Display
			if e.Type == "message" {
				var msg struct {
					Role    string `json:"role"`
					Display bool   `json:"display"`
				}
				if json.Unmarshal(full.Message, &msg) == nil {
					role, display = msg.Role, msg.Display
				}
			}
			if at := nativeTimestamp(full.Timestamp); at != "" && conversationActivity(e.Type, role, e.CustomType, display) {
				entry = historyEntry{Kind: "activity", Key: e.ID, Timestamp: at}
			}
		} else if result.boundaryFound && (contentKey == "" || e.ID == contentKey) {
			entry = retryReply
			if entry.Key == "" {
				entry = nativeBlocks(full)
			}
			retries.apply(&entry)
			if contentKey != "" {
				entry.raw = append([]byte(nil), line...)
			}
		}
		if silentMark.id == "" {
			return keep(entry)
		}
		if entry.Kind != "" {
			pendingHistory = append(pendingHistory, entry)
		}
		if skipBookkeeping {
			// Retain the warning until the proof succeeds; a broken mark
			// must not erase genuine entries from the page.
			bookkeeping++
			skipSilentBookkeeping(&silentMark, pendingFact(), fact)
			return true
		}
		bookkeeping = 0
		pending = append(pending, fact)
		if len(pending) < 3 && target != "" {
			return true
		}
		verified := len(pending) == 3 && verifySilent(pending[2], pending[1], pending[0], silentMark)
		for _, p := range pendingHistory {
			if verified && (p.Key == silentMark.assistant || p.Key == silentMark.result || p.ProviderLimit != nil && p.ProviderLimit.Warning != nil) {
				continue
			}
			if !keep(p) {
				return false
			}
		}
		pending, pendingHistory, silentMark = nil, nil, silentNative{}
		return true
	})
	for _, p := range pendingHistory {
		if stopped || !keep(p) {
			break
		}
	}
	flushPendingAbort()
	switch {
	case errors.Is(err, errNativeLine):
		return refuse("record_over_bound")
	case errors.Is(err, errQuotaCutLine):
		return refuse("quota_cut_record")
	case err != nil:
		return refuse("record_unreadable")
	case cut:
		return refuse("quota_cut_record")
	case broken:
		return refuse("broken_record")
	case chain && !stopped && target != "":
		return refuse("broken_chain")
	}
	if nativeWindowReadHook != nil {
		nativeWindowReadHook()
	}
	after, err := os.Lstat(path)
	if err != nil || !os.SameFile(info, after) || after.Size() < info.Size() || after.Size() == info.Size() && !info.ModTime().Equal(after.ModTime()) {
		return refuse("source_changed")
	}
	if after.Size() > info.Size() {
		// The unterminated record was being written: the file grew past it.
		result.cutOff = false
	} else if fragmentBad {
		return refuse("broken_tail")
	}
	result.olderComplete = !stopped
	for i, j := 0, len(result.entries)-1; i < j; i, j = i+1, j-1 {
		result.entries[i], result.entries[j] = result.entries[j], result.entries[i]
	}
	return result
}

// errQuotaCutLine is reverseLines' refusal of an invalid-UTF-8 line that
// quotaCutRecord recognizes.
var errQuotaCutLine = errors.New("native record cut by a full quota")

// quotaCutRecord tells whether line is what a full storage quota leaves
// behind once Pi writes again: a record cut short (a write that ran out of
// room) with the next whole record appended right after it on the same line.
// The history is not repaired or read past it; the refusal only names the
// cause, so the person learns that storage ran out rather than that something
// unknown broke (12.11.2026).
func quotaCutRecord(line []byte) bool {
	// The appended record is the line's end, so candidates are tried from
	// the end; its own content blocks also start like a record, hence the
	// generous bound. Only a line that already failed to parse comes here.
	start := []byte(`{"type":"`)
	end := len(line)
	for tries := 0; tries < 256; tries++ {
		at := bytes.LastIndex(line[:end], start)
		if at < 1 {
			return false
		}
		end = at
		var next struct {
			ID string `json:"id"`
		}
		if !json.Valid(line[at:]) || json.Unmarshal(line[at:], &next) != nil || !entryIDPattern.MatchString(next.ID) {
			continue
		}
		var value any
		err := json.Unmarshal(line[:at], &value)
		// A cut that fell just before the newline leaves a whole record.
		return err == nil || err.Error() == "unexpected end of JSON input"
	}
	return false
}

type activityReadAt struct {
	ctx context.Context
	r   io.ReaderAt
}

func (r activityReadAt) ReadAt(p []byte, off int64) (int, error) {
	if err := r.ctx.Err(); err != nil {
		return 0, err
	}
	return r.r.ReadAt(p, off)
}

// reverseLines reads newline-delimited records from the end without allocating
// the whole file. The per-record bound rejects pathological native records.
func reverseLines(f io.ReaderAt, size int64, visit func([]byte) bool) error {
	const block = 64 << 10
	const maxLine = maxNativeLine
	if size == 0 {
		return io.ErrUnexpectedEOF
	}
	last := make([]byte, 1)
	if _, err := f.ReadAt(last, size-1); err != nil {
		return err
	}
	if last[0] != '\n' {
		return io.ErrUnexpectedEOF
	}
	emit := func(start, end int64) (bool, error) {
		if end-start > maxLine {
			return false, nativeRecordOverBound(end - start)
		}
		if end == start {
			return true, nil
		}
		line := make([]byte, end-start)
		if _, err := f.ReadAt(line, start); err != nil {
			return false, err
		}
		if !utf8.Valid(line) {
			// A quota cut can fall inside a multibyte rune; say so, so the
			// window reader can name it. Either way the line is refused.
			if quotaCutRecord(line) {
				return false, errQuotaCutLine
			}
			return false, io.ErrUnexpectedEOF
		}
		return visit(line), nil
	}
	buf := make([]byte, block)
	lineEnd := size - 1
	for pos := size - 1; pos > 0; {
		start := pos - block
		if start < 0 {
			start = 0
		}
		chunk := buf[:pos-start]
		if _, err := f.ReadAt(chunk, start); err != nil {
			return err
		}
		for i := bytes.LastIndexByte(chunk, '\n'); i >= 0; i = bytes.LastIndexByte(chunk[:i], '\n') {
			more, err := emit(start+int64(i)+1, lineEnd)
			if err != nil || !more {
				return err
			}
			lineEnd = start + int64(i)
		}
		if lineEnd-start > maxLine {
			return nativeRecordOverBound(lineEnd - start)
		}
		pos = start
	}
	_, err := emit(0, lineEnd)
	return err
}

// Pi can append between the hash and the reverse scan. The same one-retry
// policy as native continuation avoids treating a transient append as loss.
func readNativeWindowSettled(path string, uid int, beforeKey string, limit int, contentKey string) nativeSession {
	return settleNativeWindow(func() nativeSession { return readNativeWindowFor(path, uid, beforeKey, limit, contentKey) })
}

func readNativePageSettled(path string, uid int, beforeKey string, limit, messages int) nativeSession {
	return settleNativeWindow(func() nativeSession { return readNativeWindowBounded(path, uid, beforeKey, limit, messages, "") })
}

func settleNativeWindow(read func() nativeSession) nativeSession {
	s := read()
	if s.id == "" || s.state == "corrupt" {
		return read()
	}
	return s
}

func boolInt(b bool) int {
	if b {
		return 1
	}
	return 0
}
