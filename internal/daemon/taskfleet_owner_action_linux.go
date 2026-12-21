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
	Key        string               `json:"key"`
	Verb       string               `json:"verb"`
	Target     taskfleetOwnerTarget `json:"target"`
	Dialog     string               `json:"dialog,omitempty"`
	Payload    string               `json:"payload,omitempty"`
	Receipt    string               `json:"receipt,omitempty"`
	ReceiptSeq uint64               `json:"receipt_seq,omitempty"`
	State      string               `json:"state"`
}

func (o taskfleetOwnerOperation) valid() bool {
	if !taskfleetOwnerUUID.MatchString(o.Key) || (o.Receipt != "" && !taskfleetOwnerUUID.MatchString(o.Receipt)) {
		return false
	}
	switch o.State {
	case "unknown", "pending", "acknowledged", "written_unconfirmed", "refused", "settled":
	default:
		return false
	}
	switch o.Verb {
	case "send":
		return o.Dialog == "" && len(o.Payload) <= taskfleetOwnerInputLimit && utf8.ValidString(o.Payload)
	case "reply":
		return taskfleetOwnerUUID.MatchString(o.Dialog) && (o.Payload == "true" || o.Payload == "false" || o.Payload == "")
	case "stop", "end":
		return o.Dialog == "" && o.Payload == "" && o.Receipt == ""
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
	}
	return errTaskfleetOwnerBusy
}

type taskfleetOwnerReceipt struct {
	Run        string `json:"run_id"`
	Node       string `json:"node"`
	Attempt    uint32 `json:"attempt"`
	Generation string `json:"generation"`
	ID         string `json:"request_id"`
	Message    string `json:"message_id"`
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
	if decodeTaskfleetOwnerData(b, &q, true) != nil || q.Run != run || q.Node != o.Target.Epoch.Node || q.Attempt != o.Target.Epoch.Attempt ||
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
	// The receipt can now be polled without keeping a second copy of the input.
	o.Payload = ""
	return nil
}

func (c taskfleetOwnerCLI) runOperation(ctx context.Context, d *os.File, r taskfleetOwnerRoute, o *taskfleetOwnerOperation, retry bool) error {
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
		if retry {
			// Taskfleet 0.33 only reads receipts by native request UUID. If
			// the response that carried it was lost, do not replay a write.
			if o.Receipt == "" {
				return errTaskfleetOwnerUnavailable
			}
			b, err := c.invoke(ctx, nil, nil, 64<<10, "receipt", r.Run, o.Receipt)
			if err != nil {
				return err
			}
			return o.readReceipt(b, r.Run)
		}
		var b []byte
		if o.Verb == "reply" {
			b, err = c.invoke(ctx, nil, []byte(o.Payload), 64<<10, append([]string{"reply", r.Run, o.Dialog, "--origin=person"}, flags...)...)
		} else {
			name := ".input-" + o.Key
			fd, e := unix.Openat(int(d.Fd()), name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
			if e != nil {
				return errTaskfleetOwnerUnavailable
			}
			defer unix.Unlinkat(int(d.Fd()), name, 0)
			f := os.NewFile(uintptr(fd), name)
			_, e = f.WriteString(o.Payload)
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
	}
	return errTaskfleetOwnerUnavailable
}

func (o *taskfleetOwnerOperation) holdsInput() bool {
	return o != nil && (o.State == "unknown" || o.State == "pending" ||
		(o.State == "acknowledged" && (o.Verb == "stop" || o.Verb == "end")))
}

func (o *taskfleetOwnerOperation) isInput() bool {
	return o != nil && (o.Verb == "send" || o.Verb == "reply")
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
	case "stop", "end":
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
		if (prior != nil && prior.Key == a.ID) || (r.DisplacedInput != nil && r.DisplacedInput.Key == a.ID) {
			return errTaskfleetOwnerBusy
		}
		if prior.holdsInput() && !(prior.isInput() && (verb == "stop" || verb == "end") || prior.Verb == "stop" && verb == "end") {
			return errTaskfleetOwnerBusy
		}
		if r.DisplacedInput.holdsInput() && (verb == "send" || verb == "reply") {
			return errTaskfleetOwnerBusy
		}
		view, err := cli.show(ctx, *r)
		if err != nil {
			return err
		}
		if err := view.admitsAction(verb, a.Target); err != nil {
			return err
		}
		if (verb == "send" || verb == "reply") && !s.launchPermitted(*r) {
			return errTaskfleetOwnerUnavailable
		}
		op := &taskfleetOwnerOperation{Key: a.ID, Verb: verb, Target: view.Caps.Target, Payload: a.Text, State: "unknown"}
		if verb == "send" || verb == "reply" {
			if err := s.recheck(ctx, *r); err != nil {
				return err
			}
			window, err := cli.snapshot(ctx, *r)
			if err != nil || !window.readable() || !window.boundTo(view.Caps.Target) || window.Status != view.Status {
				return errTaskfleetOwnerUnavailable
			}
		}
		if verb == "reply" {
			approval, err := s.approval(ctx, *r, view, cli)
			if err != nil || approval.ID != a.Approval {
				return errTaskfleetOwnerStale
			}
			op.Dialog = view.Caps.State.Dialog.ID
			op.Payload = "false"
			if *a.Allow {
				op.Payload = "true"
			}
		}
		if prior.isInput() && prior.holdsInput() {
			r.DisplacedInput = prior
		}
		r.Operation = op
		if saveTaskfleetOwnerRoute(d, *r, false) != nil {
			return errTaskfleetOwnerUnavailable
		}
		fenceErr := s.recheck(ctx, *r)
		if fenceErr != nil || (verb == "send" || verb == "reply") && !s.launchPermitted(*r) {
			op.State, op.Payload = "refused", ""
			if saveTaskfleetOwnerRoute(d, *r, false) != nil {
				return errTaskfleetOwnerUnavailable
			}
			if fenceErr != nil {
				return fenceErr
			}
			state = "refused"
			return s.recheck(ctx, *r)
		}
		err = cli.runOperation(ctx, d, *r, op, false)
		if definitiveTaskfleetOwnerRefusal(err) {
			op.State, op.Payload = "refused", ""
		}
		if saveTaskfleetOwnerRoute(d, *r, false) != nil || s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		state = op.State
		return err
	})
	return state, err
}

func definitiveTaskfleetOwnerRefusal(err error) bool {
	switch err {
	case taskfleetOwnerRefusal("conversation_target_stale"), taskfleetOwnerRefusal("conversation_policy_denied"),
		taskfleetOwnerRefusal("dialog_closed"), taskfleetOwnerRefusal("conversation_not_busy"), taskfleetOwnerRefusal("delivery_queue_full"),
		taskfleetOwnerRefusal("delivery_unavailable"):
		return true
	default:
		return false
	}
}

// Reconciliation takes no payload or target from the browser. The stored
// operation is either read through its receipt or retried with its exact
// original Stop/End argv; it never becomes a new action on the current turn.
func (s taskfleetOwnerScope) reconcile(ctx context.Context, id, operationID string, cli taskfleetOwnerCLI) (string, error) {
	state := ""
	err := s.withRoute(ctx, id, false, func(d *os.File, r *taskfleetOwnerRoute) error {
		op := r.Operation
		if r.DisplacedInput != nil && r.DisplacedInput.Key == operationID {
			op = r.DisplacedInput
		}
		if op == nil || op.Key != operationID || r.Run == "" || s.recheck(ctx, *r) != nil {
			return errTaskfleetOwnerUnavailable
		}
		view, err := cli.show(ctx, *r)
		if err != nil {
			return err
		}
		if op.State != "settled" && op.State != "refused" {
			if err := s.recheck(ctx, *r); err != nil {
				return err
			}
			if err := cli.runOperation(ctx, d, *r, op, true); err != nil {
				controlRefused := err == taskfleetOwnerRefusal("conversation_target_stale") || err == taskfleetOwnerRefusal("conversation_not_busy")
				if op.ReceiptSeq != 0 || op.isInput() || !controlRefused || view.Caps.Target.Epoch != op.Target.Epoch {
					return err
				}
				op.State = "refused"
			}
			if op.State == "acknowledged" && op.ReceiptSeq != 0 && view.Caps.Target.Revision > op.ReceiptSeq {
				if (op.Verb == "end" && view.projection() == "ended") ||
					(op.Verb == "stop" && view.Caps.Target.Epoch == op.Target.Epoch && (view.Caps.State.Phase == "idle" || view.Caps.State.Phase == "parking" || view.Caps.State.Phase == "parked")) {
					op.State = "settled"
				}
			}
			if saveTaskfleetOwnerRoute(d, *r, false) != nil {
				return errTaskfleetOwnerUnavailable
			}
		}
		if err := s.recheck(ctx, *r); err != nil {
			return err
		}
		state = op.State
		return nil
	})
	return state, err
}
