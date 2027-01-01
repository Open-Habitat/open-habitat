//go:build linux

package cli

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
	"github.com/open-habitat/open-habitat/internal/daemon"
)

type browserAction struct {
	verb, tab, value, selector, name string
	text, within, frame              string
	point                            *browserClickPoint
	expectDownload                   bool
	files                            []browserUploadFile
	timeout                          time.Duration
}

type browserClickPoint struct{ X, Y float64 }

func isBrowserAction(s string) bool {
	switch s {
	case "goto", "text", "links", "click", "type", "upload", "screenshot", "download", "tabs", "close", "eval", "frames":
		return true
	}
	return false
}

// browserFrameVerb reports the page actions that can work inside one frame.
func browserFrameVerb(verb string) bool {
	switch verb {
	case "text", "links", "click", "type", "upload", "eval":
		return true
	}
	return false
}

func parseBrowserAction(args []string) (browserAction, error) {
	a := browserAction{verb: args[0], timeout: browserCommandTimeout}
	values := map[string]string{}
	var positional, files []string
	for i := 1; i < len(args); i++ {
		flag := args[i]
		if !strings.HasPrefix(flag, "--") {
			positional = append(positional, flag)
			continue
		}
		if flag == "--dry-run" {
			return a, &cliError{code: "dry_run_unsupported", message: "browser actions cannot be previewed without executing page code", exit: 1}
		}
		if flag == "--file" && a.verb == "upload" && i+1 < len(args) {
			i++
			files = append(files, args[i])
			continue
		}
		if flag == "--expect-download" && a.verb == "click" {
			if a.expectDownload {
				return a, usage("duplicate --expect-download")
			}
			a.expectDownload = true
			continue
		}
		allowed := flag == "--timeout-seconds" || (flag == "--timeout" && a.verb == "click") || (flag == "--tab" && a.verb != "tabs") || (flag == "--name" && (a.verb == "download" || a.verb == "screenshot" || a.verb == "click")) || (flag == "--selector" && (a.verb == "click" || a.verb == "type" || a.verb == "upload")) || (flag == "--text-file" && a.verb == "type") || ((flag == "--text" || flag == "--within" || flag == "--x" || flag == "--y") && a.verb == "click") || (flag == "--frame" && browserFrameVerb(a.verb))
		if !allowed || i+1 == len(args) {
			return a, usage("invalid browser argument " + flag + "; see agent browser " + a.verb + " --help")
		}
		if _, ok := values[flag]; ok {
			return a, usage("duplicate " + flag)
		}
		i++
		values[flag] = args[i]
	}
	a.tab, a.selector, a.name = values["--tab"], values["--selector"], values["--name"]
	a.text, a.within, a.frame = values["--text"], values["--within"], values["--frame"]
	if frame, supplied := values["--frame"]; supplied && !validBrowserFrameSelector(frame) {
		return a, usage("--frame requires a frame index or id from agent browser frames, or a URL substring: nonempty, at most 2048 bytes, no control characters")
	}
	x, hasX := values["--x"]
	y, hasY := values["--y"]
	if hasX || hasY {
		if !hasX || !hasY {
			return a, usage("coordinate click requires both --x and --y")
		}
		_, hasSelector := values["--selector"]
		_, hasText := values["--text"]
		_, hasWithin := values["--within"]
		if hasSelector || hasText || hasWithin || len(positional) != 0 {
			return a, usage("use --x and --y, a CSS selector, or --text (optionally with --within dialog), not a combination")
		}
		px, err := parseBrowserCoordinate("--x", x)
		if err != nil {
			return a, err
		}
		py, err := parseBrowserCoordinate("--y", y)
		if err != nil {
			return a, err
		}
		a.point = &browserClickPoint{X: px, Y: py}
	}
	if text, supplied := values["--text"]; supplied {
		if len(text) > 4096 || normalizeBrowserLabel(text) == "" {
			return a, usage("--text requires a nonempty exact label of at most 4096 bytes")
		}
		if _, selector := values["--selector"]; selector || len(positional) != 0 {
			return a, usage("use --text or a CSS selector, not both")
		}
	}
	if within, supplied := values["--within"]; supplied && (within != "dialog" || a.text == "") {
		return a, usage("--within accepts only dialog and requires --text")
	}
	switch a.verb {
	case "goto", "download", "eval":
		expected := "a URL"
		if a.verb == "eval" {
			expected = "JavaScript"
		}
		if len(positional) != 1 || strings.TrimSpace(positional[0]) == "" {
			return a, usage(a.verb + " requires exactly one positional argument: " + expected)
		}
		a.value = positional[0]
		if a.verb == "eval" {
			if len(a.value) > 64<<10 {
				return a, usage("eval JavaScript exceeds 64 KiB")
			}
		} else {
			u, err := url.Parse(a.value)
			if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || u.User != nil || strings.ContainsAny(a.value, "\r\n\x00") {
				return a, usage("expected an absolute http(s) URL without embedded credentials")
			}
		}
	case "click", "type", "upload":
		_, named := values["--selector"]
		if len(positional) > 1 || (len(positional) > 0 && named) {
			return a, usage(a.verb + " requires exactly one CSS selector: positional or --selector, not both")
		}
		if len(positional) == 1 {
			a.selector = positional[0]
		}
	default:
		if len(positional) != 0 {
			return a, usage(a.verb + " expects no positional arguments; see agent browser " + a.verb + " --help")
		}
	}
	if alias, supplied := values["--timeout"]; supplied {
		if _, supplied := values["--timeout-seconds"]; supplied {
			return a, usage("use --timeout or --timeout-seconds, not both")
		}
		values["--timeout-seconds"] = alias
	}
	if s, ok := values["--timeout-seconds"]; ok {
		n, err := strconv.Atoi(s)
		if err != nil || n < 1 || n > 120 {
			return a, usage("invalid --timeout-seconds; expected 1–120")
		}
		a.timeout = time.Duration(n) * time.Second
	}
	if _, supplied := values["--tab"]; supplied && !browserhost.TargetPattern.MatchString(a.tab) {
		return a, usage("invalid --tab; expected an id from browser status or goto")
	}
	if a.verb != "tabs" && a.verb != "goto" && a.tab == "" {
		return a, usage("--tab is required; use the id returned by goto")
	}
	if (a.verb == "click" || a.verb == "type" || a.verb == "upload") && a.point == nil && a.text == "" && (strings.TrimSpace(a.selector) == "" || len(a.selector) > 4096) {
		return a, usage("expected a nonempty CSS selector of at most 4096 bytes, positional or --selector")
	}
	_, hasName := values["--name"]
	if hasName && a.verb == "click" && !a.expectDownload {
		return a, usage("click --name requires --expect-download")
	}
	if (hasName || a.verb == "download" || a.verb == "screenshot") && !validBrowserOutputName(a.name) {
		return a, usage("--name must be a nonempty filename, not a path (at most 200 bytes)")
	}
	if a.verb == "upload" {
		var err error
		if a.files, err = readBrowserUploadFiles(files); err != nil {
			return a, err
		}
	}
	if a.verb == "type" {
		p, ok := values["--text-file"]
		if !ok || p == "" {
			return a, usage("type requires --text-file PATH (or - for stdin); text is never an argv credential")
		}
		b, err := readBrowserInput(p)
		if err != nil {
			return a, err
		}
		a.value = string(b)
	}
	return a, nil
}

func parseBrowserCoordinate(flag, raw string) (float64, error) {
	n, err := strconv.ParseFloat(raw, 64)
	if err != nil || math.IsNaN(n) || math.IsInf(n, 0) || n < 0 || strings.ContainsAny(raw, "_xX") {
		return 0, usage(fmt.Sprintf("invalid %s %q; expected a nonnegative finite decimal in viewport CSS pixels", flag, raw))
	}
	return n, nil
}

func readBrowserInput(p string) ([]byte, error) {
	var f *os.File
	if p == "-" {
		f = os.Stdin
	} else {
		var err error
		f, err = os.Open(p)
		if err != nil {
			return nil, system("input_unavailable", "cannot read browser input file")
		}
		defer f.Close()
	}
	b, err := readBoundedBrowserInput(f)
	return b, err
}

type browserConnectionInfo struct {
	State     string               `json:"state"`
	Control   string               `json:"control"`
	Socket    string               `json:"socket_path"`
	Path      string               `json:"ws_path"`
	Downloads string               `json:"default_download_directory"`
	Request   *browserhost.Request `json:"request"`
}

func executeBrowserAction(a browserAction, st browserConnectionInfo) (any, error) {
	if st.State != "running" {
		return nil, &cliError{code: "browser_not_running", message: "read browser status and start the browser before using it", exit: 1}
	}
	if st.Control != "agent" {
		return nil, &cliError{code: "browser_person_control", message: "the person has control; wait for them to return it before acting", exit: 1}
	}
	if !filepath.IsAbs(st.Socket) || st.Path != "/devtools/browser" {
		return nil, system("browser_protocol", "browser status has no usable socket_path/ws_path; check the installed versions")
	}
	if a.verb == "screenshot" || a.verb == "download" || (a.expectDownload && a.name != "") {
		if err := checkBrowserOutput(st.Downloads, a.name); err != nil {
			return nil, err
		}
	}
	if a.expectDownload && !filepath.IsAbs(st.Downloads) {
		return nil, system("browser_output_unavailable", "default download directory unavailable")
	}
	ctx, cancel := context.WithTimeout(context.Background(), a.timeout)
	defer cancel()
	c, err := dialBrowserCDP(ctx, st.Socket, st.Path)
	// A disconnected command's host cleanup may still own the slot. Only
	// retry the refused handshake, never a CDP command or page side effect.
	backoff := 50 * time.Millisecond
	for errors.Is(err, errBrowserCDPBusy) && ctx.Err() == nil {
		select {
		case <-ctx.Done():
		case <-time.After(backoff):
		}
		if ctx.Err() != nil {
			break
		}
		c, err = dialBrowserCDP(ctx, st.Socket, st.Path)
		backoff = min(backoff*2, time.Second)
	}
	if err != nil {
		return nil, system("browser_connection_failed", "cannot connect; another agent may be using the browser; inspect status before retrying")
	}
	defer c.conn.Close()
	result, err := runBrowserAction(c, a, st.Downloads)
	if err != nil {
		return nil, classifyBrowserActionError(c, a, err)
	}
	return envelope(map[string]any{"cli_version": version, "result": result}), nil
}

// classifyBrowserActionError turns a failed action into a definite answer
// where it can. A click that failed before its press was sent changed nothing,
// whatever the page did meanwhile (a dialog closing, a re-render, a
// navigation under the lookup), so it is a refusal the agent may retry.
// Uncertainty remains for what may have reached the page.
func classifyBrowserActionError(c *browserCDP, a browserAction, err error) error {
	var cli *cliError
	switch {
	case errors.As(err, &cli):
		// A refusal promises nothing was sent; after the press (a download that
		// never completes, say) that is no longer true.
		if a.verb == "click" && c.dispatched && cli.code == "browser_action_refused" {
			cli = system("browser_action_uncertain", "the click was sent, then: "+cli.message)
		}
	case a.verb == "click" && !c.dispatched:
		cli = browserActionRefused(fmt.Sprintf("click was not sent, the page may have changed during the lookup; nothing was clicked; inspect the page and retry: %s", err))
	default:
		cli = system("browser_action_uncertain", fmt.Sprintf("%s failed or timed out; it may have acted. Inspect browser status/page before any retry: %s", a.verb, err))
	}
	if c.tab != "" {
		withTab := *cli
		withTab.message = "tab " + c.tab + ": " + cli.message
		return &withTab
	}
	return cli
}

func agentBrowserAction(args []string) (any, error) {
	a, err := parseBrowserAction(args)
	if err != nil {
		return nil, err
	}
	raw, err := exchangeAgent(daemon.AgentBrowserPath)
	if err != nil {
		return nil, err
	}
	var st browserConnectionInfo
	if err = json.Unmarshal(raw, &st); err != nil {
		return nil, system("browser_protocol", "cannot decode browser status")
	}
	result, err := executeBrowserAction(a, st)
	// Looking at a page is compatible with waiting; successful work on it
	// means the requesting agent has gone on. Compare the exact request so
	// an answer or a new request during the action cannot clear the new wait.
	if err == nil && resumesBrowserRequest(a.verb, st.Request, os.Getenv("OPEN_HABITAT_CONVERSATION_ID")) {
		body, _ := json.Marshal(map[string]any{"clear": true, "if_request": st.Request.ID})
		// The page action already succeeded. A status failure must not
		// cause the agent to repeat it.
		if path, err := browserRequestPath(); err == nil {
			_, _ = exchangeAgentBody("POST", path, body)
		}
	}
	return result, err
}

func resumesBrowserRequest(verb string, request *browserhost.Request, conversation string) bool {
	if request == nil || request.ID == "" || conversation == "" || request.ConversationID != conversation {
		return false
	}
	switch verb {
	case "goto", "click", "type", "upload", "download", "close":
		return true
	default: // eval can be read-only, so only an explicit clear ends that wait.
		return false
	}
}

func browserActionRefused(message string) *cliError {
	return &cliError{code: "browser_action_refused", message: message, exit: 1}
}

func runBrowserAction(c *browserCDP, a browserAction, downloads string) (any, error) {
	if a.verb == "tabs" {
		var out struct {
			Targets []struct {
				ID               string `json:"targetId"`
				Type, Title, URL string
			} `json:"targetInfos"`
		}
		if err := c.call("Target.getTargets", map[string]any{}, &out); err != nil {
			return nil, err
		}
		rows := []map[string]string{}
		for _, t := range out.Targets {
			if t.Type == "page" {
				origin := ""
				if u, err := url.Parse(t.URL); err == nil && (u.Scheme == "http" || u.Scheme == "https") {
					origin = u.Scheme + "://" + u.Host
				}
				title := []rune(t.Title)
				if len(title) > 200 {
					title = title[:200]
				}
				rows = append(rows, map[string]string{"id": t.ID, "title": string(title), "origin": origin})
			}
		}
		return map[string]any{"tabs": rows}, nil
	}
	tab := a.tab
	if tab == "" {
		var out struct {
			ID string `json:"targetId"`
		}
		if err := c.call("Target.createTarget", map[string]any{"url": "about:blank"}, &out); err != nil {
			return nil, err
		}
		tab = out.ID
	}
	c.tab = tab
	// Attaching marks this window as the agent's in the existing window list.
	var attached struct {
		Session string `json:"sessionId"`
	}
	if err := c.call("Target.attachToTarget", map[string]any{"targetId": tab, "flatten": true}, &attached); err != nil {
		var rejected *browserCDPRejected
		if errors.As(err, &rejected) {
			return nil, browserActionRefused("cannot attach; inspect tabs; a newly created tab may remain")
		}
		return nil, err
	}
	c.session, c.page = attached.Session, attached.Session
	result := map[string]any{"tab": tab, "browser_action": a.verb}
	if a.verb == "click" || a.verb == "type" || a.verb == "upload" {
		if a.text != "" {
			result["text"] = a.text
			if a.within != "" {
				result["within"] = a.within
			}
		} else if a.point == nil {
			result["selector"] = a.selector
		}
	}
	switch a.verb {
	case "goto":
		if err := c.navigate(a.value, result); err != nil {
			return nil, err
		}
		result["loaded"] = true
		return result, nil
	case "close":
		// Keep close usable even when a modal dialog or stuck renderer prevents
		// page evaluation. A closed target has no after-state: use its last
		// browser-level metadata, not JavaScript in the page.
		c.session = ""
		var targets struct {
			Targets []struct {
				ID               string `json:"targetId"`
				Type, Title, URL string
			} `json:"targetInfos"`
		}
		if err := c.call("Target.getTargets", map[string]any{}, &targets); err != nil {
			return nil, err
		}
		pages := 0
		for _, target := range targets.Targets {
			if target.ID == tab {
				result["url"], result["title"] = target.URL, target.Title
			}
			if target.Type == "page" {
				pages++
			}
		}
		if pages <= 1 {
			return nil, browserActionRefused("cannot close the last tab without stopping the browser; leave it open")
		}
		var out struct{ Success bool }
		if err := c.call("Target.closeTarget", map[string]any{"targetId": tab}, &out); err != nil {
			return nil, err
		}
		if !out.Success {
			return nil, fmt.Errorf("tab could not be closed")
		}
		result["closed"] = true
		return result, nil
	case "upload":
		if err := c.loaded(); err != nil {
			return nil, err
		}
		upload, err := c.upload(a)
		if err != nil {
			return nil, err
		}
		for key, value := range upload {
			result[key] = value
		}
	case "frames":
		if err := c.loaded(); err != nil {
			return nil, err
		}
		frames, err := c.frames()
		if err != nil {
			return nil, err
		}
		result["frames"] = frames
	case "download":
		download, err := c.download(tab, a.value, downloads, a.name)
		if err != nil {
			return nil, err
		}
		for key, value := range download {
			result[key] = value
		}
	default:
		if err := c.loaded(); err != nil {
			return nil, err
		}
		if a.verb == "screenshot" {
			var out struct{ Data string }
			if err := c.call("Page.captureScreenshot", map[string]any{"format": "png"}, &out); err != nil {
				return nil, err
			}
			b, err := base64.StdEncoding.DecodeString(out.Data)
			if err != nil {
				return nil, err
			}
			path, err := saveBrowserFile(downloads, a.name, b)
			if err != nil {
				return nil, err
			}
			result["path"] = path
			result["bytes"] = len(b)
		} else {
			expr := ""
			switch a.verb {
			case "text":
				expr = `({url:location.href,title:document.title,text:document.body?.innerText.slice(0,200000) || '',truncated:(document.body?.innerText.length || 0)>200000})`
			case "links":
				expr = `({links:Array.from(document.querySelectorAll('a[href]')).slice(0,2000).flatMap(a=>{try{return [{text:(a.innerText ?? a.textContent ?? '').slice(0,1000),url:new URL(a.getAttribute('href'),a.baseURI).href}]}catch{return []}}),truncated:document.querySelectorAll('a[href]').length>2000})`
			case "eval":
				expr = a.value
			case "click", "type":
				if a.point != nil {
					expr = `(()=>{` + browserViewportDimensions + `return {width:vw,height:vh}})()`
					break
				}
				sel, _ := json.Marshal(a.selector)
				expr = `(()=>{let es,hidden;const sel=` + string(sel) + `;` + selectorPick + `try{({es,hidden}=pick())}catch{return {refused:'invalid_selector'}};if(es.length!==1)return {refused:'selector_must_match_one',count:es.length,hidden};const e=es[0];if(e.disabled)return {refused:'disabled'};`
				if a.verb == "click" {
					expr = "(async" + strings.TrimPrefix(expr, "(") + clickScrolled +
						`({es,hidden}=pick());if(es.length!==1 || es[0]!==e)return {refused:'selector_target_changed',count:es.length,hidden};if(e.disabled)return {refused:'disabled',count:1};` +
						clickPointExpression
				} else {
					val, _ := json.Marshal(a.value)
					expr += `
if(!(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement)){
  if(!e.isContentEditable)return {refused:'expected_input_textarea_or_contenteditable',count:1};
  let host=e;
  while(host.parentElement?.isContentEditable)host=host.parentElement;
  if(host.checkVisibility && !host.checkVisibility({visibilityProperty:true}))return {refused:'not_visible',count:1};
  host.focus();
  if(document.activeElement!==host)return {refused:'editable_not_focused',count:1};
  const range=document.createRange();range.selectNodeContents(host);
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  return {insertText:true,empty:range.collapsed};
}
if(e.readOnly || ['password','file','checkbox','radio','button','submit','reset','image','hidden'].includes(e.type))return {refused:'unsupported_input'};
const value=` + string(val) + `;
const p=e instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
const set=Object.getOwnPropertyDescriptor(p,'value').set;
const probe=e.cloneNode(false);set.call(probe,value);
if(probe.value!==value)return {refused:'value_rejected'};
e.focus();set.call(e,value);
if(e.value!==value)throw Error('live input rejected value');
e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return {typed:true};})()`
				}
			}
			if a.verb == "click" || a.verb == "type" || a.verb == "eval" {
				if err := c.pageMetadata(result); err != nil {
					return nil, err
				}
				result["source_url"], result["source_title"] = result["url"], result["title"]
			}
			if a.verb == "click" {
				if err := c.watchMainFrame(); err != nil {
					return nil, err
				}
			}
			var frames []browserFrame
			var frame browserFrame
			if a.frame != "" {
				var err error
				if frames, err = c.frames(); err != nil {
					return nil, err
				}
				if frame, err = resolveFrame(frames, a.frame); err != nil {
					return nil, err
				}
				result["frame"] = map[string]any{"index": frame.Index, "id": frame.ID, "url": frame.URL}
				if a.verb == "click" && a.point == nil {
					if err := c.revealFrame(frames, frame); err != nil {
						return nil, err
					}
				}
				if err := c.enterFrame(frame); err != nil {
					return nil, err
				}
				if err := c.loaded(); err != nil {
					return nil, err
				}
			}
			var v json.RawMessage
			var err error
			if a.verb == "click" && a.text != "" {
				v, err = c.textClickPoint(a)
			} else if a.verb == "text" {
				v, err = c.readDocument(expr)
			} else {
				v, err = c.evaluate(expr)
			}
			if err != nil {
				return nil, err
			}
			if a.verb == "type" || a.verb == "eval" {
				c.acted = true
			}
			if a.verb == "click" || a.verb == "type" {
				var guard struct {
					Refused    string
					Count      int
					Hidden     int
					Covered    string
					InsertText bool
					Empty      bool
				}
				if json.Unmarshal(v, &guard) == nil && guard.Refused != "" {
					if guard.Refused == "covered" {
						return nil, browserActionRefused("covered by " + guard.Covered + " at the element's visible centre; nothing was clicked; close or scroll past what covers it, or adjust --selector")
					}
					if guard.Hidden > 0 {
						return nil, browserActionRefused(fmt.Sprintf("%s (selector matches: %d visible, %d hidden; hidden matches are never clicked); inspect text/links or adjust --selector/input", guard.Refused, guard.Count, guard.Hidden))
					}
					return nil, browserActionRefused(fmt.Sprintf("%s (selector matches: %d); inspect text/links or adjust --selector/input", guard.Refused, guard.Count))
				}
				if a.verb == "type" && guard.InsertText {
					if a.value != "" || !guard.Empty {
						if err := c.replaceBrowserSelection(a.value); err != nil {
							return nil, err
						}
					}
					// Native insertion can be cancelled or transformed by the page.
					// Block layout contributes extra whitespace to innerText, so this
					// is a conservative mismatch check, not byte-for-byte readback.
					want, _ := json.Marshal(a.value)
					check, err := c.evaluate(`(()=>{const h=document.activeElement,n=s=>s.replace(/\s/g,'');return !!h?.isContentEditable&&n(h.innerText)===n(` + string(want) + `)})()`)
					if err != nil {
						return nil, err
					}
					if string(check) != "true" {
						return nil, fmt.Errorf("editor text differs after native input; the page may have cancelled or transformed the edit")
					}
					v = json.RawMessage(`{"typed":true}`)
				}
			}
			if a.verb == "click" {
				var point browserClickPoint
				if a.point == nil {
					if err := json.Unmarshal(v, &point); err != nil {
						return nil, err
					}
				} else {
					point = *a.point
					var viewport struct{ Width, Height float64 }
					if err := json.Unmarshal(v, &viewport); err != nil {
						return nil, err
					}
					if point.X >= viewport.Width || point.Y >= viewport.Height {
						return nil, browserActionRefused(fmt.Sprintf("point (%g, %g) is outside the viewport (%g × %g CSS pixels); nothing was clicked; require 0 <= x < %g and 0 <= y < %g", point.X, point.Y, viewport.Width, viewport.Height, viewport.Width, viewport.Height))
					}
				}
				if a.frame != "" {
					// The press goes to the tab, as a person's would: Chrome
					// routes it to the frame under that point.
					if point.X, point.Y, err = c.framePoint(frames, frame, point.X, point.Y); err != nil {
						return nil, err
					}
				}
				if a.expectDownload {
					frameID := c.mainFrame
					if a.frame != "" {
						frameID = frame.ID
					}
					if err := c.armDownload(frameID); err != nil {
						return nil, err
					}
					defer c.cancelClickDownload()
				}
				if err := c.pointerClick(point.X, point.Y); err != nil {
					return nil, err
				}
				result["point"] = map[string]float64{"x": point.X, "y": point.Y}
				v = json.RawMessage(`{"clicked":true}`)
			}
			result["value"] = v
			if a.verb == "text" && a.frame == "" {
				// Use the address that came with the text, not a second read
				// that could describe a different document after a redirect.
				return result, setBrowserPageMetadata(result, v)
			}
			c.leaveFrame()
		}
	}
	if a.expectDownload {
		// An attachment navigation need not finish a page load. Wait on
		// the browser download, not the page lifecycle.
		if err := c.finishClickDownload(downloads, a.name, result); err != nil {
			return nil, err
		}
		return result, nil
	}
	if a.verb == "click" {
		// The press was delivered. A page that navigates, detaches nodes or
		// closes a dialog under the follow-up checks is evidence the click took
		// effect, not doubt about it, so these checks only add to the result.
		if err := c.waitMainDocument(); err != nil {
			result["after_click"] = "the click was delivered; the page changed while settling: " + err.Error()
		}
		if err := c.pageMetadata(result); err != nil {
			delete(result, "url")
			delete(result, "title")
			if _, noted := result["after_click"]; !noted {
				result["after_click"] = "the click was delivered; the page's new address could not be read: " + err.Error()
			}
		}
		return result, nil
	}
	if err := c.pageMetadata(result); err != nil {
		return nil, err
	}
	return result, nil
}

// Use the browser's editing path so rich editors receive trusted input events
// and retain native undo behavior. An empty replacement needs a deletion key:
// insertText with empty text does not reliably delete the selected content.
// Input goes to the tab's session; Chrome delivers it to the focused frame.
func (c *browserCDP) replaceBrowserSelection(text string) error {
	session := c.session
	c.session = c.page
	defer func() { c.session = session }()
	if text != "" {
		return c.call("Input.insertText", map[string]any{"text": text}, nil)
	}
	for _, kind := range []string{"keyDown", "keyUp"} {
		if err := c.call("Input.dispatchKeyEvent", map[string]any{
			"type": kind, "key": "Backspace", "code": "Backspace", "windowsVirtualKeyCode": 8,
		}, nil); err != nil {
			return err
		}
	}
	return nil
}

// In quirks mode the body, not the root, reports viewport dimensions.
const browserViewportDimensions = `const viewportElement=(document.compatMode==='BackCompat'&&document.body)||document.documentElement;
const vw=viewportElement.clientWidth||innerWidth, vh=viewportElement.clientHeight||innerHeight;`

// clickPointExpression measures the visible centre after clickScrolled, and
// checks that a real pointer press at that point would reach the target.
// Widgets that select on pointerdown or mousedown (ARIA listbox options in
// React selects, for example) ignore a synthetic element.click(),
// so the click itself goes through Input.dispatchMouseEvent. Hit-testing here
// refuses before anything is sent when another element would receive the press.
const clickPointExpression = `
if(e.checkVisibility && !e.checkVisibility({visibilityProperty:true}))return {refused:'not_visible',count:1};
` + browserViewportDimensions + `
let x, y;
for(const r of e.getClientRects()){
  const l=Math.max(r.left,0), t=Math.max(r.top,0), rr=Math.min(r.right,vw), b=Math.min(r.bottom,vh);
  if(rr-l>=1 && b-t>=1){x=(l+rr)/2;y=(t+b)/2;break;}
}
if(x===undefined)return {refused:'not_visible',count:1};
let hit=document.elementFromPoint(x,y);
for(;hit?.shadowRoot;){
  const deeper=hit.shadowRoot.elementFromPoint(x,y);
  if(!deeper || deeper===hit)break;
  hit=deeper;
}
let target=hit;
for(;target && target!==e;target=target.assignedSlot || target.parentElement || target.getRootNode().host){}
if(target!==e){
  let d='nothing';
  if(hit){d=hit.localName+(hit.id?'#'+hit.id:'');for(const c of Array.from(hit.classList).slice(0,3))d+='.'+c;}
  return {refused:'covered',count:1,covered:d.slice(0,200)};
}
return {x,y};})()`

// pointerClick sends the press a person's mouse would: move, left press and
// release at one point in the viewport's CSS pixels, so the page receives
// pointer, mouse and click events with user activation.
func (c *browserCDP) pointerClick(x, y float64) error {
	session := c.session
	c.session = c.page
	defer func() { c.session = session }()
	for _, event := range []map[string]any{
		{"type": "mouseMoved", "x": x, "y": y, "button": "none", "buttons": 0},
		{"type": "mousePressed", "x": x, "y": y, "button": "left", "buttons": 1, "clickCount": 1},
		{"type": "mouseReleased", "x": x, "y": y, "button": "left", "buttons": 0, "clickCount": 1},
	} {
		if event["type"] == "mousePressed" {
			// Set before sending: a press whose reply is lost may have landed.
			c.dispatched = true
		}
		if c.clickDownload != nil && event["type"] == "mousePressed" {
			c.clickDownload.listening = true
		}
		if err := c.call("Input.dispatchMouseEvent", event, nil); err != nil {
			return err
		}
		if event["type"] == "mousePressed" {
			c.acted = true
		}
	}
	return nil
}

// clickScrolled allows scroll-triggered layout effects to run before hit
// testing. Do not scroll again after this wait and before measuring.
// selectorPick resolves --selector to the matches the person could see. A page
// often renders a control twice (a hidden mobile copy beside the visible one);
// when several elements match, the visible ones are the candidates and the
// hidden ones are only counted so a refusal can say so. A single match is
// returned as is, so its own hidden or covered state is reported by the later
// guards.
const selectorPick = `const pick=()=>{const all=Array.from(document.querySelectorAll(sel));if(all.length<=1)return {es:all,hidden:0};const vis=all.filter(x=>x.checkVisibility({visibilityProperty:true,opacityProperty:true}) && Array.from(x.getClientRects()).some(r=>r.width>=1 && r.height>=1));return {es:vis,hidden:all.length-vis.length};};`

const clickScrolled = `e.scrollIntoView({block:'center',inline:'center',behavior:'instant'});` + framePresented
