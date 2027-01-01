//go:build linux

package browserhost

import (
	"context"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestWindowListDoesNotHidePopupsAfterManyTabs(t *testing.T) {
	c := newFakeChrome(t)
	h := &host{mux: c.mux}
	done := make(chan []window, 1)
	go func() { done <- h.list(context.Background()) }()
	query := c.next()
	var pages []map[string]any
	for i := 0; i < 30; i++ {
		pages = append(pages, map[string]any{"targetId": fmt.Sprintf("%032X", i), "type": "page"})
	}
	c.send(map[string]any{"id": query["id"], "result": map[string]any{"targetInfos": pages}})
	if windows := <-done; len(windows) != 30 {
		t.Fatalf("hidden windows: %d", len(windows))
	}
}

func TestCloseWindowUsesFreshPageInventory(t *testing.T) {
	for _, mode := range []string{"close", "last", "create-failed", "last-refused", "missing", "unreadable", "refused"} {
		t.Run(mode, func(t *testing.T) {
			c := newFakeChrome(t)
			main, popup := strings.Repeat("A", 32), strings.Repeat("B", 32)
			h := &host{mux: c.mux, windows: []window{{id: main}, {id: popup}}, listed: time.Now()}
			req := httptest.NewRequest("POST", WindowPath, strings.NewReader(`{"window":"`+popup+`"}`))
			req.Header.Set("Content-Type", "application/json")
			done := make(chan *httptest.ResponseRecorder, 1)
			go func() { w := httptest.NewRecorder(); h.controlHandler().ServeHTTP(w, req); done <- w }()
			query := c.next()
			if query["method"] != "Target.getTargets" {
				t.Fatalf("first command %v", query)
			}
			pages := []map[string]any{{"targetId": popup, "type": "page"}}
			last := mode == "last" || mode == "create-failed" || mode == "last-refused"
			if !last {
				pages = append(pages, map[string]any{"targetId": main, "type": "page"})
			}
			if mode == "missing" {
				pages = pages[1:]
			}
			// An iframe is not a second closable page.
			pages = append(pages, map[string]any{"targetId": strings.Repeat("C", 32), "type": "iframe"})
			if mode == "unreadable" {
				c.send(map[string]any{"id": query["id"], "error": map[string]any{"code": -1, "message": "failed"}})
			} else {
				c.send(map[string]any{"id": query["id"], "result": map[string]any{"targetInfos": pages}})
			}
			want := 409
			if mode == "unreadable" {
				want = 503
			}
			if last {
				create := c.next()
				if create["method"] != "Target.createTarget" || create["params"].(map[string]any)["url"] != "about:blank" {
					t.Fatalf("replacement command %v", create)
				}
				if mode == "create-failed" {
					c.send(map[string]any{"id": create["id"], "error": map[string]any{"code": -1, "message": "failed"}})
					want = 503
				} else {
					c.send(map[string]any{"id": create["id"], "result": map[string]any{"targetId": main}})
				}
			}
			if mode == "close" || mode == "refused" || mode == "last" || mode == "last-refused" {
				close := c.next()
				if close["method"] != "Target.closeTarget" || close["params"].(map[string]any)["targetId"] != popup {
					t.Fatalf("close command %v", close)
				}
				c.send(map[string]any{"id": close["id"], "result": map[string]any{"success": mode == "close" || mode == "last"}})
				want = 503
				if mode == "close" || mode == "last" {
					if last {
						for _, method := range []string{"Browser.getWindowForTarget", "Browser.setWindowBounds", "Browser.setWindowBounds", "Target.activateTarget"} {
							cmd := c.next()
							if cmd["method"] != method {
								t.Fatalf("activation command %v", cmd)
							}
							if method == "Target.activateTarget" && cmd["params"].(map[string]any)["targetId"] != main {
								t.Fatal("activated something other than replacement")
							}
							c.send(map[string]any{"id": cmd["id"], "result": map[string]any{"windowId": 7}})
						}
					}
					query = c.next()
					if query["method"] != "Target.getTargets" {
						t.Fatalf("refresh %v", query)
					}
					c.send(map[string]any{"id": query["id"], "result": map[string]any{"targetInfos": []map[string]any{{"targetId": main, "type": "page"}}}})
					want = 200
				}
			}
			select {
			case w := <-done:
				if w.Code != want {
					t.Fatalf("status %d: %s", w.Code, w.Body)
				}
			case <-time.After(3 * time.Second):
				t.Fatal("handler stuck")
			}
			select {
			case extra := <-c.got:
				t.Fatalf("unexpected command %v", extra)
			default:
			}
			c.mux.mu.Lock()
			person := c.mux.person
			c.mux.mu.Unlock()
			if person != (mode == "close" || mode == "refused" || last) {
				t.Fatal("control changed on refusal or was not taken for close")
			}
		})
	}
}

func TestActivateWindowNormalizesBoundsBeforeRaising(t *testing.T) {
	c := newFakeChrome(t)
	h := &host{mux: c.mux, cfg: Config{Width: 1280, Height: 800}}
	id := strings.Repeat("A", 32)
	done := make(chan error, 1)
	go func() { done <- h.activateWindow(context.Background(), id) }()
	for i, method := range []string{"Browser.getWindowForTarget", "Browser.setWindowBounds", "Browser.setWindowBounds", "Target.activateTarget"} {
		cmd := c.next()
		if cmd["method"] != method {
			t.Fatalf("command %v", cmd)
		}
		params := cmd["params"].(map[string]any)
		if i == 0 || i == 3 {
			if params["targetId"] != id {
				t.Fatal(params)
			}
		} else {
			if params["windowId"] != float64(7) {
				t.Fatal(params)
			}
			bounds := params["bounds"].(map[string]any)
			if i == 1 && bounds["windowState"] != "normal" {
				t.Fatal(bounds)
			}
			if i == 2 && (bounds["left"] != float64(0) || bounds["top"] != float64(0) || bounds["width"] != float64(1280) || bounds["height"] != float64(800)) {
				t.Fatal(bounds)
			}
		}
		result := map[string]any{}
		if i == 0 {
			result["windowId"] = 7
		}
		c.send(map[string]any{"id": cmd["id"], "result": result})
	}
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

// answerWindows answers Browser.getWindowForTarget from a target→window map
// until the status handler's next getTargets or the fit's first bounds
// command, which it returns.
func answerWindows(t *testing.T, c *fakeChrome, windows map[string]int) map[string]any {
	t.Helper()
	for {
		cmd := c.next()
		if cmd["method"] != "Browser.getWindowForTarget" {
			return cmd
		}
		id := cmd["params"].(map[string]any)["targetId"].(string)
		w, ok := windows[id]
		if !ok {
			t.Fatalf("asked the window of %s", id)
		}
		c.send(map[string]any{"id": cmd["id"], "result": map[string]any{"windowId": w, "bounds": map[string]any{}}})
	}
}

func TestStatusMarksPopupsAndFitsANewOneOnce(t *testing.T) {
	c := newFakeChrome(t)
	h := &host{mux: c.mux, cfg: Config{Width: 1280, Height: 800}}
	main, tab, popup, other := strings.Repeat("A", 32), strings.Repeat("B", 32), strings.Repeat("C", 32), strings.Repeat("D", 32)
	targets := []map[string]any{
		{"targetId": main, "type": "page", "title": "Main"},
		// A link's new tab: an opener, the same window.
		{"targetId": tab, "type": "page", "title": "Tab", "openerId": main},
		// A feature popup: an opener, a window of its own.
		{"targetId": popup, "type": "page", "title": "Sign in", "openerId": main},
		// A window the person opened: no opener.
		{"targetId": other, "type": "page", "title": "New window"},
	}
	windows := map[string]int{main: 1, tab: 1, popup: 2}
	done := make(chan Status, 1)
	go func() { done <- h.status(context.Background()) }()
	query := c.next()
	if query["method"] != "Target.getTargets" {
		t.Fatalf("first command %v", query)
	}
	c.send(map[string]any{"id": query["id"], "result": map[string]any{"targetInfos": targets}})
	// The new popup is fitted to the display and raised, as a selection did.
	cmd := answerWindows(t, c, windows)
	for i, method := range []string{"Browser.setWindowBounds", "Browser.setWindowBounds", "Target.activateTarget"} {
		if i > 0 {
			cmd = c.next()
		}
		if cmd["method"] != method {
			t.Fatalf("fit command %d: %v", i, cmd)
		}
		params := cmd["params"].(map[string]any)
		if method == "Target.activateTarget" && params["targetId"] != popup {
			t.Fatalf("raised %v", params)
		}
		if i == 1 {
			b := params["bounds"].(map[string]any)
			if b["width"] != float64(1280) || b["height"] != float64(800) || b["left"] != float64(0) || b["top"] != float64(0) {
				t.Fatalf("bounds %v", b)
			}
		}
		c.send(map[string]any{"id": cmd["id"], "result": map[string]any{}})
	}
	var st Status
	select {
	case st = <-done:
	case <-time.After(3 * time.Second):
		t.Fatal("status stuck")
	}
	marks := map[string]bool{}
	for _, w := range st.Windows {
		marks[w.ID] = w.Popup
	}
	if len(marks) != 4 || marks[main] || marks[tab] || !marks[popup] || marks[other] {
		t.Fatalf("popup marks %+v", st.Windows)
	}

	// A later read keeps the judgement and fits nothing again: no window
	// is asked twice, the popup is not raised over what came later.
	h.invalidateWindows()
	go func() { done <- h.status(context.Background()) }()
	query = c.next()
	if query["method"] != "Target.getTargets" {
		t.Fatalf("second read %v", query)
	}
	c.send(map[string]any{"id": query["id"], "result": map[string]any{"targetInfos": targets}})
	st = <-done
	select {
	case extra := <-c.got:
		t.Fatalf("unexpected command %v", extra)
	default:
	}
	if !st.Windows[2].Popup {
		t.Fatalf("judgement lost %+v", st.Windows)
	}
}

func TestPopupWhoseOpenerClosedIsJudgedByItsWindow(t *testing.T) {
	for _, tc := range []struct {
		name    string
		windows map[string]int
		popup   bool
	}{
		{"alone over another window", map[string]int{"A": 1, "C": 2}, true},
		{"a tab beside others", map[string]int{"A": 1, "C": 1}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c := newFakeChrome(t)
			h := &host{mux: c.mux}
			ids := map[string]int{}
			for k, v := range tc.windows {
				ids[strings.Repeat(k, 32)] = v
			}
			done := make(chan []window, 1)
			go func() { done <- h.list(context.Background()) }()
			query := c.next()
			c.send(map[string]any{"id": query["id"], "result": map[string]any{"targetInfos": []map[string]any{
				{"targetId": strings.Repeat("A", 32), "type": "page"},
				{"targetId": strings.Repeat("C", 32), "type": "page", "openerId": strings.Repeat("F", 32)},
			}}})
			for range 2 {
				cmd := c.next()
				id := cmd["params"].(map[string]any)["targetId"].(string)
				c.send(map[string]any{"id": cmd["id"], "result": map[string]any{"windowId": ids[id]}})
			}
			got := <-done
			if got[1].popup != tc.popup || got[0].popup {
				t.Fatalf("judged %+v", got)
			}
		})
	}
}

func TestViewerOpeningSignalsTheHostOnce(t *testing.T) {
	c := newFakeChrome(t)
	h := &host{mux: c.mux, opening: make(chan struct{}, 1)}
	post := func(body string) int {
		req := httptest.NewRequest("POST", ViewerPath, strings.NewReader(body))
		if body != "" {
			req.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		h.controlHandler().ServeHTTP(w, req)
		return w.Code
	}
	if post("") != 204 {
		t.Fatal("periodic touch refused")
	}
	select {
	case <-h.opening:
		t.Fatal("a periodic touch is not an opening")
	default:
	}
	if post(`{"opened":true}`) != 204 || post(`{"opened":true}`) != 204 {
		t.Fatal("opening refused")
	}
	select {
	case <-h.opening:
	default:
		t.Fatal("no opening signal")
	}
	if post(`{"opened":true,"x":1}`) != 400 {
		t.Fatal("unknown field accepted")
	}
}

// A request whose window has gone is dropped on the next fresh list, so it
// can no longer hold back a relaunch for an update.
func TestARequestForAClosedWindowIsDropped(t *testing.T) {
	c := newFakeChrome(t)
	h := &host{mux: c.mux}
	gone, kept := strings.Repeat("A", 32), strings.Repeat("B", 32)
	c.mux.setRequest(gone, "Kirjaudu", "")
	done := make(chan error, 1)
	go func() { _, err := h.fetchWindows(context.Background()); done <- err }()
	query := c.next()
	c.send(map[string]any{"id": query["id"], "result": map[string]any{"targetInfos": []map[string]any{{"targetId": kept, "type": "page"}}}})
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if c.mux.usage().request {
		t.Fatal("a request for a closed window still counts")
	}
}
