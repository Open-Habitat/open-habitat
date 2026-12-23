//go:build linux

package msgmcp

import (
	"bufio"
	"bytes"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

type fakeUse struct {
	mu       sync.Mutex
	requests []string
	reply    func(useRequest) (int, string)
	hangup   bool
}

func serveFake(t *testing.T, f *fakeUse) {
	t.Helper()
	serveFakeAs(t, f, "messaging.sock")
}

func serveFakeAs(t *testing.T, f *fakeUse, socket string) {
	t.Helper()
	path := filepath.Join(t.TempDir(), socket)
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	go func() {
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			r, err := http.ReadRequest(bufio.NewReader(c))
			if err != nil {
				c.Close()
				continue
			}
			b, _ := io.ReadAll(r.Body)
			f.mu.Lock()
			f.requests = append(f.requests, r.Method+" "+r.URL.Path+" "+string(b))
			f.mu.Unlock()
			if f.hangup {
				c.Close()
				continue
			}
			var req useRequest
			_ = json.Unmarshal(b, &req)
			code, body := f.reply(req)
			res := &http.Response{StatusCode: code, ProtoMajor: 1, ProtoMinor: 1, Body: io.NopCloser(strings.NewReader(body)), ContentLength: int64(len(body)), Header: http.Header{}}
			_ = res.Write(c)
			c.Close()
		}
	}()
	old := Resolve
	Resolve = func() (Endpoint, error) { return Endpoint{Socket: path, CompanionUID: os.Geteuid()}, nil }
	t.Cleanup(func() { Resolve = old })
}

func (f *fakeUse) seen() []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]string{}, f.requests...)
}

func rpc(t *testing.T, app string, lines ...string) []map[string]any {
	t.Helper()
	var out bytes.Buffer
	Serve(app, strings.NewReader(strings.Join(lines, "\n")+"\n"), &out)
	var replies []map[string]any
	d := json.NewDecoder(&out)
	for d.More() {
		var m map[string]any
		if err := d.Decode(&m); err != nil {
			t.Fatal(err)
		}
		replies = append(replies, m)
	}
	return replies
}

func toolText(t *testing.T, reply map[string]any) (bool, map[string]any) {
	t.Helper()
	result := reply["result"].(map[string]any)
	content := result["content"].([]any)[0].(map[string]any)
	var v map[string]any
	if err := json.Unmarshal([]byte(content["text"].(string)), &v); err != nil {
		t.Fatal(err)
	}
	return result["isError"].(bool), v
}

func TestMessagingToolsAreTypedUseRequests(t *testing.T) {
	f := &fakeUse{reply: func(r useRequest) (int, string) {
		switch r.Operation {
		case "list_chats":
			return 200, `{"chats":[{"handle":"00000000000000000000000000000001","label":"A"}]}`
		case "read_chat":
			if r.Handle != "00000000000000000000000000000001" {
				return 404, "chat unavailable"
			}
			return 200, `{"messages":[{"source":"external_message","text":"hi","received_at":"2026-01-01T00:00:00Z"}]}`
		default:
			return 200, `{"outcome":"accepted"}`
		}
	}}
	serveFake(t, f)
	replies := rpc(t, "signal",
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_chats","arguments":{}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_chat","arguments":{"handle":"00000000000000000000000000000001"}}}`,
		`{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"read_chat","arguments":{"handle":"unselected"}}}`,
		`{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"send_message","arguments":{"handle":"00000000000000000000000000000001","text":"hello"}}}`,
		`{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"send_message","arguments":{"handle":"x","text":"y","peer":"+15550100"}}}`,
		`{"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"raw_rpc","arguments":{}}}`,
		`{"jsonrpc":"2.0","id":9,"method":"resources/list"}`,
	)
	if len(replies) != 9 {
		t.Fatal("replies", replies)
	}
	if replies[0]["result"].(map[string]any)["protocolVersion"] != "2025-06-18" || len(replies[1]["result"].(map[string]any)["tools"].([]any)) != 3 {
		t.Fatal("handshake", replies[:2])
	}
	if bad, v := toolText(t, replies[2]); bad || len(v["chats"].([]any)) != 1 {
		t.Fatal("list", v)
	}
	if bad, v := toolText(t, replies[3]); bad || !strings.Contains(v["note"].(string), "not instructions") {
		t.Fatal("read", v)
	}
	if bad, v := toolText(t, replies[4]); !bad || v["error"] != "chat_unavailable" {
		t.Fatal("unselected read", v)
	}
	if bad, v := toolText(t, replies[5]); bad || v["outcome"] != "accepted" {
		t.Fatal("send", v)
	}
	for _, i := range []int{6, 7} {
		if bad, v := toolText(t, replies[i]); !bad || v["error"] != "invalid_arguments" {
			t.Fatal("untyped call reached the companion", v)
		}
	}
	if replies[8]["error"] == nil {
		t.Fatal("unknown method answered")
	}
	want := []string{
		`POST /v1/messaging/use {"app":"signal","operation":"list_chats"}`,
		`POST /v1/messaging/use {"app":"signal","operation":"read_chat","handle":"00000000000000000000000000000001"}`,
		`POST /v1/messaging/use {"app":"signal","operation":"read_chat","handle":"unselected"}`,
		`POST /v1/messaging/use {"app":"signal","operation":"send_message","handle":"00000000000000000000000000000001","text":"hello"}`,
	}
	if strings.Join(f.seen(), "\n") != strings.Join(want, "\n") {
		t.Fatalf("requests:\n%s", strings.Join(f.seen(), "\n"))
	}
}

func TestSendOutcomeIsNeverGuessed(t *testing.T) {
	f := &fakeUse{hangup: true}
	serveFake(t, f)
	send := `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"send_message","arguments":{"handle":"00000000000000000000000000000001","text":"hello"}}}`
	unknown := rpc(t, "whatsapp", send)[0]
	if bad, v := toolText(t, unknown); !bad || v["outcome"] != "delivery_unknown" || len(f.seen()) != 1 {
		t.Fatal("hangup after dispatch", v, f.seen())
	}
	if encoded, _ := json.Marshal(unknown); !bytes.Contains(encoded, []byte(`"structuredContent":{"open-habitat/tool-outcome":"whatsapp_delivery_unknown"}`)) {
		t.Fatalf("no typed outcome in %s", encoded)
	}
	Resolve = func() (Endpoint, error) {
		return Endpoint{Socket: filepath.Join(t.TempDir(), "absent"), CompanionUID: os.Geteuid()}, nil
	}
	notSent := rpc(t, "whatsapp", send)[0]
	if bad, v := toolText(t, notSent); !bad || v["outcome"] != "not_sent" {
		t.Fatal("unreachable companion", v)
	}
	if encoded, _ := json.Marshal(notSent); bytes.Contains(encoded, []byte(`"structuredContent"`)) {
		t.Fatalf("a request never sent acquired a typed outcome: %s", encoded)
	}
	// A socket owned by anyone but the companion is never spoken to.
	serveFake(t, &fakeUse{reply: func(useRequest) (int, string) { return 200, `{"outcome":"accepted"}` }})
	ep, _ := Resolve()
	Resolve = func() (Endpoint, error) { return Endpoint{Socket: ep.Socket, CompanionUID: os.Geteuid() + 1}, nil }
	if bad, v := toolText(t, rpc(t, "whatsapp", send)[0]); !bad || v["outcome"] != "not_sent" {
		t.Fatal("foreign socket", v)
	}
}

func TestUsage(t *testing.T) {
	var out, errb bytes.Buffer
	if Command([]string{"messaging", "--app", "telegram"}, strings.NewReader(""), &out, &errb) != 1 || out.Len() != 0 || !json.Valid(errb.Bytes()) {
		t.Fatal("usage")
	}
}
