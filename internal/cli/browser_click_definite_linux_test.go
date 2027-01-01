//go:build linux

package cli

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"net"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/wsframe"
)

// fakeBrowserActionCDP answers the CLI's calls like a minimal Chrome. The
// hook can supply a CDP rejection message; sent records the methods received.
func fakeBrowserActionCDP(t *testing.T, reject func(method, params string, sent []string) string) (*browserCDP, func() []string) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	server, client := net.Pipe()
	deadline, _ := ctx.Deadline()
	client.SetDeadline(deadline)
	t.Cleanup(func() { cancel(); server.Close(); client.Close() })
	var mu sync.Mutex
	var sent []string
	go func() {
		r := bufio.NewReader(server)
		for {
			f, err := wsframe.ReadFrame(r, 1<<20, true)
			if err != nil {
				return
			}
			var m struct {
				ID     int             `json:"id"`
				Method string          `json:"method"`
				Params json.RawMessage `json:"params"`
			}
			_ = json.Unmarshal(f.Payload, &m)
			mu.Lock()
			sent = append(sent, m.Method)
			snapshot := append([]string(nil), sent...)
			mu.Unlock()
			reply := map[string]any{"id": m.ID}
			params := string(m.Params)
			message := reject(m.Method, params, snapshot)
			switch {
			case message != "":
				reply["error"] = map[string]any{"code": -32000, "message": message}
			case m.Method == "Target.createTarget":
				reply["result"] = map[string]any{"targetId": strings.Repeat("A", 32)}
			case m.Method == "Target.attachToTarget":
				reply["result"] = map[string]any{"sessionId": "S"}
			case m.Method == "Page.getFrameTree":
				reply["result"] = map[string]any{"frameTree": map[string]any{"frame": map[string]any{"id": "F"}}}
			case m.Method == "Runtime.evaluate" && strings.Contains(params, "controls(root)"):
				reply["result"] = map[string]any{"result": map[string]any{"objectId": "list"}}
			case m.Method == "Runtime.evaluate" && strings.Contains(params, "location.href"):
				reply["result"] = map[string]any{"result": map[string]any{"value": map[string]any{"url": "http://fixture/", "title": "t"}}}
			case m.Method == "Runtime.evaluate":
				reply["result"] = map[string]any{"result": map[string]any{"value": true}}
			case m.Method == "Runtime.getProperties":
				reply["result"] = map[string]any{"result": []any{map[string]any{"name": "0", "value": map[string]any{"objectId": "go"}}}}
			case m.Method == "Accessibility.getPartialAXTree":
				reply["result"] = map[string]any{"nodes": []any{map[string]any{"name": map[string]any{"value": "Next page"}, "role": map[string]any{"value": "link"}}}}
			case m.Method == "Runtime.callFunctionOn" && strings.Contains(params, "locator"):
				reply["result"] = map[string]any{"result": map[string]any{"value": map[string]any{"Text": "Next page", "Locator": "a", "Role": "link"}}}
			case m.Method == "Runtime.callFunctionOn":
				reply["result"] = map[string]any{"result": map[string]any{"value": map[string]any{"x": 10, "y": 10}}}
			default:
				reply["result"] = map[string]any{}
			}
			b, _ := json.Marshal(reply)
			if _, err := server.Write(wsframe.AppendFrame(nil, wsframe.OpText, b, false)); err != nil {
				return
			}
		}
	}()
	c := &browserCDP{conn: client, reader: bufio.NewReader(client), ctx: ctx}
	return c, func() []string {
		mu.Lock()
		defer mu.Unlock()
		return append([]string(nil), sent...)
	}
}

func fakeClickCDP(t *testing.T, failAfter func(method, params string, sent []string) bool) (*browserCDP, func() []string) {
	return fakeBrowserActionCDP(t, func(method, params string, sent []string) string {
		if failAfter(method, params, sent) {
			return "scripted failure"
		}
		return ""
	})
}

func pressed(sent []string) bool {
	for _, m := range sent {
		if m == "Input.dispatchMouseEvent" {
			return true
		}
	}
	return false
}

// A lookup that fails before the press, such as the accessibility query
// refusing because a dialog just closed, is a refusal: nothing was sent.
func TestClickLookupFailureBeforePressRefuses(t *testing.T) {
	c, sent := fakeClickCDP(t, func(method, _ string, _ []string) bool { return method == "Accessibility.getPartialAXTree" })
	a := browserAction{verb: "click", tab: "T", text: "Next page"}
	_, err := runBrowserAction(c, a, "")
	err = classifyBrowserActionError(c, a, err)
	var cli *cliError
	if !errors.As(err, &cli) || cli.code != "browser_action_refused" || cli.exit != 1 || !strings.Contains(cli.message, "nothing was clicked") {
		t.Fatalf("want a definite refusal, got %v", err)
	}
	if pressed(sent()) {
		t.Fatal("a press was sent after the failed lookup")
	}
}

// Once the press is delivered, a page that changed under the settle and
// metadata checks is evidence the click took effect.
func TestClickPageChangeAfterPressIsSuccess(t *testing.T) {
	c, _ := fakeClickCDP(t, func(method, params string, sent []string) bool {
		if !pressed(sent) {
			return false
		}
		return method == "Runtime.evaluate" || method == "Page.getFrameTree"
	})
	a := browserAction{verb: "click", tab: "T", text: "Next page"}
	result, err := runBrowserAction(c, a, "")
	if err != nil {
		t.Fatalf("click that was delivered failed: %v", classifyBrowserActionError(c, a, err))
	}
	m := result.(map[string]any)
	if m["value"] == nil || m["after_click"] == nil || m["url"] != nil {
		t.Fatalf("want delivered click with an after_click note and no stale url: %v", m)
	}
	if m["source_url"] != "http://fixture/" {
		t.Fatalf("source address lost: %v", m)
	}
}

// A press whose reply is lost is the real ambiguity.
func TestClickPressFailureStaysUncertain(t *testing.T) {
	c, _ := fakeClickCDP(t, func(method, params string, _ []string) bool {
		return method == "Input.dispatchMouseEvent" && strings.Contains(params, "mousePressed")
	})
	a := browserAction{verb: "click", tab: "T", text: "Next page"}
	_, err := runBrowserAction(c, a, "")
	err = classifyBrowserActionError(c, a, err)
	var cli *cliError
	if !errors.As(err, &cli) || cli.code != "browser_action_uncertain" {
		t.Fatalf("want browser_action_uncertain, got %v", err)
	}
}
