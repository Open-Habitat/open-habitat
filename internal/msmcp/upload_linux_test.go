package msmcp

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestManagedUploadPrivateCallsAndConnectionCaps(t *testing.T) {
	// No Asks: this is also the route a detached worker can use. It can
	// create with the same grant, but gains no access to guarded writes.
	h := startHarness(t, Options{Upload: func(ctx context.Context, _ json.RawMessage, graph UploadGraph) any {
		status, body := graph.GetItem(ctx, "drive", "folder")
		if status != 200 || string(body) != `{"id":"folder"}` {
			t.Error("private read did not use the native slot")
		}
		status, body = graph.CreateSession(ctx, "drive", "folder", "file.txt")
		if status != 200 || !strings.Contains(string(body), "uploadUrl") {
			t.Error("private create-only session not returned")
		}
		return map[string]any{"content": []map[string]string{{"type": "text", "text": "saved"}}}
	}})
	h.mu.Lock()
	h.accounts["a@example.test"] = "-upload"
	h.accounts["b@example.test"] = "-upload-read-only"
	h.mu.Unlock()
	write := h.dial("a@example.test", "files")
	for _, tc := range []struct {
		c       *mcpClient
		allowed bool
	}{
		{write, true}, {h.dial("b@example.test", "files"), false}, {h.dial("a@example.test", "mail"), false},
	} {
		tc.c.request(1, "tools/list", nil)
		listing := tc.c.next(time.Second * 5)
		if strings.Contains(string(listing["result"]), UploadTool) != tc.allowed {
			t.Fatal("incorrect discovery", listing)
		}
		result := tc.c.call(2, UploadTool, nil)
		if tc.allowed {
			if text(t, result) != "saved" || strings.Contains(string(result["result"]), "secret") {
				t.Fatal("private result reached the relay")
			}
		} else if result["error"] == nil {
			t.Fatal("managed upload executed outside its grant or area")
		}
	}
	if got := write.call(3, "delete-onedrive-file", nil); got["error"] == nil {
		t.Fatal("worker gained guarded file writes")
	}
	if got := write.call(4, "create-upload-session", map[string]any{"driveId": "drive", "driveItemId": "existing"}); !strings.Contains(string(got["result"]), `"http_status":409`) || !strings.Contains(text(t, got), "nameAlreadyExists") {
		t.Fatal("legacy 409 result changed")
	}
	legacy := write.call(5, "create-upload-session", map[string]any{"driveId": "drive", "driveItemId": "folder:/file.txt:", "confirm": true,
		"body": map[string]any{"item": map[string]string{"@microsoft.graph.conflictBehavior": "fail"}}})
	if !strings.Contains(text(t, legacy), "uploadUrl") {
		t.Fatal("legacy session answer changed")
	}
}
