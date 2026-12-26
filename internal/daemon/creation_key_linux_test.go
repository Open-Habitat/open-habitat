//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
)

func TestConversationCreateKeepsCreationKey(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	const key = "11111111-2222-4333-8444-555555555555"
	w := h.post(c.create, fmt.Sprintf(`{"workspace_id":%q,"creation_key":%q}`, h.workspace, key))
	if w.Code != 200 {
		t.Fatalf("create: %d %s", w.Code, w.Body.String())
	}
	var reply struct {
		AgentID string `json:"agent_id"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	origin, err := peekBrowserOrigin(h.root, strings.TrimPrefix(reply.AgentID, "pi:"))
	if err != nil || origin.CreationKey != key {
		t.Fatalf("creation key not kept: %+v %v", origin, err)
	}
	// A request without the key still works and leaves no creation key.
	plain := h.post(c.create, fmt.Sprintf(`{"workspace_id":%q}`, h.workspace))
	if plain.Code != 200 {
		t.Fatalf("old request: %d %s", plain.Code, plain.Body.String())
	}
	if err := json.Unmarshal(plain.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	origin, err = peekBrowserOrigin(h.root, strings.TrimPrefix(reply.AgentID, "pi:"))
	if err != nil || origin.CreationKey != "" {
		t.Fatalf("unexpected creation key: %+v %v", origin, err)
	}
	bad := h.post(c.create, fmt.Sprintf(`{"workspace_id":%q,"creation_key":"not-a-uuid"}`, h.workspace))
	if bad.Code != http.StatusBadRequest {
		t.Fatalf("invalid creation key: %d %s", bad.Code, bad.Body.String())
	}
}
