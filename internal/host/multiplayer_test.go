package host

import "testing"

func TestMultiplayerPolicy(t *testing.T) {
	for _, tc := range []struct {
		name   string
		policy Multiplayer
		valid  bool
	}{
		{"single", Multiplayer{"/etc/open-habitat/multiplayer.key", []string{"gpt-example"}, "gpt-example"}, true},
		{"multiple", Multiplayer{"/etc/open-habitat/multiplayer.key", []string{"gpt-example", "gpt-example-2"}, "gpt-example-2"}, true},
		{"inline key", Multiplayer{"sk-example-not-a-path", []string{"gpt-example"}, "gpt-example"}, false},
		{"noncanonical path", Multiplayer{"/etc/../multiplayer.key", []string{"gpt-example"}, "gpt-example"}, false},
		{"empty", Multiplayer{"/etc/open-habitat/multiplayer.key", nil, "gpt-example"}, false},
		{"duplicate", Multiplayer{"/etc/open-habitat/multiplayer.key", []string{"gpt-example", "gpt-example"}, "gpt-example"}, false},
		{"missing default", Multiplayer{"/etc/open-habitat/multiplayer.key", []string{"gpt-example"}, "gpt-other"}, false},
		{"invalid model", Multiplayer{"/etc/open-habitat/multiplayer.key", []string{"gpt example"}, "gpt example"}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if err := tc.policy.validate(); (err == nil) != tc.valid {
				t.Fatalf("validate: %v, valid want %t", err, tc.valid)
			}
		})
	}
}
