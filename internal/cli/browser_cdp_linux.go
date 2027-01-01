//go:build linux

package cli

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"strconv"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
	"github.com/open-habitat/open-habitat/internal/wsframe"
)

// browserCDP is one bounded CLI operation, not a second browser owner. The
// existing host arbitrates control and marks targets when this client attaches.
// Calls are serial; navigation and download events can arrive between replies.
type browserCDP struct {
	conn    net.Conn
	reader  *bufio.Reader
	ctx     context.Context
	tab     string
	id      int
	session string
	// page is the tab's own session; session differs from it while a
	// command works in an out-of-process frame. context, when set, is the
	// frame's main-world execution context's unique id for Runtime calls:
	// numeric context ids are reused across renderer processes, so after a
	// navigation one could name another frame's context.
	page    string
	context string
	// Only the attached main frame matters when goto or click starts navigation.
	mainFrame     string
	mainLoading   bool
	mainChange    uint64
	clickDownload *browserClickDownload
	// Non-nil while frames are discovered: the iframe sessions auto-attach
	// reports, each the agent's as a child of its own.
	frameSessions []string
	// Non-nil while execution contexts are looked up: unique ids by
	// "frame:<frame id>" for a frame's default context and by "id:<numeric
	// id>" for every context reported.
	contexts map[string]string
	// acted is set once the command has done something to the page; a
	// later call held through the person's turn no longer means that
	// nothing was carried out.
	acted bool
	// dispatched is set just before the first input event that can act is
	// sent, so even a lost reply counts: from then on a failure is uncertain.
	dispatched bool
}

var errBrowserCDPBusy = errors.New("another browser client is connected or disconnecting")

func dialBrowserCDP(ctx context.Context, socket, path string) (*browserCDP, error) {
	conn, err := (&net.Dialer{}).DialContext(ctx, "unix", socket)
	if err != nil {
		return nil, err
	}
	ok := false
	defer func() {
		if !ok {
			conn.Close()
		}
	}()
	deadline, _ := ctx.Deadline()
	conn.SetDeadline(deadline)
	key, err := wsframe.NewKey()
	if err != nil {
		return nil, err
	}
	if _, err = fmt.Fprintf(conn, "GET %s HTTP/1.1\r\nHost: browser\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: %s\r\n\r\n", path, key); err != nil {
		return nil, err
	}
	reader := bufio.NewReader(conn)
	res, err := http.ReadResponse(reader, nil)
	if err != nil {
		return nil, err
	}
	if !wsframe.ValidResponse(res, key) {
		if res.StatusCode == http.StatusConflict {
			return nil, errBrowserCDPBusy
		}
		return nil, fmt.Errorf("browser connection refused (%d)", res.StatusCode)
	}
	ok = true
	return &browserCDP{conn: conn, reader: reader, ctx: ctx}, nil
}

func (c *browserCDP) next() (map[string]json.RawMessage, error) {
	var data []byte
	started := false
	for {
		f, err := wsframe.ReadFrame(c.reader, 8<<20, false)
		if err != nil {
			return nil, err
		}
		switch f.Op {
		case wsframe.OpPing:
			if _, err := c.conn.Write(wsframe.AppendFrame(nil, wsframe.OpPong, f.Payload, true)); err != nil {
				return nil, err
			}
			continue
		case wsframe.OpPong:
			continue
		case wsframe.OpClose:
			return nil, io.EOF
		case wsframe.OpText:
			if started {
				return nil, wsframe.ErrProtocol
			}
			started = true
		case wsframe.OpContinuation:
			if !started {
				return nil, wsframe.ErrProtocol
			}
		default:
			return nil, wsframe.ErrProtocol
		}
		if len(data)+len(f.Payload) > 8<<20 {
			return nil, wsframe.ErrProtocol
		}
		data = append(data, f.Payload...)
		if !f.Fin {
			continue
		}
		var m map[string]json.RawMessage
		if err := json.Unmarshal(data, &m); err != nil {
			return nil, err
		}
		var method, session string
		json.Unmarshal(m["method"], &method)
		json.Unmarshal(m["sessionId"], &session)
		if method == "Target.attachedToTarget" && c.frameSessions != nil {
			var p struct {
				SessionID  string `json:"sessionId"`
				TargetInfo struct {
					Type string `json:"type"`
				} `json:"targetInfo"`
			}
			json.Unmarshal(m["params"], &p)
			if p.TargetInfo.Type == "iframe" && p.SessionID != "" && len(c.frameSessions) <= browserFrameMaxSessions {
				c.frameSessions = append(c.frameSessions, p.SessionID)
			}
		}
		if method == "Runtime.executionContextCreated" && c.contexts != nil && session == c.session {
			var p struct {
				Context struct {
					ID       int    `json:"id"`
					UniqueID string `json:"uniqueId"`
					AuxData  struct {
						FrameID   string `json:"frameId"`
						IsDefault bool   `json:"isDefault"`
					} `json:"auxData"`
				} `json:"context"`
			}
			json.Unmarshal(m["params"], &p)
			if p.Context.UniqueID != "" && len(c.contexts) < 4*browserFrameMax {
				c.contexts["id:"+strconv.Itoa(p.Context.ID)] = p.Context.UniqueID
				if p.Context.AuxData.IsDefault && p.Context.AuxData.FrameID != "" {
					c.contexts["frame:"+p.Context.AuxData.FrameID] = p.Context.UniqueID
				}
			}
		}
		if c.clickDownload != nil && session == "" {
			c.clickDownload.observe(method, m["params"])
		}
		if session == c.page && c.mainFrame != "" {
			var p struct{ FrameID string }
			json.Unmarshal(m["params"], &p)
			if p.FrameID == c.mainFrame {
				switch method {
				case "Page.frameStartedLoading", "Page.frameRequestedNavigation":
					c.mainLoading = true
					c.mainChange++
				case "Page.frameStoppedLoading", "Page.navigatedWithinDocument":
					c.mainLoading = false
					c.mainChange++
				}
			}
		}
		return m, nil
	}
}

func (c *browserCDP) call(method string, params any, out any) error {
	c.id++
	b, err := json.Marshal(map[string]any{"id": c.id, "method": method, "params": params, "sessionId": c.session})
	if err != nil {
		return err
	}
	if _, err := c.conn.Write(wsframe.AppendFrame(nil, wsframe.OpText, b, true)); err != nil {
		return err
	}
	for {
		m, err := c.next()
		if err != nil {
			return err
		}
		var id int
		json.Unmarshal(m["id"], &id)
		if id != c.id {
			continue
		}
		if len(m["error"]) != 0 {
			var e struct {
				Code    int    `json:"code"`
				Message string `json:"message"`
			}
			_ = json.Unmarshal(m["error"], &e)
			if e.Message == browserhost.PersonTookControl {
				if c.acted {
					return fmt.Errorf("the person took control after this command had acted; inspect the page")
				}
				// The command waited while the person drove and was never
				// sent: the page may now be different.
				return &cliError{code: "browser_person_took_control", message: "the person took control during this command and it was not carried out; inspect the page before continuing", exit: 1}
			}
			return &browserCDPRejected{method: method, contextLost: method == "Runtime.evaluate" && e.Code == -32000 && lostBrowserContext(e.Message)}
		}
		if out == nil {
			return nil
		}
		return json.Unmarshal(m["result"], out)
	}
}

// inContext adds the selected frame's execution context to Runtime
// parameters; without one, Runtime uses the session's main frame.
func (c *browserCDP) inContext(params map[string]any) map[string]any {
	if c.context != "" {
		params["uniqueContextId"] = c.context
	}
	return params
}

// release frees a remote object group. Its error matters only when the
// person took control meanwhile: the command must stop before any input.
func (c *browserCDP) release(group string) error {
	err := c.call("Runtime.releaseObjectGroup", map[string]any{"objectGroup": group}, nil)
	var took *cliError
	if errors.As(err, &took) {
		return err
	}
	return nil
}

type browserCDPRejected struct {
	method      string
	contextLost bool
}

func lostBrowserContext(message string) bool {
	switch message {
	case "Execution context was destroyed.", "Inspected target navigated or closed", "Cannot find default execution context":
		return true
	}
	return false
}

func (e *browserCDPRejected) Error() string {
	return e.method + " refused; inspect the page before retrying"
}

func (c *browserCDP) evaluate(expression string) (json.RawMessage, error) {
	var out struct {
		Result struct {
			Value json.RawMessage `json:"value"`
		} `json:"result"`
		Exception json.RawMessage `json:"exceptionDetails"`
	}
	err := c.call("Runtime.evaluate", c.inContext(map[string]any{"expression": expression, "awaitPromise": true, "returnByValue": true}), &out)
	if err != nil {
		return nil, err
	}
	if len(out.Exception) != 0 {
		return nil, fmt.Errorf("page script failed; inspect the page before retrying")
	}
	if len(out.Result.Value) == 0 {
		return json.RawMessage("null"), nil
	}
	return out.Result.Value, nil
}

// Wait on document load, not network idle: applications can keep connections
// open indefinitely. Retrying this probe cannot repeat a navigation or input.
const browserLoadProbe = `new Promise(resolve => { if (document.readyState === 'complete') resolve(true); else window.addEventListener('load', () => resolve(true), {once:true}); })`

func (c *browserCDP) loaded() error {
	_, err := c.readDocument(browserLoadProbe)
	return err
}

// Only call this with our read-only probes. A lost context does not tell us
// whether arbitrary JavaScript ran. A selected frame's pinned context cannot
// be recovered by re-evaluating in another document, either.
func (c *browserCDP) readDocument(expression string) (json.RawMessage, error) {
	probe := expression
	for {
		v, err := c.evaluate(probe)
		var rejected *browserCDPRejected
		if errors.As(err, &rejected) && rejected.contextLost && c.context == "" {
			if err := c.pause(25 * time.Millisecond); err != nil {
				return nil, err
			}
			c.mainChange++
			probe = browserLoadProbe
			continue
		}
		if err != nil || probe == expression {
			return v, err
		}
		probe = expression
	}
}

func (c *browserCDP) pause(delay time.Duration) error {
	timer := time.NewTimer(delay)
	defer timer.Stop()
	select {
	case <-c.ctx.Done():
		return c.ctx.Err()
	case <-timer.C:
		return nil
	}
}

func (c *browserCDP) navigate(url string, result map[string]any) error {
	if err := c.watchMainFrame(); err != nil {
		return err
	}
	var nav struct {
		ErrorText  string
		IsDownload bool
	}
	if err := c.call("Page.navigate", map[string]any{"url": url}, &nav); err != nil {
		return err
	}
	c.acted = true
	if nav.ErrorText != "" || nav.IsDownload {
		return fmt.Errorf("navigation did not load a document; use download for files")
	}
	for {
		if err := c.waitMainDocument(); err != nil {
			return err
		}
		change := c.mainChange
		// A load can immediately schedule another navigation. Give short
		// timers a chance to start, then discard a read if Chrome reports
		// another main-frame load. This cannot predict later page activity.
		if err := c.pause(250 * time.Millisecond); err != nil {
			return err
		}
		if err := c.pageMetadata(result); err != nil {
			return err
		}
		if !c.mainLoading && c.mainChange == change {
			return nil
		}
	}
}

// Subscribe before navigation or input; subscribing afterwards can miss the
// entire navigation.
func (c *browserCDP) watchMainFrame() error {
	session := c.session
	c.session = c.page
	defer func() { c.session = session }()
	if err := c.call("Page.enable", map[string]any{}, nil); err != nil {
		return err
	}
	var tree struct {
		Tree struct{ Frame struct{ ID string } } `json:"frameTree"`
	}
	if err := c.call("Page.getFrameTree", map[string]any{}, &tree); err != nil {
		return err
	}
	c.mainFrame = tree.Tree.Frame.ID
	c.mainLoading = false
	return nil
}

func (c *browserCDP) waitMainDocument() error {
	// Drain events already caused by the navigation or click before testing
	// for a load. Unlike goto, click does not wait for later timer redirects.
	if err := c.call("Page.getFrameTree", map[string]any{}, nil); err != nil {
		return err
	}
	for c.mainLoading {
		if _, err := c.next(); err != nil {
			return err
		}
	}
	return c.loaded()
}

// pageMetadata describes the tab's main document, also after an action
// inside a frame, so the turn record keeps naming the page the person sees.
func (c *browserCDP) pageMetadata(result map[string]any) error {
	session, context := c.session, c.context
	c.session, c.context = c.page, ""
	v, err := c.readDocument(`({url:location.href,title:document.title})`)
	c.session, c.context = session, context
	if err != nil {
		return err
	}
	return setBrowserPageMetadata(result, v)
}

func setBrowserPageMetadata(result map[string]any, v json.RawMessage) error {
	var page struct{ URL, Title string }
	if err := json.Unmarshal(v, &page); err != nil {
		return err
	}
	result["url"], result["title"] = page.URL, page.Title
	return nil
}

const browserCommandTimeout = 30 * time.Second
