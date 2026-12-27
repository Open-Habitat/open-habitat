package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/replyblock"
)

type replyDisplayHint struct {
	Tip     string `json:"tip"`
	Window  int    `json:"window"`
	Unshown *int   `json:"trailing_unshown"`
}

// Read this only for an ordinary send, before admission can turn a steer
// into a send. A hint is never needed to admit the person's message.
func parseReplyDisplay(raw json.RawMessage, ordinary bool, text string) *replyDisplayHint {
	if !ordinary || len(raw) == 0 || strings.HasPrefix(strings.TrimSpace(text), "/") {
		return nil
	}
	var h replyDisplayHint
	dec := json.NewDecoder(strings.NewReader(string(raw)))
	dec.DisallowUnknownFields()
	if dec.Decode(&h) != nil || !replyblock.ValidKey(h.Tip) || h.Window < 1 || h.Window > 5 || h.Unshown == nil || *h.Unshown < 0 || *h.Unshown > h.Window {
		return nil
	}
	return &h
}

func bindReplyDisplay(s *conversation, h *replyDisplayHint) *replyDisplayHint {
	if h == nil || s.state != "idle" || s.runActive || !s.settled || len(s.held)+len(s.guestHeld)+len(s.queueSteering)+len(s.queueFollowUp) != 0 || s.settlement["state"] != "settled" || s.settlement["native_key"] != h.Tip {
		return nil
	}
	return h
}

func (c *ConversationController) privateReplyDisplay(id string) bool {
	if !experimentOn(c.home, "reply-display-hint") {
		return false
	}
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	record, err := loadMembership(c.home)
	return err == nil && record.Conversations["pi:"+id] == nil
}

type promptReplyDisplay struct {
	*replyDisplayHint
	session string
}

// Pi's native prompt RPC has no context field. Lease a one-shot hint to
// the companion under the same request slot as the native prompt. Neither
// the RPC message text nor any native history entry carries it. If clearing
// the lease is uncertain, it must expire before another prompt can use it.
func (p *piRPC) stageReplyDisplay(h promptReplyDisplay, message, rpcID string, deadline time.Time) func() {
	if h.replyDisplayHint == nil || p.processSocket == "" {
		return func() {}
	}
	expires := time.Now().Add(2 * time.Second)
	return p.stagePromptLease(map[string]any{
		"op": "reply_display_stage", "session_id": h.session, "generation": p.processGeneration,
		"rpc_id": rpcID, "tip": h.Tip, "window": h.Window, "trailing_unshown": *h.Unshown,
		"digest": fmt.Sprintf("%x", sha256.Sum256([]byte(message))), "expires_ms": expires.UnixMilli(),
	}, "reply_display_clear", rpcID, deadline, expires)
}

func (p *piRPC) stagePromptLease(request map[string]any, clearOp, rpcID string, deadline, expires time.Time) func() {
	stage, cancel := context.WithTimeout(context.Background(), min(time.Until(deadline), 350*time.Millisecond))
	var result struct{ Staged bool }
	err := p.processRequest(stage, request, &result)
	cancel()
	if err == nil && !result.Staged {
		return func() {}
	}
	return func() {
		if !time.Now().Before(expires) {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), min(time.Until(expires), 350*time.Millisecond))
		defer cancel()
		var clear struct{ Cleared bool }
		if p.processRequest(ctx, map[string]any{"op": clearOp, "rpc_id": rpcID}, &clear) != nil || !clear.Cleared {
			time.Sleep(time.Until(expires))
		}
	}
}
