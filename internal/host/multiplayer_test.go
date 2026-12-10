package host

import "testing"

func TestMultiplayerPolicy(t *testing.T) {
	for _, tc := range []struct {
		name   string
		policy Multiplayer
		valid  bool
	}{
		{"openai", Multiplayer{"openai", "/etc/open-habitat/multiplayer.key", []string{"gpt-example"}, "gpt-example"}, true},
		{"anthropic", Multiplayer{"anthropic", "/etc/open-habitat/multiplayer.key", []string{"claude-sonnet-4-6", "claude-example"}, "claude-sonnet-4-6"}, true},
		{"missing provider", Multiplayer{"", "/etc/open-habitat/multiplayer.key", []string{"gpt-example"}, "gpt-example"}, false},
		{"unsupported provider", Multiplayer{"openai-codex", "/etc/open-habitat/multiplayer.key", []string{"gpt-example"}, "gpt-example"}, false},
		{"inline key", Multiplayer{"openai", "sk-example-not-a-path", []string{"gpt-example"}, "gpt-example"}, false},
		{"noncanonical path", Multiplayer{"openai", "/etc/../multiplayer.key", []string{"gpt-example"}, "gpt-example"}, false},
		{"empty", Multiplayer{"openai", "/etc/open-habitat/multiplayer.key", nil, "gpt-example"}, false},
		{"duplicate", Multiplayer{"openai", "/etc/open-habitat/multiplayer.key", []string{"gpt-example", "gpt-example"}, "gpt-example"}, false},
		{"missing default", Multiplayer{"openai", "/etc/open-habitat/multiplayer.key", []string{"gpt-example"}, "gpt-other"}, false},
		{"invalid model", Multiplayer{"openai", "/etc/open-habitat/multiplayer.key", []string{"gpt example"}, "gpt example"}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if err := tc.policy.validate(); (err == nil) != tc.valid {
				t.Fatalf("validate: %v, valid want %t", err, tc.valid)
			}
		})
	}
}
