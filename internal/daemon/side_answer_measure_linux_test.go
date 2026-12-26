//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

type sideMeasureRecord struct {
	requestBytes        int
	estimatedTokens     int
	systemAndToolsChar  int
	systemTokens        int
	oldMarker           bool
	projectInstructions bool
	elapsed             time.Duration
}

func TestSideAnswerLongHistoryMeasurement(t *testing.T) {
	if os.Getenv("OH_SIDE_ANSWER_MEASURE") == "" {
		t.Skip("set OH_SIDE_ANSWER_MEASURE=1 to run the 500,000-token measurement")
	}
	cli, err := filepath.Abs(filepath.Join("pi-device-test", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "bundle", "cli.js"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(cli); err != nil {
		t.Skip("pinned Pi test dependency not installed")
	}
	home := t.TempDir()
	cwd := filepath.Join(home, "src", "synthetic-long")
	if err := os.MkdirAll(filepath.Join(home, ".pi", "agent"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(cwd, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "AGENTS.md"), []byte("SYNTHETIC-PERSONAL-INSTRUCTIONS "+strings.Repeat("personal instruction ", 200)), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(cwd, "AGENTS.md"), []byte("SYNTHETIC-PROJECT-INSTRUCTIONS "+strings.Repeat("project instruction ", 400)), 0600); err != nil {
		t.Fatal(err)
	}

	var mu sync.Mutex
	records := map[string]sideMeasureRecord{}
	phase := ""
	started := time.Time{}
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" {
			w.WriteHeader(400)
			return
		}
		raw, err := io.ReadAll(r.Body)
		if err != nil {
			w.WriteHeader(400)
			return
		}
		var body struct {
			Messages []struct {
				Role    string          `json:"role"`
				Content json.RawMessage `json:"content"`
			} `json:"messages"`
			Tools json.RawMessage `json:"tools"`
		}
		_ = json.Unmarshal(raw, &body)
		systemChars := 0
		for _, message := range body.Messages {
			if message.Role != "system" {
				continue
			}
			var text string
			if json.Unmarshal(message.Content, &text) == nil {
				systemChars += len(text)
			} else {
				systemChars += len(message.Content)
			}
		}
		text := string(raw)
		rec := sideMeasureRecord{
			requestBytes:        len(raw),
			estimatedTokens:     len(raw) / 4,
			systemAndToolsChar:  systemChars + len(body.Tools),
			systemTokens:        (systemChars + len(body.Tools)) / 4,
			oldMarker:           strings.Contains(text, "OLD-HISTORY-MARKER"),
			projectInstructions: strings.Contains(text, "SYNTHETIC-PROJECT-INSTRUCTIONS"),
		}
		mu.Lock()
		if !started.IsZero() {
			rec.elapsed = time.Since(started)
		}
		records[phase] = rec
		mu.Unlock()
		b, _ := json.Marshal("Side answer: Blueberry.")
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprintf(w, "data: {\"id\":\"synthetic\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"content\":%s},\"finish_reason\":null}]}\n\n", b)
		fmt.Fprint(w, "data: {\"id\":\"synthetic\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"stop\"}]}\n\n")
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer provider.Close()
	models := map[string]any{"providers": map[string]any{"fixture": map[string]any{"baseUrl": provider.URL + "/v1", "api": "openai-completions", "apiKey": "synthetic", "authHeader": true, "models": []any{map[string]any{"id": "fake", "name": "Fake", "input": []string{"text"}, "contextWindow": 1000000, "maxTokens": 4096}}}}}
	modelData, _ := json.Marshal(models)
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "models.json"), modelData, 0600); err != nil {
		t.Fatal(err)
	}

	// Synthetic long session: about 500,000 tokens with tool output dominating.
	id := "11111111-1111-4111-8111-111111111111"
	src := filepath.Join(t.TempDir(), id+".jsonl")
	lines := []string{
		sideJSON(map[string]any{"type": "session", "version": 3, "id": id, "timestamp": "2026-01-01T00:00:00Z", "cwd": cwd}),
		sideJSON(map[string]any{"type": "message", "id": "sys", "parentId": nil, "message": map[string]any{
			"role": "system", "content": "SYNTHETIC-PROJECT-INSTRUCTIONS " + strings.Repeat("stored system instruction ", 800),
			"sections": map[string]any{"project_context": strings.Repeat("project context ", 400)},
		}}),
		sideJSON(map[string]any{"type": "model_change", "id": "m1", "parentId": "sys", "provider": "fixture", "modelId": "fake"}),
		sideJSON(map[string]any{"type": "thinking_level_change", "id": "t1", "parentId": "m1", "thinkingLevel": "off"}),
	}
	parent := "t1"
	const turns = 32
	userIDs := make([]string, turns)
	for i := 0; i < turns; i++ {
		letter := fmt.Sprintf("%02d", i)
		u, mid, call, res, a := "u"+letter, "m"+letter, "call"+letter, "r"+letter, "a"+letter
		userIDs[i] = u
		text := "Question " + letter + " " + strings.Repeat("q", 500)
		output := "tool output " + letter + " " + strings.Repeat("Synthetic tool output line.\n", 2200)
		if i == 0 {
			output = "OLD-HISTORY-MARKER " + output
		}
		lines = append(lines,
			sideUserLine(u, parent, text),
			sideAssistantLine(mid, u, "Checking "+letter, "thinking-"+letter+" "+strings.Repeat("thought ", 500), call),
			sideToolResultLine(res, mid, call, output),
			sideAssistantLine(a, res, "Answer "+letter+" "+strings.Repeat("answer text ", 100), ""),
		)
		parent = a
		if i == 0 {
			// One early compaction leaves the rest of the long history after it.
			comp := sideJSON(map[string]any{
				"type": "compaction", "id": "comp1", "parentId": parent, "timestamp": "2026-01-01T00:10:00Z",
				"summary":          "SYNTHETIC COMPACTION SUMMARY " + strings.Repeat("summary ", 200),
				"firstKeptEntryId": userIDs[0], "tokensBefore": 330000,
				"systemMessage": map[string]any{"role": "system", "content": "SYNTHETIC-PROJECT-INSTRUCTIONS " + strings.Repeat("old compaction prompt ", 500)},
			})
			lines = append(lines, comp)
			parent = "comp1"
		}
	}
	if err := os.WriteFile(src, []byte(strings.Join(lines, "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	sourceBytes, _ := os.ReadFile(src)
	t.Logf("synthetic source bytes=%d estimated tokens=%d", len(sourceBytes), len(sourceBytes)/4)

	node := nativeNodePath(t)
	errPath := filepath.Join(t.TempDir(), "pi-stderr")
	wrapper := filepath.Join(t.TempDir(), "node-wrapper.sh")
	if err := os.WriteFile(wrapper, []byte("#!/bin/sh\nexec \""+node+"\" \"$@\" 2>\""+errPath+"\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	env := []string{agentPath(home), "USER=synthetic", "HOME=" + home, "SHELL=" + terminalShell, "PI_SKIP_VERSION_CHECK=1"}
	runOne := func(name string, copyPath, prompt string, noContext bool) {
		args := []string{cli, "--no-extensions", "--no-mcp", "--no-skills", "--no-prompt-templates", "--no-themes"}
		if noContext {
			args = append(args, "--no-context-files", "--system-prompt", "", "--append-system-prompt", "")
		}
		args = append(args, "--tools", "read,grep,find,ls", "--no-approve", "--provider", "fixture", "--model", "fake", "--thinking", "off", "--mode", "rpc", "--session", copyPath)
		mu.Lock()
		phase = name
		started = time.Now()
		mu.Unlock()
		p, err := launchSideAnswerPi(wrapper, args, env, cwd, t.TempDir())
		if err != nil {
			t.Fatal(err)
		}
		defer p.close()
		accepted, err := p.request("prompt", prompt, 20*time.Second)
		if err != nil || !accepted {
			log, _ := os.ReadFile(errPath)
			t.Fatalf("%s prompt: %v %v stderr=%s", name, accepted, err, log)
		}
		deadline := time.After(90 * time.Second)
		for {
			select {
			case frame, ok := <-p.events:
				if !ok {
					return
				}
				if strings.Contains(string(frame), `"type":"agent_settled"`) {
					return
				}
			case <-p.done:
				return
			case <-deadline:
				t.Fatalf("%s did not settle", name)
			}
		}
	}

	// Before: the old copy kept the whole active branch, stored system message
	// and all, and launched Pi without --no-context-files.
	beforeID := "22222222-2222-4222-8222-222222222222"
	beforeCopy := filepath.Join(t.TempDir(), beforeID+".jsonl")
	beforeHeader := sideJSON(map[string]any{"type": "session", "version": 3, "id": beforeID, "timestamp": "2026-01-01T00:00:00Z", "cwd": cwd}) + "\n"
	body := strings.Split(strings.TrimSpace(string(sourceBytes)), "\n")[1:]
	if err := os.WriteFile(beforeCopy, []byte(beforeHeader+strings.Join(body, "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	runOne("before", beforeCopy, sideAnswerPrompt("What is the codename?", false), false)

	// After: the bounded copy and small system prompt.
	afterID := "33333333-3333-4333-8333-333333333333"
	afterCopy := filepath.Join(t.TempDir(), afterID+".jsonl")
	meta, err := writeSideAnswerCopy(src, afterCopy, afterID, cwd, os.Geteuid())
	if err != nil {
		t.Fatal(err)
	}
	runOne("after", afterCopy, sideAnswerPrompt("What is the codename?", meta.limited), true)

	mu.Lock()
	before, after := records["before"], records["after"]
	mu.Unlock()
	t.Logf("before: tokens~%d bytes=%d system+tools tokens~%d oldMarker=%v projectInstructions=%v firstWord=%s",
		before.estimatedTokens, before.requestBytes, before.systemTokens, before.oldMarker, before.projectInstructions, before.elapsed.Round(time.Millisecond))
	t.Logf("after: tokens~%d bytes=%d system+tools tokens~%d oldMarker=%v projectInstructions=%v firstWord=%s limited=%v",
		after.estimatedTokens, after.requestBytes, after.systemTokens, after.oldMarker, after.projectInstructions, after.elapsed.Round(time.Millisecond), meta.limited)
	if !before.oldMarker || !before.projectInstructions {
		t.Fatal("before measurement did not include the long history and project instructions")
	}
	if after.oldMarker || after.projectInstructions {
		t.Fatal("after measurement still includes old history or project instructions")
	}
	if before.estimatedTokens < 400000 {
		t.Fatalf("synthetic session is too small: %d estimated tokens", before.estimatedTokens)
	}
	if after.estimatedTokens > 45000 {
		t.Fatalf("bounded side request is over the expected bound: %d estimated tokens", after.estimatedTokens)
	}
	if !meta.limited {
		t.Fatal("long history was not marked limited")
	}
}
