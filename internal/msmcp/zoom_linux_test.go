//go:build linux

package msmcp

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestZoomUsesThePrivateRelayWithoutStartingMicrosoft(t *testing.T) {
	var enabled, asked atomic.Bool
	enabled.Store(true)
	h := startHarness(t, Options{Asks: func(pid int) *os.Process {
		if !asked.Load() || pid != os.Getppid() {
			return nil
		}
		p, _ := os.FindProcess(pid)
		return p
	}, Zoom: &ZoomTools{
		Available: enabled.Load,
		Tools:     []LocalTool{{Name: "delete-meeting", InputSchema: map[string]any{"type": "object"}}},
		Call: func(_ context.Context, name string, _ json.RawMessage, browser bool) (any, error) {
			return map[string]any{"tool": name, "browser": browser}, nil
		},
	}})
	worker := h.dialHello(zoomHello)
	worker.request(1, "initialize", map[string]string{"protocolVersion": "2025-06-18"})
	if got := worker.next(5 * time.Second); !strings.Contains(string(got["result"]), `"name":"zoom"`) {
		t.Fatalf("initialize: %v", got)
	}
	worker.request(2, "tools/list", nil)
	if got := worker.next(5 * time.Second); !strings.Contains(string(got["result"]), `"name":"delete-meeting"`) {
		t.Fatal("Zoom tools missing")
	}
	if result := text(t, worker.call(3, "delete-meeting", nil)); !strings.Contains(result, `"browser":false`) {
		t.Fatal("worker was marked as an asking conversation")
	}
	asked.Store(true)
	browser := h.dialHello(zoomHello)
	if result := text(t, browser.call(1, "delete-meeting", nil)); !strings.Contains(result, `"browser":true`) {
		t.Fatal("asking conversation was not recognized")
	}
	enabled.Store(false)
	if got := browser.call(2, "delete-meeting", nil); !strings.Contains(errMessage(got), "Zoom is not connected") {
		t.Fatal("removed setting ignored")
	}
	if len(h.lines("calls")) != 0 || len(h.lines("starts")) != 0 {
		t.Fatal("Zoom started or called the Microsoft child")
	}
}
