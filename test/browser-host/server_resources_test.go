//go:build linux

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestServerResourcesLabStatesMatchTheClosedShape(t *testing.T) {
	f := newServerResourcesFixture()
	now := time.Date(2026, 1, 1, 10, 0, 2, 0, time.UTC)
	for state := range serverResourcesLabStates {
		q := "?state=" + state
		w := httptest.NewRecorder()
		f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/server-resources"+q, nil))
		if w.Code != http.StatusNoContent {
			t.Fatalf("%s: %d", state, w.Code)
		}
		reply := f.ServerResourcesReply(now)
		switch state {
		case "unavailable":
			if reply.Status != http.StatusServiceUnavailable {
				t.Fatalf("%s: %+v", state, reply)
			}
			continue
		case "silence":
			if !reply.Silence {
				t.Fatalf("%s: %+v", state, reply)
			}
			continue
		}
		if reply.Status != 0 || reply.Silence {
			t.Fatalf("%s: %+v", state, reply)
		}
		var root map[string]json.RawMessage
		if err := json.Unmarshal(reply.Body, &root); err != nil || len(root) != 8 {
			t.Fatalf("%s: %v %s", state, err, reply.Body)
		}
		for _, key := range []string{"schema_version", "sampled_at", "memory", "cpu", "memory_pressure", "cpu_pressure", "disk", "warning"} {
			if _, ok := root[key]; !ok {
				t.Fatalf("%s: missing %s", state, key)
			}
		}
		if string(root["memory"]) == "null" && state == "normal" || string(root["cpu"]) == "null" && state == "normal" || string(root["disk"]) == "null" && state == "normal" {
			t.Fatalf("%s: normal state missing a reading", state)
		}
		var warning struct {
			Since   *string  `json:"since"`
			Reasons []string `json:"reasons"`
		}
		if err := json.Unmarshal(root["warning"], &warning); err != nil || (len(warning.Reasons) == 0) != (warning.Since == nil) {
			t.Fatalf("%s: warning %s", state, root["warning"])
		}
	}
	w := httptest.NewRecorder()
	f.serve(w, httptest.NewRequest(http.MethodGet, "/fixture/server-resources?state=not-a-state", nil))
	if w.Code != http.StatusBadRequest {
		t.Fatalf("unknown state: %d", w.Code)
	}
}
