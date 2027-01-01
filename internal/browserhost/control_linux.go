//go:build linux

package browserhost

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"time"
)

// The control socket's routes. Only the daemon (and anything else running
// as the same person) reaches them.
const (
	StatusPath  = "/status"
	WindowPath  = "/window"
	ControlPath = "/control"
	RequestPath = "/request"
	ViewerPath  = "/viewer"
	StopPath    = "/stop"

	// WaitFieldsHeader distinguishes an invalid request from a pre-upgrade
	// host that cannot decode the new wait fields.
	WaitFieldsHeader = "Habitat-Browser-Wait-Fields"
)

// TargetPattern is a Chrome target id as Chrome prints it.
var TargetPattern = regexp.MustCompile(`^[0-9A-F]{32}$`)

// Status is what the control socket says about the browser.
type Status struct {
	Control   string   `json:"control"`
	NoSave    bool     `json:"nosave,omitempty"`
	Downloads string   `json:"downloads,omitempty"`
	Agent     bool     `json:"agent"`
	Windows   []Window `json:"windows"`
	Pointer   *Pointer `json:"pointer,omitempty"`
	Request   *Request `json:"request,omitempty"`
}

// Window is one page target.
type Window struct {
	ID     string `json:"id"`
	Title  string `json:"title"`
	Origin string `json:"origin"`
	// Agent marks the window the agent last acted in.
	Agent bool `json:"agent"`
	// Popup marks a window a page opened in front of its own: it has no
	// tab strip and no close control, so the person's view offers to close
	// it.
	Popup bool `json:"popup,omitempty"`
}

// Pointer is the agent's pointer in a window, in fractions of its viewport.
type Pointer struct {
	Window string  `json:"window"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	AgeMS  int64   `json:"age_ms"`
	Clicks []Click `json:"clicks"`
}

// Click is one recent press.
type Click struct {
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	AgeMS int64   `json:"age_ms"`
}

// Request is a window's need of the person, in the agent's words.
type Request struct {
	Window         string `json:"window"`
	Text           string `json:"text"`
	AgeMS          int64  `json:"age_ms"`
	ID             string `json:"id,omitempty"`
	ConversationID string `json:"conversation_id,omitempty"`
}

// RequestChange travels over the private browser control socket. Only the
// daemon attaches a validated conversation to an agent's command.
type RequestChange struct {
	Window         string `json:"window,omitempty"`
	Text           string `json:"text,omitempty"`
	Clear          bool   `json:"clear,omitempty"`
	IfRequest      string `json:"if_request,omitempty"`
	ConversationID string `json:"conversation_id,omitempty"`
}

type window struct {
	id, title, url string
	popup          bool
}

const (
	listFresh  = 500 * time.Millisecond
	imageFresh = 900 * time.Millisecond
	clickShown = 4 * time.Second
	pointShown = 15 * time.Second
	// unpaintedRetry spaces the pictures of a tab Chrome does not paint.
	unpaintedRetry = 10 * time.Second
)

func (h *host) list(ctx context.Context) []window {
	h.mu.Lock()
	if time.Since(h.listed) < listFresh {
		w := h.windows
		h.mu.Unlock()
		return w
	}
	h.mu.Unlock()
	windows, _ := h.fetchWindows(ctx)
	return windows
}

// Mutations always read Chrome directly: an older concurrent status read can
// repopulate the presentation cache even after invalidation.
func (h *host) fetchWindows(ctx context.Context) ([]window, error) {
	m := h.cdp()
	res, err := m.call(ctx, "Target.getTargets", map[string]any{}, "")
	if err != nil {
		h.mu.Lock()
		defer h.mu.Unlock()
		return h.windows, err
	}
	var r struct {
		TargetInfos []struct {
			TargetID string `json:"targetId"`
			Type     string `json:"type"`
			Title    string `json:"title"`
			URL      string `json:"url"`
			OpenerID string `json:"openerId"`
		} `json:"targetInfos"`
	}
	if err := json.Unmarshal(res, &r); err != nil {
		return nil, err
	}
	var out []window
	opener := map[string]string{}
	for _, t := range r.TargetInfos {
		if t.Type == "page" && TargetPattern.MatchString(t.TargetID) {
			out = append(out, window{id: t.TargetID, title: t.Title, url: t.URL})
			if TargetPattern.MatchString(t.OpenerID) {
				opener[t.TargetID] = t.OpenerID
			}
		}
	}
	popups := h.classifyPopups(ctx, m, out, opener)
	for i := range out {
		out[i].popup = popups[out[i].id]
	}
	// A request for a window that has gone answers nothing; it would only
	// hold back a relaunch. The host hears of a closed target only while an
	// agent has discovery on.
	m.mu.Lock()
	if m.request != nil && !hasWindow(out, m.request.target) {
		m.request = nil
	}
	m.mu.Unlock()
	h.mu.Lock()
	defer h.mu.Unlock()
	h.windows, h.listed = out, time.Now()
	for id := range h.images {
		if !hasWindow(out, id) {
			delete(h.images, id)
			delete(h.metrics, id)
			delete(h.failed, id)
		}
	}
	for id := range h.popup {
		if !hasWindow(out, id) {
			delete(h.popup, id)
			delete(h.fitted, id)
			delete(h.windowOf, id)
		}
	}
	for id := range h.windowOf {
		if !hasWindow(out, id) {
			delete(h.windowOf, id)
		}
	}
	return out, nil
}

// classifyPopups says which pages are popups. Chrome's target list has no
// window type, but a page another page opened (openerId, set even for
// noopener) in a Chrome window of its own is one: a link's new tab or
// window.open without features shares its opener's window, and a window
// the person opens has no opener. Each page is judged once, while its
// opener can still be compared; a window's id is asked only for pages
// with an opener and those openers. Without a window manager the newest
// window covers the display, so a popup is in front of its opener.
func (h *host) classifyPopups(ctx context.Context, m *cdpMux, pages []window, opener map[string]string) map[string]bool {
	h.mu.Lock()
	known := map[string]bool{}
	for id, p := range h.popup {
		known[id] = p
	}
	h.mu.Unlock()
	out := map[string]bool{}
	for _, w := range pages {
		if p, ok := known[w.id]; ok {
			out[w.id] = p
			continue
		}
		parent, ok := opener[w.id]
		if !ok {
			h.judged(w.id, false)
			continue
		}
		mine, err := h.windowFor(ctx, m, w.id)
		if err != nil {
			// Judged on a later read.
			continue
		}
		var popup bool
		if hasWindow(pages, parent) {
			theirs, err := h.windowFor(ctx, m, parent)
			if err != nil {
				continue
			}
			popup = mine != theirs
		} else {
			// The opener has gone already: a popup is alone in its window,
			// and another window remains under it.
			alone, others := true, false
			for _, o := range pages {
				if o.id == w.id {
					continue
				}
				id, err := h.windowFor(ctx, m, o.id)
				if err != nil {
					alone = false
					break
				}
				if id == mine {
					alone = false
				} else {
					others = true
				}
			}
			popup = alone && others
		}
		h.judged(w.id, popup)
		out[w.id] = popup
	}
	return out
}

func (h *host) judged(id string, popup bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.popup == nil {
		h.popup = map[string]bool{}
	}
	h.popup[id] = popup
}

// windowFor is the Chrome window of a page, asked once: without a window
// manager a page does not move between windows.
func (h *host) windowFor(ctx context.Context, m *cdpMux, id string) (int, error) {
	h.mu.Lock()
	if w, ok := h.windowOf[id]; ok {
		h.mu.Unlock()
		return w, nil
	}
	h.mu.Unlock()
	res, err := m.call(ctx, "Browser.getWindowForTarget", map[string]string{"targetId": id}, "")
	if err != nil {
		return 0, err
	}
	var win struct {
		ID int `json:"windowId"`
	}
	if err := json.Unmarshal(res, &win); err != nil || win.ID == 0 {
		return 0, errors.New("no window")
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.windowOf == nil {
		h.windowOf = map[string]int{}
	}
	h.windowOf[id] = win.ID
	return win.ID, nil
}

// fitPopups fits each new popup to the display once, through the same
// path the person's window selection used: a feature popup may ask for a
// size or position outside the display, where nobody could see or close
// it. A person's window action in progress goes first; the popup is
// fitted on a later read.
func (h *host) fitPopups(ctx context.Context, windows []window) {
	var due []string
	h.mu.Lock()
	for _, w := range windows {
		if w.popup && !h.fitted[w.id] {
			due = append(due, w.id)
		}
	}
	h.mu.Unlock()
	if len(due) == 0 || !h.windowAction.TryLock() {
		return
	}
	defer h.windowAction.Unlock()
	for _, id := range due {
		if err := h.activateWindow(ctx, id); err != nil {
			continue
		}
		h.mu.Lock()
		if h.fitted == nil {
			h.fitted = map[string]bool{}
		}
		h.fitted[id] = true
		h.mu.Unlock()
	}
}

func (h *host) invalidateWindows() {
	h.mu.Lock()
	h.listed = time.Time{}
	h.mu.Unlock()
}

func (h *host) activateWindow(ctx context.Context, id string) error {
	// Feature popups can choose dimensions and positions outside the display.
	// Use normal bounds, not maximized: there is no window manager in Xvnc.
	m := h.cdp()
	res, err := m.call(ctx, "Browser.getWindowForTarget", map[string]string{"targetId": id}, "")
	if err != nil {
		return err
	}
	var win struct {
		ID int `json:"windowId"`
	}
	if err := json.Unmarshal(res, &win); err != nil {
		return err
	}
	if _, err = m.call(ctx, "Browser.setWindowBounds", map[string]any{"windowId": win.ID, "bounds": map[string]any{"windowState": "normal"}}, ""); err != nil {
		return err
	}
	if _, err = m.call(ctx, "Browser.setWindowBounds", map[string]any{"windowId": win.ID, "bounds": map[string]any{"left": 0, "top": 0, "width": h.cfg.Width, "height": h.cfg.Height}}, ""); err != nil {
		return err
	}
	_, err = m.call(ctx, "Target.activateTarget", map[string]string{"targetId": id}, "")
	return err
}

func hasWindow(ws []window, id string) bool {
	for _, w := range ws {
		if w.id == id {
			return true
		}
	}
	return false
}

// origin shows where a window is without its path or query, which can
// carry tokens.
func origin(raw string) string {
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" || (u.Scheme != "https" && u.Scheme != "http") {
		return ""
	}
	return u.Scheme + "://" + u.Host
}

func clip(s string, n int) string {
	r := []rune(s)
	if len(r) > n {
		return string(r[:n-1]) + "…"
	}
	return s
}

func (h *host) status(ctx context.Context) Status {
	windows := h.list(ctx)
	h.fitPopups(ctx, windows)
	return h.statusOf(windows)
}

// cachedStatus answers from the last list without asking Chrome, while a
// relaunch replaces it: the daemon reads a slow answer as a stopped browser.
func (h *host) cachedStatus() Status {
	h.mu.Lock()
	windows := h.windows
	h.mu.Unlock()
	return h.statusOf(windows)
}

func (h *host) statusOf(windows []window) Status {
	m := h.cdp()
	m.mu.Lock()
	st := Status{Control: "agent", Agent: m.agent != nil, Windows: []Window{}}
	if h.cfg.NoSaveDir != "" {
		st.NoSave = true
		st.Downloads = DefaultDownloadDirectory(h.cfg.Profile)
	}
	if m.person {
		st.Control = "person"
	}
	now := m.now()
	for _, w := range windows {
		st.Windows = append(st.Windows, Window{ID: w.id, Title: clip(w.title, 200), Origin: clip(origin(w.url), 200), Agent: w.id == m.lastWindow, Popup: w.popup})
	}
	if r := m.liveRequestLocked(now); r != nil && hasWindow(windows, r.target) {
		st.Request = &Request{Window: r.target, Text: r.text, AgeMS: now.Sub(r.at).Milliseconds(), ID: r.id(), ConversationID: r.conversation}
	}
	p := m.pointer
	m.mu.Unlock()
	h.mu.Lock()
	vp, ok := h.metrics[p.target]
	h.mu.Unlock()
	if p.target != "" && ok && vp.w > 0 && vp.h > 0 && now.Sub(p.at) < pointShown && hasWindow(windows, p.target) {
		ptr := &Pointer{Window: p.target, X: frac(p.x, vp.w), Y: frac(p.y, vp.h), AgeMS: now.Sub(p.at).Milliseconds(), Clicks: []Click{}}
		for _, c := range p.clicks {
			if age := now.Sub(c.at); age < clickShown {
				ptr.Clicks = append(ptr.Clicks, Click{X: frac(c.x, vp.w), Y: frac(c.y, vp.h), AgeMS: age.Milliseconds()})
			}
		}
		st.Pointer = ptr
	}
	return st
}

func frac(v, max float64) float64 {
	f := v / max
	if f < 0 {
		return 0
	}
	if f > 1 {
		return 1
	}
	return float64(int(f*1000)) / 1000
}

// picture is a small JPEG of one window, taken through the host's own
// session at half size. A window Chrome does not paint (a background tab)
// keeps its last picture.
func (h *host) picture(ctx context.Context, id string) ([]byte, bool) {
	if !hasWindow(h.list(ctx), id) {
		return nil, false
	}
	h.shot.Lock()
	defer h.shot.Unlock()
	h.mu.Lock()
	if img := h.images[id]; img != nil && time.Since(img.at) < imageFresh {
		h.mu.Unlock()
		return img.jpeg, true
	}
	h.mu.Unlock()
	// A tab behind another never paints: after one failed picture, ask it
	// again only now and then.
	h.mu.Lock()
	failed := h.failed[id]
	h.mu.Unlock()
	if time.Since(failed) < unpaintedRetry {
		h.mu.Lock()
		defer h.mu.Unlock()
		if img := h.images[id]; img != nil {
			return img.jpeg, true
		}
		return nil, false
	}
	cctx, cancel := context.WithTimeout(ctx, 1500*time.Millisecond)
	defer cancel()
	last := func() ([]byte, bool) {
		h.mu.Lock()
		defer h.mu.Unlock()
		if img := h.images[id]; img != nil {
			return img.jpeg, true
		}
		return nil, false
	}
	m := h.cdp()
	session, err := m.hostSessionFor(cctx, id)
	if err != nil {
		return last()
	}
	var vp viewport
	if res, err := m.call(cctx, "Page.getLayoutMetrics", map[string]any{}, session); err == nil {
		var lm struct {
			CSSLayoutViewport struct {
				ClientWidth  float64 `json:"clientWidth"`
				ClientHeight float64 `json:"clientHeight"`
			} `json:"cssLayoutViewport"`
		}
		if json.Unmarshal(res, &lm) == nil {
			vp = viewport{lm.CSSLayoutViewport.ClientWidth, lm.CSSLayoutViewport.ClientHeight}
		}
	}
	params := map[string]any{"format": "jpeg", "quality": 55, "optimizeForSpeed": true}
	if vp.w > 0 && vp.h > 0 {
		params["clip"] = map[string]any{"x": 0, "y": 0, "width": vp.w, "height": vp.h, "scale": 0.5}
	}
	res, err := m.call(cctx, "Page.captureScreenshot", params, session)
	if err != nil {
		h.mu.Lock()
		h.failed[id] = time.Now()
		h.mu.Unlock()
		return last()
	}
	var shot struct {
		Data string `json:"data"`
	}
	data, derr := []byte(nil), json.Unmarshal(res, &shot)
	if derr == nil {
		data, derr = base64.StdEncoding.DecodeString(shot.Data)
	}
	if derr != nil || len(data) < 4 || !bytes.HasPrefix(data, []byte{0xff, 0xd8}) {
		return last()
	}
	h.mu.Lock()
	h.images[id] = &image{jpeg: data, at: time.Now()}
	delete(h.failed, id)
	if vp.w > 0 {
		h.metrics[id] = vp
	}
	h.mu.Unlock()
	return data, true
}

func controlJSON(w http.ResponseWriter, status int, v any) {
	b, _ := json.Marshal(v)
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Length", strconv.Itoa(len(b)))
	w.WriteHeader(status)
	_, _ = w.Write(b)
}

func decodeExact(r *http.Request, v any) bool {
	if r.Header.Get("Content-Type") != "application/json" {
		return false
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 4096))
	dec.DisallowUnknownFields()
	return dec.Decode(v) == nil && dec.Decode(new(any)) == io.EOF
}

func (h *host) controlHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// A request that changes the browser waits for a relaunch to finish,
		// so it acts on the Chrome that will stay. A read never waits: during
		// a relaunch it answers from the last list and asks Chrome nothing,
		// and otherwise it holds the lock too, so nothing it learnt from the
		// old Chrome lands in the new one's caches.
		relaunching := false
		if r.Method == http.MethodPost {
			h.chromeMu.RLock()
			defer h.chromeMu.RUnlock()
			// A change whose asker gave up while it waited is not made: the
			// daemon has already answered that it failed. A stop still is.
			if r.Context().Err() != nil && r.URL.Path != StopPath {
				return
			}
		} else if h.chromeMu.TryRLock() {
			defer h.chromeMu.RUnlock()
		} else {
			relaunching = true
		}
		m := h.cdp()
		switch {
		case r.URL.Path == StatusPath && r.Method == http.MethodGet:
			if relaunching {
				controlJSON(w, 200, h.cachedStatus())
				return
			}
			controlJSON(w, 200, h.status(r.Context()))
		case r.URL.Path == WindowPath && r.Method == http.MethodGet:
			id := r.URL.Query().Get("id")
			if !TargetPattern.MatchString(id) {
				controlJSON(w, 400, map[string]string{"error": "invalid_request"})
				return
			}
			if relaunching {
				controlJSON(w, 404, map[string]string{"error": "window_unavailable"})
				return
			}
			img, ok := h.picture(r.Context(), id)
			if !ok {
				controlJSON(w, 404, map[string]string{"error": "window_unavailable"})
				return
			}
			w.Header().Set("Content-Type", "image/jpeg")
			w.Header().Set("Content-Length", strconv.Itoa(len(img)))
			_, _ = w.Write(img)
		case r.URL.Path == WindowPath && r.Method == http.MethodPost:
			var body struct {
				Window string `json:"window"`
			}
			if !decodeExact(r, &body) || !TargetPattern.MatchString(body.Window) {
				controlJSON(w, 400, map[string]string{"error": "invalid_request"})
				return
			}
			h.windowAction.Lock()
			defer h.windowAction.Unlock()
			windows, listErr := h.fetchWindows(r.Context())
			if listErr != nil {
				controlJSON(w, 503, map[string]string{"error": "window_list_failed"})
				return
			}
			if !hasWindow(windows, body.Window) {
				controlJSON(w, 409, map[string]string{"error": "window_unavailable"})
				return
			}
			// Refused preconditions change nothing; an accepted close takes control.
			m.setControl(true)
			var replacement string
			if len(windows) == 1 {
				// Create first: closing Chrome's last page can terminate the browser.
				res, err := m.call(r.Context(), "Target.createTarget", map[string]any{"url": "about:blank"}, "")
				var created struct {
					TargetID string `json:"targetId"`
				}
				if err != nil || json.Unmarshal(res, &created) != nil || !TargetPattern.MatchString(created.TargetID) {
					controlJSON(w, 503, map[string]string{"error": "window_close_failed"})
					return
				}
				replacement = created.TargetID
				h.invalidateWindows()
			}
			res, err := m.call(r.Context(), "Target.closeTarget", map[string]string{"targetId": body.Window}, "")
			var closed struct {
				Success bool `json:"success"`
			}
			if err != nil || json.Unmarshal(res, &closed) != nil || !closed.Success {
				controlJSON(w, 503, map[string]string{"error": "window_close_failed"})
				return
			}
			h.invalidateWindows()
			if replacement != "" {
				if err := h.activateWindow(r.Context(), replacement); err != nil {
					controlJSON(w, 503, map[string]string{"error": "window_activate_failed"})
					return
				}
			}
			controlJSON(w, 200, h.status(r.Context()))
		case r.URL.Path == ControlPath && r.Method == http.MethodPost:
			var body struct {
				Control string `json:"control"`
				Window  string `json:"window,omitempty"`
			}
			if !decodeExact(r, &body) || (body.Control != "person" && body.Control != "agent") || (body.Window != "" && (body.Control != "person" || !TargetPattern.MatchString(body.Window))) {
				controlJSON(w, 400, map[string]string{"error": "invalid_request"})
				return
			}
			h.windowAction.Lock()
			defer h.windowAction.Unlock()
			// Taking control for one window brings it to the front, so the
			// person's view shows what needs them.
			if body.Window != "" {
				windows, err := h.fetchWindows(r.Context())
				if err != nil {
					controlJSON(w, 503, map[string]string{"error": "window_list_failed"})
					return
				}
				if !hasWindow(windows, body.Window) {
					controlJSON(w, 409, map[string]string{"error": "window_unavailable"})
					return
				}
				m.setControl(true)
				if err := h.activateWindow(r.Context(), body.Window); err != nil {
					controlJSON(w, 503, map[string]string{"error": "window_activate_failed"})
					return
				}
			} else {
				m.setControl(body.Control == "person")
			}
			h.log.Info("browser_control", "outcome", "accepted", "reason", body.Control)
			controlJSON(w, 200, h.status(r.Context()))
		case r.URL.Path == RequestPath && r.Method == http.MethodPost:
			w.Header().Set(WaitFieldsHeader, "1")
			var body RequestChange
			if !decodeExact(r, &body) || (body.Window != "" && !TargetPattern.MatchString(body.Window)) {
				controlJSON(w, 400, map[string]string{"error": "invalid_request"})
				return
			}
			if body.Clear {
				if body.Text != "" || body.Window != "" {
					controlJSON(w, 400, map[string]string{"error": "invalid_request"})
					return
				}
				if !m.clearRequest(body.ConversationID, body.IfRequest) {
					controlJSON(w, 409, map[string]string{"error": "browser_request_pending"})
					return
				}
				controlJSON(w, 200, h.status(r.Context()))
				return
			}
			text, ok := cleanText(body.Text)
			if !ok || body.IfRequest != "" {
				controlJSON(w, 400, map[string]string{"error": "invalid_request"})
				return
			}
			windows, err := h.fetchWindows(r.Context())
			if err != nil {
				controlJSON(w, 503, map[string]string{"error": "window_list_failed"})
				return
			}
			if body.Window != "" && !hasWindow(windows, body.Window) {
				controlJSON(w, 404, map[string]string{"error": "window_unavailable"})
				return
			}
			if body.Window == "" && len(windows) == 0 {
				controlJSON(w, 404, map[string]string{"error": "window_unavailable"})
				return
			}
			target := body.Window
			if target == "" {
				m.mu.Lock()
				last := m.lastWindow
				m.mu.Unlock()
				if !hasWindow(windows, last) {
					last = windows[0].id
				}
				target = last
			}
			if !m.setRequest(target, text, body.ConversationID) {
				controlJSON(w, 409, map[string]string{"error": "browser_request_pending"})
				return
			}
			controlJSON(w, 200, h.status(r.Context()))
		case r.URL.Path == ViewerPath && r.Method == http.MethodPost:
			w.Header().Set(WaitFieldsHeader, "1")
			// The daemon says once when a viewer opens the view: a moment
			// when nobody looks at what a relaunch would interrupt.
			var body struct {
				Opened  bool   `json:"opened"`
				Waiting string `json:"waiting,omitempty"`
			}
			if (r.ContentLength != 0 && !decodeExact(r, &body)) || (body.Waiting != "" && (!body.Opened || !TargetPattern.MatchString(body.Waiting))) {
				controlJSON(w, 400, map[string]string{"error": "invalid_request"})
				return
			}
			m.touch()
			if body.Waiting != "" {
				// Looking is not taking control. Only bring the still-waiting
				// page forward, and never move it under a person who took over.
				m.dispatchMu.Lock()
				m.mu.Lock()
				request := m.liveRequestLocked(m.now())
				waiting := !m.person && request != nil && request.target == body.Waiting
				m.mu.Unlock()
				if waiting {
					_ = h.activateWindow(r.Context(), body.Waiting)
				}
				m.dispatchMu.Unlock()
			}
			if body.Opened {
				select {
				case h.opening <- struct{}{}:
				default:
				}
			}
			w.WriteHeader(http.StatusNoContent)
		case r.URL.Path == StopPath && r.Method == http.MethodPost:
			w.WriteHeader(http.StatusNoContent)
			h.stop()
		default:
			controlJSON(w, 400, map[string]string{"error": "invalid_request"})
		}
	})
}

// ControlClient dials a host's control socket.
func ControlClient(dir string) *http.Client {
	socket := dir + "/" + ControlSocket
	return &http.Client{Timeout: 8 * time.Second, Transport: &http.Transport{
		DisableKeepAlives: true,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return (&net.Dialer{Timeout: 2 * time.Second}).DialContext(ctx, "unix", socket)
		},
	}}
}
