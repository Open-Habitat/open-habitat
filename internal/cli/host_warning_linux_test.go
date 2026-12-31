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
	const declaration = `"profiles": ["core", "integrations", "native-build", "uv"]`
	warning := host.Warning{
		Code:          "release_profile_dependency_not_declared",
		Message:       "Profile uv requires native-build, which is not listed in site.json.",
		FixSuggestion: "Replace the profiles entry in site.json with " + declaration + "; then run host check and host plan again.",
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
		{"doctor", host.DoctorReport{Findings: []host.Finding{{
			Outcome: "blocked", Condition: "release.profile.native-build", Reason: "dependency_not_declared",
			Effect: warning.Message, FixSuggestion: warning.FixSuggestion,
		}}}},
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
			for _, want := range []string{warning.Message, declaration} {
				if !strings.Contains(text.String(), want) {
					t.Fatalf("human error lacks %q: %s", want, text.String())
				}
			}
		})
	}
}
