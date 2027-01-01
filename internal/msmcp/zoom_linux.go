//go:build linux

package msmcp

import (
	"context"
	"encoding/json"
	"slices"
)

var zoomHello = Hello{Provider: "zoom", Account: "open_habitat_zoom", Area: "meetings"}

// LocalTool describes a daemon-owned tool without starting a native child.
type LocalTool struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
}

// ZoomTools uses the same UID-checked transport and conversation check as the
// Microsoft slot. It never uses the slot or resolves a Microsoft account.
type ZoomTools struct {
	Available func() bool
	Tools     []LocalTool
	Call      func(context.Context, string, json.RawMessage, bool) (any, error)
}

func (c *client) zoomRequest(id json.RawMessage, method string, params json.RawMessage) {
	z := c.s.opt.Zoom
	if z == nil || !z.Available() || c.hello.Account != zoomHello.Account || c.hello.Area != zoomHello.Area {
		c.errorReply(id, &rpcError{-32000, "Zoom is not connected. Check Settings → Data for agents."})
		return
	}
	switch method {
	case "initialize":
		var p struct {
			Protocol string `json:"protocolVersion"`
		}
		_ = json.Unmarshal(params, &p)
		if !slices.Contains(supportedProtocols, p.Protocol) {
			p.Protocol = "2025-06-18"
		}
		c.reply(id, map[string]any{"protocolVersion": p.Protocol, "capabilities": map[string]any{"tools": map[string]any{}}, "serverInfo": map[string]string{"name": "zoom", "version": "1"}})
	case "tools/list":
		c.reply(id, map[string]any{"tools": z.Tools})
	case "tools/call":
		var p map[string]json.RawMessage
		var name string
		if json.Unmarshal(params, &p) != nil || json.Unmarshal(p["name"], &name) != nil || !slices.ContainsFunc(z.Tools, func(t LocalTool) bool { return t.Name == name }) {
			c.errorReply(id, errUnknownTool)
			return
		}
		result := c.transfer(id, func(ctx context.Context) any {
			val, err := z.Call(ctx, name, p["arguments"], c.pi != nil)
			if err != nil {
				return localToolResult(err.Error(), true)
			}
			data, err := json.Marshal(val)
			if err != nil {
				return localToolResult("Zoom result could not be displayed.", true)
			}
			return localToolResult(string(data), false)
		})
		if c.cancelled(id) {
			c.finish(id)
			return
		}
		c.reply(id, result)
	}
}

func localToolResult(text string, failed bool) any {
	return map[string]any{"isError": failed, "content": []map[string]string{{"type": "text", "text": text}}}
}
