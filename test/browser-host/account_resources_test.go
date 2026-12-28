//go:build linux

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestAccountResourcesLabStatesMatchTheClosedShape(t *testing.T) {
	f := newAccountResourcesFixture()
	now := time.Date(2026, 1, 1, 10, 0, 2, 0, time.UTC)
	for state := range accountResourcesLabStates {
		w := httptest.NewRecorder()
		f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/account-resources?state="+state, nil))
		if w.Code != http.StatusNoContent {
			t.Fatalf("%s: %d", state, w.Code)
		}
		reply := f.AccountResourcesReply(now)
		if state == "daemon_not_answering" {
			if reply.Status != http.StatusServiceUnavailable || len(reply.Body) != 0 {
				t.Fatalf("%s: %+v", state, reply)
			}
			continue
		}
		if reply.Status != 0 || reply.Silence || len(reply.Body) == 0 {
			t.Fatalf("%s: %+v", state, reply)
		}
		var root struct {
			SchemaVersion  int               `json:"schema_version"`
			SampledAt      string            `json:"sampled_at"`
			Coverage       string            `json:"coverage"`
			Truncated      bool              `json:"truncated"`
			RemainderBytes *uint64           `json:"remainder_bytes"`
			Groups         []json.RawMessage `json:"groups"`
		}
		if err := json.Unmarshal(reply.Body, &root); err != nil || root.SchemaVersion != 1 || root.SampledAt != "2026-01-01T10:00:02.000Z" || (root.Coverage != "complete" && root.Coverage != "partial") || len(root.Groups) == 0 {
			t.Fatalf("%s: %v %s", state, err, reply.Body)
		}
		if root.RemainderBytes != nil && *root.RemainderBytes%uint64(64<<20) != 0 {
			t.Fatalf("%s: remainder %d", state, *root.RemainderBytes)
		}
		rows := 0
		for _, raw := range root.Groups {
			var group struct {
				Kind      string            `json:"kind"`
				AgentID   *string           `json:"agent_id"`
				RunID     *string           `json:"run_id"`
				Processes []json.RawMessage `json:"processes"`
			}
			if err := json.Unmarshal(raw, &group); err != nil || len(group.Processes) == 0 {
				t.Fatalf("%s: group %v %s", state, err, raw)
			}
			switch group.Kind {
			case "conversation":
				if group.AgentID == nil || group.RunID != nil {
					t.Fatalf("%s: conversation %s", state, raw)
				}
			case "worker":
				if group.RunID == nil {
					t.Fatalf("%s: worker %s", state, raw)
				}
			case "unassociated":
				if group.AgentID != nil || group.RunID != nil {
					t.Fatalf("%s: unassociated %s", state, raw)
				}
			default:
				t.Fatalf("%s: kind %q", state, group.Kind)
			}
			rows += len(group.Processes)
		}
		switch state {
		case "incomplete_sweep":
			if root.Coverage != "partial" || root.RemainderBytes != nil {
				t.Fatalf("incomplete state not unknown: %s", reply.Body)
			}
		case "hundreds":
			if rows != 300 || root.Coverage != "complete" {
				t.Fatalf("hundreds state rows=%d", rows)
			}
		default:
			if root.Coverage != "complete" || root.RemainderBytes == nil {
				t.Fatalf("%s state incomplete: %s", state, reply.Body)
			}
		}
	}
	w := httptest.NewRecorder()
	f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/account-resources?state=not-a-state", nil))
	if w.Code != http.StatusBadRequest {
		t.Fatalf("unknown state: %d", w.Code)
	}
}

func TestAccountResourcesLabStatesArePossibleOnTheMachine(t *testing.T) {
	f := newAccountResourcesFixture()
	now := time.Date(2026, 1, 1, 10, 0, 2, 0, time.UTC)
	for _, state := range []string{"normal", "unassociated", "incomplete_sweep", "hundreds"} {
		w := httptest.NewRecorder()
		f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/account-resources?state="+state, nil))
		if w.Code != http.StatusNoContent {
			t.Fatalf("%s: %d", state, w.Code)
		}
		reply := f.AccountResourcesReply(now)
		var root struct {
			RemainderBytes *uint64           `json:"remainder_bytes"`
			Groups         []json.RawMessage `json:"groups"`
		}
		if err := json.Unmarshal(reply.Body, &root); err != nil {
			t.Fatal(err)
		}
		var mem uint64
		var cpu int
		allMem := true
		for _, raw := range root.Groups {
			var group struct {
				Processes []struct {
					MemoryBytes *uint64 `json:"memory_bytes"`
					CPUBP       *int    `json:"cpu_bp"`
				} `json:"processes"`
			}
			if err := json.Unmarshal(raw, &group); err != nil {
				t.Fatal(err)
			}
			for _, p := range group.Processes {
				if p.MemoryBytes == nil {
					allMem = false
				} else {
					mem += *p.MemoryBytes
				}
				if p.CPUBP != nil {
					cpu += *p.CPUBP
				}
			}
		}
		if mem > arNormalUsed {
			t.Fatalf("%s: own memory %d exceeds machine in use %d", state, mem, arNormalUsed)
		}
		if cpu > 4*10000 {
			t.Fatalf("%s: own cores %.1f exceed four threads", state, float64(cpu)/10000)
		}
		if root.RemainderBytes != nil {
			if *root.RemainderBytes%arStep != 0 {
				t.Fatalf("%s: remainder not rounded: %d", state, *root.RemainderBytes)
			}
			if allMem && mem+*root.RemainderBytes > arNormalUsed {
				t.Fatalf("%s: own memory plus remainder exceeds machine in use", state)
			}
		}
	}
}
