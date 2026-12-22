//go:build linux

package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json/v2"
	"time"
)

type taskfleetOwnerApproval struct {
	ID         string          `json:"id"`
	Permission *permissionView `json:"permission"`
}

// Read and answer only the exact current typed confirmation. A stop changes
// the revision, a resume changes the epoch, and a policy withdrawal invalidates
// the question even if the native UI still has it open.
func (s taskfleetOwnerScope) approval(ctx context.Context, r taskfleetOwnerRoute, view *taskfleetOwnerRun, cli taskfleetOwnerCLI) (*taskfleetOwnerApproval, error) {
	state := view.Caps.State
	if state.Dialog == nil || state.Turn == nil || *state.Turn == "" || !taskfleetOwnerUUID.MatchString(state.Instruction) ||
		!taskfleetOwnerUUID.MatchString(state.Dialog.ID) || !state.Dialog.Deadline.After(time.Now()) ||
		view.projection() != "busy" || !view.Caps.Features.Questions || !s.launchPermitted(r) || s.recheck(ctx, r) != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	b, err := cli.invoke(ctx, nil, nil, 64<<10, "dialog", r.Run, state.Dialog.ID)
	if err != nil {
		return nil, err
	}
	var reply struct {
		ID         string    `json:"id"`
		Node       string    `json:"node_id"`
		Attempt    *uint32   `json:"attempt"`
		Generation string    `json:"generation"`
		Deadline   time.Time `json:"deadline"`
		Answer     struct {
			Kind string `json:"kind"`
		} `json:"answer"`
		Detail struct {
			Title   string `json:"title"`
			Message string `json:"message"`
		} `json:"detail"`
		Target       taskfleetOwnerTarget `json:"target"`
		GrantAllowed *bool                `json:"grant_allowed"`
	}
	if decodeTaskfleetOwnerData(b, &reply, true) != nil || reply.ID != state.Dialog.ID || reply.Node != "n-0001" || reply.Target != view.Caps.Target ||
		reply.Attempt == nil || *reply.Attempt != reply.Target.Epoch.Attempt || reply.Generation != reply.Target.Epoch.Generation || reply.Answer.Kind != "confirm" ||
		(taskfleetOwnerV2(view.Caps.Version) && reply.GrantAllowed == nil) || (reply.GrantAllowed != nil && !*reply.GrantAllowed) ||
		!reply.Deadline.Equal(state.Dialog.Deadline) || !reply.Deadline.After(time.Now()) {
		return nil, errTaskfleetOwnerUnavailable
	}
	_, permission := permissionRequest("confirm", reply.Detail.Title)
	if permission == nil || s.recheck(ctx, r) != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	// Recheck the latest run observation since a Taskfleet Stop or revocation
	// can happen outside this daemon's request slot.
	latest, err := cli.show(ctx, r)
	if err != nil || latest.projection() != "busy" || latest.Caps.Target != reply.Target || !latest.Caps.Features.Questions ||
		!s.launchPermitted(r) || s.recheck(ctx, r) != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	approvalBinding, err := json.Marshal([]any{r.ID, reply.ID, reply.Target, state.Instruction, *state.Turn})
	if err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	sum := sha256.Sum256(approvalBinding)
	return &taskfleetOwnerApproval{ID: hex.EncodeToString(sum[:]), Permission: permission}, nil
}
