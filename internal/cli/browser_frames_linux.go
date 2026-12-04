//go:build linux

package cli

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// Frame discovery bounds. A booking or payment flow nests a handful of
// frames; a page past these is refused rather than searched partially, so a
// --frame match is never decided on part of the tab.
const (
	browserFrameMaxSessions = 64
	browserFrameMax         = 500
	browserFrameURLLimit    = 2048
)

var browserFrameIDPattern = regexp.MustCompile(`^[0-9A-F]{32}$`)

// browserFrame is one document of a tab. Index is its depth-first position
// from the main document (0); under each parent come first the frames in its
// own process in the order the page created them, then the out-of-process
// ones ordered by id. Chrome lists those only in their own sessions and
// reports the sessions in no stable order, and sorting keeps two listings of
// an unchanged page the same. An index changes whenever the page's frames
// change (one added, removed, or moved to another process by navigating
// across sites); the id does not. ID is Chrome's frame id, which stays the same
// for the life of the iframe element, also when the frame navigates to the
// next step of its flow or to another site.
type browserFrame struct {
	Index        int    `json:"index"`
	ID           string `json:"id"`
	Parent       *int   `json:"parent"`
	URL          string `json:"url"`
	Origin       string `json:"origin"`
	Name         string `json:"name"`
	OutOfProcess bool   `json:"out_of_process"`
	// session owns the frame's document; parentSession the parent frame's,
	// where the iframe element is. root marks a session's own main frame,
	// which Runtime reaches without naming an execution context.
	session, parentSession string
	parentID, fullURL      string
	root                   bool
	children               []string
}

type browserFrameTree struct {
	Frame struct {
		ID       string `json:"id"`
		ParentID string `json:"parentId"`
		URL      string `json:"url"`
		Name     string `json:"name"`
	} `json:"frame"`
	Children []browserFrameTree `json:"childFrames"`
}

// frames lists every frame of the attached tab. Cross-site iframes run in
// their own renderer processes and appear as auto-attached child sessions,
// each the agent's as a child of its own; their documents are reached only
// through those sessions. Sessions are visited parent first, so the session
// visited last for a frame is the one that owns its document.
func (c *browserCDP) frames() ([]browserFrame, error) {
	page := c.session
	defer func() { c.session = page }()
	c.frameSessions = []string{page}
	defer func() { c.frameSessions = nil }()
	byID := map[string]*browserFrame{}
	var order []string
	for i := 0; i < len(c.frameSessions); i++ {
		if i >= browserFrameMaxSessions {
			return nil, browserActionRefused(fmt.Sprintf("the tab has more than %d out-of-process frames; nothing was done", browserFrameMaxSessions))
		}
		session := c.frameSessions[i]
		c.session = session
		// Existing iframe targets are reported before the reply.
		if err := c.call("Target.setAutoAttach", map[string]any{"autoAttach": true, "waitForDebuggerOnStart": false, "flatten": true, "filter": []map[string]any{{"type": "iframe", "exclude": false}}}, nil); err != nil {
			return nil, err
		}
		var tree struct {
			Tree browserFrameTree `json:"frameTree"`
		}
		if err := c.call("Page.getFrameTree", map[string]any{}, &tree); err != nil {
			return nil, err
		}
		var walk func(t browserFrameTree, parent string, root bool) error
		walk = func(t browserFrameTree, parent string, root bool) error {
			f := byID[t.Frame.ID]
			if f == nil {
				if len(byID) >= browserFrameMax {
					return browserActionRefused(fmt.Sprintf("the tab has more than %d frames; nothing was done", browserFrameMax))
				}
				f = &browserFrame{ID: t.Frame.ID}
				byID[t.Frame.ID] = f
				order = append(order, t.Frame.ID)
			}
			f.URL, f.Name = t.Frame.URL, t.Frame.Name
			f.session, f.root = session, root
			f.OutOfProcess = root && session != page
			if parent != "" {
				f.parentID = parent
				if p := byID[parent]; p != nil {
					f.parentSession = p.session
					if !containsString(p.children, f.ID) {
						p.children = append(p.children, f.ID)
					}
				}
			}
			for _, child := range t.Children {
				if err := walk(child, t.Frame.ID, false); err != nil {
					return err
				}
			}
			return nil
		}
		// A child session's root names its parent frame, which an earlier
		// session's tree listed.
		parent := ""
		if session != page {
			parent = tree.Tree.Frame.ParentID
		}
		if err := walk(tree.Tree, parent, true); err != nil {
			return nil, err
		}
	}
	if len(order) == 0 {
		return nil, fmt.Errorf("the tab reported no frames")
	}
	for _, f := range byID {
		if len(f.children) < 2 {
			continue
		}
		sort.SliceStable(f.children, func(i, j int) bool {
			a, b := byID[f.children[i]], byID[f.children[j]]
			if a.OutOfProcess != b.OutOfProcess {
				return !a.OutOfProcess
			}
			return a.OutOfProcess && a.ID < b.ID
		})
	}
	sort.SliceStable(order[1:], func(i, j int) bool { return order[1+i] < order[1+j] })
	// Depth-first from the main document; frames whose parent never showed
	// up (a child session that outlived its parent) follow at the end.
	var out []browserFrame
	placed := map[string]bool{}
	var place func(id string, parent *int)
	place = func(id string, parent *int) {
		f := byID[id]
		if f == nil || placed[id] {
			return
		}
		placed[id] = true
		row := *f
		row.Index, row.Parent = len(out), parent
		row.URL, row.fullURL = truncateBrowserURL(f.URL), f.URL
		row.Origin = browserOrigin(f.URL)
		out = append(out, row)
		index := row.Index
		for _, child := range f.children {
			place(child, &index)
		}
	}
	place(order[0], nil)
	for _, id := range order {
		place(id, nil)
	}
	return out, nil
}

func containsString(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

func truncateBrowserURL(s string) string {
	if len(s) <= browserFrameURLLimit {
		return s
	}
	cut := browserFrameURLLimit
	for cut > 0 && !utf8RuneStart(s[cut]) {
		cut--
	}
	return s[:cut] + "…"
}

func utf8RuneStart(b byte) bool { return b&0xC0 != 0x80 }

func browserOrigin(raw string) string {
	if u, err := url.Parse(raw); err == nil && (u.Scheme == "http" || u.Scheme == "https") {
		return u.Scheme + "://" + u.Host
	}
	return ""
}

// validBrowserFrameSelector checks --frame before anything is contacted.
func validBrowserFrameSelector(s string) bool {
	return strings.TrimSpace(s) != "" && len(s) <= browserFrameURLLimit && !strings.ContainsAny(s, "\x00\r\n\t")
}

// resolveFrame picks the one frame --frame names: a decimal index from
// frames, a 32-character frame id, or otherwise a case-sensitive substring of
// the frame's URL. A URL substring is matched against the iframes only, since
// the main document is what every action targets without --frame. Zero or
// several matches refuse with the candidates, as --text does.
func resolveFrame(frames []browserFrame, selector string) (browserFrame, error) {
	var matches []browserFrame
	kind := "URL substring"
	switch {
	case isDecimal(selector):
		kind = "index"
		if n, err := strconv.Atoi(selector); err == nil && n >= 0 && n < len(frames) {
			matches = append(matches, frames[n])
		}
	case browserFrameIDPattern.MatchString(selector):
		kind = "id"
		for _, f := range frames {
			if f.ID == selector {
				matches = append(matches, f)
			}
		}
	default:
		for _, f := range frames[1:] {
			if strings.Contains(f.fullURL, selector) {
				matches = append(matches, f)
			}
		}
	}
	if len(matches) == 1 {
		return matches[0], nil
	}
	rows := frames
	if len(matches) > 1 {
		rows = matches
	}
	total := len(rows)
	if len(rows) > 20 {
		rows = rows[:20]
	}
	type candidate struct {
		Index int    `json:"index"`
		ID    string `json:"id"`
		URL   string `json:"url"`
	}
	list := make([]candidate, len(rows))
	for i, f := range rows {
		list[i] = candidate{f.Index, f.ID, truncateBrowserLabel(f.URL)}
	}
	b, _ := json.Marshal(list)
	return browserFrame{}, browserActionRefused(fmt.Sprintf("--frame %q (%s) matched %d frames; nothing was done; candidates (index, id, url; first 20 of %d): %s; use an index or id from frames, or a longer URL substring", selector, kind, len(matches), total, b))
}

func isDecimal(s string) bool {
	if s == "" || len(s) > 6 {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

// enterFrame points the connection's Runtime calls at the frame's main
// world: its own session's root needs no context; an in-process child frame
// needs its default execution context id, which Runtime reports only while
// enabled. Runtime is disabled again at once, so the page runs without an
// enabled Runtime domain for the rest of the command, as it does without
// --frame.
func (c *browserCDP) enterFrame(f browserFrame) error {
	c.session, c.context = f.session, ""
	if f.root {
		return nil
	}
	c.contexts = map[string]string{}
	defer func() { c.contexts = nil }()
	if err := c.call("Runtime.enable", map[string]any{}, nil); err != nil {
		return err
	}
	id := c.contexts["frame:"+f.ID]
	if err := c.call("Runtime.disable", map[string]any{}, nil); err != nil {
		return err
	}
	if id == "" {
		return browserActionRefused("frame " + strconv.Itoa(f.Index) + " has no script context yet (still loading or sandboxed); nothing was done; read frames again")
	}
	c.context = id
	return nil
}

// leaveFrame returns Runtime and Input calls to the tab's own session.
func (c *browserCDP) leaveFrame() {
	c.session, c.context = c.page, ""
}

// framePoint turns a point in a frame's viewport into the tab's viewport,
// one iframe at a time up to the main document. At each level the point has
// to lie inside the iframe's visible content box and the iframe itself has to
// be what a press there would hit, so an overlay over the iframe refuses the
// click as an overlay over an element does. The mapping holds for
// translation and positive scaling only; an iframe whose box on the page is
// rotated, mirrored, skewed or in 3D refuses, since the press could land on
// another element of the frame.
func (c *browserCDP) framePoint(frames []browserFrame, f browserFrame, x, y float64) (float64, float64, error) {
	defer c.leaveFrame()
	byID := map[string]browserFrame{}
	for _, frame := range frames {
		byID[frame.ID] = frame
	}
	for f.parentID != "" {
		parent, ok := byID[f.parentID]
		if !ok {
			return 0, 0, fmt.Errorf("frame parent disappeared")
		}
		owner, backend, err := c.frameOwner(f.ID, f.parentSession)
		if err != nil {
			return 0, 0, err
		}
		v, err := c.objectValue(owner, framePointFunction, x, y)
		if released := c.release(browserFrameGroup); err == nil {
			err = released
		}
		if err != nil {
			return 0, 0, err
		}
		// The rendered box, not the styles, says whether the frame is
		// upright: it also covers transforms through slots and closed
		// shadow roots.
		var quads struct {
			Quads [][]float64 `json:"quads"`
		}
		if err := c.call("DOM.getContentQuads", map[string]any{"backendNodeId": backend}, &quads); err != nil {
			var rejected *browserCDPRejected
			if !errors.As(err, &rejected) {
				return 0, 0, err
			}
			return 0, 0, browserActionRefused(fmt.Sprintf("not_visible: the iframe of frame %d has no box on the page; nothing was clicked", f.Index))
		}
		if len(quads.Quads) != 1 || !uprightQuad(quads.Quads[0]) {
			return 0, 0, browserActionRefused(fmt.Sprintf("the iframe of frame %d is rotated, mirrored, skewed, in 3D or split on the page, so the element's position on screen cannot be mapped; nothing was clicked", f.Index))
		}
		var p struct {
			X, Y    float64
			Refused string
			Covered string
		}
		if err := json.Unmarshal(v, &p); err != nil {
			return 0, 0, err
		}
		switch p.Refused {
		case "":
		case "covered":
			return 0, 0, browserActionRefused(fmt.Sprintf("the iframe of frame %d is covered by %s at the element's visible centre; nothing was clicked; close or scroll past what covers it", f.Index, p.Covered))
		default:
			return 0, 0, browserActionRefused(fmt.Sprintf("%s: the element's visible centre is outside the visible part of the iframe of frame %d; nothing was clicked; scroll the page or adjust --selector", p.Refused, f.Index))
		}
		x, y, f = p.X, p.Y, parent
	}
	return x, y, nil
}

// revealFrame scrolls each iframe on the way down from the main document
// just into view, so that the element's own scroll inside the frame starts
// from a frame that is on screen.
func (c *browserCDP) revealFrame(frames []browserFrame, f browserFrame) error {
	defer c.leaveFrame()
	byID := map[string]browserFrame{}
	for _, frame := range frames {
		byID[frame.ID] = frame
	}
	var chain []browserFrame
	for f.parentID != "" {
		chain = append(chain, f)
		parent, ok := byID[f.parentID]
		if !ok {
			return fmt.Errorf("frame parent disappeared")
		}
		f = parent
	}
	for i := len(chain) - 1; i >= 0; i-- {
		owner, _, err := c.frameOwner(chain[i].ID, chain[i].parentSession)
		if err != nil {
			return err
		}
		_, err = c.objectValue(owner, `function(){this.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return true}`)
		if released := c.release(browserFrameGroup); err == nil {
			err = released
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// frameOwner resolves the iframe element of a frame in its parent's main
// world, by the parent session's own record of which element owns it.
func (c *browserCDP) frameOwner(frameID, parentSession string) (string, int, error) {
	c.session, c.context = parentSession, ""
	var owner struct {
		BackendNodeID int `json:"backendNodeId"`
	}
	if err := c.call("DOM.getFrameOwner", map[string]any{"frameId": frameID}, &owner); err != nil {
		return "", 0, err
	}
	var node struct {
		Object struct {
			ObjectID string `json:"objectId"`
		} `json:"object"`
	}
	if err := c.call("DOM.resolveNode", map[string]any{"backendNodeId": owner.BackendNodeID, "objectGroup": browserFrameGroup}, &node); err != nil {
		return "", 0, err
	}
	if node.Object.ObjectID == "" {
		return "", 0, fmt.Errorf("iframe element could not be resolved")
	}
	return node.Object.ObjectID, owner.BackendNodeID, nil
}

const browserFrameGroup = "habitat-frame"

// framePresented waits until the document has presented a frame: two
// animation frames, bounded because a background tab paints none.
const framePresented = `await Promise.race([new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),new Promise(r=>setTimeout(r,250))]);`

// uprightQuad reports whether a content quad (top-left, top-right,
// bottom-right, bottom-left) is an axis-aligned rectangle the right way up.
func uprightQuad(q []float64) bool {
	const e = 0.01
	return len(q) == 8 && q[0] < q[2] && q[1] < q[7] &&
		math.Abs(q[1]-q[3]) < e && math.Abs(q[2]-q[4]) < e &&
		math.Abs(q[5]-q[7]) < e && math.Abs(q[0]-q[6]) < e
}

func (c *browserCDP) objectValue(objectID, function string, args ...any) (json.RawMessage, error) {
	values := make([]map[string]any, len(args))
	for i, a := range args {
		values[i] = map[string]any{"value": a}
	}
	var out struct {
		Result    struct{ Value json.RawMessage }
		Exception json.RawMessage `json:"exceptionDetails"`
	}
	if err := c.call("Runtime.callFunctionOn", map[string]any{"objectId": objectID, "functionDeclaration": function, "arguments": values, "returnByValue": true, "awaitPromise": true}, &out); err != nil {
		return nil, err
	}
	if len(out.Exception) != 0 || len(out.Result.Value) == 0 {
		return nil, errors.New("iframe could not be inspected; inspect the page before retrying")
	}
	return out.Result.Value, nil
}

// The wait lets the parent present a frame first: Chrome routes a press into
// an out-of-process frame by the compositor's last picture, so right after a
// scroll it would still hit where the iframe was. A background tab paints no
// frames, hence the bound.
const framePointFunction = `async function(x,y){
` + framePresented + `
const e=this;
if(!e.isConnected)return {refused:'frame_changed'};
if(e.checkVisibility && !e.checkVisibility({visibilityProperty:true}))return {refused:'not_visible'};
const r=e.getBoundingClientRect(), cs=getComputedStyle(e);
const sx=e.offsetWidth?r.width/e.offsetWidth:1, sy=e.offsetHeight?r.height/e.offsetHeight:1;
const pl=parseFloat(cs.paddingLeft)||0, pt=parseFloat(cs.paddingTop)||0, pr=parseFloat(cs.paddingRight)||0, pb=parseFloat(cs.paddingBottom)||0;
const left=r.left+(e.clientLeft+pl)*sx, top=r.top+(e.clientTop+pt)*sy;
const right=left+(e.clientWidth-pl-pr)*sx, bottom=top+(e.clientHeight-pt-pb)*sy;
const px=left+x*sx, py=top+y*sy;
const vw=document.documentElement.clientWidth||innerWidth, vh=document.documentElement.clientHeight||innerHeight;
if(!(px>=left && px<right && py>=top && py<bottom) || px<0 || py<0 || px>=vw || py>=vh)return {refused:'not_visible'};
const root=e.getRootNode(), hit=(root.elementFromPoint?root:document).elementFromPoint(px,py);
if(hit!==e){
  let d='nothing';
  if(hit){d=hit.localName+(hit.id?'#'+hit.id:'');for(const c of Array.from(hit.classList).slice(0,3))d+='.'+c;}
  return {refused:'covered',covered:d.slice(0,200)};
}
return {x:px,y:py};}`
