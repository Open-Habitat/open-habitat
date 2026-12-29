//go:build linux

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/testpython"
)

func TestServerResourcesHistoryLabStates(t *testing.T) {
	f := newServerResourcesHistoryFixture()
	now := time.Date(2026, 1, 1, 14, 0, 0, 0, time.UTC)
	for state := range serverResourcesHistoryLabStates {
		w := httptest.NewRecorder()
		f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/server-resources-history?state="+state, nil))
		if w.Code != http.StatusNoContent {
			t.Fatalf("%s: %d", state, w.Code)
		}
		for _, rangeName := range []string{"hour", "day"} {
			reply := f.ServerResourcesHistoryReply(now, rangeName)
			if reply.Status != 0 || reply.Silence || len(reply.Body) == 0 {
				t.Fatalf("%s/%s: %+v", state, rangeName, reply)
			}
			var root struct {
				SchemaVersion     int               `json:"schema_version"`
				Range             string            `json:"range"`
				ResolutionSeconds int               `json:"resolution_seconds"`
				From              string            `json:"from"`
				To                string            `json:"to"`
				Collection        string            `json:"collection"`
				Buckets           []json.RawMessage `json:"buckets"`
				Gaps              []json.RawMessage `json:"gaps"`
				Warnings          []json.RawMessage `json:"warnings"`
			}
			if err := json.Unmarshal(reply.Body, &root); err != nil || root.SchemaVersion != 1 || root.Range != rangeName || root.To != shStamp(now) || root.From != shStamp(now.Add(-map[string]time.Duration{"hour": time.Hour, "day": 24 * time.Hour}[rangeName])) || (root.Collection != "on" && root.Collection != "off") {
				t.Fatalf("%s/%s: %v %s", state, rangeName, err, reply.Body)
			}
			if rangeName == "hour" && root.ResolutionSeconds != 2 || rangeName == "day" && root.ResolutionSeconds != 60 {
				t.Fatalf("%s/%s: resolution %d", state, rangeName, root.ResolutionSeconds)
			}
			python := testpython.Validator(t)
			cmd := exec.Command(python, "-c", `import sys,runpy,json
m=runpy.run_path('../../scripts/validate-contracts.py')
schema=m['schemas']['server-resources-history.schema.json']
m['Draft202012Validator'](schema,registry=m['registry'],format_checker=m['format_checker']).validate(json.load(sys.stdin))`)
			cmd.Stdin = strings.NewReader(string(reply.Body))
			if out, err := cmd.CombinedOutput(); err != nil {
				t.Fatalf("%s/%s schema: %v %s", state, rangeName, err, out)
			}
			switch state {
			case "nothing_measured", "collection_off":
				if len(root.Buckets) != 0 || len(root.Gaps) != 0 || len(root.Warnings) != 0 {
					t.Fatalf("%s/%s not empty: %s", state, rangeName, reply.Body)
				}
				if (state == "collection_off") != (root.Collection == "off") {
					t.Fatalf("%s/%s collection %q", state, rangeName, root.Collection)
				}
			case "slowdown_gap":
				if len(root.Buckets) == 0 || len(root.Gaps) == 0 || len(root.Warnings) == 0 {
					t.Fatalf("%s/%s missing slowdown shape: buckets=%d gaps=%d warnings=%d", state, rangeName, len(root.Buckets), len(root.Gaps), len(root.Warnings))
				}
			case "ordinary_day":
				if len(root.Buckets) == 0 || len(root.Gaps) != 0 || len(root.Warnings) != 0 {
					t.Fatalf("%s/%s ordinary day shape", state, rangeName)
				}
			}
		}
	}
	w := httptest.NewRecorder()
	f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/server-resources-history?state=unknown", nil))
	if w.Code != http.StatusBadRequest {
		t.Fatalf("unknown state: %d", w.Code)
	}
}

// The slowdown fixture's warning must open a reading that can actually light
// it: available memory below the 15% threshold at the warning's own moment.
func TestServerResourcesHistorySlowdownWarningReading(t *testing.T) {
	f := newServerResourcesHistoryFixture()
	w := httptest.NewRecorder()
	f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/server-resources-history?state=slowdown_gap", nil))
	if w.Code != http.StatusNoContent {
		t.Fatalf("slowdown fixture: %d", w.Code)
	}
	now := time.Date(2026, 1, 1, 14, 0, 0, 123000000, time.UTC)

	var hour shHourReply
	if err := json.Unmarshal(f.ServerResourcesHistoryReply(now, "hour").Body, &hour); err != nil || len(hour.Warnings) == 0 {
		t.Fatalf("hour reply: %v %+v", err, hour)
	}
	warnAt, err := time.Parse("2006-01-02T15:04:05.000Z", hour.Warnings[0].At)
	if err != nil {
		t.Fatal(err)
	}
	var hourFound bool
	for _, b := range hour.Buckets {
		at, _ := time.Parse("2006-01-02T15:04:05.000Z", b.At)
		if !at.Equal(warnAt) || b.Memory == nil {
			continue
		}
		hourFound = true
		if b.Memory.TotalBytes == 0 || b.Memory.AvailableBytes*100 >= b.Memory.TotalBytes*15 {
			t.Fatalf("hour warning bucket at %s has available %d of %d", b.At, b.Memory.AvailableBytes, b.Memory.TotalBytes)
		}
	}
	if !hourFound {
		t.Fatalf("hour warning %s has no reading at its moment", hour.Warnings[0].At)
	}

	var day shDayReply
	if err := json.Unmarshal(f.ServerResourcesHistoryReply(now, "day").Body, &day); err != nil || len(day.Warnings) == 0 {
		t.Fatalf("day reply: %v %+v", err, day)
	}
	warnMinute := warnAt.Truncate(time.Minute)
	var dayFound bool
	for _, b := range day.Buckets {
		at, _ := time.Parse("2006-01-02T15:04:05.000Z", b.At)
		if !at.Equal(warnMinute) || b.Memory == nil || b.MemoryTotalBytes == nil {
			continue
		}
		dayFound = true
		if *b.MemoryTotalBytes == 0 || uint64(b.Memory.Last)*100 >= *b.MemoryTotalBytes*15 {
			t.Fatalf("day warning bucket at %s has available %d of %d", b.At, b.Memory.Last, *b.MemoryTotalBytes)
		}
	}
	if !dayFound {
		t.Fatalf("day warning %s has no minute reading", day.Warnings[0].At)
	}
}
