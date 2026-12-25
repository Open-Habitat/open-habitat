//go:build linux

package daemon

import (
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/contracts"
)

func webQuotedFields(t *testing.T, path, field string) []string {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	re := regexp.MustCompile(`(?m)^\s+` + field + `:\s*"([^"]*)"`)
	found := re.FindAllStringSubmatch(string(data), -1)
	out := make([]string, 0, len(found))
	for _, m := range found {
		out = append(out, m[1])
	}
	return out
}

// The launch part must call the rail's sections what the web interface calls
// them in every shipped language. Reading the browser's own catalogs keeps the
// two lists from drifting apart.
func TestInterfaceNamesFollowWeb(t *testing.T) {
	text := filepath.Join("..", "..", "web", "src", "text")
	fiYour := webQuotedFields(t, filepath.Join(text, "navigation.ts"), "yourTurn")
	fiRunning := webQuotedFields(t, filepath.Join(text, "navigation.ts"), "running")
	fiQuiet := webQuotedFields(t, filepath.Join(text, "quietRail.ts"), "title")
	if len(fiYour) != 2 || len(fiRunning) != 2 || len(fiQuiet) != 2 {
		t.Fatalf("web catalogs changed shape: yourTurn=%v running=%v quiet=%v", fiYour, fiRunning, fiQuiet)
	}
	web := map[string]interfaceName{
		"fi":    {"", fiYour[0], fiRunning[0], fiQuiet[0]},
		"en":    {"", fiYour[1], fiRunning[1], fiQuiet[1]},
		"en-US": {"", fiYour[1], fiRunning[1], fiQuiet[1]},
		"en-GB": {"", fiYour[1], fiRunning[1], fiQuiet[1]},
	}
	for _, tag := range []string{"zh-CN", "zh-TW", "ja"} {
		dir := filepath.Join(text, "locales", tag)
		your := webQuotedFields(t, filepath.Join(dir, "navigation.ts"), "yourTurn")
		running := webQuotedFields(t, filepath.Join(dir, "navigation.ts"), "running")
		quiet := webQuotedFields(t, filepath.Join(dir, "quietRail.ts"), "title")
		if len(your) != 1 || len(running) != 1 || len(quiet) != 1 {
			t.Fatalf("%s catalogs changed shape: yourTurn=%v running=%v quiet=%v", tag, your, running, quiet)
		}
		web[tag] = interfaceName{"", your[0], running[0], quiet[0]}
	}
	for _, tag := range contracts.V1LanguageChoices {
		if tag == "system" {
			continue
		}
		want, ok := web[tag]
		if !ok {
			t.Fatalf("shipped language %s has no web names in this test", tag)
		}
		got, ok := interfaceNames[tag]
		if !ok {
			t.Errorf("shipped language %s has no launch names", tag)
			continue
		}
		if got.yours != want.yours || got.running != want.running || got.quiet != want.quiet {
			t.Errorf("%s: launch names %q/%q/%q, web names %q/%q/%q", tag, got.yours, got.running, got.quiet, want.yours, want.running, want.quiet)
		}
	}
	for tag := range interfaceNames {
		if !slices.Contains(contracts.V1LanguageChoices, tag) || tag == "system" {
			t.Errorf("launch has names for unshipped language %q", tag)
		}
	}
	for tag, names := range interfaceNames {
		part := interfaceContextFor(tag)
		if !strings.Contains(part, names.yours) || !strings.Contains(part, names.running) || !strings.Contains(part, names.quiet) || !strings.Contains(part, "Use these names when telling the person where something is.") {
			t.Errorf("%s: interface part missing a name or the use sentence: %q", tag, part)
		}
	}
	unknown := interfaceContextFor("")
	if !strings.Contains(unknown, "not known") || !strings.Contains(unknown, "Use the names of the language the person writes in, and the English ones when that language is not listed.") {
		t.Errorf("unknown language part = %q", unknown)
	}
	for tag, names := range interfaceNames {
		if !strings.Contains(unknown, names.language) || !strings.Contains(unknown, names.yours) || !strings.Contains(unknown, names.running) || !strings.Contains(unknown, names.quiet) {
			t.Errorf("unknown language part lacks %s names: %q", tag, unknown)
		}
	}
	if strings.Contains(unknown, "Use these names") {
		t.Errorf("unknown language part tells the agent to use English names for the person: %q", unknown)
	}
}

// The language is read at launch: a change takes effect at the next launch of
// Pi, and without a stored language the part reports that it is not known.
func TestLaunchReadsStoredInterfaceLanguage(t *testing.T) {
	home := t.TempDir()
	workspace := "ws_0123456789"
	if got := interfaceContext(home); !strings.Contains(got, "not known") || !strings.Contains(got, "Your turn") {
		t.Fatalf("missing language part = %q", got)
	}
	if err := savePreferences(home, accountPreferences{Engine: "codemirror6", Language: "fi"}); err != nil {
		t.Fatal(err)
	}
	first := personalHandoffContext(home, workspace, false)
	if !strings.Contains(first, "Sinun vuorosi") || !strings.Contains(first, "Käynnissä") || !strings.Contains(first, "Hiljaiset") {
		t.Fatal("Finnish interface names missing from the next launch")
	}
	if err := savePreferences(home, accountPreferences{Engine: "codemirror6", Language: "ja"}); err != nil {
		t.Fatal(err)
	}
	second := personalHandoffContext(home, workspace, false)
	if !strings.Contains(second, "あなたの番") || !strings.Contains(second, "実行中") || !strings.Contains(second, "休止中") {
		t.Fatal("changed language not used at the next launch")
	}
	if strings.Contains(second, "Sinun vuorosi") || !strings.Contains(first, "Sinun vuorosi") {
		t.Fatal("a stored launch text changed with the preference, or kept the old language")
	}
}
