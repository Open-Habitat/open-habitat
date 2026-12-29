//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/host"
)

func TestHostBlockedEnvelopeCarriesResultWarnings(t *testing.T) {
	warning := host.Warning{
		Code:          "release_profile_archive_missing",
		Message:       "The release archive native-build-linux-amd64.tar.gz for profile native-build (required by uv) is missing from the release directory.",
		FixSuggestion: "Add native-build to profiles and run the \"Download and verify a release\" step in docs/operations.md again; then run host check and host plan again.",
	}
	inspection := host.Inspection{Warnings: []host.Warning{warning}}
	cases := []struct {
		name   string
		result any
	}{
		{"check", inspection},
		{"plan", host.Plan{Inspection: inspection}},
		{"apply", host.ApplyResult{Plan: host.Plan{Inspection: inspection}, Warnings: []host.Warning{warning}}},
		{"apply plan fallback", host.ApplyResult{Plan: host.Plan{Inspection: inspection}}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			ce := hostBlocked("host_"+tc.name+"_blocked", "blocked", tc.result)
			var envelope struct {
				Warnings []host.Warning `json:"warnings"`
			}
			if err := json.Unmarshal(ce.result, &envelope); err != nil {
				t.Fatal(err)
			}
			if len(envelope.Warnings) != 1 || envelope.Warnings[0] != warning {
				t.Fatalf("warnings = %+v", envelope.Warnings)
			}
			var text bytes.Buffer
			if code := emitError(ce, options{}, &text); code != 1 {
				t.Fatalf("code = %d", code)
			}
			for _, want := range []string{"native-build", "uv", "Download and verify a release"} {
				if !strings.Contains(text.String(), want) {
					t.Fatalf("human error lacks %q: %s", want, text.String())
				}
			}
		})
	}
}
