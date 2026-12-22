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
	return s.Proof != nil && s.Proof.Target != nil && *s.Proof.Target == t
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
		!taskfleetOwnerV2(s.Version) || !s.Checkout.matches(r.Checkout) || !s.Proof.valid(r.Run, home) {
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
	Schema            int                          `json:"schema_version"`
	ID                string                       `json:"id"`
	Workspace         string                       `json:"workspace_id"`
	RetryCreate       bool                         `json:"retry_create,omitempty"`
	State             string                       `json:"state"`
	Target            string                       `json:"target,omitempty"`
	CanEnd            bool                         `json:"can_end,omitempty"`
	History           string                       `json:"history"`
	Messages          []taskfleetOwnerMessage      `json:"messages"`
	Approval          *taskfleetOwnerApproval      `json:"approval,omitempty"`
	Operation         *taskfleetOwnerOperationView `json:"operation,omitempty"`
	DisplacedInput    *taskfleetOwnerOperationView `json:"displaced_input,omitempty"`
	DisplacedSend     *taskfleetOwnerOperationView `json:"displaced_send,omitempty"`
	DisplacedStop     *taskfleetOwnerOperationView `json:"displaced_stop,omitempty"`
	DisplacedRecovery *taskfleetOwnerOperationView `json:"displaced_recovery,omitempty"`
}

type taskfleetOwnerOperationView struct {
	ID         string `json:"id"`
	Verb       string `json:"verb"`
	State      string `json:"state"`
	Admission  string `json:"admission,omitempty"`
	Settlement string `json:"settlement,omitempty"`
}

func (o *taskfleetOwnerOperation) browserView() *taskfleetOwnerOperationView {
	if o == nil {
		return nil
	}
	return &taskfleetOwnerOperationView{ID: o.Key, Verb: o.Verb, State: o.State, Admission: o.Admission, Settlement: o.Settlement}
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
		if r.Run == "" && r.Reserved != "" && s.launchPermitted(*r) {
			// Only an operator may publish a stranded reservation. Reopen
			// the exact ID returned by the guarded refusal, without create.
			candidate := *r
			candidate.Run, candidate.Reserved = r.Reserved, ""
			if s.recheck(ctx, candidate) != nil {
				return errTaskfleetOwnerUnavailable
			}
			if run, err := cli.show(ctx, candidate); err == nil {
				if s.recheck(ctx, candidate) != nil {
					return errTaskfleetOwnerUnavailable
				}
				if win, err := cli.snapshot(ctx, candidate); err == nil && win.boundTo(run.Caps.Target) && win.Status == run.Status {
					if s.recheck(ctx, candidate) != nil || saveTaskfleetOwnerRoute(d, candidate, false) != nil {
						return errTaskfleetOwnerUnavailable
					}
					*r = candidate
				}
			}
		}
		if r.Run == "" {
			model.RetryCreate = !r.CreateBlocked && s.launchPermitted(*r)
			return s.recheck(ctx, *r)
		}
		for _, op := range r.operations() {
			if op != r.Operation && r.Operation != nil && r.Operation.Verb == "end" && r.Operation.State == "settled" {
				// End can displace an operation with no separate settlement.
				// Keep its evidence without polling it forever or marking it settled.
				break
			}
			if op.shouldLookup() {
				// A failed read does not prove a write failed. Keep its original
				// operation and let the next poll reconcile the exact key.
				_ = s.refreshOperation(ctx, d, r, op, cli)
			}
		}
		model.Operation = r.Operation.browserView()
		model.DisplacedInput = r.DisplacedInput.browserView()
		model.DisplacedSend = r.DisplacedSend.browserView()
		model.DisplacedStop = r.DisplacedStop.browserView()
		model.DisplacedRecovery = r.DisplacedRecovery.browserView()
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
		if err != nil || !window.boundTo(view.Caps.Target) || view.Status != window.Status {
			return s.recheck(ctx, *r)
		}
		if window.readable() {
			model.History, model.Messages = window.History, window.messages(r.ID)
		}
		model.State = view.projection()
		if model.State == "ending" && (view.Supervisor.State == "dead" || view.Supervisor.State == "not-recorded") &&
			model.Operation != nil && model.Operation.Verb == "end" && model.Operation.State == "acknowledged" {
			// Native End can fence the invocation without a supervisor. It
			// cannot report terminal settlement until supervision returns.
			model.Operation.State = "operator_required"
		}
		// Containment does not require launch permission or readable history.
		// It still requires the exact private target, checkout and visibility.
		model.CanEnd = view.Caps.State.Phase != "ended" && view.Caps.State.Phase != "ending"
		if model.CanEnd {
			model.Target = view.Caps.Target.token()
		}
		if model.State == "ready" && !*window.Proof.Ready ||
			model.State == "busy" && window.Proof.Startup.Phase != "active" ||
			model.State == "parked_resume_available" && window.Proof.Recovery.Kind != "parked_resume" ||
			model.State == "supervisor_replacement_required" && window.Proof.Recovery.Kind != view.Caps.Recovery.Kind {
			model.State = "unavailable"
		}
		switch model.State {
		case "ready", "busy", "parked_resume_available", "supervisor_replacement_required", "stopping":
			if window.readable() && s.launchPermitted(*r) {
				model.Target = view.Caps.Target.token()
			} else {
				model.State = "unavailable"
			}
		}
		pendingDialogAction := r.Operation.holdsInput() || r.DisplacedInput.holdsInput() ||
			(r.Operation != nil && r.Operation.Verb == "reply" && r.Operation.Target == view.Caps.Target && r.Operation.State == "written_unconfirmed")
		if model.State == "busy" && !pendingDialogAction && s.recheck(ctx, *r) == nil {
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
	case s.Caps.State.Phase == "ending":
		return "ending"
	case s.Caps.Policy != "permitted":
		return "unavailable"
	case s.Caps.Recovery.Kind == "parked_resume" && s.Caps.State.Phase == "parked":
		return "parked_resume_available"
	case (s.Supervisor.State == "dead" || s.Supervisor.State == "not-recorded") &&
		(s.Caps.Recovery.Kind == "same_live_invocation" || s.Caps.Recovery.Kind == "parking_reconcile"):
		return "supervisor_replacement_required"
	case s.Caps.State.Phase == "stopping":
		return "stopping"
	case s.Caps.Recovery.Kind == "invocation_dead":
		return "invocation_dead"
	case s.inputReady():
		return "ready"
	case s.Caps.State.Phase == "busy" && s.Caps.Startup.Phase == "active" && s.Supervisor.State == "alive":
		return "busy"
	case s.Caps.Recovery.Kind == "invocation_uncertain":
		return "invocation_uncertain"
	default:
		return "unavailable"
	}
}
