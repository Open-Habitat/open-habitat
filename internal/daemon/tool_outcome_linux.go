//go:build linux

package daemon

import (
	_ "embed"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/open-habitat/open-habitat/internal/tooloutcome"
)

//go:embed tool-outcome-extension.mjs
var toolOutcomeExtension []byte

func installToolOutcomeExtension(dir string) (string, error) {
	path := filepath.Join(dir, "tool-outcome-extension.mjs")
	return path, os.WriteFile(path, toolOutcomeExtension, 0600)
}

// Only bounded markers copied by Habitat's Pi hook cross into live events or
// history. A codemode script that caught an error can succeed while the
// nested call's outcome remains uncertain. Its output is never evidence.
func projectedToolOutcomes(raw json.RawMessage, name string, failed bool) []string {
	if name != "codemode" && (!failed || !strings.HasPrefix(name, "mcp__")) {
		return nil
	}
	var result struct {
		Details struct {
			Outcomes []string `json:"open-habitat/tool-outcome"`
		} `json:"details"`
	}
	if json.Unmarshal(raw, &result) != nil || len(result.Details.Outcomes) > 9 {
		return nil
	}
	var out []string
	for _, outcome := range result.Details.Outcomes {
		switch outcome {
		case tooloutcome.MicrosoftWrite, tooloutcome.MicrosoftRead, tooloutcome.MicrosoftStart, tooloutcome.MicrosoftQueue:
			if name != "codemode" && !strings.HasPrefix(name, "mcp__ms") {
				continue
			}
		case tooloutcome.MicrosoftNotAllowed, tooloutcome.MicrosoftNotGranted, tooloutcome.MicrosoftSignInRequired:
			if name != "codemode" && !strings.HasPrefix(name, "mcp__ms_protected__") {
				continue
			}
		case tooloutcome.SignalDelivery, tooloutcome.WhatsAppDelivery:
			if name != "codemode" && !strings.HasSuffix(name, "__send_message") {
				continue
			}
		default:
			continue
		}
		if !slices.Contains(out, outcome) {
			out = append(out, outcome)
		}
	}
	return out
}
