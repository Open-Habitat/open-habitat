//go:build linux

package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json/v2"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

var taskfleetOwnerUUID = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
var errTaskfleetOwnerStale = errors.New("Taskfleet owner action stale")

const taskfleetOwnerInputLimit = 16 << 10

type taskfleetOwnerOperation struct {
	Key              string               `json:"key"`
	Verb             string               `json:"verb"`
	Target           taskfleetOwnerTarget `json:"target"`
	Dialog           string               `json:"dialog,omitempty"`
	Receipt          string               `json:"receipt,omitempty"`
	ReceiptSeq       uint64               `json:"receipt_seq,omitempty"`
	ResumeGeneration string               `json:"resume_generation,omitempty"`
	State            string               `json:"state"`
	Admission        string               `json:"admission,omitempty"`
	Settlement       string               `json:"settlement,omitempty"`
}

func (o taskfleetOwnerOperation) valid() bool {
	if !taskfleetOwnerUUID.MatchString(o.Key) || (o.Receipt != "" && !taskfleetOwnerUUID.MatchString(o.Receipt)) {
		return false
	}
	switch o.State {
	case "unknown", "pending", "acknowledged", "written_unconfirmed", "refused", "settled", "not_admitted", "retired", "uncertain", "operator_required":
	default:
		return false
	}
	switch o.Admission {
	case "", "not_admitted", "pending", "accepted", "refused", "uncertain", "retired":
	default:
		return false
	}
	switch o.Settlement {
	case "", "acknowledged", "completed", "failed", "interrupted", "rejected", "settled", "ended", "sent_without_ack", "withdrawn_before_dispatch", "same_invocation_verified", "parking_supervisor_verified", "bound_session_verified":
	default:
		return false
	}
	switch o.Verb {
	case "send":
		return o.Dialog == ""
	case "reply":
		return taskfleetOwnerUUID.MatchString(o.Dialog)
	case "stop", "end", "replace-supervisor", "resume":
		return o.Dialog == "" && o.Receipt == ""
	default:
		return false
	}
}

func (t taskfleetOwnerTarget) token() string {
	b, _ := json.Marshal(t)
	digest := sha256.Sum256(b)
	return hex.EncodeToString(digest[:])
}

// A revision token is only a comparison against fresh native state. It is not
// permission or a target that a browser can supply to Taskfleet.
func (s *taskfleetOwnerRun) admitsAction(verb, token string) error {
	if token != s.Caps.Target.token() {
		return errTaskfleetOwnerStale
	}
	switch verb {
	case "send":
		if s.inputReady() {
			return nil
		}
	case "reply":
		if s.projection() == "busy" && s.Caps.State.Dialog != nil && s.Caps.Features.Questions {
			return nil
		}
	case "stop":
		if s.Caps.State.Phase == "busy" {
			return nil
		}
	case "end":
		if s.Caps.State.Phase != "ending" && s.Caps.State.Phase != "ended" {
			return nil
		}
	case "resume":
		if s.projection() == "parked_resume_available" {
			return nil
		}
	case "replace-supervisor":
		if s.projection() == "supervisor_replacement_required" {
			return nil
		}
	}
	return errTaskfleetOwnerBusy
}

type taskfleetOwnerReceipt struct {
	Run        string  `json:"run_id"`
	Node       string  `json:"node"`
	Attempt    *uint32 `json:"attempt"`
	Generation string  `json:"generation"`
	ID         string  `json:"request_id"`
	Message    string  `json:"message_id"`
	Target     struct {
		Kind     string `json:"kind"`
		Dialog   string `json:"dialog"`
		Revision uint64 `json:"revision"`
	} `json:"target"`
	Phase         string    `json:"delivery"`
	QueuedAt      time.Time `json:"queued_at"`
	BodyAvailable bool      `json:"body_available"`
	ReadOrActed   string    `json:"read_or_acted"`
}

func (o *taskfleetOwnerOperation) readReceipt(b []byte, run string) error {
	var q taskfleetOwnerReceipt
	kind := "conversation_prompt"
	if o.Verb == "reply" {
		kind = "conversation_reply"
	}
	if decodeTaskfleetOwnerData(b, &q, true) != nil || q.Run != run || q.Node != o.Target.Epoch.Node || q.Attempt == nil || *q.Attempt != o.Target.Epoch.Attempt ||
		q.Generation != o.Target.Epoch.Generation || !taskfleetOwnerUUID.MatchString(q.ID) || q.ID != q.Message || (o.Receipt != "" && o.Receipt != q.ID) ||
		q.Target.Kind != kind || q.Target.Dialog != o.Dialog || q.Target.Revision != o.Target.Revision || q.ReadOrActed != "unconfirmed" {
		return errTaskfleetOwnerUnavailable
	}
	switch q.Phase {
	case "unsent", "sending":
		o.State = "pending"
	case "accepted":
		o.State = "acknowledged"
	case "rejected", "withdrawn":
		o.State = "refused"
	case "sent_unconfirmed":
		if o.Verb != "reply" {
			return errTaskfleetOwnerUnavailable
		}
		// Pi's reply protocol is write-only. This receipt is final for
		// delivery, not proof that the tool ran or the turn settled.
		o.State = "written_unconfirmed"
	case "uncertain":
		o.State = "unknown"
	default:
		return errTaskfleetOwnerUnavailable
	}
	o.Receipt = q.ID
	return nil
}

func (c taskfleetOwnerCLI) runOperation(ctx context.Context, d *os.File, r taskfleetOwnerRoute, o *taskfleetOwnerOperation, payload string) error {
	if !o.valid() || !o.Target.matches(r.Run, c.home) {
		return errTaskfleetOwnerUnavailable
	}
	t, err := json.Marshal(o.Target)
	if err != nil {
		return errTaskfleetOwnerUnavailable
	}
	flags := []string{"--target=" + string(t), "--idempotency-key=" + o.Key}
	switch o.Verb {
	case "send", "reply":
		var b []byte
		if o.Verb == "reply" {
			b, err = c.invoke(ctx, nil, []byte(payload), 64<<10, append([]string{"reply", r.Run, o.Dialog, "--origin=person"}, flags...)...)
		} else {
			name := ".input-" + o.Key
			fd, e := unix.Openat(int(d.Fd()), name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
			if e != nil {
				return errTaskfleetOwnerUnavailable
			}
			defer unix.Unlinkat(int(d.Fd()), name, 0)
			f := os.NewFile(uintptr(fd), name)
			_, e = f.WriteString(payload)
			if closeErr := f.Close(); e == nil {
				e = closeErr
			}
			if e != nil {
				return errTaskfleetOwnerUnavailable
			}
			body := filepath.Join(c.home, ".config", "open-habitat", "taskfleet-owner-routes", name)
			b, err = c.invoke(ctx, nil, nil, 64<<10, append([]string{"message", r.Run, "--origin=person", "--body-file=" + body}, flags...)...)
		}
		if err != nil {
			return err
		}
		return o.readReceipt(b, r.Run)
	case "stop", "end":
		verb, phase := "interrupt", "stopping"
		if o.Verb == "end" {
			verb, phase = "cancel", "ending"
		}
		b, err := c.invoke(ctx, nil, nil, 64<<10, append([]string{verb, r.Run}, flags...)...)
		if err != nil {
			return err
		}
		var q struct {
			Run   string `json:"run_id"`
			Phase string `json:"phase"`
			Seq   uint64 `json:"receipt_seq"`
		}
		if decodeTaskfleetOwnerData(b, &q, true) != nil || q.Run != r.Run || q.Phase != phase || q.Seq <= o.Target.Revision ||
			(o.ReceiptSeq != 0 && o.ReceiptSeq != q.Seq) {
			return errTaskfleetOwnerUnavailable
		}
		o.ReceiptSeq, o.State = q.Seq, "acknowledged"
		return nil
	case "replace-supervisor":
		b, err := c.invoke(ctx, nil, nil, 64<<10, append([]string{"reattach", r.Run}, flags...)...)
		if err != nil {
			return err
		}
		return o.applyLookup(b, r.Run)
	case "resume":
		b, err := c.invoke(ctx, nil, nil, 64<<10, "resume-conversation", r.Run, flags[0])
		if err != nil {
			return err
		}
		var q struct {
			Run        string                        `json:"run_id"`
			Phase      string                        `json:"phase"`
			Generation string                        `json:"resume_generation"`
			Checkout   *taskfleetOwnerNativeCheckout `json:"checkout"`
		}
		if decodeTaskfleetOwnerData(b, &q, true) != nil || q.Run != r.Run || q.Phase != "resuming" || !q.Checkout.matches(r.Checkout) ||
			!sessionIDPattern.MatchString(q.Generation) || q.Generation == o.Target.Epoch.Generation {
			return errTaskfleetOwnerUnavailable
		}
		o.ResumeGeneration, o.State = q.Generation, "acknowledged"
		return nil
	}
	return errTaskfleetOwnerUnavailable
}

func (o *taskfleetOwnerOperation) holdsInput() bool {
	return o != nil && (o.State == "unknown" || o.State == "pending" || o.State == "uncertain" || o.State == "operator_required" ||
		(o.State == "acknowledged" && !o.isInput()))
}

func (o *taskfleetOwnerOperation) isInput() bool {
	return o != nil && (o.Verb == "send" || o.Verb == "reply")
}

func (o *taskfleetOwnerOperation) isRecovery() bool {
	return o != nil && (o.Verb == "resume" || o.Verb == "replace-supervisor")
}

type taskfleetOwnerAction struct {
	ID       string `json:"id"`
	Target   string `json:"target"`
	Text     string `json:"text,omitempty"`
	Approval string `json:"approval,omitempty"`
	Allow    *bool  `json:"allow,omitempty"`
}

func (a taskfleetOwnerAction) valid(verb string) bool {
	if !taskfleetOwnerUUID.MatchString(a.ID) || len(a.Target) != 64 {
		return false
	}
	switch verb {
	case "send":
		return a.Allow == nil && a.Approval == "" && len(a.Text) <= taskfleetOwnerInputLimit && strings.TrimSpace(a.Text) != "" && utf8.ValidString(a.Text)
	case "reply":
		return a.Allow != nil && a.Text == "" && len(a.Approval) == 64
	case "stop", "end", "resume", "replace-supervisor":
		return a.Allow == nil && a.Text == "" && a.Approval == ""
	}
	return false
}

func (s taskfleetOwnerScope) action(ctx context.Context, id, verb string, a taskfleetOwnerAction, cli taskfleetOwnerCLI) (string, error) {
	if !a.valid(verb) {
		return "", errTaskfleetOwnerUnavailable
	}
	state := ""
	err := s.withRoute(ctx, id, false, func(d *os.File, r *taskfleetOwnerRoute) error {
		if r.Run == "" || s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		prior := r.Operation
		for _, op := range r.operations() {
			if op != nil && op.Key == a.ID {
				return errTaskfleetOwnerBusy
			}
		}
		if prior.holdsInput() && !(verb == "end" && prior.Verb != "end" || prior.isInput() && verb == "stop" ||
			prior.Verb == "stop" && verb == "replace-supervisor") {
			return errTaskfleetOwnerBusy
		}
		if r.DisplacedInput.holdsInput() && (verb == "send" || verb == "reply") ||
			verb == "send" && (r.DisplacedSend.shouldLookup() || prior.isInput() && prior.Verb == "send" && prior.shouldLookup()) {
			return errTaskfleetOwnerBusy
		}
		view, err := cli.show(ctx, *r)
		if err != nil {
			return err
		}
		if err := view.admitsAction(verb, a.Target); err != nil {
			return err
		}
		needsLaunch := verb != "stop" && verb != "end"
		if (needsLaunch && !s.launchPermitted(*r)) || s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		window, err := cli.snapshot(ctx, *r)
		if err != nil || !window.boundTo(view.Caps.Target) || window.Status != view.Status || (needsLaunch && !window.readable()) ||
			(verb == "send" && !*window.Proof.Ready) || (verb == "reply" && window.Proof.Startup.Phase != "active") ||
			(verb == "resume" && window.Proof.Recovery.Kind != "parked_resume") ||
			(verb == "replace-supervisor" && window.Proof.Recovery.Kind != view.Caps.Recovery.Kind) {
			return errTaskfleetOwnerUnavailable
		}
		op := &taskfleetOwnerOperation{Key: a.ID, Verb: verb, Target: view.Caps.Target, State: "unknown"}
		payload := a.Text
		if verb == "reply" {
			approval, err := s.approval(ctx, *r, view, cli)
			if err != nil || approval.ID != a.Approval {
				return errTaskfleetOwnerStale
			}
			op.Dialog = view.Caps.State.Dialog.ID
			payload = "false"
			if *a.Allow {
				payload = "true"
			}
		}
		if prior.shouldLookup() {
			switch {
			case prior.Verb == "send" && prior.State == "acknowledged":
				r.DisplacedSend = prior
			case prior.isInput():
				r.DisplacedInput = prior
			case prior.Verb == "stop":
				r.DisplacedStop = prior
			case prior.isRecovery():
				r.DisplacedRecovery = prior
			}
		}
		r.Operation = op
		if saveTaskfleetOwnerRoute(d, *r, false) != nil {
			return errTaskfleetOwnerUnavailable
		}
		fenceErr := s.recheck(ctx, *r)
		if fenceErr != nil || needsLaunch && !s.launchPermitted(*r) {
			op.State = "refused"
			if saveTaskfleetOwnerRoute(d, *r, false) != nil {
				return errTaskfleetOwnerUnavailable
			}
			if fenceErr != nil {
				return fenceErr
			}
			if err := s.recheck(ctx, *r); err != nil {
				return err
			}
			state = "refused"
			return nil
		}
		err = cli.runOperation(ctx, d, *r, op, payload)
		if definitiveTaskfleetOwnerRefusal(err) {
			op.State = "refused"
		}
		if saveTaskfleetOwnerRoute(d, *r, false) != nil || s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		// A failed transport can still have committed the exact operation.
		// Report the recorded observation only after the delivery fence.
		state = op.State
		return nil
	})
	return state, err
}

func definitiveTaskfleetOwnerRefusal(err error) bool {
	switch err {
	case taskfleetOwnerRefusal("conversation_target_stale"), taskfleetOwnerRefusal("conversation_policy_denied"),
		taskfleetOwnerRefusal("dialog_closed"), taskfleetOwnerRefusal("conversation_not_busy"), taskfleetOwnerRefusal("delivery_queue_full"),
		taskfleetOwnerRefusal("delivery_unavailable"), taskfleetOwnerRefusal("merge_in_progress"):
		return true
	default:
		return false
	}
}

func (o *taskfleetOwnerOperation) shouldLookup() bool {
	return o != nil && (o.holdsInput() || o.State == "acknowledged")
}

// A lookup never repeats a write, including Stop and End. The accepted
// control intent and its native settlement can belong to different cuts.
func (s taskfleetOwnerScope) refreshOperation(ctx context.Context, d *os.File, r *taskfleetOwnerRoute, o *taskfleetOwnerOperation, cli taskfleetOwnerCLI) error {
	if err := s.recheck(ctx, *r); err != nil {
		return err
	}
	before := *o
	if err := cli.lookup(ctx, *r, o); err != nil {
		return err
	}
	if before != *o && saveTaskfleetOwnerRoute(d, *r, false) != nil {
		*o = before
		return errTaskfleetOwnerUnavailable
	}
	return s.recheck(ctx, *r)
}

func (s taskfleetOwnerScope) reconcile(ctx context.Context, id, operationID string, cli taskfleetOwnerCLI) (string, error) {
	state := ""
	err := s.withRoute(ctx, id, false, func(d *os.File, r *taskfleetOwnerRoute) error {
		if r.Run == "" || s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		for _, op := range r.operations() {
			if op == nil || op.Key != operationID {
				continue
			}
			if op.shouldLookup() {
				if err := s.refreshOperation(ctx, d, r, op, cli); err != nil {
					return err
				}
			}
			if err := s.recheck(ctx, *r); err != nil {
				return err
			}
			state = op.State
			return nil
		}
		return errTaskfleetOwnerUnavailable
	})
	return state, err
}
