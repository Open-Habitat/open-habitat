//go:build linux

package daemon

import (
	"context"
	"encoding/json/jsontext"
	"os"
	"strings"
)

type taskfleetOwnerWindow struct {
	Schema   int                           `json:"schema_version"`
	Run      string                        `json:"run_id"`
	Role     string                        `json:"role"`
	Status   string                        `json:"status"`
	History  string                        `json:"history"`
	Session  string                        `json:"session_id"`
	Version  *int                          `json:"conversation_contract_version"`
	Checkout *taskfleetOwnerNativeCheckout `json:"checkout"`
	Proof    *taskfleetOwnerWindowProof    `json:"conversation"`
	Cursor   struct {
		Seq         uint64  `json:"seq"`
		Attempt     *uint32 `json:"attempt"`
		Generation  string  `json:"generation"`
		NativeBytes uint64  `json:"native_bytes"`
		LiveSeq     uint64  `json:"live_seq"`
	} `json:"cursor"`
	Entries []struct {
		ID        string `json:"id"`
		ParentID  string `json:"parent_id"`
		Timestamp string `json:"timestamp"`
		Role      string `json:"role"`
		Content   []struct {
			Kind string `json:"kind"`
			Text string `json:"text"`
			ID   string `json:"id"`
			Name string `json:"name"`
		} `json:"content"`
		ToolCallID string `json:"tool_call_id"`
		ToolName   string `json:"tool_name"`
		ToolError  bool   `json:"tool_error"`
	} `json:"entries"`
	// Never forward the private live wire payload into the browser.
	Live jsontext.Value `json:"live"`
}

func (s *taskfleetOwnerWindow) readable() bool {
	return sessionIDPattern.MatchString(s.Session) && (s.History == "available" || s.History == "truncated" || s.History == "gap")
}

func (s *taskfleetOwnerWindow) boundTo(t taskfleetOwnerTarget) bool {
	if taskfleetOwnerV2(s.Version) {
		return s.Proof != nil && s.Proof.Target != nil && *s.Proof.Target == t
	}
	return s.Run == t.Epoch.Run && s.Cursor.Attempt != nil && *s.Cursor.Attempt == t.Epoch.Attempt &&
		s.Cursor.Generation == t.Epoch.Generation && s.Cursor.Seq >= t.Revision
}

func (c taskfleetOwnerCLI) snapshot(ctx context.Context, r taskfleetOwnerRoute) (*taskfleetOwnerWindow, error) {
	if !taskfleetIDPattern.MatchString(r.Run) {
		return nil, errTaskfleetOwnerUnavailable
	}
	b, err := c.invoke(ctx, nil, nil, 4<<20, "conversation", r.Run)
	if err != nil {
		return nil, err
	}
	return decodeTaskfleetOwnerWindow(b, r, c.home)
}

func decodeTaskfleetOwnerWindow(b []byte, r taskfleetOwnerRoute, home string) (*taskfleetOwnerWindow, error) {
	var s taskfleetOwnerWindow
	if decodeTaskfleetOwnerData(b, &s, true) != nil || s.Schema != 1 || s.Run != r.Run || s.Role != "interactive" || s.Entries == nil || len(s.Entries) > 96 ||
		(s.Version != nil && (!taskfleetOwnerV2(s.Version) || !s.Checkout.matches(r.Checkout) || !s.Proof.valid(r.Run, home))) ||
		(s.Version == nil && (s.Checkout != nil || s.Proof != nil)) {
		return nil, errTaskfleetOwnerUnavailable
	}
	switch s.History {
	case "available", "gap", "truncated":
		if !s.readable() {
			return nil, errTaskfleetOwnerUnavailable
		}
	case "unavailable", "missing", "unsafe":
		if len(s.Entries) != 0 {
			return nil, errTaskfleetOwnerUnavailable
		}
	default: // Never recover a legacy locator or a raw transcript.
		return nil, errTaskfleetOwnerUnavailable
	}
	return &s, nil
}

type taskfleetOwnerMessage struct {
	Key  string `json:"key"`
	Role string `json:"role"`
	Text string `json:"text"`
}

func (s *taskfleetOwnerWindow) messages(routeID string) []taskfleetOwnerMessage {
	out := []taskfleetOwnerMessage{}
	if !s.readable() {
		return out
	}
	for _, row := range s.Entries {
		if row.ID == "" || (row.Role != "user" && row.Role != "assistant") {
			continue
		}
		parts := make([]string, 0, len(row.Content))
		for _, part := range row.Content {
			if part.Kind == "text" {
				parts = append(parts, part.Text)
			}
		}
		if len(parts) != 0 {
			out = append(out, taskfleetOwnerMessage{Key: opaque("trialmsg_", routeID+":"+row.ID), Role: row.Role, Text: strings.Join(parts, "\n")})
		}
	}
	return out
}

type taskfleetOwnerView struct {
	Schema         int                          `json:"schema_version"`
	ID             string                       `json:"id"`
	Workspace      string                       `json:"workspace_id"`
	RetryCreate    bool                         `json:"retry_create,omitempty"`
	State          string                       `json:"state"`
	Target         string                       `json:"target,omitempty"`
	History        string                       `json:"history"`
	Messages       []taskfleetOwnerMessage      `json:"messages"`
	Approval       *taskfleetOwnerApproval      `json:"approval,omitempty"`
	Operation      *taskfleetOwnerOperationView `json:"operation,omitempty"`
	DisplacedInput *taskfleetOwnerOperationView `json:"displaced_input,omitempty"`
}

type taskfleetOwnerOperationView struct {
	ID    string `json:"id"`
	Verb  string `json:"verb"`
	State string `json:"state"`
}

// A fresh window replaces the earlier one. Private history is read only after
// verifying the binding through run show and is checked again before delivery.
func (s taskfleetOwnerScope) window(ctx context.Context, id string, cli taskfleetOwnerCLI) (taskfleetOwnerView, error) {
	model := taskfleetOwnerView{Schema: 1, ID: id, State: "unavailable", History: "unavailable", Messages: []taskfleetOwnerMessage{}}
	err := s.withRoute(ctx, id, false, func(d *os.File, r *taskfleetOwnerRoute) error {
		if s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		model.Workspace = r.Workspace
		if r.Run == "" {
			model.RetryCreate = s.launchPermitted(*r)
			return s.recheck(ctx, *r)
		}
		for _, op := range []*taskfleetOwnerOperation{r.Operation, r.DisplacedInput} {
			// Poll a known request, not the original write. A pending
			// write with no receipt UUID is not safe to resubmit.
			if op.isInput() && op.State == "pending" && op.Receipt != "" {
				if s.recheck(ctx, *r) != nil {
					return errTaskfleetOwnerUnavailable
				}
				if cli.runOperation(ctx, d, *r, op, true) == nil && saveTaskfleetOwnerRoute(d, *r, false) != nil {
					return errTaskfleetOwnerUnavailable
				}
			}
		}
		if op := r.Operation; op != nil {
			model.Operation = &taskfleetOwnerOperationView{ID: op.Key, Verb: op.Verb, State: op.State}
		}
		if op := r.DisplacedInput; op != nil && op.holdsInput() {
			model.DisplacedInput = &taskfleetOwnerOperationView{ID: op.Key, Verb: op.Verb, State: op.State}
		}
		if s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		view, err := cli.show(ctx, *r)
		if err != nil {
			// Publication can precede a readable capabilities record.
			return s.recheck(ctx, *r)
		}
		if err := s.recheck(ctx, *r); err != nil {
			return err
		}
		window, err := cli.snapshot(ctx, *r)
		if err == nil && window.readable() && window.boundTo(view.Caps.Target) && view.Status == window.Status {
			model.History, model.Messages = window.History, window.messages(r.ID)
		}
		model.State = view.projection()
		if (model.State == "ready" || model.State == "busy") && model.History == "unavailable" {
			model.State = "unavailable"
		}
		if model.State != "ended" && model.State != "ending" {
			model.Target = view.Caps.Target.token()
		}
		pendingDialogAction := r.Operation != nil && r.Operation.State != "refused" && r.Operation.State != "settled" &&
			(r.Operation.Verb == "stop" || r.Operation.Verb == "end" ||
				(r.Operation.Verb == "reply" && r.Operation.Target == view.Caps.Target))
		if model.State == "busy" && !pendingDialogAction {
			model.Approval, _ = s.approval(ctx, *r, view, cli)
		}
		return s.recheck(ctx, *r)
	})
	return model, err
}

func (s *taskfleetOwnerRun) projection() string {
	switch {
	case s.Caps.State.Phase == "ended" && s.Status == "cancelled":
		return "ended"
	case s.Caps.State.Phase == "ending" || s.Caps.State.Phase == "stopping":
		return s.Caps.State.Phase
	case *s.Lost || len(s.Unresolved) != 0:
		return "invocation_uncertain"
	case s.Supervisor.State == "dead" || *s.Reconnect:
		return "supervisor_replacement_required"
	case s.Caps.Policy != "permitted" || s.Supervisor.State != "alive":
		return "unavailable"
	case s.Caps.State.Phase == "parked":
		return "parked_resume_available"
	case s.inputReady():
		return "ready"
	case s.Caps.State.Phase == "busy":
		return "busy"
	default:
		return "unavailable"
	}
}
