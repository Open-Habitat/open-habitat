//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestSpinoffModelRefusalsDoNotCreateWorkerRowsOrEscapeTheirConversation(t *testing.T) {
	cfg, _ := spinoffFixture(t)
	parent := nativeSession{id: spinoffParent, cwd: "/fixture/source", state: "readable"}
	const refusedID = "01k00000000000000000000008"
	const helperID = "01k00000000000000000000009"
	const foreignID = "01k00000000000000000000010"
	const legacyID = "01k00000000000000000000011"
	const nestedID = "01k00000000000000000000012"
	const externalID = "01k00000000000000000000013"
	const sentence = "kimi-coding/example is for interactive chat only; choose a model that supports delegated work."
	const refusal = `{"code":"model_interactive_only","message":"` + sentence + `","detail":{"provider":"kimi-coding","model":"example","reason":"chat_only","source":"workspace_default","alternatives":["anthropic/example"],"other":"opaque extra"},"selection":{"harness":"pi","profile":"example","profile_source":"user-default","model_args":["--model","private argv"]},"launch":{"kind":"create"},"at":"2026-12-13T10:00:00Z"}`
	row := func(id, owner, extra string) string {
		return `{"run_id":"` + id + `","kind":"spinoff","title":"Synthetic worker","source_repo":"/fixture/source","created_at":"2026-12-13T09:00:00Z","node_transcripts":[],"created_by_session":{"harness":"pi","session_id":"` + owner + `"},` + extra + `}`
	}
	resume := strings.Replace(refusal, `"launch":{"kind":"create"}`, `"launch":{"kind":"resume","round":2}`, 1)
	list := `{"schema_version":1,"data":{"runs":[` + strings.Join([]string{
		row(refusedID, parent.id, `"status":"failed","model_refusal":`+refusal),
		row(helperID, parent.id, `"status":"running","model":"anthropic/next","model_refusal_history":[`+resume+`]`),
		row(foreignID, spinoffSession, `"status":"failed","model_refusal":`+refusal),
		row(legacyID, parent.id, `"status":"failed","model_refusal":{"code":"model_interactive_only","message":"Old refusal"}`),
		row(nestedID, parent.id, `"status":"failed","created_by_run_id":"`+helperID+`","model_refusal":`+refusal),
		row(externalID, parent.id, `"status":"failed","model_refusal":`+strings.Replace(refusal, sentence, "personal resolver error", 1)),
	}, ",") + `]}}`
	bin := filepath.Join(cfg.Home, ".local", "bin", "taskfleet")
	workerTestFile(t, bin, "#!/bin/sh\ncase \"$1 $2\" in 'version --output') printf '%s' '{\"schema_version\":1,\"data\":{\"version\":\"0.28.1\"}}';; 'run list') printf '%s' '"+list+"';; *) exit 1;; esac\n", 0700)
	h := historyHandlerWithReader(cfg, func(*http.Request) bool { return true }, func(transport.Config) ([]nativeSession, error) { return []nativeSession{parent}, nil })
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+parent.id+"/spinoffs", nil))
	var snapshot struct {
		Availability string              `json:"availability"`
		Runs         []spinoffRow        `json:"runs"`
		Refusals     []workerRunRefusals `json:"model_refusals"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &snapshot) != nil || snapshot.Availability != "available" || len(snapshot.Runs) != 1 ||
		snapshot.Runs[0].ID != helperID || snapshot.Runs[0].Model != "anthropic/next" || len(snapshot.Refusals) != 2 ||
		strings.Contains(w.Body.String(), "private argv") || strings.Contains(w.Body.String(), "opaque extra") {
		t.Fatalf("bad worker inventory: %d %s", w.Code, w.Body)
	}
	for _, facts := range snapshot.Refusals {
		switch facts.ID {
		case refusedID:
			if facts.Current == nil || facts.Current.Launch.Kind != "create" || facts.Current.Detail.Source != "workspace_default" || facts.Current.Message != sentence {
				t.Fatalf("lost current create refusal: %s", w.Body)
			}
		case helperID:
			if facts.Current != nil || len(facts.History) != 1 || facts.History[0].Launch.Round != 2 || facts.History[0].Detail.Model != "example" {
				t.Fatalf("lost retained refusal after another round launched: %s", w.Body)
			}
		default:
			t.Fatalf("out-of-scope refusal: %s", w.Body)
		}
	}
}
