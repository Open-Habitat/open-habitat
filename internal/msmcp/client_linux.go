//go:build linux

package msmcp

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"net"
	"slices"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/tooloutcome"
)

// client is one relay connection: one Pi entry of one conversation.
type client struct {
	s     *Server
	conn  *net.UnixConn
	hello Hello
	area  map[string]bool
	ctx   context.Context
	// asked is a relay started by a Pi that asks the person before each
	// Guarded call (Options.Asks); only such a client's Guarded calls run.
	asked  bool
	parent int

	enqueue func([]byte) // nonblocking handoff to the writer, called under mu
	mu      sync.Mutex
	closed  bool
	// outstanding are the ids of admitted requests not yet completed;
	// withdrawn are those the client withdrew, whose late answers are dropped.
	outstanding map[string]bool
	withdrawn   map[string]bool
	transfers   map[string]context.CancelFunc
}

// maxClientLine bounds one request from Pi; tool arguments are small.
const maxClientLine = 4 << 20

// A client asking for one of these MCP revisions gets it back.
var supportedProtocols = []string{"2024-11-05", "2025-03-26", "2025-06-18"}

func (s *Server) serveConn(conn *net.UnixConn) {
	defer conn.Close()
	// Judged once, as the connection opens: the relay lives exactly as
	// long as the Pi entry that started it.
	parent := peerParent(conn)
	asked := parent > 0 && s.opt.Asks != nil && s.opt.Asks(parent)
	r := bufio.NewReaderSize(conn, 64<<10)
	_ = conn.SetReadDeadline(time.Now().Add(10 * time.Second))
	h, err := readHello(r)
	if err != nil {
		return
	}
	_ = conn.SetReadDeadline(time.Time{})
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	out := make(chan []byte, 256)
	enqueue := func(line []byte) {
		select {
		case out <- line:
		default:
			conn.Close()
		}
	}
	cl := &client{s: s, conn: conn, hello: h, area: AreaTools(h.Area), ctx: ctx, asked: asked, parent: parent, enqueue: enqueue, outstanding: map[string]bool{}, withdrawn: map[string]bool{}}
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return
	}
	s.clients[cl] = true
	s.mu.Unlock()
	defer func() {
		s.mu.Lock()
		delete(s.clients, cl)
		s.mu.Unlock()
	}()
	writerDone := make(chan struct{})
	go func() {
		defer close(writerDone)
		for line := range out {
			_ = conn.SetWriteDeadline(time.Now().Add(30 * time.Second))
			if _, err := conn.Write(append(line, '\n')); err != nil {
				conn.Close()
				for range out {
				}
				return
			}
		}
	}()
	for {
		line, err := readLine(r, maxClientLine)
		if err != nil {
			break
		}
		cl.handle(line)
	}
	cancel()
	cl.close()
	close(out)
	<-writerDone
}

// close marks the client gone: its queued calls are pruned and its sent
// ones cancelled at the child.
func (c *client) close() {
	c.mu.Lock()
	ids := make([]string, 0, len(c.outstanding))
	for id := range c.outstanding {
		ids = append(ids, id)
	}
	c.closed = true
	c.mu.Unlock()
	for _, id := range ids {
		c.s.cancel(c, json.RawMessage(id), "client disconnected")
	}
	c.s.signal()
}

func (c *client) gone() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.closed
}

// send queues a line for the client. A client that stops reading is
// dropped rather than allowed to hold the child's output.
func (c *client) send(line []byte) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return
	}
	c.enqueue(line)
}

func (c *client) reply(id json.RawMessage, result any) {
	out, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": id, "result": result})
	c.complete(id, out)
}

func (c *client) errorReply(id json.RawMessage, e *rpcError) {
	out, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": id, "error": e})
	c.complete(id, out)
}

// complete retires an admitted request before the writer can expose its
// reply. Keep both under mu so a new admission cannot overtake the handoff.
func (c *client) complete(id json.RawMessage, line []byte) {
	c.mu.Lock()
	defer c.mu.Unlock()
	key := string(id)
	drop := c.closed || c.withdrawn[key]
	delete(c.outstanding, key)
	delete(c.withdrawn, key)
	if !drop {
		c.enqueue(line)
	}
}

// cancelled says the request was withdrawn or its client is gone.
func (c *client) cancelled(id json.RawMessage) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.closed || c.withdrawn[string(id)]
}

func (c *client) finish(id json.RawMessage) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.outstanding, string(id))
	delete(c.withdrawn, string(id))
}

// begin admits a request id, refusing a duplicate or one past the bound.
func (c *client) begin(id json.RawMessage) *rpcError {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.outstanding[string(id)] {
		return &rpcError{-32600, "duplicate request id"}
	}
	if len(c.outstanding) >= c.s.opt.PerClient {
		return errTooMany
	}
	c.outstanding[string(id)] = true
	return nil
}

func (c *client) handle(line []byte) {
	var msg struct {
		ID     json.RawMessage `json:"id"`
		Method string          `json:"method"`
		Params json.RawMessage `json:"params"`
	}
	if json.Unmarshal(line, &msg) != nil {
		out, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": nil, "error": rpcError{-32700, "parse error"}})
		c.send(out)
		return
	}
	if msg.Method == "" {
		return // a response to nothing this bridge asked
	}
	if len(msg.ID) == 0 || string(msg.ID) == "null" {
		if msg.Method == "notifications/cancelled" {
			var p struct {
				RequestID json.RawMessage `json:"requestId"`
			}
			if json.Unmarshal(msg.Params, &p) == nil && len(p.RequestID) > 0 {
				id := compact(p.RequestID)
				c.mu.Lock()
				known := c.outstanding[string(id)]
				if known {
					c.withdrawn[string(id)] = true
					if cancel := c.transfers[string(id)]; cancel != nil {
						cancel()
					}
				}
				c.mu.Unlock()
				if known {
					c.s.cancel(c, id, "cancelled by the client")
				}
			}
		}
		return
	}
	id := compact(msg.ID)
	if e := c.begin(id); e != nil {
		// No request was admitted, so do not finish an outstanding ID.
		response := map[string]any{"jsonrpc": "2.0", "id": id}
		if c.asked && msg.Method == "tools/call" && e == errTooMany {
			response["result"] = tooloutcome.MCP(tooloutcome.MicrosoftQueue, e.Message)
		} else {
			response["error"] = e
		}
		out, _ := json.Marshal(response)
		c.send(out)
		return
	}
	switch msg.Method {
	case "ping":
		c.reply(id, struct{}{})
	case "initialize", "tools/list", "tools/call", teamsPrepareMethod:
		go c.request(id, msg.Method, msg.Params)
	default:
		c.errorReply(id, &rpcError{-32601, "method not found"})
	}
}

// request answers one initialize, listing or call. Each is resolved from
// the daemon's records afresh, so a removed account or changed level never
// answers from what was true when the connection opened.
func (c *client) request(id json.RawMessage, method string, params json.RawMessage) {
	if c.hello.Provider == "zoom" {
		c.zoomRequest(id, method, params)
		return
	}
	if c.area == nil {
		c.errorReply(id, &rpcError{-32000, "Unknown Microsoft area."})
		return
	}
	b, err := c.s.resolve(c.hello.Account)
	if err != nil {
		c.errorReply(id, bindingError(err, errAccount))
		return
	}
	m, e, outcome := c.s.metaFor(c.ctx, c, b)
	if e != nil {
		c.toolOrError(id, method, e, outcome)
		return
	}
	// Starting the child may have taken a while: the call runs only under
	// the binding the account has now.
	if fresh, err := c.s.resolve(c.hello.Account); err != nil || fresh.Key != b.Key {
		c.errorReply(id, bindingError(err, errChanged))
		return
	}
	switch method {
	case "initialize":
		var p struct {
			Protocol string `json:"protocolVersion"`
		}
		_ = json.Unmarshal(params, &p)
		protocol := m.protocol
		if slices.Contains(supportedProtocols, p.Protocol) {
			protocol = p.Protocol
		}
		result := map[string]any{"protocolVersion": protocol, "capabilities": map[string]any{"tools": map[string]any{}}, "serverInfo": m.serverInfo}
		if m.instructions != "" {
			result["instructions"] = m.instructions
		}
		c.reply(id, result)
	case "tools/list":
		c.reply(id, map[string]any{"tools": c.filter(m, b)})
	case teamsPrepareMethod:
		c.prepareTeams(id, b, m, params)
	case "tools/call":
		// Keys are matched exactly and the native server gets the object
		// re-encoded from what was checked: a struct would also take "Name"
		// for "name", and a second spelling or duplicate key must not let
		// the filter judge one tool while the server runs another.
		var p map[string]json.RawMessage
		var name string
		if json.Unmarshal(params, &p) != nil || p == nil || json.Unmarshal(p["name"], &name) != nil || !c.area[name] {
			c.errorReply(id, errUnknownTool)
			return
		}
		if slices.Contains(SharedMailTools, name) {
			if !b.SharedMail {
				c.errorReply(id, &rpcError{-32000, "Shared mailbox reads require a mail-enabled Microsoft connection with delegated Mail.Read.Shared. Ask the organisation administrator about consent, then reconnect. Do not substitute personal mail."})
				return
			}
			if !validSharedMailTarget(name, p["arguments"]) {
				c.errorReply(id, &rpcError{-32602, "Name the shared mailbox by its Microsoft 365 address or object ID (userId) and supply the folder or message ID where required."})
				return
			}
		}
		if name == UploadTool {
			if !c.offersUpload(m) {
				c.errorReply(id, errUnknownTool)
				return
			}
			c.reply(id, c.upload(id, b, p["arguments"]))
			return
		}
		if !m.offers(name) {
			c.errorReply(id, errUnknownTool)
			return
		}
		if !c.asked && slices.Contains(Guarded, name) {
			c.errorReply(id, errNotAsked)
			return
		}
		if teamsSend(name) {
			p["arguments"] = c.takeTeams(b, name, p["arguments"])
			if p["arguments"] == nil {
				c.errorReply(id, errTeamsApproval)
				return
			}
		}
		if name == "download-bytes-to-file" && c.hello.Area == "files" && c.s.opt.Download != nil {
			result := c.transfer(id, func(ctx context.Context) any { return c.s.opt.Download(ctx, b, p["arguments"]) })
			if c.cancelled(id) {
				c.finish(id)
				return
			}
			if result != nil {
				c.reply(id, result)
				return
			}
			if fresh, err := c.s.resolve(c.hello.Account); err != nil || fresh.Key != b.Key {
				c.errorReply(id, bindingError(err, errChanged))
				return
			}
		}
		p["name"], _ = json.Marshal(name)
		checked, err := json.Marshal(p)
		if err != nil {
			c.errorReply(id, errUnknownTool)
			return
		}
		call := &call{c: c, id: id, method: method, params: checked, binding: b, lostOutcome: m.lostOutcome(name)}
		var meta struct {
			Token json.RawMessage `json:"progressToken"`
		}
		if raw := p["_meta"]; len(raw) > 0 && json.Unmarshal(raw, &meta) == nil && len(meta.Token) > 0 && string(meta.Token) != "null" {
			call.progress = meta.Token
		}
		if c.cancelled(id) {
			c.finish(id)
			return
		}
		c.s.submit(call)
	}
}

// Pi preserves structured data on MCP tool errors, not JSON-RPC errors.
// Only Habitat's managed Pi has the adapter hook. Keep discovery,
// unclassified failures and other clients in their original form.
func (c *client) toolOrError(id json.RawMessage, method string, e *rpcError, outcome string) {
	if c.asked && method == "tools/call" && outcome != "" {
		c.reply(id, tooloutcome.MCP(outcome, e.Message))
	} else {
		c.errorReply(id, e)
	}
}

func microsoftToolOutcome(e *rpcError) string {
	switch e {
	case errStart:
		return tooloutcome.MicrosoftStart
	case errBusyQueue, errTooMany:
		return tooloutcome.MicrosoftQueue
	default:
		return ""
	}
}

func (c *client) transfer(id json.RawMessage, run func(context.Context) any) any {
	ctx, cancel := context.WithCancel(c.ctx)
	defer cancel()
	key := string(id)
	c.mu.Lock()
	if c.closed || c.withdrawn[key] {
		c.mu.Unlock()
		return nil
	}
	if c.transfers == nil {
		c.transfers = make(map[string]context.CancelFunc)
	}
	c.transfers[key] = cancel
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		delete(c.transfers, key)
		c.mu.Unlock()
	}()
	return run(ctx)
}

// filter is the area's part of the listing: the server already left out
// what the account's level cannot run, and no area holds a sign-in tool.
func (c *client) filter(m *meta, b Binding) []json.RawMessage {
	out := []json.RawMessage{}
	for i, name := range m.names {
		if name != UploadTool && c.area[name] && (b.SharedMail || !slices.Contains(SharedMailTools, name)) {
			out = append(out, m.tools[i])
		}
	}
	if c.offersUpload(m) {
		out = append(out, uploadSchema)
	}
	return out
}

// compact is an id's canonical text, so a cancellation names the request
// whatever whitespace the client used. Numbers keep their digits.
func compact(raw json.RawMessage) json.RawMessage {
	var b bytes.Buffer
	if json.Compact(&b, raw) != nil {
		return raw
	}
	return b.Bytes()
}
