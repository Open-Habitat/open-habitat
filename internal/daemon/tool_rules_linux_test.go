//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestBrowserSiteRuleRefusesAllPathsBeforeHostWork(t *testing.T) {
	h, handler, dir := browserTestHost(t, true)
	h.start = func(string) error { t.Fatal("browser launched against site rule"); return nil }
	host := &standInHost{status: browserhost.Status{Control: "person"}}
	host.serve(t, dir)
	for _, known := range []bool{false, true} {
		h.policy = func() (siterules.BrowserMode, bool) { return siterules.BrowserOff, known }
		rule, code, status := "site_rules_unavailable", "site_rules_unavailable", 503
		if known {
			rule, code, status = "browser_site_off", siterules.CapabilityOff, 403
		}
		w := browserGet(t, handler, "GET", BrowserPath, "")
		var state browserView
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &state) != nil || state.State != "unavailable" || state.Rule != rule {
			t.Fatalf("status %d %s", w.Code, w.Body)
		}
		for _, req := range []struct{ method, path, body string }{
			{"POST", BrowserStartPath, ""}, {"POST", BrowserControlPath, `{"control":"agent"}`},
			{"GET", BrowserWindowPath + "?id=" + strings.Repeat("A", 32), ""}, {"GET", BrowserViewPath, ""},
			{"GET", AgentBrowserPath, ""}, {"POST", AgentBrowserStartPath, "{}"}, {"POST", AgentBrowserRequestPath, `{"text":"Please sign in"}`},
		} {
			target := handler
			if strings.HasPrefix(req.path, "/agent/") {
				target = h.agentRoutes(nil)[req.path]
			}
			w := browserGet(t, target, req.method, req.path, req.body)
			if w.Code != status || !strings.Contains(w.Body.String(), code) ||
				known && !strings.Contains(w.Body.String(), "The administrator has turned off the server browser") {
				t.Fatalf("%s: %d %s", req.path, w.Code, w.Body)
			}
		}
	}
	if calls := host.requests(); len(calls) != 0 {
		t.Fatalf("denied requests reached host: %v", calls)
	}
	h.policy = func() (siterules.BrowserMode, bool) { return siterules.BrowserFull, true }
	if w := browserGet(t, handler, "GET", BrowserPath, ""); !strings.Contains(w.Body.String(), `"state":"running"`) {
		t.Fatal(w.Body)
	}
	h.policy = func() (siterules.BrowserMode, bool) { return siterules.BrowserNoSave, true }
	if w := browserGet(t, handler, "GET", BrowserPath, ""); !strings.Contains(w.Body.String(), `"state":"stopped"`) || !strings.Contains(w.Body.String(), `"rule":"nosave"`) {
		t.Fatal(w.Body)
	}
	if w := browserGet(t, handler, "POST", BrowserControlPath, `{"control":"agent"}`); w.Code != 409 {
		t.Fatalf("persistent profile was reachable from nosave: %d", w.Code)
	}
}

func TestEditorSiteRuleStopsNativeEditorAndRetainsFiles(t *testing.T) {
	h, _ := editorTestHost(t)
	t.Cleanup(func() { _ = os.Chmod(filepath.Join(h.privateDir, "extensions"), 0700) })
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	h.ctx = ctx
	var mode atomic.Int32 // 0 gallery, 1 off, 2 builtin, 3 unreadable
	entry := func(id siterules.ID, v string) siterules.Fact {
		return siterules.Fact{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: id}, Value: json.RawMessage(v)}}
	}
	h.rules = func() (siterules.Snapshot, error) {
		switch mode.Load() {
		case 1:
			return siterules.Snapshot{Entries: []siterules.Fact{entry(siterules.Editor, "false")}}, nil
		case 2:
			return siterules.Snapshot{Entries: []siterules.Fact{entry(siterules.EditorExtensions, `"builtin"`)}}, nil
		case 3:
			return siterules.Snapshot{}, errors.New("unreadable")
		}
		return siterules.Snapshot{Entries: []siterules.Fact{entry(siterules.EditorExtensions, `"gallery"`)}}, nil
	}
	normal := filepath.Join(h.cfg.Home, ".local", "share", "code-server", "extensions", "synthetic.txt")
	work := filepath.Join(h.cfg.Home, "document.txt")
	if err := os.MkdirAll(filepath.Dir(normal), 0700); err != nil {
		t.Fatal(err)
	}
	for _, file := range []string{normal, work} {
		if err := os.WriteFile(file, []byte("keep"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	go h.watchPolicy()
	if _, err := h.ensure(ctx); err != nil {
		t.Fatal(err)
	}
	relay, release := h.editorRelayContext(ctx)
	defer release()
	mode.Store(1)
	if _, err := h.ensure(ctx); err != editorRuleError("editor_site_off") {
		t.Fatalf("start after off: %v", err)
	}
	select {
	case <-relay.Done():
	case <-time.After(4 * time.Second):
		t.Fatal("relay still open")
	}
	deadline := time.Now().Add(4 * time.Second)
	for h.probe(ctx) != editorGone && time.Now().Before(deadline) {
		time.Sleep(25 * time.Millisecond)
	}
	if h.probe(ctx) != editorGone {
		t.Fatal("editor did not stop")
	}
	mode.Store(3)
	if _, err := h.ensure(ctx); err != editorRuleError("site_rules_unavailable") {
		t.Fatalf("start after read failure: %v", err)
	}
	for _, next := range []struct {
		mode       int32
		extensions siterules.ExtensionMode
	}{{2, siterules.Builtin}, {0, siterules.Gallery}} {
		mode.Store(next.mode)
		deadline := time.Now().Add(4 * time.Second)
		for {
			h.mu.Lock()
			child := h.child
			h.mu.Unlock()
			if child == nil {
				break
			}
			if time.Now().After(deadline) {
				t.Fatal("editor child was not reaped")
			}
			time.Sleep(25 * time.Millisecond)
		}
		if _, err := h.ensure(ctx); err != nil {
			t.Fatal(err)
		}
		h.mu.Lock()
		extensions := h.extensions
		args := strings.Join(h.args(h.privateDir), " ")
		h.mu.Unlock()
		if extensions != string(next.extensions) || strings.Contains(args, "--extensions-dir ") != (next.extensions == siterules.Builtin) {
			t.Fatalf("restart ignored mode %s: %s", extensions, args)
		}
		for _, file := range []string{normal, work} {
			if b, err := os.ReadFile(file); err != nil || string(b) != "keep" {
				t.Fatalf("file changed: %q, %v", b, err)
			}
		}
		if err := h.stop(ctx); err != nil {
			t.Fatal(err)
		}
	}
}
