//go:build linux

package daemon

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestArchiveAfterTurn(t *testing.T) {
	for _, scenario := range []string{"plain wait", "new message", "work", "new work", "wake", "new wake", "question", "restart"} {
		t.Run(scenario, func(t *testing.T) {
			h := newHeldHarness(t)
			if scenario == "plain wait" || scenario == "work" || scenario == "new work" {
				h.setFile("background", "yes")
			}
			if scenario == "new work" {
				h.setFile("background-state", "finished")
			}
			fenced, release := make(chan struct{}), make(chan struct{})
			if scenario == "plain wait" {
				h.setFile("background-wait", "yes")
				oldHook := archivePiStopProven
				archivePiStopProven = func() { close(fenced); <-release }
				defer func() { archivePiStopProven = oldHook }()
			}
			c, stop := h.daemon()
			defer stop()
			id := h.create(c)
			key := "pi:" + id
			if w := h.send(c, id, "First reply", heldA); w.Code != 200 {
				t.Fatal(w.Body.String())
			}
			h.eventually("first reply", func() bool {
				c.mu.Lock()
				defer c.mu.Unlock()
				s := c.sessions[id]
				return s != nil && s.state == "idle" && s.settlement["state"] == "settled"
			})
			h.setFile("prompt-hold", "yes")
			prompt := "Archive when done"
			if scenario == "question" {
				prompt = "Fixture: open questions"
			}
			if w := h.send(c, id, prompt, heldB); w.Code != 200 {
				t.Fatal(w.Body.String())
			}
			var launch string
			h.eventually("second turn", func() bool {
				c.mu.Lock()
				defer c.mu.Unlock()
				s := c.sessions[id]
				launch = s.rpc.processGeneration
				return s.runActive && s.state == "accepted"
			})
			setWake := func() {
				t.Helper()
				if _, status, code := c.createWake(agentConversationQuery{id: key}, stamp(time.Now().Add(time.Hour)), "Check the sample", ""); status != 0 {
					t.Fatalf("wake: %d %s", status, code)
				}
			}
			if scenario == "wake" {
				setWake()
			}
			query := url.Values{"id": {key}, "workspace_id": {h.workspace}, "generation": {launch}, "current": {"true"}}
			req := httptest.NewRequest("POST", "http://unix"+AgentConversationsPath+"/"+id+"/archive?"+query.Encode(), strings.NewReader(`{"archived":true}`))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			c.agentConversations(w, req)
			annotation := func() workspaceVisibility {
				s, err := loadVisibility(c.home)
				if err != nil {
					t.Fatal(err)
				}
				return s
			}
			switch scenario {
			case "work", "wake":
				detail := `"proc_1a2b"`
				if scenario == "wake" {
					detail = `"Check the sample"`
				}
				if w.Code != 409 || !strings.Contains(w.Body.String(), detail) || readAfterTurnArchive(annotation(), key).Key != "" {
					t.Fatalf("wrong refusal: %d %s", w.Code, w.Body)
				}
				h.setFile("prompt-hold", "")
				return
			}
			if w.Code != 200 || !strings.Contains(w.Body.String(), `"after_turn"`) || archiveFact(annotation(), nil, key) != "active" || readAfterTurnArchive(annotation(), key).Key == "" {
				t.Fatalf("archive did not wait: %d %s", w.Code, w.Body)
			}
			if scenario == "restart" {
				c.FixtureCrash()
				restarted, closeRestarted := h.daemon()
				defer closeRestarted()
				if got := restarted.afterTurnArchiveProblem(key, readAfterTurnArchive(annotation(), key)); got != "interrupted" || archiveFact(annotation(), nil, key) != "active" {
					t.Fatalf("lost archive not visible: %q", got)
				}
				return
			}
			switch scenario {
			case "new message":
				w := h.post(func(w http.ResponseWriter, r *http.Request) { c.admitMessage(w, r, id, "follow_up", true, nil) }, fmt.Sprintf(`{"command_id":%q,"message":"Keep this open"}`, heldC))
				if w.Code != 200 {
					t.Fatalf("follow-up: %d %s", w.Code, w.Body)
				}
			case "new work":
				h.setFile("background-state", "running")
			case "new wake":
				setWake()
			}
			if scenario == "plain wait" {
				// Exercise the other ordering too: the existing archive fence
				// wins, so a send cannot enter between the stop and commit.
				h.setFile("prompt-hold", "")
				select {
				case <-fenced:
					w := h.send(c, id, "Too late for this turn", heldC)
					close(release)
					if w.Code != 409 || !strings.Contains(w.Body.String(), `"archive_in_progress"`) {
						t.Errorf("the archive fence did not win: %d %s", w.Code, w.Body)
					}
				case <-time.After(5 * time.Second):
					close(release)
					t.Fatal("archive did not reach the commit fence")
				}
			}
			h.setFile("prompt-hold", "")
			h.eventually("archive outcome", func() bool {
				state := annotation()
				record := readAfterTurnArchive(state, key)
				switch scenario {
				case "plain wait":
					return archiveFact(state, nil, key) == "archived" && record.Key == ""
				case "new message":
					return archiveFact(state, nil, key) == "active" && record.Key == ""
				case "new work":
					return record.Problem == "agreement"
				case "new wake":
					return record.Problem == "wake"
				case "question":
					return record.Problem == "question"
				}
				return false
			})
		})
	}
}
