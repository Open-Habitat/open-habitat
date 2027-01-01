//go:build linux

package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
)

var guideFiles = []string{
	"agent/SKILL.md",
	"agent/workers.md",
	"agent/connections.md",
	"agent/machines.md",
	"agent/mac-notes-reminders.md",
	"operator/SKILL.md",
	"../daemon/host-context.md",
	"../daemon/agent-title-context.md",
	"../daemon/handoff-context.md",
	"../daemon/helpers-context.md",
	"../daemon/multiplayer-context.md",
	"../daemon/question-pages-context.md",
	"../daemon/browser-skill/SKILL.md",
	"../daemon/start-page-skill/SKILL.md",
}

func readGuide(t *testing.T, path string) string {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func collapsed(s string) string { return strings.Join(strings.Fields(s), " ") }

func guideHeadings(text string) map[string]bool {
	out := map[string]bool{}
	for _, line := range strings.Split(text, "\n") {
		line = strings.TrimSpace(line)
		if !strings.HasPrefix(line, "#") {
			continue
		}
		line = strings.TrimSpace(strings.TrimLeft(line, "#"))
		out[collapsed(line)] = true
	}
	return out
}

func codeSnippets(text string) []string {
	var out []string
	fenced := regexp.MustCompile("(?s)```[^\\n]*\\n(.*?)```")
	for _, m := range fenced.FindAllStringSubmatch(text, -1) {
		out = append(out, m[1])
	}
	text = fenced.ReplaceAllString(text, "\n")
	inline := regexp.MustCompile("(?s)`([^`]+)`")
	for _, m := range inline.FindAllStringSubmatch(text, -1) {
		out = append(out, m[1])
	}
	return out
}

// The posture both texts state is copied word for word, not paraphrased in one
// place only. The skill's own sentence says how many paragraphs these are, so
// that count must match what the environment guide actually carries.
func TestSharedPostureParagraphs(t *testing.T) {
	host := readGuide(t, "../daemon/host-context.md")
	skill := readGuide(t, "agent/SKILL.md")
	skillParas := strings.Split(strings.TrimSpace(skill), "\n\n")
	hostParas := map[string]bool{}
	for _, p := range strings.Split(strings.TrimSpace(host), "\n\n") {
		hostParas[strings.TrimSpace(p)] = true
	}
	counts := map[string]int{"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6}
	marker := regexp.MustCompile(`The ([a-z]+) paragraphs that follow are, word for word`)
	at := -1
	var count int
	for i, p := range skillParas {
		if m := marker.FindStringSubmatch(p); m != nil {
			var ok bool
			count, ok = counts[m[1]]
			if !ok {
				t.Fatalf("unknown paragraph count %q", m[1])
			}
			at = i
			break
		}
	}
	if at < 0 {
		t.Fatal("the skill no longer names the shared posture paragraphs")
	}
	if at+count >= len(skillParas) {
		t.Fatalf("the skill says %d shared paragraphs but has fewer", count)
	}
	for i := 1; i <= count; i++ {
		shared := strings.TrimSpace(skillParas[at+i])
		if !hostParas[shared] {
			t.Errorf("shared posture paragraph %d differs from the environment guide: %q", i, shared)
		}
	}
}

var finnishInterfaceNames = []string{
	"Sinun vuorosi", "Käynnissä", "Hiljaiset", "Nosta", "Ei nyt", "Julkinen",
	"Ajastin", "Ajastukset", "Jatkumo", "Säännöt", "Tekoäly",
	"Tiedot agenteille", "Koodipalvelut", "Omat koneet", "Avustaja",
	"Selain", "Asetukset", "Aloita tästä",
}

// An English guide uses the English interface names; the launch part gives
// the person's own names separately. The handoff guide names the interface
// words in every language because the person asks for the offer by them.
func TestEnglishGuidesUseNoFinnishInterfaceNames(t *testing.T) {
	for _, path := range guideFiles {
		text := readGuide(t, path)
		if path == "../daemon/browser-skill/SKILL.md" {
			// A translation in the glossary is not an interface name used in English prose.
			text = strings.Replace(text, "\n- Finnish: **Selain** (menu: **Oma selain**)\n", "\n", 1)
		}
		for _, name := range finnishInterfaceNames {
			if (path == "../daemon/handoff-context.md" || path == "agent/SKILL.md") && name == "Jatkumo" {
				continue
			}
			if strings.Contains(text, name) {
				t.Errorf("%s: Finnish interface name %q in an English guide", path, name)
			}
		}
	}
	for _, spec := range helpSpecs {
		out, err := commandHelp(strings.Fields(spec.path))
		if err != nil {
			t.Fatal(err)
		}
		text := collapsed(helpText(out))
		for _, name := range finnishInterfaceNames {
			if strings.Contains(text, name) {
				t.Errorf("%s help: Finnish interface name %q in English help", spec.path, name)
			}
		}
	}
	for path, detail := range helpDetailsByPath {
		text := collapsed(strings.Join(append(append(append(append([]string{}, detail.Input...), detail.Reply...), detail.Lost...), detail.Refusals...), "\n"))
		for _, name := range finnishInterfaceNames {
			if strings.Contains(text, name) {
				t.Errorf("%s help details: Finnish interface name %q in English help", path, name)
			}
		}
	}
}

// A guide's pointer to open-habitat skill print <name> must name something
// this binary can print, in text and JSON, and help must list every name.
func TestGuidesNameExistingSkillPrints(t *testing.T) {
	seen := map[string]bool{}
	mention := regexp.MustCompile(`skill print\s+([a-z][a-z0-9-]*)`)
	for _, path := range guideFiles {
		for _, m := range mention.FindAllStringSubmatch(readGuide(t, path), -1) {
			seen[m[1]] = true
		}
	}
	if len(seen) == 0 {
		t.Fatal("no guide names a skill print target")
	}
	for name := range seen {
		if !slices.Contains(skillPrintNames, name) {
			t.Errorf("guide names unknown skill print target %q", name)
			continue
		}
		if strings.TrimSpace(skillContent(name)) == "" {
			t.Errorf("skill print %s has no content", name)
		}
	}
	for _, name := range skillPrintNames {
		var raw, stderr bytes.Buffer
		if code := Run([]string{"skill", "print", name}, &raw, &stderr); code != 0 {
			t.Fatalf("skill print %s: %d %s", name, code, stderr.String())
		}
		if raw.String() != skillContent(name) {
			t.Errorf("skill print %s text differs from the embedded copy", name)
		}
		code, out, message := call(t, "skill", "print", name, "--json")
		if code != 0 {
			t.Fatalf("skill print %s --json: %s", name, message)
		}
		data := out["data"].(map[string]any)
		if data["name"] != name || data["content"] != skillContent(name) || data["path_in_repo"] == "" {
			t.Errorf("skill print %s JSON = %v", name, data)
		}
	}
	// The embedded companions are the files beside the installed skill.
	for _, name := range []string{"workers", "connections", "machines", "mac-notes-reminders"} {
		if got, want := skillContent(name), readGuide(t, filepath.Join("agent", name+".md")); got != want {
			t.Errorf("embedded %s.md differs from agent/%s.md", name, name)
		}
	}
	code, out, message := call(t, "skill", "print", "--help", "--json")
	if code != 0 {
		t.Fatal(message)
	}
	data := out["data"].(map[string]any)
	args := data["args"].([]any)
	values := args[0].(map[string]any)["possible_values"].([]any)
	var listed []string
	for _, v := range values {
		listed = append(listed, v.(string))
	}
	if !slices.Equal(listed, skillPrintNames) {
		t.Errorf("skill print help names %v, want %v", listed, skillPrintNames)
	}
	var raw, stderr bytes.Buffer
	if code := Run([]string{"skill", "print", "--help"}, &raw, &stderr); code != 0 {
		t.Fatalf("skill print --help: %d %s", code, stderr.String())
	}
	for _, name := range skillPrintNames {
		if !strings.Contains(raw.String(), name) {
			t.Errorf("skill print --help text does not name %q", name)
		}
	}
}

// Installing the agent skill installs its four companions beside it in every
// native layout, and a dry run names each file.
func TestAgentSkillInstallCarriesCompanions(t *testing.T) {
	companions := []string{"workers", "connections", "machines", "mac-notes-reminders"}
	target := t.TempDir()
	code, out, message := call(t, "skill", "install", "agent", "--target", target, "--json")
	if code != 0 {
		t.Fatalf("install: %s", message)
	}
	would := out["data"].(map[string]any)["would"].([]any)
	if len(would) != 3*(1+len(companions)) {
		t.Fatalf("install planned %d files, want %d", len(would), 3*(1+len(companions)))
	}
	for _, layout := range []string{".claude/skills/agent", ".pi/agent/skills/agent", ".codex/skills/agent"} {
		if got, want := readGuide(t, filepath.Join(target, layout, "SKILL.md")), skillContent("agent"); got != want {
			t.Errorf("%s/SKILL.md differs", layout)
		}
		for _, name := range companions {
			if got, want := readGuide(t, filepath.Join(target, layout, name+".md")), skillContent(name); got != want {
				t.Errorf("%s/%s.md differs", layout, name)
			}
		}
	}
	// A companion already on disk is no-clobber just like SKILL.md.
	existingTarget := t.TempDir()
	dir := filepath.Join(existingTarget, ".pi/agent/skills/agent")
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "workers.md"), []byte("keep"), 0644); err != nil {
		t.Fatal(err)
	}
	if code, _, _ := call(t, "skill", "install", "agent", "--agent", "pi", "--target", existingTarget, "--json"); code != 1 {
		t.Fatalf("companion overwrite without --force returned %d", code)
	}
	if b, _ := os.ReadFile(filepath.Join(dir, "workers.md")); string(b) != "keep" {
		t.Fatal("refused install changed the existing companion")
	}
}

// Every open-habitat agent command and skill print example in the guides names
// a command this binary has; short command names in backticks are checked too.
func TestGuidesNameExistingCommands(t *testing.T) {
	agentPaths := map[string]bool{}
	agentGroups := map[string]bool{}
	for _, spec := range helpSpecs {
		if strings.HasPrefix(spec.path, "agent ") {
			agentPaths[spec.path] = true
			fields := strings.Fields(spec.path)
			if len(fields) >= 2 {
				agentGroups[fields[1]] = true
			}
		}
	}
	word := regexp.MustCompile(`^[a-z][a-z0-9-]*$`)
	agentCmd := regexp.MustCompile(`open-habitat\s+agent[ \t]+([a-z][a-z0-9-]*)(?:[ \t]+([a-z][a-z0-9-]*))?`)
	skillCmd := regexp.MustCompile(`open-habitat skill print\s+([a-z][a-z0-9-]*)`)
	checkPath := func(t *testing.T, path, where string) {
		t.Helper()
		fields := strings.Fields(path)
		if len(fields) == 3 {
			if !agentPaths[path] {
				t.Errorf("%s names unknown command %q", where, path)
			}
			return
		}
		if !agentGroups[fields[1]] {
			t.Errorf("%s names unknown command group %q", where, path)
		}
	}
	for _, file := range guideFiles {
		text := readGuide(t, file)
		for _, snippet := range codeSnippets(text) {
			for _, m := range agentCmd.FindAllStringSubmatch(snippet, -1) {
				path := "agent " + m[1]
				if m[2] != "" && word.MatchString(m[2]) {
					path += " " + m[2]
				}
				checkPath(t, path, file)
			}
			for _, m := range skillCmd.FindAllStringSubmatch(snippet, -1) {
				if !slices.Contains(skillPrintNames, m[1]) {
					t.Errorf("%s names unknown skill print target %q", file, m[1])
				}
			}
			fields := strings.Fields(strings.TrimSpace(snippet))
			if len(fields) > 0 && fields[0] == "open-habitat" {
				fields = fields[1:]
				if len(fields) == 0 || fields[0] != "agent" {
					continue
				}
				fields = fields[1:]
			} else if len(fields) > 0 && fields[0] == "agent" {
				fields = fields[1:]
			}
			if len(fields) == 0 || !word.MatchString(fields[0]) || !agentGroups[fields[0]] {
				continue
			}
			// Taskfleet has its own run subcommands; the short form refers to
			// Taskfleet unless it is agent run update's verb.
			if fields[0] == "run" && len(fields) > 1 && slices.Contains([]string{"answer", "create", "message", "wait", "show", "list", "land", "interrupt", "merge", "cancel", "escalate"}, fields[1]) {
				continue
			}
			path := "agent " + fields[0]
			if len(fields) > 1 && word.MatchString(fields[1]) {
				path += " " + fields[1]
			}
			checkPath(t, path, file)
		}
	}
}

// A section named by another guide exists under that heading, and a command
// help heading named by the skill exists in the rendered help.
func TestGuideSectionReferencesExist(t *testing.T) {
	host := readGuide(t, "../daemon/host-context.md")
	skill := readGuide(t, "agent/SKILL.md")
	workers := readGuide(t, "agent/workers.md")
	hostHeadings := guideHeadings(host)
	skillHeadings := guideHeadings(skill)
	workerHeadings := guideHeadings(workers)
	refs := regexp.MustCompile(`(?:agent skill's|skill's) \*([^*]+)\*`).FindAllStringSubmatch(collapsed(host), -1)
	if len(refs) == 0 {
		t.Fatal("the guide names no agent-skill section")
	}
	for _, m := range refs {
		title := collapsed(m[1])
		if !skillHeadings[title] {
			t.Errorf("host guide names missing agent-skill section %q", title)
		}
	}
	if m := regexp.MustCompile(`under \*([^*]+)\* below`).FindStringSubmatch(collapsed(host)); m != nil {
		if !hostHeadings[collapsed(m[1])] {
			t.Errorf("host guide names its own missing section %q", m[1])
		}
	}
	if strings.Contains(collapsed(workers), "*Creating a worker*") && !workerHeadings["Creating a worker"] {
		t.Error("workers guide names its own missing section Creating a worker")
	}
	if m := regexp.MustCompile(`\*([^*]+)\* in ` + "`open-habitat skill print workers`").FindStringSubmatch(collapsed(readGuide(t, "../daemon/helpers-context.md"))); m != nil {
		if !workerHeadings[collapsed(m[1])] {
			t.Errorf("helpers guide names missing workers section %q", m[1])
		}
	}
	if strings.Contains(collapsed(skill), "*If the reply is lost*") {
		out, err := commandHelp([]string{"agent", "notice", "create"})
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains("\n"+helpText(out), "\nIf the reply is lost:\n") {
			t.Fatal("skill names the command help heading If the reply is lost, but help lacks it")
		}
	}
}

// The handoff guide names the interface words a person may use to ask for a
// continuation in every shipped language.
func TestHandoffGuideNamesInterfaceWords(t *testing.T) {
	text := collapsed(readGuide(t, "../daemon/handoff-context.md"))
	for _, word := range []string{
		"Conversation handoff", "Continue in a new conversation",
		"Jatkumo", "Jatka uudessa keskustelussa",
		"对话交接", "对话接续", "在新对话中继续",
		"對話交接", "在新對話中繼續",
		"会話の引き継ぎ", "新しい会話で続ける",
	} {
		if !strings.Contains(text, word) {
			t.Errorf("handoff guide does not name %q", word)
		}
	}
	for _, path := range []string{
		"conversationHandoff.ts",
		"locales/zh-CN/conversationHandoff.ts",
		"locales/zh-TW/conversationHandoff.ts",
		"locales/ja/conversationHandoff.ts",
	} {
		data, err := os.ReadFile(filepath.Join("..", "..", "web", "src", "text", path))
		if err != nil {
			t.Fatal(err)
		}
		for _, m := range regexp.MustCompile(`(?m)^\s+start:\s*"([^"]*)"`).FindAllStringSubmatch(string(data), -1) {
			if !strings.Contains(text, m[1]) {
				t.Errorf("handoff guide lacks %q from %s", m[1], path)
			}
		}
	}
}

// The schedule section tells what the person can do in the browser and whose
// zone a schedule uses.
func TestScheduleGuideTellsBrowserControlsAndPersonZone(t *testing.T) {
	skill := collapsed(readGuide(t, "agent/SKILL.md"))
	heading := "## Recurring work: a scheduled run"
	start := strings.Index(skill, heading)
	if start < 0 {
		t.Fatal("agent skill has no Recurring work section")
	}
	section := skill[start:]
	if end := strings.Index(section[len(heading):], " ## "); end >= 0 {
		section = section[:len(heading)+end]
	}
	for _, want := range []string{
		"Schedules page",
		"pause",
		"model",
		"fallback",
		"delete",
		"not guessed from their language",
		"say which zone you used",
		"starts a new conversation by default",
		"`agent experimental list --json`. Only when `schedule-continuation` is available and enabled",
		"`--conversation-mode continue`",
	} {
		if !strings.Contains(section, want) {
			t.Errorf("schedule guide lacks %q", want)
		}
	}
	out, err := commandHelp([]string{"agent", "schedule", "update"})
	if err != nil {
		t.Fatal(err)
	}
	help := collapsed(helpText(out))
	for _, want := range []string{"schedule's page", "run now", "pause", "resume", "model and fallback", "delete"} {
		if !strings.Contains(help, want) {
			t.Errorf("schedule update help lacks %q", want)
		}
	}
}

// wake create --help says one thing about where a wake's reply goes.
func TestWakeHelpNamesQuietAndYours(t *testing.T) {
	out, err := commandHelp([]string{"agent", "wake", "create"})
	if err != nil {
		t.Fatal(err)
	}
	text := collapsed(helpText(out))
	for _, want := range []string{"A reply that leaves only a pending wake goes to Quiet", "calls for `yours`", "A reply with no pending wake left goes to Your turn"} {
		if !strings.Contains(text, want) {
			t.Errorf("wake create help lacks %q", want)
		}
	}
	if strings.Contains(text, "rises to the person's turn") || strings.Contains(text, "wake-only reply defaults") || strings.Contains(text, "reply to a wake alone") {
		t.Error("wake create help gives the wrong destination for a wake reply")
	}
}
