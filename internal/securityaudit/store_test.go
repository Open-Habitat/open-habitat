package securityaudit

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"sync"
	"testing"
	"time"
)

func TestAuditRotationIsBoundedAndIndependent(t *testing.T) {
	s := Store{Dir: t.TempDir(), limit: 256}
	day := time.Date(2026, 1, 1, 1, 0, 0, 0, time.FixedZone("test", 2*3600))
	if empty, err := s.Read(); err != nil || len(empty.Events) != 0 || len(empty.PublicReads) != 0 {
		t.Fatalf("fresh audit store: %+v %v", empty, err)
	}
	delta, _ := json.Marshal(readDelta{"2025-12-31", "link"})
	retained := int(s.limit) / (len(delta) + 1)
	event := Event{Time: day.UTC(), Event: "sign_in", Outcome: "accepted", Subject: "42", Provider: "github"}
	if err := s.Append(event); err != nil {
		t.Fatal(err)
	}
	for range 2*retained + 1 {
		if err := s.Append(Event{Time: day.UTC(), Event: "sign_in", Outcome: "rejected"}); err != nil {
			t.Fatal(err)
		}
		if err := s.PublicRead(day, "link"); err != nil {
			t.Fatal(err)
		}
	}
	got, err := s.Read()
	if err != nil || len(got.Events) < 2 || !reflect.DeepEqual(got.Events[0], event) || !reflect.DeepEqual(got.PublicReads, []ReadCount{{"2025-12-31", "link", uint64(retained + 1)}}) {
		t.Fatalf("rotated: %+v, %v", got, err)
	}
	for i := range 10 {
		event.Subject = fmt.Sprint(i)
		if err := s.Append(event); err != nil {
			t.Fatal(err)
		}
	}
	later, err := s.Read()
	var attributed []Event
	for _, e := range later.Events {
		if e.Attributed() {
			attributed = append(attributed, e)
		}
	}
	if err != nil || !reflect.DeepEqual(later.PublicReads, got.PublicReads) || len(attributed) == 0 || attributed[0].Subject == "42" || attributed[len(attributed)-1].Subject != "9" {
		t.Fatalf("rotated security: %+v, %v", later, err)
	}
	for _, name := range []string{eventsFile, eventsFile + ".1", attemptsFile, attemptsFile + ".1", readsFile, readsFile + ".1", "audit.lock"} {
		st, err := os.Stat(filepath.Join(s.Dir, name))
		if err != nil || st.Mode().Perm() != 0600 || st.Size() > s.limit {
			t.Fatalf("audit file %s: %v %v", name, st, err)
		}
	}
}

func TestConcurrentPublicReadCountsSurviveReopen(t *testing.T) {
	s := Store{Dir: t.TempDir()}
	day := time.Date(2026, 1, 1, 23, 59, 59, 0, time.UTC)
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			for range 10 {
				if err := s.PublicRead(day, "link"); err != nil {
					t.Error(err)
				}
			}
		})
	}
	wg.Wait()
	if err := s.PublicRead(day.Add(time.Second), "link"); err != nil {
		t.Fatal(err)
	}
	if err := s.PublicRead(day, "other"); err != nil {
		t.Fatal(err)
	}
	got, err := (Store{Dir: s.Dir}).Read()
	want := []ReadCount{{"2026-01-01", "link", 80}, {"2026-01-01", "other", 1}, {"2026-01-02", "link", 1}}
	if err != nil || !reflect.DeepEqual(got.PublicReads, want) {
		t.Fatalf("counts: %+v %v", got, err)
	}
}

func TestAuditKeepsValidRecordsAcrossTornTail(t *testing.T) {
	s := Store{Dir: t.TempDir()}
	e := Event{Time: time.Now().UTC(), Event: "sign_in", Outcome: "accepted", Subject: "42"}
	if err := s.Append(e); err != nil {
		t.Fatal(err)
	}
	f, err := os.OpenFile(filepath.Join(s.Dir, eventsFile), os.O_WRONLY|os.O_APPEND, 0600)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.WriteString(`{"time":`); err != nil {
		t.Fatal(err)
	}
	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
	e.Subject = "43"
	if err := s.Append(e); err != nil {
		t.Fatal(err)
	}
	got, err := s.Read()
	if err != nil || got.SkippedRecords != 1 || len(got.Events) != 2 || got.Events[0].Subject != "42" || got.Events[1].Subject != "43" {
		t.Fatalf("damaged audit: %+v %v", got, err)
	}
}

func TestAuditRejectsSymlink(t *testing.T) {
	s := Store{Dir: t.TempDir()}
	target := filepath.Join(t.TempDir(), "private.jsonl")
	if err := os.WriteFile(target, []byte("untouched"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(target, filepath.Join(s.Dir, eventsFile)); err != nil {
		t.Fatal(err)
	}
	if err := s.Append(Event{Time: time.Now(), Event: "sign_in", Subject: "42"}); err == nil {
		t.Fatal("appended through a symlink")
	}
	if _, err := s.Read(); err == nil {
		t.Fatal("read through a symlink")
	}
	if b, err := os.ReadFile(target); err != nil || string(b) != "untouched" {
		t.Fatalf("target changed: %q %v", b, err)
	}
}
