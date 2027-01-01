package msmcp

import (
	"context"
	"encoding/json"
	"slices"
)

var uploadSchema = json.RawMessage(`{
  "name":"upload-file-from-path",
  "description":"Save one new local file (1 byte to 64 MiB) to a SharePoint or OneDrive folder. Never replaces. Returns saved, not_saved or unknown; do not retry an unknown write.",
  "inputSchema":{"type":"object","properties":{
    "path":{"type":"string","description":"Absolute path to a local regular file"},
    "driveId":{"type":"string"},"parentId":{"type":"string","description":"Drive item ID of the destination folder"},
    "name":{"type":"string","description":"New file name, not a path"},"confirm":{"type":"boolean","const":true}
  },"required":["path","driveId","parentId","name","confirm"],"additionalProperties":false},
  "annotations":{"readOnlyHint":false,"destructiveHint":false,"idempotentHint":false,"openWorldHint":true}
}`)

// UploadGraph is bound to the calling files entry. Neither returned body is
// ever routed to the relay. The adapter returns a separate, projected receipt.
type UploadGraph struct {
	Allowed       func() bool
	GetItem       func(ctx context.Context, drive, item string) (int, []byte)
	CreateSession func(ctx context.Context, drive, parent, name string) (int, []byte)
}

func (c *client) offersUpload(m *meta) bool {
	return c.area[UploadTool] && c.s.opt.Upload != nil &&
		m.offers("get-drive-item") && m.offers("create-upload-session") &&
		(c.pi != nil || !slices.Contains(Guarded, "create-upload-session"))
}

func (c *client) upload(id json.RawMessage, b Binding, raw json.RawMessage) any {
	if !c.s.uploading.TryLock() {
		return map[string]any{"isError": true, "content": []map[string]string{{"type": "text", "text": `{"outcome":"not_saved","message":"Another managed upload is already running."}`}}}
	}
	defer c.s.uploading.Unlock()
	return c.transfer(id, func(ctx context.Context) any {
		allowed := func() bool {
			fresh, err := c.s.resolve(c.hello.Account)
			return ctx.Err() == nil && err == nil && fresh.Key == b.Key
		}
		return c.s.opt.Upload(ctx, raw, UploadGraph{
			Allowed: allowed,
			GetItem: func(ctx context.Context, drive, item string) (int, []byte) {
				if !allowed() {
					return 0, nil
				}
				return c.s.uploadRPC(ctx, b, "get-drive-item", map[string]any{"driveId": drive, "driveItemId": item})
			},
			CreateSession: func(ctx context.Context, drive, parent, name string) (int, []byte) {
				if !allowed() {
					return 0, nil
				}
				return c.s.uploadRPC(ctx, b, "create-upload-session", map[string]any{
					"driveId": drive, "driveItemId": parent + ":/" + name + ":", "confirm": true,
					// The name is in the address only: SharePoint answers 400 when the item repeats it.
					"body": map[string]any{"item": map[string]string{"@microsoft.graph.conflictBehavior": "fail"}},
				})
			},
		})
	})
}

func (s *Server) uploadRPC(ctx context.Context, b Binding, name string, args map[string]any) (int, []byte) {
	params, _ := json.Marshal(map[string]any{"name": name, "arguments": args})
	q := &call{method: "tools/call", params: params, binding: b, result: make(chan json.RawMessage, 1), ctx: ctx}
	s.submit(q)
	select {
	case raw := <-q.result:
		var envelope struct {
			Result struct {
				Error bool `json:"isError"`
				Meta  struct {
					Status int `json:"http_status"`
				} `json:"_meta"`
				Content []struct{ Type, Text string } `json:"content"`
			} `json:"result"`
		}
		if json.Unmarshal(raw, &envelope) != nil {
			return 0, nil
		}
		r := envelope.Result
		if r.Error || len(r.Content) != 1 || r.Content[0].Type != "text" || len(r.Content[0].Text) > 64<<10 {
			return r.Meta.Status, nil
		}
		return r.Meta.Status, []byte(r.Content[0].Text)
	case <-ctx.Done():
		s.cancelWait(q)
		return 0, nil
	}
}
