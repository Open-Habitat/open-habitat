package integrations

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// A rule that leaves the folder experiment out, over a first copy that is
// downloading: the copy stops with its record, nothing starts it, and lifting
// the rule goes on from what was verified. A pass of a folder that already
// syncs is not begun either, and nothing is uploaded on the way out.
func microsoftPinUnderRule(t *testing.T, c *Catalog, env Env, key string, q microsoftPinQuote, paused *atomic.Bool, ceiling bool) {
	t.Helper()
	job := func() *microsoftPinJob {
		c.write.Lock()
		defer c.write.Unlock()
		return c.pinJobs[key]
	}
	first := job()
	paused.Store(true)
	c.followPinRule(t.Context())
	if !first.ended() || job() != nil {
		t.Fatal("the rule left the copy running")
	}
	state := filepath.Join(env.Home, microsoftPinStateRel(key))
	if _, err := os.Stat(filepath.Join(state, microsoftPinConfirmed)); err != nil {
		t.Fatal("the rule took the person's confirmation", err)
	}
	if err := c.startMicrosoftPin(t.Context(), q); !errors.Is(err, errMicrosoftPinPaused) {
		t.Fatal("a copy started under the rule", err)
	}
	c.resumeMicrosoftPins(t.Context(), c.entry(Microsoft).(*microsoft).mux.Serving())
	if job() != nil {
		t.Fatal("a daemon start resumed under the rule")
	}
	h := c.MicrosoftPinHandler(func(*http.Request) bool { return true }, func() bool { return true })
	post := httptest.NewRequest("POST", MicrosoftPinPath, strings.NewReader(`{"account":"`+key+`","action":"browse"}`))
	post.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, post)
	if w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "capability_off") {
		t.Fatalf("browse under the rule: %d %s", w.Code, w.Body.String())
	}
	w = httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", MicrosoftPinPath+"?account="+key, nil))
	if w.Code != http.StatusOK {
		t.Fatalf("status under the rule: %d %s", w.Code, w.Body.String())
	}
	if ceiling {
		stop := httptest.NewRequest("POST", MicrosoftPinPath, strings.NewReader(`{"account":"`+key+`","action":"stop","transaction":"`+microsoftPinConfirm(q).Transaction+`","mode":"keep"}`))
		stop.Header.Set("Content-Type", "application/json")
		w = httptest.NewRecorder()
		h.ServeHTTP(w, stop)
		if w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "capability_off") {
			t.Fatalf("stop could upload under the ceiling: %d %s", w.Code, w.Body.String())
		}
	}

	if err := os.Remove(filepath.Join(env.Home, "offline")); err != nil {
		t.Fatal(err)
	}
	paused.Store(false)
	c.followPinRule(t.Context())
	second := job()
	if second == nil {
		t.Fatal("lifting the rule did not go on with the copy")
	}
	select {
	case <-second.copied:
	case <-second.done:
		t.Fatalf("the copy did not finish: %v", second.err)
	case <-time.After(5 * time.Second):
		t.Fatal("the copy did not finish")
	}
	if data, err := os.ReadFile(filepath.Join(env.Home, "downloads")); err != nil || strings.TrimSpace(string(data)) != "first\nsecond\nsecond" {
		t.Fatalf("the verified file was fetched again: %q %v", data, err)
	}

	// Between passes: the job is left to notice, and its next pass is not begun.
	poll := &microsoftPinJob{paused: paused.Load}
	poll.busy.Store(true)
	paused.Store(true)
	if err := poll.waitPoll(t.Context(), time.Millisecond); !errors.Is(err, errMicrosoftPinPaused) {
		t.Fatalf("a pass began under the rule: %v", err)
	}
	c.followPinRule(t.Context())
	if ceiling {
		if job() != nil || !second.ended() {
			t.Fatal("the site ceiling didn't stop the existing job")
		}
		if ops, _ := os.ReadFile(filepath.Join(env.Home, "pin-ops")); strings.Contains(string(ops), "pin-create") {
			t.Fatal("the site ceiling started a final upload")
		}
		paused.Store(false)
		c.followPinRule(t.Context())
		if job() == nil || job() == second {
			t.Fatal("lifting the ceiling didn't resume the existing pin")
		}
		return
	}
	if job() != second || second.ended() {
		t.Fatal("the rule cut a syncing folder's pass")
	}
	c.write.Lock()
	c.cancelMicrosoftPin(key)
	ended := &microsoftPinJob{cancel: func() {}, done: make(chan struct{}), copied: make(chan struct{}), err: errMicrosoftPinPaused}
	close(ended.done)
	c.pinJobs[key] = ended
	c.pinsHeld = false // the pause came and went between two looks
	c.write.Unlock()
	paused.Store(false)
	c.followPinRule(t.Context())
	if job() == ended || job() == nil {
		t.Fatal("lifting the rule left the folder paused")
	}
}
