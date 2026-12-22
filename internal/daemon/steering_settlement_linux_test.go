package daemon

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestConversationStatusKeepsLateSteeringAfterSettlement(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires nonroot")
	}
	home := t.TempDir()
	script := filepath.Join(home, "pi")
	const code = `#!/usr/bin/env python3
import json,os,sys,time
def emit(**event):
 print(json.dumps(event),flush=True)
# The last native queue poll has passed. agent_end is not settlement.
emit(type='agent_end')
for line in sys.stdin:
 r=json.loads(line)
 if r['type']!='steer': raise ValueError(r['type'])
 emit(type='queue_update', steering=[r['message']], followUp=[])
 emit(type='response', id=r['id'], command='steer', success=True)
 deadline=time.monotonic()+10
 while not os.path.exists('settle'):
  if time.monotonic()>deadline: raise TimeoutError('settle gate')
  time.sleep(0.005)
 emit(type='agent_settled', aborted=False)
`
	if err := os.WriteFile(script, []byte(code), 0700); err != nil {
		t.Fatal(err)
	}
	p, err := launchPiRPC(script, home, home, "", []string{"PATH=/usr/bin:/bin"})
	if err != nil {
		t.Fatal(err)
	}
	defer p.close()
	id := ownershipTestID
	s := &conversation{id: id, rpc: p, state: "accepted", runActive: true, commands: map[string]bool{}}
	c := &ConversationController{home: home, sessions: map[string]*conversation{id: s}}
	go c.drain(s)

	w := httptest.NewRecorder()
	req := httptest.NewRequest("POST", "http://unix/steer", strings.NewReader(`{"command_id":"12345678-1234-4123-8123-000000000001","message":"Late steer"}`))
	req.Header.Set("Content-Type", "application/json")
	c.admitMessage(w, req, id, "steer", true, nil)
	if w.Code != 200 {
		t.Fatalf("steer: %d %s", w.Code, w.Body)
	}
	type status struct {
		State      string            `json:"state"`
		RunActive  bool              `json:"run_active"`
		Settlement map[string]string `json:"turn_settled"`
		Queue      struct {
			Steering []string `json:"steering"`
		} `json:"queue"`
	}
	wait := func(predicate func(status) bool) {
		t.Helper()
		var latest status
		for deadline := time.Now().Add(4 * time.Second); time.Now().Before(deadline); time.Sleep(time.Millisecond) {
			w := httptest.NewRecorder()
			c.observe(w, httptest.NewRequest("GET", "http://unix/status", nil), id)
			latest = status{}
			if err := json.Unmarshal(w.Body.Bytes(), &latest); err != nil || w.Code != 200 {
				t.Fatalf("status: %d %s (%v)", w.Code, w.Body, err)
			}
			if slices.Equal(latest.Queue.Steering, []string{"Late steer"}) && predicate(latest) {
				return
			}
		}
		t.Fatalf("unexpected native status: %+v", latest)
	}
	wait(func(got status) bool { return got.State == "accepted" && got.RunActive && got.Settlement == nil })
	if err := os.WriteFile(filepath.Join(home, "settle"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	wait(func(got status) bool { return got.State == "idle" && !got.RunActive && got.Settlement != nil })
}
