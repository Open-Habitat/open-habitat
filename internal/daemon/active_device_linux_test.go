//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const (
	tabA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	tabB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
	tabC = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
)

type deviceClock struct{ t time.Time }

func (c *deviceClock) now() time.Time       { return c.t }
func (c *deviceClock) pass(d time.Duration) { c.t = c.t.Add(d) }
func newDeviceTest() (*activeDevices, *deviceClock) {
	clock := &deviceClock{time.Unix(1_800_000_000, 0)}
	d := newActiveDevices()
	d.now = clock.now
	return d, clock
}

func reportOf(tab string, visible bool, idle *time.Duration) activeDeviceReport {
	r := activeDeviceReport{Tab: tab, Visible: &visible}
	if idle != nil {
		ms := idle.Milliseconds()
		r.IdleMS = &ms
	}
	return r
}

func ago(d time.Duration) *time.Duration { return &d }

func heartbeats(t *testing.T, d *activeDevices, clock *deviceClock, tabs ...string) {
	t.Helper()
	for range 60 {
		clock.pass(time.Minute)
		for _, tab := range tabs {
			d.report(reportOf(tab, true, nil))
		}
	}
}

// The device used last keeps the sound for as long as a tab of it is heard
// from; its idle time never expires. Only when no open tab has had input, or
// when the used device has gone, do the others play. Each case has a clock of
// its own.
func TestActiveDeviceLastUsedHolds(t *testing.T) {
	left := func(d *activeDevices, tab string) {
		yes := true
		d.report(activeDeviceReport{Tab: tab, Visible: new(bool), Left: &yes})
	}
	cases := []struct {
		name string
		run  func(t *testing.T, d *activeDevices, clock *deviceClock)
	}{
		{
			name: "before any input every open tab plays",
			run: func(t *testing.T, d *activeDevices, _ *deviceClock) {
				if !d.report(reportOf(tabA, true, nil)) || !d.report(reportOf(tabB, true, nil)) {
					t.Fatal("tabs without input must play")
				}
			},
		},
		{
			name: "input on the laptop then an hour of nothing keeps only the laptop playing",
			run: func(t *testing.T, d *activeDevices, clock *deviceClock) {
				if !d.report(reportOf(tabB, true, ago(10*time.Minute))) {
					t.Fatal("the first used device must play")
				}
				if !d.report(reportOf(tabA, true, ago(0))) {
					t.Fatal("input on the laptop must play there")
				}
				if d.report(reportOf(tabB, true, nil)) {
					t.Fatal("the desktop must stay quiet")
				}
				heartbeats(t, d, clock, tabA, tabB)
				if !d.report(reportOf(tabA, true, nil)) {
					t.Fatal("an hour without input must not release the laptop")
				}
				if d.report(reportOf(tabB, true, nil)) {
					t.Fatal("the desktop must still stay quiet")
				}
			},
		},
		{
			name: "input on the desktop moves the sound there at once",
			run: func(t *testing.T, d *activeDevices, clock *deviceClock) {
				if !d.report(reportOf(tabA, true, ago(0))) {
					t.Fatal("the laptop must play first")
				}
				clock.pass(2 * time.Second)
				if !d.report(reportOf(tabB, true, ago(0))) {
					t.Fatal("input on the desktop must play there")
				}
				if d.report(reportOf(tabA, true, nil)) {
					t.Fatal("the laptop must fall silent")
				}
			},
		},
		{
			name: "closing the used tab releases to the device used before it",
			run: func(t *testing.T, d *activeDevices, _ *deviceClock) {
				if !d.report(reportOf(tabB, true, ago(time.Hour))) {
					t.Fatal("the earlier device must play while alone")
				}
				if !d.report(reportOf(tabA, true, ago(0))) {
					t.Fatal("the used laptop must play")
				}
				if d.report(reportOf(tabC, true, nil)) {
					t.Fatal("a device never used stays quiet")
				}
				left(d, tabA)
				if !d.report(reportOf(tabB, true, nil)) {
					t.Fatal("the device used before the closed one must play")
				}
				if d.report(reportOf(tabC, true, nil)) {
					t.Fatal("a device never used stays quiet while another has input")
				}
			},
		},
		{
			name: "closing the only used tab lets every open tab play",
			run: func(t *testing.T, d *activeDevices, _ *deviceClock) {
				if !d.report(reportOf(tabA, true, ago(0))) {
					t.Fatal("the used laptop must play")
				}
				if d.report(reportOf(tabB, true, nil)) {
					t.Fatal("the unused desktop must stay quiet")
				}
				left(d, tabA)
				if !d.report(reportOf(tabB, true, nil)) {
					t.Fatal("with no input left every open tab must play")
				}
			},
		},
		{
			name: "a silent used tab is forgotten after 150 seconds and the others play",
			run: func(t *testing.T, d *activeDevices, clock *deviceClock) {
				if !d.report(reportOf(tabB, true, ago(time.Hour))) {
					t.Fatal("the earlier device must play while alone")
				}
				if d.report(reportOf(tabC, true, nil)) {
					t.Fatal("the never-used device stays quiet")
				}
				if !d.report(reportOf(tabA, true, ago(0))) {
					t.Fatal("the used laptop must play")
				}
				clock.pass(activeDeviceForget - time.Second)
				if d.report(reportOf(tabB, true, nil)) {
					t.Fatal("the heard laptop must still hold the sound")
				}
				clock.pass(2 * time.Second)
				if !d.report(reportOf(tabB, true, nil)) {
					t.Fatal("a silent laptop must stop holding the sound")
				}
				if d.report(reportOf(tabC, true, nil)) {
					t.Fatal("the never-used device stays quiet while another has input")
				}
			},
		},
		{
			name: "a second tab of the used device with no input stays quiet after an hour",
			run: func(t *testing.T, d *activeDevices, clock *deviceClock) {
				if !d.report(reportOf(tabA, true, ago(0))) {
					t.Fatal("the used tab must play")
				}
				if d.report(reportOf(tabB, true, nil)) {
					t.Fatal("the second tab must stay quiet")
				}
				heartbeats(t, d, clock, tabA, tabB)
				if !d.report(reportOf(tabA, true, nil)) || d.report(reportOf(tabB, true, nil)) {
					t.Fatal("only the used tab plays")
				}
			},
		},
		{
			name: "two visible tied tabs both play as before",
			run: func(t *testing.T, d *activeDevices, _ *deviceClock) {
				d.report(reportOf(tabA, false, ago(0)))
				if !d.report(reportOf(tabB, true, ago(500*time.Millisecond))) {
					t.Fatal("visible tied tab must play")
				}
				if d.report(reportOf(tabA, false, nil)) {
					t.Fatal("hidden tied tab must step aside for a visible one")
				}
				if !d.report(reportOf(tabA, true, nil)) || !d.report(reportOf(tabB, true, nil)) {
					t.Fatal("two visible tied tabs both play")
				}
			},
		},
		{
			name: "a restarted daemon restores the order from the tabs' idle times",
			run: func(t *testing.T, d *activeDevices, _ *deviceClock) {
				if !d.report(reportOf(tabA, true, ago(2*time.Hour))) {
					t.Fatal("the only heard tab plays")
				}
				if !d.report(reportOf(tabB, true, ago(10*time.Minute))) {
					t.Fatal("the later input reported after restart must play")
				}
				if d.report(reportOf(tabA, true, ago(2*time.Hour))) {
					t.Fatal("the older idle must stay quiet")
				}
			},
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			d, clock := newDeviceTest()
			tc.run(t, d, clock)
		})
	}
}

// Memory stays bounded: the tab heard from longest ago goes first.
func TestActiveDeviceBoundsTabs(t *testing.T) {
	d, clock := newDeviceTest()
	for i := range activeDeviceTabs + 5 {
		clock.pass(time.Millisecond)
		tab := strings.Replace("00000000-0000-4000-8000-000000000000", "00", string(rune('a'+i%26))+string(rune('a'+i/26)), 1)
		d.report(reportOf(tab, true, nil))
	}
	if len(d.tabs) != activeDeviceTabs {
		t.Fatal(len(d.tabs))
	}
}

func TestActiveDeviceHTTPBoundary(t *testing.T) {
	cfg := transport.Config{Home: t.TempDir(), Provider: "github", Subject: "42"}
	trusted := true
	handler := activeDeviceHandler(cfg, func(*http.Request) bool { return trusted }, newActiveDevices())
	call := func(method, suffix, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://unix"+ActiveDevicePath+suffix, strings.NewReader(body))
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	ok := `{"tab":"` + tabA + `","visible":true,"idle_ms":0}`
	for _, tc := range []struct{ method, suffix, body string }{
		{"GET", "", ""}, {"POST", "", ok}, {"PUT", "?x=1", ok},
		{"PUT", "", `{"tab":"` + tabA + `"}`},
		{"PUT", "", `{"tab":"../x","visible":true}`},
		{"PUT", "", `{"tab":"` + tabA + `","visible":true,"idle_ms":-1}`},
		{"PUT", "", `{"tab":"` + tabA + `","visible":true,"idle_ms":86400001}`},
		{"PUT", "", `{"tab":"` + tabA + `","visible":true,"left":false}`},
		{"PUT", "", `{"tab":"` + tabA + `","visible":true,"other":1}`},
		{"PUT", "", ok + ` {}`},
		{"PUT", "", `{"tab":"` + tabA + `","visible":true,"idle_ms":0,"pad":"` + strings.Repeat("x", 60) + `"}`},
	} {
		if w := call(tc.method, tc.suffix, tc.body); w.Code != 400 {
			t.Fatalf("%+v: %d", tc, w.Code)
		}
	}
	w := call("PUT", "", ok)
	var v map[string]any
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &v) != nil || v["play"] != true || v["schema_version"] != float64(1) || len(v) != 2 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := call("PUT", "", `{"tab":"`+tabB+`","visible":true}`); !strings.Contains(w.Body.String(), `"play":false`) {
		t.Fatal(w.Body.String())
	}
	trusted = false
	if w := call("PUT", "", ok); w.Code != 403 {
		t.Fatalf("untrusted peer: %d", w.Code)
	}
}
