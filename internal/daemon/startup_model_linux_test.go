//go:build linux

package daemon

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"

	"github.com/open-habitat/open-habitat/internal/core"
)

func TestPiModelListConversationStartsWithNamedModel(t *testing.T) {
	p, home, _ := piModelListFixture(t)
	dir := filepath.Join(home, ".pi", "agent")
	writeSettings := func(enabled string) {
		t.Helper()
		body := fmt.Sprintf(`{"enabledModels":%s,"defaultProvider":"openai-codex","defaultModel":"gpt-99.2-sol","defaultThinkingLevel":"medium"}`, enabled)
		if err := os.WriteFile(filepath.Join(dir, "settings.json"), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	c := &ConversationController{home: home, runtime: &core.PiRuntimeConfig{Node: p.Node, Entry: p.Entry, Manifest: p.Manifest}}
	for _, enabled := range []string{`["openai-codex/gpt-6.1-sol","openai-codex/gpt-6.1-astra"]`, `["openai-codex/gpt-6.1-luna","openai-codex/gpt-6.1-astra"]`} {
		writeSettings(enabled)
		choice, err := c.defaultStartupChoice(context.Background())
		if err != nil || choice == nil || choice.Provider != "openai-codex" || choice.Model != "gpt-99.2-sol" || choice.Thinking != "medium" {
			t.Fatalf("startup choice for %s: %+v %v", enabled, choice, err)
		}
	}

	h := newHeldHarness(t)
	heldSettings := filepath.Join(h.root, ".pi", "agent")
	if err := os.MkdirAll(heldSettings, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(heldSettings, "settings.json"), []byte(`{"enabledModels":["openai-codex/luna-fixture"],"defaultProvider":"openai-codex","defaultModel":"gpt-99.2-sol","defaultThinkingLevel":"medium"}`), 0600); err != nil {
		t.Fatal(err)
	}
	held, stop := h.daemon()
	defer stop()
	id := h.create(held)
	held.mu.Lock()
	first := held.sessions[id].startupChoice
	held.mu.Unlock()
	if first == nil || first.Model != "gpt-99.2-sol" || first.Thinking != "medium" {
		t.Fatalf("conversation not named with Pi default: %+v", first)
	}
	if err := os.WriteFile(filepath.Join(heldSettings, "settings.json"), []byte(`{"enabledModels":["openai-codex/astra-fixture","openai-codex/sol-fixture"],"defaultProvider":"openai-codex","defaultModel":"gpt-99.2-sol","defaultThinkingLevel":"medium"}`), 0600); err != nil {
		t.Fatal(err)
	}
	id2 := h.create(held)
	held.mu.Lock()
	second := held.sessions[id2].startupChoice
	held.mu.Unlock()
	if second == nil || second.Model != "gpt-99.2-sol" || second.Thinking != "medium" {
		t.Fatalf("reordered list changed new conversation model: %+v", second)
	}
}
