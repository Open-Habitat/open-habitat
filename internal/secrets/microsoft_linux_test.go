//go:build linux

package secrets

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// The test binary doubles as a fake native Microsoft MCP server for the
// distinct-UID qualification, run by the companion's slot under the
// companion's UID.
func TestMain(m *testing.M) {
	if dir := os.Getenv("SECRETS_FAKE_NATIVE"); dir != "" {
		fakeNative(dir)
		os.Exit(0)
	}
	os.Exit(m.Run())
}

func fakeNative(dir string) {
	in := bufio.NewScanner(os.Stdin)
	in.Buffer(make([]byte, 1<<20), 1<<20)
	out := json.NewEncoder(os.Stdout)
	for in.Scan() {
		var msg struct {
			ID     json.RawMessage `json:"id"`
			Method string          `json:"method"`
			Params struct {
				Name      string `json:"name"`
				Arguments struct {
					Tag string `json:"tag"`
				} `json:"arguments"`
			} `json:"params"`
		}
		if json.Unmarshal(in.Bytes(), &msg) != nil || len(msg.ID) == 0 {
			continue
		}
		var result any
		switch msg.Method {
		case "initialize":
			result = map[string]any{"protocolVersion": "2025-06-18", "capabilities": map[string]any{"tools": map[string]any{}}, "serverInfo": map[string]any{"name": "fake", "version": "1"}}
		case "tools/list":
			result = map[string]any{"tools": []any{
				map[string]any{"name": "send-mail", "inputSchema": map[string]any{"type": "object"}},
				map[string]any{"name": "list-mail-folders", "inputSchema": map[string]any{"type": "object"}},
			}}
		case "tools/call":
			f, _ := os.OpenFile(filepath.Join(dir, "native-calls"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
			fmt.Fprintf(f, "%d %s %s\n", os.Geteuid(), msg.Params.Name, msg.Params.Arguments.Tag)
			f.Close()
			result = map[string]any{"content": []any{map[string]any{"type": "text", "text": msg.Params.Name + ":" + msg.Params.Arguments.Tag}}}
		default:
			continue
		}
		out.Encode(map[string]any{"jsonrpc": "2.0", "id": msg.ID, "result": result})
	}
}

func sampleApproval(tag string) msmcp.Approval {
	return msmcp.Approval{Account: "a@example.test", Key: "key-1", Area: "mail", Tool: "send-mail", Params: json.RawMessage(`{"arguments":{"tag":"` + tag + `"},"name":"send-mail"}`), Conversation: "pi:conv-1"}
}

func listPending(t *testing.T, h http.Handler) []MicrosoftPending {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/v1/microsoft/pending", nil))
	if rec.Code != 200 || rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("pending: %d %s", rec.Code, rec.Body)
	}
	list, err := DecodePending(rec.Body)
	if err != nil {
		t.Fatalf("pending body %s: %v", rec.Body, err)
	}
	return list
}

func waitListed(t *testing.T, h http.Handler) MicrosoftPending {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for {
		if l := listPending(t, h); len(l) == 1 {
			return l[0]
		}
		if time.Now().After(deadline) {
			t.Fatal("no pending call listed")
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func decide(h http.Handler, body string) (int, string) {
	rec := httptest.NewRecorder()
	req := httptest.NewRequest("POST", "/v1/microsoft/decide", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	h.ServeHTTP(rec, req)
	var reply struct {
		Outcome string `json:"outcome"`
	}
	json.Unmarshal(rec.Body.Bytes(), &reply)
	return rec.Code, reply.Outcome
}

func decisionOf(p MicrosoftPending, approve bool) string {
	b, _ := json.Marshal(MicrosoftDecision{ID: p.ID, Digest: p.Digest, Generation: p.Generation, Conversation: p.Conversation, Approve: approve})
	return string(b)
}

// The control routes list exactly the call the slot holds and decide it at
// most once: approval of the shown call lets it run, a replay and a
// mismatched approval are refused, a denial and an expiry leave it unmade.
func TestControlDecidesHeldMicrosoftCalls(t *testing.T) {
	ms := &Microsoft{ledger: msmcp.NewLedger(time.Minute, maxPending)}
	h := Handler(Config{Person: "alice", State: "/nonexistent-state"}, ms, nil)
	if l := listPending(t, h); len(l) != 0 {
		t.Fatalf("pending with nothing held: %+v", l)
	}
	await := func(tag string) chan error {
		done := make(chan error, 1)
		go func() { done <- ms.ledger.Approve(context.Background(), sampleApproval(tag)) }()
		return done
	}

	done := await("approve")
	p := waitListed(t, h)
	want := sampleApproval("approve")
	if p.Account != want.Account || p.Tool != want.Tool || p.Area != want.Area || p.Conversation != want.Conversation || string(p.Params) != string(want.Params) || p.Generation != msmcp.Generation(want.Key) || p.Digest != msmcp.Digest(want.Conversation, want) {
		t.Fatalf("listed: %+v", p)
	}
	if code, outcome := decide(h, decisionOf(p, true)); code != 200 || outcome != DecisionDone {
		t.Fatalf("approve: %d %s", code, outcome)
	}
	if err := <-done; err != nil {
		t.Fatalf("approved call: %v", err)
	}
	if code, outcome := decide(h, decisionOf(p, true)); code != 409 || outcome != DecisionRefused {
		t.Fatalf("replay: %d %s", code, outcome)
	}

	done = await("other")
	p = waitListed(t, h)
	p.Conversation = "pi:conv-2"
	if code, outcome := decide(h, decisionOf(p, true)); code != 409 || outcome != DecisionRefused {
		t.Fatalf("mismatch: %d %s", code, outcome)
	}
	if err := <-done; !errors.Is(err, msmcp.ErrApprovalRefused) {
		t.Fatalf("mismatched approval: %v", err)
	}

	done = await("deny")
	p = waitListed(t, h)
	if code, outcome := decide(h, `{"id":"`+p.ID+`","approve":false}`); code != 200 || outcome != DecisionDone {
		t.Fatalf("deny: %d %s", code, outcome)
	}
	if err := <-done; !errors.Is(err, msmcp.ErrApprovalDenied) {
		t.Fatalf("denied call: %v", err)
	}

	ms.ledger = msmcp.NewLedger(50*time.Millisecond, maxPending)
	h = Handler(Config{Person: "alice", State: "/nonexistent-state"}, ms, nil)
	done = await("late")
	p = waitListed(t, h)
	if err := <-done; !errors.Is(err, msmcp.ErrApprovalExpired) {
		t.Fatalf("expired call: %v", err)
	}
	if code, outcome := decide(h, decisionOf(p, true)); code != 409 || outcome != DecisionRefused {
		t.Fatalf("approval after expiry: %d %s", code, outcome)
	}
}

func TestDecideRouteRefusesMalformedRequests(t *testing.T) {
	ms := &Microsoft{ledger: msmcp.NewLedger(time.Minute, maxPending)}
	h := Handler(Config{Person: "alice", State: "/nonexistent-state"}, ms, nil)
	for _, tc := range []struct {
		method, target, ctype, body string
		code                        int
	}{
		{"GET", "/v1/microsoft/decide", "", "", 405},
		{"POST", "/v1/microsoft/pending", "application/json", "{}", 405},
		{"GET", "/v1/microsoft/pending?conversation=x", "", "", 405},
		{"POST", "/v1/microsoft/decide?x=1", "application/json", `{"id":"x"}`, 405},
		{"POST", "/v1/microsoft/decide", "text/plain", `{"id":"x"}`, 415},
		{"POST", "/v1/microsoft/decide", "application/json", `{"id":"x","extra":1}`, 400},
		{"POST", "/v1/microsoft/decide", "application/json", `{"id":"x"}{"id":"y"}`, 400},
		{"POST", "/v1/microsoft/decide", "application/json", `{"id":""}`, 400},
		{"POST", "/v1/microsoft/decide", "application/json", `{"id":"` + strings.Repeat("x", 5000) + `"}`, 400},
		{"POST", "/v1/microsoft/decide", "application/json", `{"id":"unknown","approve":true}`, 409},
		{"POST", "/v1/microsoft/%64ecide", "application/json", `{"id":"x"}`, 404},
		{"GET", "/v1/microsoft/pending/", "", "", 404},
		{"GET", "/v1/microsoft", "", "", 404},
	} {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(tc.method, tc.target, strings.NewReader(tc.body))
		if tc.ctype != "" {
			req.Header.Set("Content-Type", tc.ctype)
		}
		h.ServeHTTP(rec, req)
		if rec.Code != tc.code {
			t.Errorf("%s %s %q = %d, want %d", tc.method, tc.target, tc.body, rec.Code, tc.code)
		}
	}
	// Without a holder the Microsoft routes do not exist.
	rec := httptest.NewRecorder()
	Handler(Config{Person: "alice"}, nil, nil).ServeHTTP(rec, httptest.NewRequest("GET", "/v1/microsoft/pending", nil))
	if rec.Code != 404 {
		t.Fatalf("pending without a holder: %d", rec.Code)
	}
}

func TestDecodePendingAdmitsOnlyWellFormedListings(t *testing.T) {
	good := `{"version":1,"pending":[{"id":"i","account":"a","generation":"g","conversation":"pi:c","area":"mail","tool":"send-mail","params":{},"digest":"d","expires":"2026-12-10T10:00:00Z"}]}`
	if l, err := DecodePending(strings.NewReader(good)); err != nil || len(l) != 1 {
		t.Fatalf("%v %v", l, err)
	}
	for _, bad := range []string{
		`{"version":2,"pending":[]}`,
		`{"version":1}`,
		`{"version":1,"pending":[],"token":"x"}`,
		strings.Replace(good, `"conversation":"pi:c"`, `"conversation":""`, 1),
		strings.Replace(good, `"params":{}`, `"params":"x`, 1),
		strings.Replace(good, `"tool":"send-mail"`, `"tool":"send-mail","path":"/x"`, 1),
		`{"version":1,"pending":[]}{}`,
	} {
		if _, err := DecodePending(strings.NewReader(bad)); err == nil {
			t.Errorf("accepted %s", bad)
		}
	}
}

// The use listener must be the person's socket in the broker's use
// directory; a socket anywhere else is refused before anything is served.
func TestUseListenerMustBeThePersonsSocket(t *testing.T) {
	path := filepath.Join(t.TempDir(), "microsoft.sock")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	c := Config{Person: "alice", UID: os.Geteuid(), PersonUID: os.Geteuid() + 1}
	if ValidateUseListener(c, ln) == nil {
		t.Fatal("accepted a socket outside the use directory")
	}
	if (&Microsoft{slot: msmcp.NewServer(nil, msmcp.Options{Approve: msmcp.NewLedger(0, 0).Approve})}).serve(context.Background(), ln, c) == nil {
		t.Fatal("served on a socket outside the use directory")
	}
}
