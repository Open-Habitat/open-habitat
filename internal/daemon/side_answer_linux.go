//go:build linux

package daemon

import (
	"context"
	_ "embed"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/experimental"
)

//go:embed side-answer-extension.mjs
var sideAnswerExtension []byte

const (
	SideAnswerFeature = experimental.SideAnswerID

	sideAnswerQuestionMaxRunes = 4000
	sideAnswerAnswerLimit      = 16000
	sideAnswerWait             = 3 * time.Minute
)

type sideAnswerRequest struct {
	Question string `json:"question"`
}

type sideAnswerResult struct {
	Answer  string `json:"answer"`
	Limited bool   `json:"limited"`
	Failure string `json:"failure"`
}

// Only the owner's experimental conversation route reaches this operation.
// This private companion request cannot enter the native prompt queue or journal.
func (c *ConversationController) sideAnswer(w http.ResponseWriter, r *http.Request, id string) {
	var body sideAnswerRequest
	if decodeControl(r, &body, 64<<10) != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	question := strings.TrimSpace(body.Question)
	if question == "" || !utf8.ValidString(question) || utf8.RuneCountInString(question) > sideAnswerQuestionMaxRunes || strings.ContainsRune(question, 0) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	if problem := c.subscriptionConversationFeature(id); problem != "" {
		c.mu.Unlock()
		subscriptionProblem(w, problem)
		return
	}
	if c.closed || c.runtime == nil {
		c.mu.Unlock()
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	s := c.sessions[id]
	if s == nil || !liveChild(s) {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	p, workspace := s.rpc, s.workspace
	c.mu.Unlock()

	ws, _, err := c.workspaceFD(workspace)
	if err != nil {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	_ = ws.Close()
	// The live runtime owns its model, but cannot grant itself access to a
	// multiplayer lease that the daemon's current site rules have withdrawn.
	multiplayerModel, err := readMultiplayerModel(c.home, id)
	if err != nil {
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	if multiplayerModel != "" {
		if mp, reason := c.multiplayerContinuation(r.Context(), id); reason != "" || mp.model != multiplayerModel {
			snapshotError(w, 503, "side_answer_failed")
			return
		}
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(sideAnswerWait + 10*time.Second))
	ctx, cancel := context.WithTimeout(r.Context(), sideAnswerWait)
	defer cancel()
	var result sideAnswerResult
	err = p.processRequest(ctx, map[string]string{
		"op": "side_answer", "session_id": id, "generation": p.processGeneration, "question": question,
	}, &result)
	if r.Context().Err() != nil {
		return // the browser went away; it needs no reply
	}
	if ctx.Err() == context.DeadlineExceeded || result.Failure == "side_answer_timeout" {
		snapshotError(w, 504, "side_answer_timeout")
		return
	}
	if result.Failure == "side_answer_busy" {
		snapshotError(w, 409, "side_answer_busy")
		return
	}
	if err != nil || result.Failure != "" || strings.TrimSpace(result.Answer) == "" || len(result.Answer) > sideAnswerAnswerLimit || !utf8.ValidString(result.Answer) {
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	c.mu.Lock()
	stillOwned := !c.closed && c.sessions[id] == s && liveChild(s) && s.rpc == p
	c.mu.Unlock()
	if !stillOwned {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "agent_id": "pi:" + id, "answer": result.Answer, "limited": result.Limited})
}
