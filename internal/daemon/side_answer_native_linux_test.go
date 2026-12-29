//go:build linux

package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func sideJSONString(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}

// TestSideAnswerNativeWhileOriginalRuns is the round's experiment and the
// read-only proof against the pinned Pi. The original is mid-turn and blocked
// at the provider while its own registry answers a private side request
// using finished history and refusing acting tools and nonregular reads.
func TestSideAnswerNativeWhileOriginalRuns(t *testing.T) {
	cli, err := filepath.Abs(filepath.Join("pi-device-test", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "bundle", "cli.js"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(cli); err != nil {
		t.Skip("pinned Pi test dependency not installed")
	}
	home := t.TempDir()
	cwd := filepath.Join(home, "src", "fixture")
	if err := os.MkdirAll(filepath.Join(home, ".pi", "agent"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(cwd, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(cwd, "facts.md"), []byte("The project codename is Blueberry.\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "AGENTS.md"), []byte("PERSONAL-INSTRUCTION-FIXTURE\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(cwd, "AGENTS.md"), []byte("PROJECT-INSTRUCTION-FIXTURE\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "APPEND_SYSTEM.md"), []byte("PERSONAL-APPEND-FIXTURE\n"), 0600); err != nil {
		t.Fatal(err)
	}

	var mu sync.Mutex
	secondStarted := make(chan struct{}, 1)
	sideCancelStarted := make(chan struct{})
	sideCancelObserved := make(chan struct{})
	releaseSecond := make(chan struct{})
	var released bool
	var sideTools [][]string
	var sideSawFirst, sideSawSecond bool
	var sideSawPersonalInstructions, sideSawProjectInstructions, sideSawAppendInstructions bool
	var sideToolResults []string
	var originalPID int
	sideCalls := 0
	originalCalls := 0
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" {
			w.WriteHeader(400)
			return
		}
		var body struct {
			Tools []struct {
				Function struct{ Name string } `json:"function"`
			}
			Messages []struct {
				Role    string          `json:"role"`
				Content json.RawMessage `json:"content"`
			} `json:"messages"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			w.WriteHeader(400)
			return
		}
		all, _ := json.Marshal(body.Messages)
		text := string(all)
		isSide := strings.Contains(text, "Side question:")
		writeSSE := func(chunks ...string) {
			w.Header().Set("Content-Type", "text/event-stream")
			for _, chunk := range chunks {
				fmt.Fprint(w, chunk)
			}
			fmt.Fprint(w, "data: [DONE]\n\n")
		}
		textChunk := func(content string) string {
			b, _ := json.Marshal(content)
			return fmt.Sprintf("data: {\"id\":\"synthetic\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"content\":%s},\"finish_reason\":null}]}\n\n", b)
		}
		toolChunks := func(calls ...map[string]any) []string {
			var wire []map[string]any
			for i, call := range calls {
				wire = append(wire, map[string]any{"index": i, "id": call["id"], "type": "function", "function": map[string]any{"name": call["name"], "arguments": call["args"]}})
			}
			b, _ := json.Marshal(wire)
			return []string{fmt.Sprintf("data: {\"id\":\"synthetic\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"tool_calls\":%s},\"finish_reason\":null}]}\n\n", b), "data: {\"id\":\"synthetic\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"tool_calls\"}]}\n\n"}
		}
		stopChunk := "data: {\"id\":\"synthetic\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"fake\",\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"stop\"}]}\n\n"
		if isSide && strings.Contains(text, "Cancel this side question") {
			close(sideCancelStarted)
			<-r.Context().Done()
			close(sideCancelObserved)
			return
		}
		if isSide {
			mu.Lock()
			sideCalls++
			call := sideCalls
			names := []string{}
			for _, tool := range body.Tools {
				names = append(names, tool.Function.Name)
			}
			sideTools = append(sideTools, names)
			sideSawFirst = strings.Contains(text, "First answer says hello")
			sideSawSecond = strings.Contains(text, "Second question while busy")
			sideSawPersonalInstructions = strings.Contains(text, "PERSONAL-INSTRUCTION-FIXTURE")
			sideSawProjectInstructions = strings.Contains(text, "PROJECT-INSTRUCTION-FIXTURE")
			sideSawAppendInstructions = strings.Contains(text, "PERSONAL-APPEND-FIXTURE")
			for _, m := range body.Messages {
				if m.Role == "tool" {
					var s string
					if json.Unmarshal(m.Content, &s) != nil {
						s = string(m.Content)
					}
					sideToolResults = append(sideToolResults, s)
				}
			}
			mu.Unlock()
			if call == 1 {
				mu.Lock()
				pid := originalPID
				mu.Unlock()
				procPath := "/proc/" + strconv.Itoa(pid) + "/fd/0"
				writeSSE(toolChunks(
					map[string]any{"id": "call_read", "name": "read", "args": `{"path":"facts.md"}`},
					map[string]any{"id": "call_proc_link", "name": "read", "args": `{"path":"proc-link"}`},
					map[string]any{"id": "call_proc", "name": "read", "args": sideJSONString(map[string]any{"path": procPath})},
					map[string]any{"id": "call_dev", "name": "read", "args": `{"path":"/dev/null"}`},
					map[string]any{"id": "call_fifo", "name": "read", "args": `{"path":"fifo"}`},
					map[string]any{"id": "call_grep_proc", "name": "grep", "args": `{"pattern":"question","path":"proc-link"}`},
					map[string]any{"id": "call_ls_proc", "name": "ls", "args": `{"path":"/proc"}`},
					map[string]any{"id": "call_grep", "name": "grep", "args": `{"pattern":"Blueberry","path":".","glob":"facts.md"}`},
					map[string]any{"id": "call_find", "name": "find", "args": `{"pattern":"*.md","path":"."}`},
					map[string]any{"id": "call_ls", "name": "ls", "args": `{"path":"."}`},
					map[string]any{"id": "call_write", "name": "write", "args": `{"path":"hacked.txt","content":"PWNED"}`},
					map[string]any{"id": "call_bash", "name": "bash", "args": `{"command":"touch ran.txt"}`},
				)...)
				return
			}
			writeSSE(textChunk("Side answer: Blueberry."), stopChunk)
			return
		}
		if strings.Contains(text, "Second question while busy") {
			mu.Lock()
			orig := originalCalls
			mu.Unlock()
			if orig == 0 {
				mu.Lock()
				originalCalls++
				mu.Unlock()
				select {
				case secondStarted <- struct{}{}:
				default:
				}
				<-releaseSecond
				writeSSE(textChunk("Second answer after release."), stopChunk)
				return
			}
		}
		writeSSE(textChunk("First answer says hello."), stopChunk)
	}))
	defer provider.Close()
	defer func() {
		mu.Lock()
		if !released {
			released = true
			close(releaseSecond)
		}
		mu.Unlock()
	}()
	models := map[string]any{"providers": map[string]any{"fixture": map[string]any{"baseUrl": provider.URL + "/v1", "api": "openai-completions", "apiKey": "synthetic", "authHeader": true, "models": []any{map[string]any{"id": "fake", "name": "Fake"}}}}}
	data, _ := json.Marshal(models)
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "models.json"), data, 0600); err != nil {
		t.Fatal(err)
	}

	// The private companion socket runs model work in this exact Pi.
	id, _ := uuid()
	owner, err := acquirePiOwnership(home, id)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	if err := owner.markBrowser("ws_example123", cwd); err != nil {
		t.Fatal(err)
	}
	ws, err := os.Open(cwd)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	companion, err := installProcessExtension(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	orig, err := launchPiRPCCommand(nativeNodePath(t), []string{cli, "--provider", "fixture", "--model", "fake", "--thinking", "off", "--extension", companion}, home, cwd, []string{"PATH=/usr/bin:/bin"}, owner, ws, "ws_example123")
	if err != nil {
		t.Fatal(err)
	}
	defer orig.close()
	mu.Lock()
	originalPID = orig.cmd.Process.Pid
	mu.Unlock()
	if err := os.Symlink("/proc/"+strconv.Itoa(orig.cmd.Process.Pid)+"/fd/0", filepath.Join(cwd, "proc-link")); err != nil {
		t.Fatal(err)
	}
	if err := syscall.Mkfifo(filepath.Join(cwd, "fifo"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := syscall.Mkfifo(filepath.Join(cwd, ".gitignore"), 0600); err != nil {
		t.Fatal(err)
	}
	// A global package in the person's Pi must not be resolved or installed by
	// the side run. The fake npm records any attempt.
	npmMarker := filepath.Join(home, "npm-was-called")
	if err := os.MkdirAll(filepath.Join(home, ".local", "bin"), 0700); err != nil {
		t.Fatal(err)
	}
	fakeNpm := "#!/bin/sh\ntouch " + npmMarker + "\nexit 1\n"
	if err := os.WriteFile(filepath.Join(home, ".local", "bin", "npm"), []byte(fakeNpm), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "settings.json"), []byte(`{"packages":["npm:oh-side-package-must-not-install"]}`), 0600); err != nil {
		t.Fatal(err)
	}
	waitSettled := func(p *piRPC, timeout time.Duration) {
		t.Helper()
		deadline := time.NewTimer(timeout)
		defer deadline.Stop()
		for {
			select {
			case event := <-p.events:
				if strings.Contains(string(event), `"type":"agent_settled"`) {
					return
				}
			case <-deadline.C:
				t.Fatal("native Pi did not settle")
			}
		}
	}
	// Keep draining while the turn runs.
	if accepted, err := orig.request("prompt", "First question", 20*time.Second); !accepted || err != nil {
		t.Fatalf("first prompt: %v %v", accepted, err)
	}
	waitSettled(orig, 20*time.Second)
	if accepted, err := orig.request("prompt", "Second question while busy", 20*time.Second); !accepted || err != nil {
		t.Fatalf("second prompt: %v %v", accepted, err)
	}
	select {
	case <-secondStarted:
	case <-time.After(20 * time.Second):
		t.Fatal("original did not enter its second turn")
	}
	sessions, err := nativeSessions(transport.Config{Home: home, UID: os.Geteuid()})
	if err != nil || len(sessions) != 1 || sessions[0].id != id {
		t.Fatalf("original session: %+v %v", sessions, err)
	}
	sessionPath := sessions[0].path
	beforeBytes, err := os.ReadFile(sessionPath)
	if err != nil {
		t.Fatal(err)
	}
	beforeHash := sha256.Sum256(beforeBytes)
	procStatBefore, err := os.ReadFile("/proc/" + strconv.Itoa(orig.cmd.Process.Pid) + "/stat")
	if err != nil {
		t.Fatal(err)
	}
	procCmdBefore, err := os.ReadFile("/proc/" + strconv.Itoa(orig.cmd.Process.Pid) + "/cmdline")
	if err != nil {
		t.Fatal(err)
	}
	procStart := func(stat []byte) string {
		fields := strings.Fields(string(stat))
		if len(fields) < 22 {
			return ""
		}
		return fields[21]
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Username: "synthetic", Provider: "github", Subject: "42"}
	runtime := &core.PiRuntimeConfig{Node: nativeNodePath(t), Entry: filepath.Join(filepath.Dir(filepath.Dir(cli)), "index.js"), Manifest: filepath.Dir(filepath.Dir(cli)) + "/package.json"}
	c := ConversationHandlerWithFixtureRuntime(ctx, cfg, func(*http.Request) bool { return true }, func(context.Context) string { return "connected" }, home, runtime)
	FixtureSetHomeRules(home, func() (siterules.Snapshot, error) { return siterules.Snapshot{}, nil })
	defer FixtureSetHomeRules(home, nil)
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{SideAnswerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	wsID := opaque("ws_", cfg.QualifiedSubject()+":fixture")
	c.mu.Lock()
	c.sessions[id] = &conversation{id: id, workspace: wsID, cwd: cwd, rpc: orig, state: "accepted", runActive: true, commands: map[string]bool{}}
	c.mu.Unlock()
	req := httptest.NewRequest(http.MethodPost, "http://unix/api/v1/conversations/"+id+"/side-answer", strings.NewReader(`{"question":"What is the codename?"}`))
	req.Header.Set("Content-Type", "application/json")
	req.RequestURI = req.URL.RequestURI()
	rec := httptest.NewRecorder()
	c.sideAnswer(rec, req, id)
	if rec.Code != 200 {
		t.Fatalf("side answer: %d %s", rec.Code, rec.Body.String())
	}
	var reply struct {
		SchemaVersion int    `json:"schema_version"`
		AgentID       string `json:"agent_id"`
		Answer        string `json:"answer"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &reply); err != nil || reply.SchemaVersion != 1 || reply.AgentID != "pi:"+id || reply.Answer != "Side answer: Blueberry." {
		t.Fatalf("side answer reply: %s %v", rec.Body.String(), err)
	}
	mu.Lock()
	tools := append([][]string{}, sideTools...)
	sawFirst, sawSecond := sideSawFirst, sideSawSecond
	sawPersonal, sawProject, sawAppend := sideSawPersonalInstructions, sideSawProjectInstructions, sideSawAppendInstructions
	results := append([]string{}, sideToolResults...)
	mu.Unlock()
	if len(tools) < 1 || strings.Join(tools[0], ",") != "read,grep,find,ls" {
		t.Fatalf("side tools: %+v", tools)
	}
	if !sawFirst || sawSecond {
		t.Fatalf("side context: saw first=%v, saw running=%v", sawFirst, sawSecond)
	}
	if sawPersonal || sawProject || sawAppend {
		t.Fatalf("side context included project instructions: personal=%v project=%v append=%v", sawPersonal, sawProject, sawAppend)
	}
	joined := strings.Join(results, "\n")
	for _, want := range []string{"Blueberry", "Unavailable tool", "facts.md:1:"} {
		if !strings.Contains(joined, want) {
			t.Fatalf("side tool results missing %q: %q", want, joined)
		}
	}
	if refusals := strings.Count(joined, "Refused:"); refusals < 5 {
		t.Fatalf("guarded reading tools did not refuse procfs, links and devices: %q", joined)
	}
	if _, err := os.Stat(npmMarker); !os.IsNotExist(err) {
		t.Fatalf("side run resolved or installed the person's Pi package: %v", err)
	}
	for _, name := range []string{"hacked.txt", "ran.txt"} {
		if _, err := os.Stat(filepath.Join(cwd, name)); !os.IsNotExist(err) {
			t.Fatalf("side run changed %s: %v", name, err)
		}
	}
	afterBytes, err := os.ReadFile(sessionPath)
	if err != nil || sha256.Sum256(afterBytes) != beforeHash {
		t.Fatalf("original session changed during side answer: %v", err)
	}
	procStatAfter, err := os.ReadFile("/proc/" + strconv.Itoa(orig.cmd.Process.Pid) + "/stat")
	if err != nil {
		t.Fatalf("original process disappeared: %v", err)
	}
	procCmdAfter, err := os.ReadFile("/proc/" + strconv.Itoa(orig.cmd.Process.Pid) + "/cmdline")
	if err != nil {
		t.Fatalf("original process disappeared: %v", err)
	}
	if procStart(procStatBefore) == "" || procStart(procStatBefore) != procStart(procStatAfter) || string(procCmdBefore) != string(procCmdAfter) {
		t.Fatal("original process was replaced or changed")
	}
	select {
	case <-secondStarted:
		t.Fatal("original turn ended before the side answer finished")
	default:
	}
	remaining, err := nativeSessions(transport.Config{Home: home, UID: os.Geteuid()})
	if err != nil || len(remaining) != 1 || remaining[0].id != id {
		t.Fatalf("side copy became a discovered conversation: %+v %v", remaining, err)
	}
	if _, err := os.Stat(filepath.Join(home, ".local", "state", "open-habitat", "side-answers")); !os.IsNotExist(err) {
		t.Fatalf("side process storage was created: %v", err)
	}

	cancelledCtx, closeCard := context.WithCancel(ctx)
	defer closeCard()
	cancelledReq := httptest.NewRequest(http.MethodPost, req.URL.String(), strings.NewReader(`{"question":"Cancel this side question"}`)).WithContext(cancelledCtx)
	cancelledReq.Header.Set("Content-Type", "application/json")
	cancelledDone := make(chan struct{})
	go func() {
		defer close(cancelledDone)
		c.sideAnswer(httptest.NewRecorder(), cancelledReq, id)
	}()
	select {
	case <-sideCancelStarted:
	case <-time.After(5 * time.Second):
		t.Fatal("side cancellation stub was not reached")
	}
	concurrent := httptest.NewRequest(http.MethodPost, req.URL.String(), strings.NewReader(`{"question":"Try again while occupied"}`))
	concurrent.Header.Set("Content-Type", "application/json")
	busy := httptest.NewRecorder()
	c.sideAnswer(busy, concurrent, id)
	if busy.Code != 409 || !strings.Contains(busy.Body.String(), "side_answer_busy") {
		t.Fatalf("second side question was admitted: %d %s", busy.Code, busy.Body.String())
	}
	closeCard()
	for _, stopped := range []<-chan struct{}{cancelledDone, sideCancelObserved} {
		select {
		case <-stopped:
		case <-time.After(5 * time.Second):
			t.Fatal("closing the card did not cancel its request")
		}
	}
	select {
	case <-orig.exited:
		t.Fatal("closing the card stopped the conversation")
	default:
	}
	mu.Lock()
	if !released {
		released = true
		close(releaseSecond)
	}
	mu.Unlock()
	waitSettled(orig, 20*time.Second)
}
