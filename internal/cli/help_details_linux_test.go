//go:build linux

package cli

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/host"
)

func helpDataForTest(t *testing.T, path string) map[string]any {
	t.Helper()
	out, err := commandHelp(strings.Fields(path))
	if err != nil {
		t.Fatalf("%s: %v", path, err)
	}
	return out.(map[string]any)["data"].(map[string]any)
}

func helpAllText(data map[string]any) string {
	var parts []string
	if d, ok := data["description"].(string); ok {
		parts = append(parts, d)
	}
	for _, raw := range data["flags"].([]any) {
		parts = append(parts, raw.(map[string]any)["description"].(string))
	}
	for _, field := range []string{"input", "reply", "if_reply_lost", "refusals"} {
		if lines, ok := data[field].([]string); ok {
			parts = append(parts, lines...)
		}
	}
	return strings.Join(parts, "\n")
}

func hasWord(text, word string) bool {
	pattern := `(^|[^A-Za-z0-9_])` + regexp.QuoteMeta(word) + `([^A-Za-z0-9_]|$)`
	return regexp.MustCompile(pattern).MatchString(text)
}

func TestHelpDetailsAppearInTextAndJSON(t *testing.T) {
	for path, detail := range helpDetailsByPath {
		t.Run(path, func(t *testing.T) {
			out, err := commandHelp(strings.Fields(path))
			if err != nil {
				t.Fatal(err)
			}
			data := out.(map[string]any)["data"].(map[string]any)
			want := map[string][]string{
				"input":         detail.Input,
				"reply":         detail.Reply,
				"if_reply_lost": detail.Lost,
				"refusals":      detail.Refusals,
			}
			for field, lines := range want {
				got, ok := data[field].([]string)
				if !ok || !slices.Equal(got, lines) {
					t.Errorf("JSON %s = %#v, want %#v", field, data[field], lines)
				}
			}
			raw, err := json.Marshal(out)
			if err != nil {
				t.Fatal(err)
			}
			var decoded struct {
				Data map[string]json.RawMessage `json:"data"`
			}
			if err := json.Unmarshal(raw, &decoded); err != nil {
				t.Fatal(err)
			}
			for _, field := range []string{"input", "reply", "if_reply_lost", "refusals"} {
				var lines []string
				if err := json.Unmarshal(decoded.Data[field], &lines); err != nil || lines == nil {
					t.Errorf("encoded %s is not an array: %s (%v)", field, decoded.Data[field], err)
				}
			}
			rendered := helpText(out)
			exampleAt := strings.Index(rendered, "Example: ")
			if exampleAt < 0 {
				t.Fatal("no example in help")
			}
			for _, heading := range []string{"Input", "Reply", "If the reply is lost", "Refusals"} {
				at := strings.Index(rendered, "\n"+heading+":\n")
				if at < 0 {
					continue
				}
				if at < exampleAt {
					t.Errorf("%s heading printed before example", heading)
				}
			}
			if at := strings.Index(rendered, "\nInput:\n"); at >= 0 {
				end := strings.Index(rendered[at:], "Exit codes:")
				if end > 0 {
					for _, line := range strings.Split(rendered[at:at+end], "\n") {
						if len(line) > 82 {
							t.Errorf("unwrapped detail line (%d): %q", len(line), line)
						}
					}
				}
			}
		})
	}
}

func TestHelpWrapText(t *testing.T) {
	lines := wrapHelpText("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen", 30)
	if len(lines) < 2 {
		t.Fatalf("did not wrap: %q", lines)
	}
	for _, line := range lines {
		if len(line) > 30 {
			t.Fatalf("line too long: %q", line)
		}
	}
}

func TestHelpJSONDetailFieldsAreAlwaysArrays(t *testing.T) {
	for _, path := range []string{"agent environment show", "agent file remove"} {
		out, err := commandHelp(strings.Fields(path))
		if err != nil {
			t.Fatal(err)
		}
		raw, _ := json.Marshal(out)
		var decoded struct {
			Data map[string]json.RawMessage `json:"data"`
		}
		if json.Unmarshal(raw, &decoded) != nil {
			t.Fatal("invalid help JSON")
		}
		for _, field := range []string{"input", "reply", "if_reply_lost", "refusals"} {
			var lines []string
			if err := json.Unmarshal(decoded.Data[field], &lines); err != nil || lines == nil {
				t.Errorf("%s: %s = %s, want an array", path, field, decoded.Data[field])
			}
		}
	}
}

func TestDoctorTrialDryRunHelpSaysPreview(t *testing.T) {
	old := doctorRepair
	doctorRepair = func(context.Context, host.UpgradeRequest) (host.UpgradeResult, error) {
		return host.UpgradeResult{}, nil
	}
	defer func() { doctorRepair = old }()
	data := helpDataForTest(t, "doctor")
	for _, raw := range data["flags"].([]any) {
		flag := raw.(map[string]any)
		if flag["long"] == "--dry-run" {
			if desc := flag["description"].(string); !strings.Contains(desc, "Preview only") {
				t.Fatalf("trial doctor --dry-run help = %q", desc)
			}
			return
		}
	}
	t.Fatal("trial doctor help lacks --dry-run")
}
func TestHelpDryRunStatesAreStated(t *testing.T) {
	for _, spec := range helpSpecs {
		if !slices.Contains(spec.flags, "--dry-run") {
			continue
		}
		t.Run(spec.path, func(t *testing.T) {
			data := helpDataForTest(t, spec.path)
			for _, raw := range data["flags"].([]any) {
				flag := raw.(map[string]any)
				if flag["long"] != "--dry-run" {
					continue
				}
				desc := flag["description"].(string)
				if dryRunPreviewPaths[spec.path] {
					if !strings.Contains(desc, "Preview only") {
						t.Fatalf("previewing dry-run not stated: %q", desc)
					}
				} else if !strings.Contains(desc, "dry_run_unsupported") {
					t.Fatalf("refused dry-run not stated: %q", desc)
				}
				return
			}
			t.Fatal("--dry-run flag missing from help")
		})
	}
}

// Every command whose decoder accepts protected JSON must name the fields it
// accepts in its printed help. The payloads go through the real parsers first.
func TestJSONInputHelpNamesDecoderFields(t *testing.T) {
	id := "20261021T120000.000000001"
	integrationPayload := `{"provider":"imap","address":"a@example.test","server":"imap.example.test","port":993,"security":"tls","username":"u","password":"secret","smtp_server":"smtp.example.test","smtp_port":587,"smtp_security":"starttls","url":"https://dav.example.test/"}`
	loginCreatePayload := `{"provider":"google","address":"a@example.test","level":"read","tenant_id":"00000000-0000-0000-0000-000000000001"}`
	allRecap := `{"level":"standard","delay_seconds":180,"model":null,"words":40,"next_words":12,"messages":64,"history_tokens":16000,"message_tokens":1000,"response_tokens":512,"first_after_turns":1}`
	cases := []struct {
		path     string
		parse    func([]string, string) error
		payloads []string
	}{
		{"agent question answer", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"request_id":"q1","value":false}`}},
		{"agent question cancel", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"request_id":"q1"}`}},
		{"agent integration-login create", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{loginCreatePayload}},
		{"agent integration-login update", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{
			`{"attempt_id":"` + id + `","redirect_url":"http://127.0.0.1/?code=x"}`,
			`{"attempt_id":"` + id + `","folders":["drive"]}`,
		}},
		{"agent integration-login delete", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"attempt_id":"` + id + `"}`}},
		{"agent claude-login update", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"attempt_id":"` + id + `","code":"code"}`}},
		{"agent claude-login delete", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"attempt_id":"` + id + `"}`}},
		{"agent google-login update", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"attempt_id":"` + id + `","callback_url":"http://127.0.0.1:41000/cb?code=x"}`}},
		{"agent google-login delete", func(a []string, body string) error {
			_, err := parseAgentLoginRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"attempt_id":"` + id + `"}`}},
		{"agent integration-account create", func(a []string, body string) error {
			_, err := parseIntegrationRequest(a, strings.NewReader(body))
			return err
		}, []string{integrationPayload}},
		{"agent integration-account update", func(a []string, body string) error {
			_, err := parseIntegrationRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"provider":"imap","address":"a@example.test","password":"secret"}`}},
		{"agent integration-account delete", func(a []string, body string) error {
			_, err := parseIntegrationRequest(a, strings.NewReader(body))
			return err
		}, []string{`{"provider":"microsoft","address":"a@example.test","tenant_id":"00000000-0000-0000-0000-000000000001","delete_directories":false}`}},
		{"agent recap-settings update", func(a []string, body string) error {
			_, err := parseIntegrationRequest(a, strings.NewReader(body))
			return err
		}, []string{allRecap}},
	}
	for _, tc := range cases {
		t.Run(tc.path, func(t *testing.T) {
			args := append(strings.Fields(strings.TrimPrefix(tc.path, "agent ")), "--input-file", "-")
			if strings.HasPrefix(tc.path, "agent question ") {
				args = append(args, "--conversation", "pi:00000000-0000-4000-8000-000000000001")
			}
			fields := map[string]bool{}
			for _, payload := range tc.payloads {
				if err := tc.parse(args, payload); err != nil {
					t.Fatalf("decoder refused payload %s: %v", payload, err)
				}
				var got map[string]any
				if err := json.Unmarshal([]byte(payload), &got); err != nil {
					t.Fatal(err)
				}
				for field := range got {
					fields[field] = true
				}
			}
			key := strings.TrimPrefix(tc.path, "agent ")
			for _, field := range agentLoginJSONFields[key] {
				fields[field] = true
			}
			for _, field := range integrationAccountJSONFields[key] {
				fields[field] = true
			}
			if len(fields) == 0 {
				t.Fatalf("no decoder fields for %s", tc.path)
			}
			text := helpAllText(helpDataForTest(t, tc.path))
			for field := range fields {
				if !hasWord(text, field) {
					t.Errorf("help does not name JSON field %q", field)
				}
			}
		})
	}
	tested := map[string]bool{}
	for _, tc := range cases {
		tested[strings.TrimPrefix(tc.path, "agent ")] = true
	}
	for key := range agentLoginJSONFields {
		if !tested[key] {
			t.Errorf("decoder allowlist %q has no help test case", key)
		}
	}
	for key := range integrationAccountJSONFields {
		if !tested[key] {
			t.Errorf("decoder allowlist %q has no help test case", key)
		}
	}
	// Slack's session file is JSON too, decoded in agentSlackKey.
	slackHelp := helpAllText(helpDataForTest(t, "agent slack-key list"))
	for _, field := range []string{"session", "csrf"} {
		if !hasWord(slackHelp, field) {
			t.Errorf("slack-key help does not name session file field %q", field)
		}
	}
}

func readContract(t *testing.T, name string) map[string]any {
	t.Helper()
	b, err := os.ReadFile(filepath.Join("..", "..", "contracts", "v1", name))
	if err != nil {
		t.Fatal(err)
	}
	var doc map[string]any
	if err := json.Unmarshal(b, &doc); err != nil {
		t.Fatal(err)
	}
	return doc
}

func walkMap(v any, path ...string) any {
	for _, key := range path {
		m, ok := v.(map[string]any)
		if !ok {
			return nil
		}
		v = m[key]
	}
	return v
}

func TestRecapSettingsHelpMatchesContract(t *testing.T) {
	schema := readContract(t, "recap-settings.schema.json")
	props, ok := walkMap(schema, "$defs", "settings", "properties").(map[string]any)
	if !ok {
		t.Fatal("settings properties missing")
	}
	help := helpAllText(helpDataForTest(t, "agent recap-settings update"))
	for name, raw := range props {
		if !hasWord(help, name) {
			t.Errorf("help does not name %s", name)
		}
		prop := raw.(map[string]any)
		if enum, ok := prop["enum"].([]any); ok {
			for _, v := range enum {
				if !hasWord(help, fmt.Sprint(v)) {
					t.Errorf("help omits level value %v", v)
				}
			}
		}
		min, hasMin := prop["minimum"].(float64)
		max, hasMax := prop["maximum"].(float64)
		if hasMin && hasMax {
			bounds := fmt.Sprintf("%d–%d", int(min), int(max))
			if !strings.Contains(help, bounds) {
				t.Errorf("help omits %s bounds %s", name, bounds)
			}
		}
	}
	if !strings.Contains(help, "Fable") || !strings.Contains(help, "Opus") {
		t.Error("help omits the refused recap model families")
	}
}

func TestHelpClosedValueListsMatchContracts(t *testing.T) {
	checkFlagValues := func(path, flagName string, want any) {
		t.Helper()
		data := helpDataForTest(t, path)
		for _, raw := range data["flags"].([]any) {
			flag := raw.(map[string]any)
			if flag["long"] != flagName {
				continue
			}
			got, ok := flag["possible_values"].([]string)
			if !ok {
				t.Fatalf("%s %s has no possible_values", path, flagName)
			}
			var expected []string
			switch v := want.(type) {
			case []any:
				for _, item := range v {
					expected = append(expected, fmt.Sprint(item))
				}
			case []string:
				expected = v
			}
			slices.Sort(got)
			slices.Sort(expected)
			if !slices.Equal(got, expected) {
				t.Errorf("%s %s values %v do not match contract %v", path, flagName, got, expected)
			}
			return
		}
		t.Fatalf("%s %s missing", path, flagName)
	}
	section := readContract(t, "agent-section.schema.json")
	checkFlagValues("agent section update", "--section", walkMap(section, "$defs", "request", "properties", "section", "enum"))
	show := readContract(t, "agent-show.schema.json")
	checkFlagValues("agent place show", "--target", walkMap(show, "$defs", "target", "enum"))
	message := readContract(t, "agent-message-sent.schema.json")
	checkFlagValues("agent message create", "--delivery", walkMap(message, "properties", "delivery", "enum"))
	schedule := readContract(t, "agent-schedule.schema.json")
	checkFlagValues("agent schedule create", "--every", walkMap(schedule, "$defs", "schedule", "properties", "every", "enum"))
	checkFlagValues("agent schedule create", "--notify", walkMap(schedule, "$defs", "schedule", "properties", "notify", "enum"))
	// --state accepts only the states an agent may set; contract-only paused_after_failures is not settable.
	allStates := walkMap(schedule, "$defs", "schedule", "properties", "state", "enum").([]any)
	settables := []string{}
	for _, v := range allStates {
		if s := fmt.Sprint(v); s != "paused_after_failures" {
			settables = append(settables, s)
		}
	}
	checkFlagValues("agent schedule update", "--state", settables)
}
