//go:build linux

package daemon

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

// ReadPositionsPath is the person's own record of what they have read in each
// conversation (ADR 0054). It lives in ~/.config/open-habitat/read-positions.json
// beside preferences and turn marks, never in Pi's session file, because a
// window's read position is Habitat's fact and belongs to the person across
// every device. The browser decides what counts as read; this daemon only
// stores the complete position the browser reports and guards it with rev and
// put_back so two windows merge forward and a late report cannot undo Palauta
// lukemattomaksi.
const ReadPositionsPath = "/api/v1/account/read-positions"

const (
	readPositionsFilename = "read-positions.json"
	maxReadPositions      = 2000
	maxReadPositionsSize  = 1 << 20
	maxReadPositionSeen   = 200
	maxReadPositionWrite  = 64 << 10
)

var readPositionEntryKey = regexp.MustCompile(`^[A-Za-z0-9_-]{1,128}$`)

// readPositionsLock serializes the read-change-replace of the file in the
// person's daemon, so two devices reporting at once both land or one learns
// the other's newer position.
var readPositionsLock sync.Mutex

type readPosition struct {
	Generation string      `json:"generation"`
	Checkpoint string      `json:"checkpoint,omitempty"`
	Seen       [][2]string `json:"seen,omitempty"`
	ReplySeen  string      `json:"reply_seen,omitempty"`
	Rev        int         `json:"rev"`
	PutBack    int         `json:"put_back"`
	// At is this daemon's time of the last write, used only to choose which
	// conversation gives way under the file's bounds.
	At string `json:"at"`
}

type readPositionsFile struct {
	SchemaVersion int                     `json:"schema_version"`
	Positions     map[string]readPosition `json:"positions"`
}

// readPositionWrite is one complete position for a conversation, guarded by
// the counters it was based on. Omitted optional fields mean not chosen.
type readPositionWrite struct {
	BaseRev        int
	BasePutBack    int
	BaseGeneration string
	Reset          bool
	Checkpoint     string
	Seen           [][2]string
	ReplySeen      string
}

func validReadPositionEntry(key string) bool { return readPositionEntryKey.MatchString(key) }

func (p readPosition) valid() bool {
	if p.Rev < 1 || p.PutBack < 0 || !validReadPositionEntry(p.Generation) {
		return false
	}
	if _, err := time.Parse(time.RFC3339Nano, p.At); err != nil {
		return false
	}
	if p.Checkpoint != "" && !validReadPositionEntry(p.Checkpoint) || p.ReplySeen != "" && !validReadPositionEntry(p.ReplySeen) {
		return false
	}
	if len(p.Seen) > maxReadPositionSeen {
		return false
	}
	for _, row := range p.Seen {
		if !validReadPositionEntry(row[0]) || !validReadPositionEntry(row[1]) {
			return false
		}
	}
	return true
}

// readReadPositions returns the person's positions. A missing file, or a file
// from an older schema that does not name the current one, reads as nothing
// chosen. An unsafe or unreadable file is an error, never silently empty, so
// a write does not replace what it could not read.
func readReadPositions(home string) (readPositionsFile, error) {
	result := readPositionsFile{SchemaVersion: 1, Positions: map[string]readPosition{}}
	dir, err := preferencesDir(home, false)
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	defer dir.Close()
	fd, err := unix.Openat(int(dir.Fd()), readPositionsFilename, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	f := os.NewFile(uintptr(fd), "read-positions")
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return result, err
	}
	if !st.Mode().IsRegular() || st.Size() > maxReadPositionsSize || st.Mode().Perm()&0022 != 0 || st.Sys().(*syscall.Stat_t).Uid != uint32(os.Geteuid()) {
		return result, errors.New("unsafe read positions file")
	}
	data, err := io.ReadAll(io.LimitReader(f, maxReadPositionsSize+1))
	if err != nil || len(data) > maxReadPositionsSize {
		return result, errors.New("invalid read positions")
	}
	trimmed := bytes.TrimSpace(data)
	if len(trimmed) == 0 || trimmed[0] != '{' {
		return result, errors.New("invalid read positions")
	}
	var header struct {
		SchemaVersion int `json:"schema_version"`
	}
	if json.Unmarshal(trimmed, &header) != nil {
		return result, errors.New("invalid read positions")
	}
	// A missing or older schema has nothing current to say: it reads as
	// nothing chosen, never as corrupt positions.
	if header.SchemaVersion < 1 {
		return result, nil
	}
	if header.SchemaVersion != 1 {
		return result, errors.New("invalid read positions")
	}
	var value readPositionsFile
	dec := json.NewDecoder(bytes.NewReader(trimmed))
	dec.DisallowUnknownFields()
	if err = dec.Decode(&value); err != nil || dec.Decode(new(any)) != io.EOF || value.SchemaVersion != 1 || len(value.Positions) > maxReadPositions {
		return result, errors.New("invalid read positions")
	}
	if value.Positions == nil {
		value.Positions = map[string]readPosition{}
	}
	for key, position := range value.Positions {
		// Builds before the record carried a generation wrote the same schema
		// without the field. Keep those valid records readable as a stable
		// "legacy" lifetime instead of making the whole file unavailable.
		if position.Generation == "" {
			position.Generation = "legacy"
			value.Positions[key] = position
		}
		if !validTurnMarkKey(key) || !position.valid() {
			return result, errors.New("invalid read positions")
		}
	}
	return value, nil
}

func encodeReadPositions(value readPositionsFile) []byte {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(value)
	return b.Bytes()
}

func saveReadPositions(home string, value readPositionsFile) error {
	encoded := encodeReadPositions(value)
	if len(encoded) > maxReadPositionsSize {
		return errors.New("read positions exceed readable bound")
	}
	dir, err := preferencesDir(home, true)
	if err != nil {
		return err
	}
	defer dir.Close()
	var random [16]byte
	if _, err = rand.Read(random[:]); err != nil {
		return err
	}
	name := ".read-positions-" + hex.EncodeToString(random[:])
	fd, err := unix.Openat(int(dir.Fd()), name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return err
	}
	defer unix.Unlinkat(int(dir.Fd()), name, 0)
	f := os.NewFile(uintptr(fd), "read-positions")
	defer f.Close()
	if _, err = f.Write(encoded); err != nil {
		return err
	}
	if err = f.Sync(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	if err = unix.Renameat(int(dir.Fd()), name, int(dir.Fd()), readPositionsFilename); err != nil {
		return err
	}
	return dir.Sync()
}

// decodeReadPositionWrite reads one bounded write object, rejecting unknown
// fields, nulls, wrong types and out-of-range counters or entry keys.
func decodeReadPositionWrite(r *http.Request) (readPositionWrite, bool) {
	var write readPositionWrite
	var raw map[string]json.RawMessage
	dec := json.NewDecoder(io.LimitReader(r.Body, maxReadPositionWrite+1))
	if dec.Decode(&raw) != nil || dec.Decode(new(any)) != io.EOF || raw == nil {
		return write, false
	}
	decode := func(value json.RawMessage, target any) bool {
		if len(bytes.TrimSpace(value)) == 0 || string(bytes.TrimSpace(value)) == "null" {
			return false
		}
		d := json.NewDecoder(bytes.NewReader(value))
		return d.Decode(target) == nil && d.Decode(new(any)) == io.EOF
	}
	for key, value := range raw {
		switch key {
		case "base_rev":
			if !decode(value, &write.BaseRev) || write.BaseRev < 0 {
				return write, false
			}
		case "base_put_back":
			if !decode(value, &write.BasePutBack) || write.BasePutBack < 0 {
				return write, false
			}
		case "base_generation":
			var generation string
			if !decode(value, &generation) || !validReadPositionEntry(generation) {
				return write, false
			}
			write.BaseGeneration = generation
		case "reset":
			var reset bool
			if !decode(value, &reset) || !reset {
				return write, false
			}
			write.Reset = true
		case "checkpoint":
			var checkpoint string
			if !decode(value, &checkpoint) || !validReadPositionEntry(checkpoint) {
				return write, false
			}
			write.Checkpoint = checkpoint
		case "reply_seen":
			var reply string
			if !decode(value, &reply) || !validReadPositionEntry(reply) {
				return write, false
			}
			write.ReplySeen = reply
		case "seen":
			var rows [][]string
			if !decode(value, &rows) || len(rows) > maxReadPositionSeen {
				return write, false
			}
			write.Seen = make([][2]string, 0, len(rows))
			for _, pair := range rows {
				if len(pair) != 2 || !validReadPositionEntry(pair[0]) || !validReadPositionEntry(pair[1]) {
					return write, false
				}
				write.Seen = append(write.Seen, [2]string{pair[0], pair[1]})
			}
		default:
			return write, false
		}
	}
	if _, ok := raw["base_rev"]; !ok {
		return write, false
	}
	if _, ok := raw["base_put_back"]; !ok {
		return write, false
	}
	return write, true
}

func readPositionTime(p readPosition) time.Time {
	at, _ := time.Parse(time.RFC3339Nano, p.At)
	return at
}

// applyReadPosition stores one complete position when its counters match the
// file, evicting least recently written conversations to stay within both
// bounds. applied is true when the stored state is now the requested one
// (including the idempotent same-state case); changed says the file changed
// and an event is owed.
func applyReadPosition(home, conversationID string, write readPositionWrite, now time.Time) (position readPosition, applied, changed bool, err error) {
	readPositionsLock.Lock()
	defer readPositionsLock.Unlock()
	value, err := readReadPositions(home)
	if err != nil {
		return readPosition{}, false, false, err
	}
	key := "pi:" + conversationID
	current, exists := value.Positions[key]
	if !exists {
		current = readPosition{Rev: 0, PutBack: 0}
	}
	if write.BaseRev != current.Rev || write.BasePutBack != current.PutBack || write.BaseGeneration != current.Generation {
		return current, false, false, nil
	}
	next := readPosition{
		Checkpoint: write.Checkpoint,
		Seen:       write.Seen,
		ReplySeen:  write.ReplySeen,
		Rev:        current.Rev + 1,
		PutBack:    current.PutBack,
		At:         now.UTC().Format(time.RFC3339Nano),
	}
	if write.Reset {
		next.PutBack++
	}
	same := exists && next.Checkpoint == current.Checkpoint && next.ReplySeen == current.ReplySeen && sameSeenRows(next.Seen, current.Seen) && !write.Reset
	if same {
		return current, true, false, nil
	}
	if !exists && next.Checkpoint == "" && next.ReplySeen == "" && len(next.Seen) == 0 {
		// Nothing chosen on an absent record stores nothing.
		return current, true, false, nil
	}
	if exists {
		next.Generation = current.Generation
	} else {
		var random [16]byte
		if _, err = rand.Read(random[:]); err != nil {
			return readPosition{}, false, false, err
		}
		next.Generation = hex.EncodeToString(random[:])
	}
	value.Positions[key] = next
	// Keep within both bounds the reader checks. The just-written
	// conversation stays; the least recently written other one gives way.
	others := make([]string, 0, len(value.Positions))
	for k := range value.Positions {
		if k != key {
			others = append(others, k)
		}
	}
	sort.Slice(others, func(i, j int) bool {
		return readPositionTime(value.Positions[others[i]]).Before(readPositionTime(value.Positions[others[j]]))
	})
	for len(others) > 0 && (len(value.Positions) > maxReadPositions || len(encodeReadPositions(value)) > maxReadPositionsSize) {
		delete(value.Positions, others[0])
		others = others[1:]
	}
	if err := saveReadPositions(home, value); err != nil {
		return readPosition{}, false, false, err
	}
	return next, true, true, nil
}

func sameSeenRows(a, b [][2]string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func wireReadPosition(p readPosition) map[string]any {
	out := map[string]any{"rev": p.Rev, "put_back": p.PutBack}
	if p.Generation != "" {
		out["generation"] = p.Generation
	}
	if p.Checkpoint != "" {
		out["checkpoint"] = p.Checkpoint
	}
	if len(p.Seen) > 0 {
		seen := make([][2]string, len(p.Seen))
		copy(seen, p.Seen)
		out["seen"] = seen
	}
	if p.ReplySeen != "" {
		out["reply_seen"] = p.ReplySeen
	}
	return out
}

// appendReadChanged publishes the accepted position so other windows learn of
// it through the stream they already have. It returns the event's cursor.
func (j *eventJournal) appendReadChanged(agent string, position map[string]any) string {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.instance == "" {
		return ""
	}
	before := j.seq
	j.appendLocked("read.changed", agent, "", map[string]any{"read_position": position})
	if j.seq == before {
		return ""
	}
	return j.cursor(j.seq)
}

func ReadPositionsHandler(cfg transport.Config, trusted func(*http.Request) bool, journal *eventJournal) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if r.URL.Path != r.URL.EscapedPath() || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if r.URL.Path == ReadPositionsPath {
			if r.Method != http.MethodGet || r.ContentLength > 0 {
				snapshotError(w, 400, "invalid_request")
				return
			}
			value, err := readReadPositions(cfg.Home)
			if err != nil {
				snapshotError(w, 503, "read_positions_unavailable")
				return
			}
			keys := make([]string, 0, len(value.Positions))
			for key := range value.Positions {
				keys = append(keys, key)
			}
			sort.Strings(keys)
			positions := make([]map[string]any, 0, len(keys))
			for _, key := range keys {
				positions = append(positions, map[string]any{
					"conversation_id": strings.TrimPrefix(key, "pi:"),
					"read_position":   wireReadPosition(value.Positions[key]),
				})
			}
			historyJSON(w, map[string]any{"schema_version": 1, "positions": positions})
			return
		}
		conversationID, found := strings.CutPrefix(r.URL.Path, ReadPositionsPath+"/")
		if !found || strings.Contains(conversationID, "/") || !sessionIDPattern.MatchString(conversationID) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if r.Method != http.MethodPut || r.ContentLength < 2 || r.ContentLength > maxReadPositionWrite || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		write, ok := decodeReadPositionWrite(r)
		if !ok {
			snapshotError(w, 400, "invalid_request")
			return
		}
		position, applied, changed, err := applyReadPosition(cfg.Home, conversationID, write, time.Now())
		if err != nil {
			snapshotError(w, 503, "read_positions_unavailable")
			return
		}
		reply := map[string]any{
			"schema_version":  1,
			"conversation_id": conversationID,
			"applied":         applied,
			"read_position":   wireReadPosition(position),
		}
		if changed && journal != nil {
			if cursor := journal.appendReadChanged("pi:"+conversationID, wireReadPosition(position)); cursor != "" {
				reply["event_cursor"] = cursor
			}
		}
		historyJSON(w, reply)
	})
}
