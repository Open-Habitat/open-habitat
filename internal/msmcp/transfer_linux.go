//go:build linux

package msmcp

import (
	"bufio"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"path/filepath"
	"sync"

	"golang.org/x/sys/unix"
)

// A held connection's file fetch (ADR 0042: bounded byte transfer through
// the person side). The agent calls TransferTool as it always has. The held
// relay, running as the person, takes outputPath out of the call and keeps
// it; the holder runs the native download-bytes with only the Graph target,
// so no host path ever reaches the companion; the relay then decodes the
// returned bytes, at most MaxTransfer of them, and creates the file itself,
// never replacing one, and answers the agent as the native tool would have.

// transferNative is the native tool the holder runs for TransferTool.
const transferNative = "download-bytes"

var errTransferArgs = &rpcError{-32602, "A protected Microsoft connection fetches a file through Habitat's relay: download-bytes-to-file takes target, outputPath and optionally accept, and nothing else."}

// transferArgs are the native download-bytes arguments for a transfer as
// the holder receives it: target and accept only. The relay removed the
// path; one that still carries a path, or anything else, is refused rather
// than passed on.
func transferArgs(raw json.RawMessage) (json.RawMessage, bool) {
	var a map[string]json.RawMessage
	if json.Unmarshal(raw, &a) != nil || a == nil {
		return nil, false
	}
	var target string
	if json.Unmarshal(a["target"], &target) != nil || target == "" {
		return nil, false
	}
	out := map[string]json.RawMessage{"target": a["target"]}
	for k, v := range a {
		switch k {
		case "target":
		case "accept":
			var s string
			if json.Unmarshal(v, &s) != nil {
				return nil, false
			}
			out[k] = v
		default:
			return nil, false
		}
	}
	b, err := json.Marshal(out)
	return b, err == nil
}

// transferListing is TransferTool as a holder lists it, built from the
// native download-bytes entry so its target and accept parameters stay the
// pinned server's own.
func transferListing(native json.RawMessage) (json.RawMessage, bool) {
	var t map[string]json.RawMessage
	if json.Unmarshal(native, &t) != nil || t == nil {
		return nil, false
	}
	var schema map[string]json.RawMessage
	if json.Unmarshal(t["inputSchema"], &schema) != nil || schema == nil {
		return nil, false
	}
	var props map[string]json.RawMessage
	if json.Unmarshal(schema["properties"], &props) != nil || props == nil || props["target"] == nil {
		return nil, false
	}
	keep := map[string]json.RawMessage{"target": props["target"]}
	if props["accept"] != nil {
		keep["accept"] = props["accept"]
	}
	keep["outputPath"], _ = json.Marshal(map[string]string{
		"type":        "string",
		"description": "Absolute path where the bytes are written, e.g. /home/me/cloud/microsoft-fetched/invoice.pdf. The parent directory must already exist, and an existing file is never overwritten (the call errors if outputPath already exists).",
	})
	schema["properties"], _ = json.Marshal(keep)
	schema["required"], _ = json.Marshal([]string{"target", "outputPath"})
	delete(schema, "additionalProperties")
	out := map[string]json.RawMessage{}
	out["name"], _ = json.Marshal(TransferTool)
	out["description"], _ = json.Marshal(fmt.Sprintf("Write authenticated Microsoft Graph byte content to a local file, returning { path, contentType, bytesWritten } instead of base64: mail attachments, Teams hosted content, profile photos and drive files. Writes to an absolute outputPath and never overwrites an existing file. Up to %d MiB; for a larger OneDrive or SharePoint file, use get-download-url in the files area and fetch the URL.", MaxTransfer>>20))
	out["inputSchema"], _ = json.Marshal(schema)
	out["annotations"] = json.RawMessage(`{"readOnlyHint":false,"destructiveHint":false,"openWorldHint":true}`)
	b, err := json.Marshal(out)
	return b, err == nil
}

// maxRelayLine bounds one message from the holder: the slot's bound on a
// native message, with room for the id it rewrites.
const maxRelayLine = 64<<20 + 64<<10

// heldPipe is a held relay's two copies with the transfers in flight.
type heldPipe struct {
	conn   *net.UnixConn
	out    io.Writer
	outMu  sync.Mutex
	mu     sync.Mutex
	paths map[string]string // request id → outputPath, while asked
	// gone are transfers Pi withdrew: an answer the holder still sends is
	// dropped, not written. The holder usually sends none, so the set is
	// bounded and forgets its oldest entries.
	gone   map[string]bool
	order  []string
	closed bool
}

// pipeHeld copies a held entry's stdio like pipe, except that it carries
// TransferTool calls out as described above.
func pipeHeld(conn *net.UnixConn, stdin io.Reader, stdout io.Writer) error {
	p := &heldPipe{conn: conn, out: stdout, paths: map[string]string{}, gone: map[string]bool{}}
	var once sync.Once
	done := make(chan struct{})
	finish := func() { once.Do(func() { close(done) }) }
	go func() {
		r := bufio.NewReaderSize(stdin, 64<<10)
		for {
			line, err := readLine(r, maxClientLine)
			if err != nil {
				break
			}
			if forward, ok := p.upstream(line); ok {
				if _, err := conn.Write(append(forward, '\n')); err != nil {
					break
				}
			}
		}
		_ = conn.CloseWrite()
		finish()
	}()
	go func() {
		r := bufio.NewReaderSize(conn, 64<<10)
		for {
			line, err := readLine(r, maxRelayLine)
			if err != nil {
				break
			}
			if back, ok := p.downstream(line); ok && p.write(back) != nil {
				break
			}
		}
		finish()
	}()
	<-done
	conn.Close()
	p.mu.Lock()
	p.closed = true
	p.mu.Unlock()
	return nil
}

func (p *heldPipe) write(line []byte) error {
	p.outMu.Lock()
	defer p.outMu.Unlock()
	_, err := p.out.Write(append(line, '\n'))
	return err
}

// answer replies to Pi directly, for a transfer refused before it was sent
// or one whose bytes could not be written.
func (p *heldPipe) answer(id json.RawMessage, text string, isError bool) {
	result := map[string]any{"content": []map[string]string{{"type": "text", "text": text}}}
	if isError {
		result["isError"] = true
	}
	line, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": id, "result": result})
	_ = p.write(line)
}

func transferError(format string, a ...any) string {
	b, _ := json.Marshal(map[string]string{"error": fmt.Sprintf(format, a...)})
	return string(b)
}

// upstream is a line from Pi as it goes to the holder; ok false when the
// relay answered it itself. Only a TransferTool call is changed.
func (p *heldPipe) upstream(line []byte) ([]byte, bool) {
	if !bytes.Contains(line, []byte(TransferTool)) && !bytes.Contains(line, []byte("notifications/cancelled")) {
		return line, true
	}
	var msg map[string]json.RawMessage
	if json.Unmarshal(line, &msg) != nil || msg == nil {
		return line, true
	}
	var method string
	_ = json.Unmarshal(msg["method"], &method)
	switch method {
	case "notifications/cancelled":
		var c struct {
			RequestID json.RawMessage `json:"requestId"`
		}
		if json.Unmarshal(msg["params"], &c) == nil && len(c.RequestID) > 0 {
			id := string(compact(c.RequestID))
			p.mu.Lock()
			if _, ok := p.paths[id]; ok {
				delete(p.paths, id)
				p.gone[id] = true
				p.order = append(p.order, id)
				if len(p.order) > maxWithdrawn {
					delete(p.gone, p.order[0])
					p.order = p.order[1:]
				}
			}
			p.mu.Unlock()
		}
		return line, true
	case "tools/call":
	default:
		return line, true
	}
	var params map[string]json.RawMessage
	var name string
	if json.Unmarshal(msg["params"], &params) != nil || params == nil || json.Unmarshal(params["name"], &name) != nil || name != TransferTool || len(msg["id"]) == 0 || string(msg["id"]) == "null" {
		return line, true
	}
	id := compact(msg["id"])
	var args map[string]json.RawMessage
	var path string
	if json.Unmarshal(params["arguments"], &args) != nil || args == nil || json.Unmarshal(args["outputPath"], &path) != nil || path == "" {
		p.answer(id, transferError("outputPath is required and must be a non-empty string."), true)
		return nil, false
	}
	if !filepath.IsAbs(path) {
		p.answer(id, transferError("outputPath must be an absolute path, e.g. /home/me/file.ext. Received: %s", path), true)
		return nil, false
	}
	if _, err := os.Lstat(path); err == nil {
		p.answer(id, transferError("file already exists at %s", path), true)
		return nil, false
	}
	p.mu.Lock()
	if _, dup := p.paths[string(id)]; dup || p.closed {
		p.mu.Unlock()
		p.answer(id, transferError("duplicate request id"), true)
		return nil, false
	}
	p.paths[string(id)] = path
	delete(p.gone, string(id)) // an id Pi withdrew earlier and now reuses
	p.mu.Unlock()
	delete(args, "outputPath")
	params["arguments"], _ = json.Marshal(args)
	msg["params"], _ = json.Marshal(params)
	out, err := json.Marshal(msg)
	if err != nil {
		p.forget(string(id))
		p.answer(id, transferError("the call could not be sent"), true)
		return nil, false
	}
	return out, true
}

// maxWithdrawn bounds the withdrawn transfers remembered; an answer to an
// older one reaches Pi, which ignores answers to requests it withdrew.
const maxWithdrawn = 64

func (p *heldPipe) forget(id string) (path string, withdrawn bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	path, withdrawn = p.paths[id], p.gone[id]
	delete(p.paths, id)
	delete(p.gone, id)
	return path, withdrawn
}

// downstream is a line from the holder as it goes to Pi; ok false when
// nothing goes back. Only the answer to a transfer is changed.
func (p *heldPipe) downstream(line []byte) ([]byte, bool) {
	p.mu.Lock()
	waiting := len(p.paths) > 0 || len(p.gone) > 0
	p.mu.Unlock()
	if !waiting {
		return line, true
	}
	var head struct {
		ID     json.RawMessage `json:"id"`
		Method string          `json:"method"`
		Result json.RawMessage `json:"result"`
	}
	if json.Unmarshal(line, &head) != nil || head.Method != "" || len(head.ID) == 0 {
		return line, true
	}
	id := compact(head.ID)
	path, withdrawn := p.forget(string(id))
	if withdrawn {
		// Pi withdrew the call: whatever came back is not written.
		return nil, false
	}
	if path == "" {
		return line, true
	}
	if len(head.Result) == 0 {
		return line, true // an error, passed on as it is
	}
	var result struct {
		Content []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		} `json:"content"`
		IsError bool `json:"isError"`
	}
	if json.Unmarshal(head.Result, &result) != nil {
		p.answer(id, transferError("Microsoft's answer could not be read."), true)
		return nil, false
	}
	if result.IsError {
		return line, true // the native tool's own error
	}
	if len(result.Content) != 1 || result.Content[0].Type != "text" {
		p.answer(id, transferError("Microsoft's answer carried no file content."), true)
		return nil, false
	}
	var body struct {
		ContentType   string `json:"contentType"`
		Encoding      string `json:"encoding"`
		ContentLength *int64 `json:"contentLength"`
		ContentBytes  string `json:"contentBytes"`
	}
	if json.Unmarshal([]byte(result.Content[0].Text), &body) != nil || body.Encoding != "base64" {
		p.answer(id, transferError("Microsoft's answer carried no file content."), true)
		return nil, false
	}
	if base64.StdEncoding.DecodedLen(len(body.ContentBytes)) > MaxTransfer+2 || body.ContentLength != nil && *body.ContentLength > MaxTransfer {
		p.answer(id, transferError("The content is larger than the %d MiB a protected connection transfers; for a OneDrive or SharePoint file, use get-download-url in the files area and fetch the URL.", MaxTransfer>>20), true)
		return nil, false
	}
	data, err := base64.StdEncoding.DecodeString(body.ContentBytes)
	if err != nil || len(data) > MaxTransfer || body.ContentLength != nil && *body.ContentLength != int64(len(data)) {
		p.answer(id, transferError("Microsoft's answer carried damaged file content."), true)
		return nil, false
	}
	if err := writeTransfer(path, data); err != nil {
		p.answer(id, transferError("%s", err.Error()), true)
		return nil, false
	}
	receipt, _ := json.Marshal(map[string]any{"path": path, "contentType": body.ContentType, "bytesWritten": len(data)})
	p.answer(id, string(receipt), false)
	return nil, false
}

// writeTransfer creates path, never replacing anything there, and removes
// what it created if the bytes could not all be written.
func writeTransfer(path string, data []byte) error {
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	switch {
	case errors.Is(err, os.ErrExist):
		return fmt.Errorf("file already exists at %s", path)
	case errors.Is(err, os.ErrNotExist):
		return fmt.Errorf("the parent directory of %s does not exist", path)
	case err != nil:
		return fmt.Errorf("%s could not be created", path)
	}
	if _, err := f.Write(data); err != nil {
		f.Close()
		_ = os.Remove(path)
		return fmt.Errorf("%s could not be written", path)
	}
	if err := f.Close(); err != nil {
		_ = os.Remove(path)
		return fmt.Errorf("%s could not be written", path)
	}
	return nil
}
