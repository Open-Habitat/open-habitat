//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const readTestID = "2f1a7c3e-0d4b-4e5f-9a6b-7c8d9e0f1a2b"

func readTestHandler(home string, journal *eventJournal, trusted *bool) http.Handler {
	return ReadPositionsHandler(transport.Config{Home: home, Provider: "github", Subject: "42"}, func(*http.Request) bool { return *trusted }, journal)
}

func readTestCall(t *testing.T, handler http.Handler, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	r := httptest.NewRequest(method, "http://unix"+path, strings.NewReader(body))
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	return w
}

func readTestPosition(t *testing.T, w *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	if w.Code != 200 {
		t.Fatalf("status %d: %s", w.Code, w.Body.String())
	}
	var reply struct {
		Applied      bool           `json:"applied"`
		ReadPosition map[string]any `json:"read_position"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err, w.Body.String())
	}
	return reply.ReadPosition
}

// Two windows may report from the same old position; one lands and the other
// learns the stored position without undoing it. Only an explicit reset moves
// reading back, and a report based on the older put_back counter is refused.
func TestReadPositionsMergeForwardAndPutBack(t *testing.T) {
	home := t.TempDir()
	trusted := true
	journal := newEventJournal()
	handler := readTestHandler(home, journal, &trusted)
	path := ReadPositionsPath + "/" + readTestID

	// Reading an empty home creates nothing.
	w := readTestCall(t, handler, "GET", ReadPositionsPath, "")
	if w.Code != 200 {
		t.Fatalf("empty list: %d %s", w.Code, w.Body.String())
	}
	var list map[string]any
	if json.Unmarshal(w.Body.Bytes(), &list) != nil || list["schema_version"] != float64(1) {
		t.Fatal(w.Body.String())
	}
	if positions, ok := list["positions"].([]any); !ok || len(positions) != 0 {
		t.Fatalf("fresh list: %s", w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(home, ".config")); !os.IsNotExist(err) {
		t.Fatal("reading created state")
	}

	// A stale write against nothing returns rev 0 as nothing chosen and is
	// still a valid contract result.
	w = readTestCall(t, handler, "PUT", path, `{"base_rev":1,"base_put_back":0,"checkpoint":"entry_0001"}`)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"applied":false`) {
		t.Fatalf("stale empty: %d %s", w.Code, w.Body.String())
	}
	if pos := readTestPosition(t, w); pos["rev"] != float64(0) || pos["put_back"] != float64(0) || pos["checkpoint"] != nil {
		t.Fatalf("stale empty position: %v", pos)
	}
	matchesSchema(t, "read-position.schema.json", w.Body.String())

	w = readTestCall(t, handler, "PUT", path, `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0001","seen":[["row_a","row_a_end"]],"reply_seen":"entry_0001"}`)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"applied":true`) {
		t.Fatalf("first write: %d %s", w.Code, w.Body.String())
	}
	matchesSchema(t, "read-position.schema.json", w.Body.String())
	pos := readTestPosition(t, w)
	if pos["rev"] != float64(1) || pos["put_back"] != float64(0) || pos["checkpoint"] != "entry_0001" || pos["reply_seen"] != "entry_0001" {
		t.Fatalf("first position: %v", pos)
	}
	generation, _ := pos["generation"].(string)
	if generation == "" {
		t.Fatalf("first position has no generation: %v", pos)
	}
	// The change is published through the existing stream with a valid frame.
	journal.mu.Lock()
	frames := append([][]byte(nil), journal.frames...)
	journal.mu.Unlock()
	if len(frames) != 1 {
		t.Fatalf("events: %d", len(frames))
	}
	if !strings.Contains(string(frames[0]), `"kind":"read.changed"`) || !strings.Contains(string(frames[0]), `"agent_id":"pi:`+readTestID+`"`) {
		t.Fatal(string(frames[0]))
	}
	validateAgainstSchema(t, "event.schema.json", "", frames[0])
	st, err := os.Stat(filepath.Join(home, ".config/open-habitat/read-positions.json"))
	if err != nil || st.Mode().Perm() != 0600 {
		t.Fatalf("file: %v %v", st, err)
	}

	// Another window still on rev 0 reports a forward read; it does not undo rev 1.
	w = readTestCall(t, handler, "PUT", path, fmt.Sprintf(`{"base_rev":0,"base_put_back":0,"base_generation":%q,"checkpoint":"entry_0002"}`, generation))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"applied":false`) {
		t.Fatalf("stale forward: %d %s", w.Code, w.Body.String())
	}
	pos = readTestPosition(t, w)
	if pos["rev"] != float64(1) || pos["checkpoint"] != "entry_0001" || pos["seen"] == nil {
		t.Fatalf("stored position changed by stale write: %v", pos)
	}
	// It merges and retries against rev 1; that lands as rev 2.
	w = readTestCall(t, handler, "PUT", path, fmt.Sprintf(`{"base_rev":1,"base_put_back":0,"base_generation":%q,"checkpoint":"entry_0002","seen":[["row_a","row_a_end"]],"reply_seen":"entry_0002"}`, generation))
	pos = readTestPosition(t, w)
	if pos["rev"] != float64(2) || pos["checkpoint"] != "entry_0002" {
		t.Fatalf("merged retry: %v", pos)
	}
	// Same position again is idempotent: no rev bump and no event.
	journal.mu.Lock()
	beforeSeq := journal.seq
	journal.mu.Unlock()
	w = readTestCall(t, handler, "PUT", path, fmt.Sprintf(`{"base_rev":2,"base_put_back":0,"base_generation":%q,"checkpoint":"entry_0002","seen":[["row_a","row_a_end"]],"reply_seen":"entry_0002"}`, generation))
	pos = readTestPosition(t, w)
	journal.mu.Lock()
	afterSeq := journal.seq
	journal.mu.Unlock()
	if pos["rev"] != float64(2) || afterSeq != beforeSeq {
		t.Fatalf("idempotent write: rev=%v seq %d->%d", pos["rev"], beforeSeq, afterSeq)
	}

	// Palauta lukemattomaksi moves back and increments put_back.
	w = readTestCall(t, handler, "PUT", path, fmt.Sprintf(`{"base_rev":2,"base_put_back":0,"base_generation":%q,"reset":true,"checkpoint":"entry_0001"}`, generation))
	pos = readTestPosition(t, w)
	if pos["rev"] != float64(3) || pos["put_back"] != float64(1) || pos["checkpoint"] != "entry_0001" || pos["reply_seen"] != nil {
		t.Fatalf("reset: %v", pos)
	}
	// A window that was open before the reset cannot restore what it put back.
	journal.mu.Lock()
	beforeSeq = journal.seq
	journal.mu.Unlock()
	w = readTestCall(t, handler, "PUT", path, fmt.Sprintf(`{"base_rev":3,"base_put_back":0,"base_generation":%q,"checkpoint":"entry_0003"}`, generation))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"applied":false`) {
		t.Fatalf("late forward after reset: %d %s", w.Code, w.Body.String())
	}
	pos = readTestPosition(t, w)
	journal.mu.Lock()
	afterSeq = journal.seq
	journal.mu.Unlock()
	if pos["rev"] != float64(3) || pos["put_back"] != float64(1) || pos["checkpoint"] != "entry_0001" || afterSeq != beforeSeq {
		t.Fatalf("late report undid reset: %v seq %d->%d", pos, beforeSeq, afterSeq)
	}
	// A window that has seen put_back 1 reports forward and lands.
	w = readTestCall(t, handler, "PUT", path, fmt.Sprintf(`{"base_rev":3,"base_put_back":1,"base_generation":%q,"checkpoint":"entry_0002"}`, generation))
	pos = readTestPosition(t, w)
	if pos["rev"] != float64(4) || pos["put_back"] != float64(1) || pos["checkpoint"] != "entry_0002" {
		t.Fatalf("forward after reset generation: %v", pos)
	}
}

// A record evicted and recreated gets a new generation, so an old window
// whose counters happen to match cannot merge its reading over the new record.
func TestReadPositionsRecreatedRecordHasNewGeneration(t *testing.T) {
	home := t.TempDir()
	now := time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)
	first, applied, _, err := applyReadPosition(home, readTestID, readPositionWrite{BaseRev: 0, BasePutBack: 0, Checkpoint: "entry_0001"}, now)
	if err != nil || !applied || first.Generation == "" {
		t.Fatalf("first: %v %v %v", first, applied, err)
	}
	value, err := readReadPositions(home)
	if err != nil {
		t.Fatal(err)
	}
	delete(value.Positions, "pi:"+readTestID)
	if err := saveReadPositions(home, value); err != nil {
		t.Fatal(err)
	}
	recreated, applied, _, err := applyReadPosition(home, readTestID, readPositionWrite{BaseRev: 0, BasePutBack: 0, Checkpoint: "entry_0002"}, now.Add(time.Second))
	if err != nil || !applied || recreated.Generation == "" || recreated.Generation == first.Generation {
		t.Fatalf("recreated: %v %v %v (old %q)", recreated, applied, err, first.Generation)
	}
	if recreated.Rev != 1 || recreated.PutBack != 0 {
		t.Fatalf("recreated counters: %v", recreated)
	}
	// Same counters as the recreated record, but the old generation is refused.
	pos, applied, _, err := applyReadPosition(home, readTestID, readPositionWrite{BaseRev: recreated.Rev, BasePutBack: recreated.PutBack, BaseGeneration: first.Generation, Checkpoint: "entry_0003"}, now.Add(2*time.Second))
	if err != nil || applied || pos.Generation != recreated.Generation || pos.Checkpoint != "entry_0002" {
		t.Fatalf("old generation write: %v %v %v", pos, applied, err)
	}
	// A put-back on the recreated record holds against the old window too.
	reset, applied, _, err := applyReadPosition(home, readTestID, readPositionWrite{BaseRev: recreated.Rev, BasePutBack: recreated.PutBack, BaseGeneration: recreated.Generation, Reset: true, Checkpoint: "entry_0001"}, now.Add(3*time.Second))
	if err != nil || !applied || reset.PutBack != 1 || reset.Generation != recreated.Generation {
		t.Fatalf("reset recreated: %v %v %v", reset, applied, err)
	}
	pos, applied, _, err = applyReadPosition(home, readTestID, readPositionWrite{BaseRev: 1, BasePutBack: 0, BaseGeneration: first.Generation, Checkpoint: "entry_0004"}, now.Add(4*time.Second))
	if err != nil || applied || pos.Checkpoint != "entry_0001" || pos.PutBack != 1 {
		t.Fatalf("late old window after reset: %v %v %v", pos, applied, err)
	}
	// The current generation can still write forward after the reset.
	pos, applied, _, err = applyReadPosition(home, readTestID, readPositionWrite{BaseRev: reset.Rev, BasePutBack: reset.PutBack, BaseGeneration: reset.Generation, Checkpoint: "entry_0002"}, now.Add(5*time.Second))
	if err != nil || !applied || pos.Rev != reset.Rev+1 || pos.PutBack != 1 || pos.Checkpoint != "entry_0002" {
		t.Fatalf("current generation forward: %v %v %v", pos, applied, err)
	}
}

// A list holds every stored conversation with its exact position; another
// person's home is entirely separate, so a participant in a shared
// conversation never writes into its owner's daemon.
func TestReadPositionsListAndSeparatePeople(t *testing.T) {
	ownerHome, participantHome := t.TempDir(), t.TempDir()
	trusted := true
	owner := readTestHandler(ownerHome, nil, &trusted)
	participant := readTestHandler(participantHome, nil, &trusted)
	otherID := "87654321-4321-4321-8321-cba987654323"
	if w := readTestCall(t, owner, "PUT", ReadPositionsPath+"/"+readTestID, `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0001"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := readTestCall(t, owner, "PUT", ReadPositionsPath+"/"+otherID, `{"base_rev":0,"base_put_back":0,"reply_seen":"reply_1"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	// The participant reads the same conversation id, with a different position.
	if w := readTestCall(t, participant, "PUT", ReadPositionsPath+"/"+readTestID, `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0009"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	w := readTestCall(t, owner, "GET", ReadPositionsPath, "")
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	matchesSchema(t, "read-position.schema.json", w.Body.String())
	var list struct {
		Positions []struct {
			ConversationID string `json:"conversation_id"`
			ReadPosition   struct {
				Checkpoint string `json:"checkpoint"`
				ReplySeen  string `json:"reply_seen"`
			} `json:"read_position"`
		} `json:"positions"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &list); err != nil {
		t.Fatal(err)
	}
	if len(list.Positions) != 2 || list.Positions[0].ConversationID != readTestID || list.Positions[0].ReadPosition.Checkpoint != "entry_0001" || list.Positions[1].ConversationID != otherID || list.Positions[1].ReadPosition.ReplySeen != "reply_1" {
		t.Fatalf("owner list: %s", w.Body.String())
	}
	w = readTestCall(t, participant, "GET", ReadPositionsPath, "")
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if !strings.Contains(w.Body.String(), `"checkpoint":"entry_0009"`) || strings.Contains(w.Body.String(), `"entry_0001"`) {
		t.Fatalf("participant list: %s", w.Body.String())
	}
}

// Missing files and older schema versions read as nothing chosen; an unsafe
// or malformed file is unavailable and never overwritten by a write.
func TestReadPositionsOldAndUnsafeFiles(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, ".config/open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "read-positions.json")
	trusted := true
	handler := readTestHandler(home, nil, &trusted)
	// An older file (missing schema_version) has nothing current to say.
	if err := os.WriteFile(file, []byte(`{"positions":{"pi:`+readTestID+`":{"checkpoint":"old","rev":1,"put_back":0,"at":"2026-12-26T00:00:00Z"}}}`), 0600); err != nil {
		t.Fatal(err)
	}
	w := readTestCall(t, handler, "GET", ReadPositionsPath, "")
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"positions":[]`) {
		t.Fatalf("older file: %d %s", w.Code, w.Body.String())
	}
	// The next write replaces it with the current schema.
	w = readTestCall(t, handler, "PUT", ReadPositionsPath+"/"+readTestID, `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0001"}`)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"applied":true`) {
		t.Fatalf("write after older file: %d %s", w.Code, w.Body.String())
	}

	// Malformed JSON is unavailable, and a write refuses to replace it.
	if err := os.WriteFile(file, []byte(`{"schema_version":1,"positions":`), 0600); err != nil {
		t.Fatal(err)
	}
	if w := readTestCall(t, handler, "GET", ReadPositionsPath, ""); w.Code != 503 {
		t.Fatalf("malformed read: %d", w.Code)
	}
	if w := readTestCall(t, handler, "PUT", ReadPositionsPath+"/"+readTestID, `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0002"}`); w.Code != 503 {
		t.Fatalf("write over malformed: %d", w.Code)
	}
	if raw, _ := os.ReadFile(file); string(raw) != `{"schema_version":1,"positions":` {
		t.Fatal("malformed file changed")
	}

	// Group-writable and symlinks are unsafe.
	if err := os.WriteFile(file, []byte(`{"schema_version":1,"positions":{}}`), 0660); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(file, 0660); err != nil {
		t.Fatal(err)
	}
	if w := readTestCall(t, handler, "GET", ReadPositionsPath, ""); w.Code != 503 {
		t.Fatalf("writable file: %d", w.Code)
	}
	outside := t.TempDir()
	if err := os.Remove(file); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(outside, "target")
	if err := os.WriteFile(target, []byte(`{"schema_version":1,"positions":{}}`), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(target, file); err != nil {
		t.Fatal(err)
	}
	if w := readTestCall(t, handler, "GET", ReadPositionsPath, ""); w.Code != 503 {
		t.Fatalf("symlink file: %d", w.Code)
	}
	if w := readTestCall(t, handler, "PUT", ReadPositionsPath+"/"+readTestID, `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0002"}`); w.Code != 503 {
		t.Fatalf("write over symlink: %d", w.Code)
	}
	if raw, _ := os.ReadFile(target); !strings.Contains(string(raw), `"positions":{}`) {
		t.Fatal("write followed symlink")
	}
}

// A schema-1 file from a build before records carried a generation stays
// readable as the stable "legacy" lifetime, and the next write keeps it
// without a migration step.
func TestReadPositionsPreGenerationRecordsReadAsLegacy(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, ".config/open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "read-positions.json")
	preGeneration := `{"schema_version":1,"positions":{"pi:` + readTestID + `":{"checkpoint":"entry_0003","seen":[["row_a","row_a_end"]],"reply_seen":"entry_0003","rev":4,"put_back":1,"at":"2026-12-26T00:00:00Z"}}}`
	if err := os.WriteFile(file, []byte(preGeneration), 0600); err != nil {
		t.Fatal(err)
	}
	trusted := true
	handler := readTestHandler(home, nil, &trusted)
	w := readTestCall(t, handler, "GET", ReadPositionsPath, "")
	if w.Code != 200 {
		t.Fatalf("pre-generation list: %d %s", w.Code, w.Body.String())
	}
	var list struct {
		Positions []struct {
			ReadPosition map[string]any `json:"read_position"`
		} `json:"positions"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &list); err != nil || len(list.Positions) != 1 {
		t.Fatalf("pre-generation list: %s", w.Body.String())
	}
	pos := list.Positions[0].ReadPosition
	if pos["generation"] != "legacy" || pos["rev"] != float64(4) || pos["put_back"] != float64(1) || pos["checkpoint"] != "entry_0003" || pos["reply_seen"] != "entry_0003" {
		t.Fatalf("pre-generation position: %v", pos)
	}
	// The next write uses the legacy generation it read and preserves the
	// checkpoint history; the file is not rewritten just by reading it.
	w = readTestCall(t, handler, "PUT", ReadPositionsPath+"/"+readTestID, `{"base_rev":4,"base_put_back":1,"base_generation":"legacy","checkpoint":"entry_0004"}`)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"applied":true`) {
		t.Fatalf("write over pre-generation: %d %s", w.Code, w.Body.String())
	}
	pos = readTestPosition(t, w)
	if pos["generation"] != "legacy" || pos["rev"] != float64(5) || pos["put_back"] != float64(1) || pos["checkpoint"] != "entry_0004" {
		t.Fatalf("after pre-generation write: %v", pos)
	}
	// A nonempty but malformed generation is still malformed.
	if err := os.WriteFile(file, []byte(`{"schema_version":1,"positions":{"pi:`+readTestID+`":{"generation":"../x","checkpoint":"entry_0003","rev":1,"put_back":0,"at":"2026-12-26T00:00:00Z"}}}`), 0600); err != nil {
		t.Fatal(err)
	}
	if w := readTestCall(t, handler, "GET", ReadPositionsPath, ""); w.Code != 503 {
		t.Fatalf("malformed generation: %d %s", w.Code, w.Body.String())
	}
}

// Both bounds hold: the oldest written conversation gives way under count or
// byte pressure, and the just-written one stays readable.
func TestReadPositionsStayWithinBounds(t *testing.T) {
	home := t.TempDir()
	base := time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)
	key := func(i int) string { return fmt.Sprintf("pi:%08d-1234-4123-8123-123456789abc", i) }
	seeded := readPositionsFile{SchemaVersion: 1, Positions: map[string]readPosition{}}
	for i := 0; i < maxReadPositions; i++ {
		seeded.Positions[key(i)] = readPosition{
			Generation: fmt.Sprintf("generation_%08d", i),
			Checkpoint: "entry_0001",
			Rev:        1,
			At:         base.Add(time.Duration(i) * time.Second).Format(time.RFC3339Nano),
		}
	}
	if err := saveReadPositions(home, seeded); err != nil {
		t.Fatal(err)
	}
	id := strings.TrimPrefix(key(maxReadPositions), "pi:")
	if _, applied, _, err := applyReadPosition(home, id, readPositionWrite{BaseRev: 0, BasePutBack: 0, Checkpoint: "entry_0001"}, base.Add(time.Duration(maxReadPositions)*time.Second)); err != nil || !applied {
		t.Fatalf("write at count bound: %v %v", applied, err)
	}
	value, err := readReadPositions(home)
	if err != nil {
		t.Fatal(err)
	}
	if len(value.Positions) != maxReadPositions {
		t.Fatalf("count bound: %d", len(value.Positions))
	}
	if _, oldest := value.Positions[key(0)]; oldest {
		t.Fatal("oldest conversation kept")
	}
	if _, newest := value.Positions[key(maxReadPositions)]; !newest {
		t.Fatal("newest conversation dropped")
	}

	// Byte pressure with long entry keys still keeps the file readable.
	long := strings.Repeat("a", 128)
	home2 := t.TempDir()
	large := 0
	for i := 0; i < 40; i++ {
		id := strings.TrimPrefix(key(i), "pi:")
		seen := make([][2]string, maxReadPositionSeen)
		for j := range seen {
			seen[j] = [2]string{fmt.Sprintf("%s_%03d_a", long[:110], j), fmt.Sprintf("%s_%03d_b", long[:110], j)}
		}
		if _, applied, _, err := applyReadPosition(home2, id, readPositionWrite{BaseRev: 0, BasePutBack: 0, Checkpoint: long, Seen: seen}, base.Add(time.Duration(i)*time.Second)); err != nil || !applied {
			t.Fatalf("large write %d: %v %v", i, applied, err)
		}
		large = i + 1
		value, err = readReadPositions(home2)
		if err != nil {
			t.Fatal(err)
		}
		if len(value.Positions) < large {
			break
		}
	}
	value, err = readReadPositions(home2)
	if err != nil {
		t.Fatal(err)
	}
	if _, newest := value.Positions[key(large-1)]; !newest {
		t.Fatal("newest large record dropped")
	}
	if len(value.Positions) >= large {
		t.Fatalf("byte bound did not evict: %d records", len(value.Positions))
	}
	if st, err := os.Stat(filepath.Join(home2, ".config/open-habitat/read-positions.json")); err != nil || st.Size() > maxReadPositionsSize {
		t.Fatalf("file size: %v %v", st, err)
	}
}

// Concurrent reports from the same base position serialize: one lands, the
// other sees the new position to merge against and cannot corrupt the file.
func TestReadPositionsConcurrentReportsOneLands(t *testing.T) {
	home := t.TempDir()
	base := time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)
	for round := 0; round < 20; round++ {
		if round > 0 {
			home = t.TempDir()
		}
		var wg sync.WaitGroup
		applied := make(chan bool, 2)
		for i := 0; i < 2; i++ {
			wg.Add(1)
			go func(i int) {
				defer wg.Done()
				_, ok, _, err := applyReadPosition(home, readTestID, readPositionWrite{BaseRev: 0, BasePutBack: 0, Checkpoint: fmt.Sprintf("entry_%04d", i)}, base)
				if err != nil {
					t.Errorf("apply: %v", err)
					return
				}
				applied <- ok
			}(i)
		}
		wg.Wait()
		close(applied)
		landed := 0
		for ok := range applied {
			if ok {
				landed++
			}
		}
		if landed != 1 {
			t.Fatalf("round %d: %d writes landed", round, landed)
		}
		if _, err := readReadPositions(home); err != nil {
			t.Fatalf("round %d: %v", round, err)
		}
	}
}

func TestReadPositionHTTPBoundary(t *testing.T) {
	home := t.TempDir()
	trusted := true
	handler := readTestHandler(home, nil, &trusted)
	path := ReadPositionsPath + "/" + readTestID
	valid := `{"base_rev":0,"base_put_back":0,"checkpoint":"entry_0001"}`
	for _, tc := range []struct {
		method, path, body string
		status             int
	}{
		{"POST", ReadPositionsPath, "", 400},
		{"GET", ReadPositionsPath + "?x=1", "", 400},
		{"GET", ReadPositionsPath + "/" + readTestID, "", 400},
		{"PUT", ReadPositionsPath, valid, 400},
		{"PUT", ReadPositionsPath + "/not-a-uuid", valid, 400},
		{"PUT", path + "/extra", valid, 400},
		{"PUT", path, `{"base_rev":0}`, 400},
		{"PUT", path, `{"base_put_back":0}`, 400},
		{"PUT", path, `{"base_rev":-1,"base_put_back":0}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":-1}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"reset":false}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"reset":null}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"checkpoint":null}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"checkpoint":""}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"checkpoint":"../x"}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"checkpoint":"a b"}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"reply_seen":null}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"seen":[["only_one"]]}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"seen":[["a","b","c"]]}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"seen":[["a","b"]]}`, 200},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"seen":null}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"base_generation":""}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"base_generation":null}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"base_generation":"../x"}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"base_generation":"gen_a"}`, 200},
		{"PUT", path, `{"base_rev":0,"base_put_back":0,"other":1}`, 400},
		{"PUT", path, `{"base_rev":0,"base_put_back":0} {}`, 400},
		{"PUT", path, `[]`, 400},
	} {
		w := readTestCall(t, handler, tc.method, tc.path, tc.body)
		if w.Code != tc.status {
			t.Errorf("%s %s %.80s: %d want %d", tc.method, tc.path, tc.body, w.Code, tc.status)
		}
	}
	// Body over the write cap is refused before decoding.
	tooBig := `{"base_rev":0,"base_put_back":0,"checkpoint":"` + strings.Repeat("a", maxReadPositionWrite) + `"}`
	if w := readTestCall(t, handler, "PUT", path, tooBig); w.Code != 400 {
		t.Fatalf("oversize body: %d", w.Code)
	}
	// Too many seen rows is refused (compact oldest gaps into checkpoint).
	rows := make([]string, maxReadPositionSeen+1)
	for i := range rows {
		rows[i] = `["row","row_end"]`
	}
	if w := readTestCall(t, handler, "PUT", path, `{"base_rev":0,"base_put_back":0,"seen":[`+strings.Join(rows, ",")+`]}`); w.Code != 400 {
		t.Fatalf("too many seen rows: %d", w.Code)
	}
	// Wrong content type and wrong method.
	r := httptest.NewRequest("PUT", "http://unix"+path, strings.NewReader(valid))
	r.Header.Set("Content-Type", "text/plain")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	if w.Code != 400 {
		t.Fatalf("wrong content type: %d", w.Code)
	}
	trusted = false
	if w := readTestCall(t, handler, "GET", ReadPositionsPath, ""); w.Code != 403 {
		t.Fatalf("untrusted peer: %d", w.Code)
	}
}
