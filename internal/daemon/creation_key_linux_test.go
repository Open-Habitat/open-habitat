//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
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
	created := reply.AgentID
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
	// A catalog read can name the creator before the next snapshot discovers
	// the native session; an unrelated handle does not inherit that proof.
	catalog := httptest.NewRecorder()
	c.list(catalog)
	var listed struct {
		Sessions []struct {
			AgentID     string `json:"agent_id"`
			CreationKey string `json:"creation_key"`
		} `json:"sessions"`
	}
	if err := json.Unmarshal(catalog.Body.Bytes(), &listed); err != nil {
		t.Fatal(err)
	}
	byID := make(map[string]string)
	for _, session := range listed.Sessions {
		byID[session.AgentID] = session.CreationKey
	}
	if plainKey, found := byID[reply.AgentID]; byID[created] != key || !found || plainKey != "" {
		t.Fatalf("catalog creation evidence: %v", byID)
	}
	bad := h.post(c.create, fmt.Sprintf(`{"workspace_id":%q,"creation_key":"not-a-uuid"}`, h.workspace))
	if bad.Code != http.StatusBadRequest {
		t.Fatalf("invalid creation key: %d %s", bad.Code, bad.Body.String())
	}
}
