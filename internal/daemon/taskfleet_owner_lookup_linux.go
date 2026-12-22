//go:build linux

package daemon

import (
	"context"
	"encoding/json/v2"
)

type taskfleetOwnerLookup struct {
	Version    *int    `json:"conversation_contract_version"`
	Run        string  `json:"run_id"`
	Admission  string  `json:"admission"`
	Settlement *string `json:"settlement"`
	Request    *string `json:"request_id"`
	Sequence   *uint64 `json:"receipt_seq"`
	Generation *string `json:"resume_generation"`
	Reason     *string `json:"reason"`
}

// Neither input nor a substitute target is sent by reconciliation. The original
// operation resides in the daemon's route, including after a browser reload.
func (c taskfleetOwnerCLI) lookup(ctx context.Context, r taskfleetOwnerRoute, o *taskfleetOwnerOperation) error {
	if !o.valid() || !o.Target.matches(r.Run, c.home) {
		return errTaskfleetOwnerUnavailable
	}
	target, err := json.Marshal(o.Target)
	if err != nil {
		return errTaskfleetOwnerUnavailable
	}
	args := []string{"conversation-operation", r.Run, o.Verb, "--target=" + string(target)}
	if o.Verb != "resume" {
		args = append(args, "--idempotency-key="+o.Key)
	}
	if o.Verb == "reply" {
		args = append(args, "--dialog-id="+o.Dialog)
	}
	b, err := c.invoke(ctx, nil, nil, 64<<10, args...)
	if err != nil {
		return err
	}
	return o.applyLookup(b, r.Run)
}

func (o *taskfleetOwnerOperation) applyLookup(b []byte, run string) error {
	var q taskfleetOwnerLookup
	if decodeTaskfleetOwnerData(b, &q, true) != nil || !taskfleetOwnerV2(q.Version) || q.Run != run {
		return errTaskfleetOwnerUnavailable
	}
	settlement, request, gen, seq := "", "", "", uint64(0)
	if q.Settlement != nil {
		settlement = *q.Settlement
		if settlement == "" {
			return errTaskfleetOwnerUnavailable
		}
	}
	if q.Request != nil {
		request = *q.Request
		if !taskfleetOwnerUUID.MatchString(request) || !o.isInput() || o.Receipt != "" && o.Receipt != request {
			return errTaskfleetOwnerUnavailable
		}
	}
	if q.Sequence != nil {
		seq = *q.Sequence
		if seq <= o.Target.Revision || o.isInput() || o.ReceiptSeq != 0 && o.ReceiptSeq != seq {
			return errTaskfleetOwnerUnavailable
		}
	}
	if q.Generation != nil {
		gen = *q.Generation
		if !sessionIDPattern.MatchString(gen) || o.Verb != "resume" || gen == o.Target.Epoch.Generation || o.ResumeGeneration != "" && o.ResumeGeneration != gen {
			return errTaskfleetOwnerUnavailable
		}
	}
	state := "unknown"
	switch q.Admission {
	case "not_admitted":
		if request != "" || seq != 0 || gen != "" || settlement != "" || o.Receipt != "" || o.ReceiptSeq != 0 {
			return errTaskfleetOwnerUnavailable
		}
		state = "not_admitted"
	case "pending":
		if request == "" || settlement != "" {
			return errTaskfleetOwnerUnavailable
		}
		state = "pending"
	case "accepted":
		switch o.Verb {
		case "send":
			if request == "" {
				return errTaskfleetOwnerUnavailable
			}
			switch settlement {
			case "acknowledged":
				state = "acknowledged"
			case "completed", "failed", "rejected", "interrupted", "settled":
				state = "settled"
			default:
				return errTaskfleetOwnerUnavailable
			}
		case "reply":
			if request == "" || settlement != "sent_without_ack" {
				return errTaskfleetOwnerUnavailable
			}
			state = "written_unconfirmed"
		case "stop":
			switch settlement {
			case "":
				state = "acknowledged"
			case "completed", "failed", "rejected", "interrupted", "settled":
				state = "settled"
			default:
				return errTaskfleetOwnerUnavailable
			}
		case "end":
			switch settlement {
			case "":
				state = "acknowledged"
			case "ended":
				state = "settled"
			default:
				return errTaskfleetOwnerUnavailable
			}
		case "replace-supervisor":
			switch settlement {
			case "":
				state = "operator_required"
			case "same_invocation_verified", "parking_supervisor_verified":
				state = "settled"
			default:
				return errTaskfleetOwnerUnavailable
			}
		case "resume":
			if gen == "" {
				return errTaskfleetOwnerUnavailable
			}
			switch settlement {
			case "":
				state = "acknowledged"
			case "bound_session_verified":
				state = "settled"
			default:
				return errTaskfleetOwnerUnavailable
			}
		default:
			return errTaskfleetOwnerUnavailable
		}
		if !o.isInput() && seq == 0 {
			return errTaskfleetOwnerUnavailable
		}
	case "refused":
		if request == "" || settlement != "rejected" {
			return errTaskfleetOwnerUnavailable
		}
		state = "refused"
	case "retired":
		if request == "" || settlement != "withdrawn_before_dispatch" {
			return errTaskfleetOwnerUnavailable
		}
		state = "retired"
	case "uncertain":
		if seq != 0 || gen != "" || settlement != "" {
			return errTaskfleetOwnerUnavailable
		}
		state = "uncertain"
		// An incomplete journal must not erase already returned evidence.
	default:
		return errTaskfleetOwnerUnavailable
	}
	if request != "" {
		o.Receipt = request
	}
	if seq != 0 {
		o.ReceiptSeq = seq
	}
	if gen != "" {
		o.ResumeGeneration = gen
	}
	o.State, o.Admission, o.Settlement = state, q.Admission, settlement
	return nil
}
