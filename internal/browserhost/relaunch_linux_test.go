//go:build linux

package browserhost

import (
	"bufio"
	"encoding/json"
	"io"
	"log/slog"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

// TestMain lets this test binary stand in for Chrome: started with
// BROWSERHOST_FAKE_CHROME=1 it answers DevTools commands on fds 3 and 4 as
// an empty browser and exits on Browser.close, as Chrome does.
func TestMain(m *testing.M) {
	if os.Getenv("BROWSERHOST_FAKE_CHROME") == "1" {
		fakeChromeMain()
		return
	}
	os.Exit(m.Run())
}

func fakeChromeMain() {
	in, out := os.NewFile(3, "in"), os.NewFile(4, "out")
	r := bufio.NewReader(in)
	for {
		msg, err := r.ReadBytes(0)
		if err != nil {
			os.Exit(0)
		}
		var cmd struct {
			ID     int64  `json:"id"`
			Method string `json:"method"`
		}
		if json.Unmarshal(msg[:len(msg)-1], &cmd) != nil {
			continue
		}
		result := map[string]any{}
		if cmd.Method == "Target.getTargets" {
			result["targetInfos"] = []any{}
		}
		b, _ := json.Marshal(map[string]any{"id": cmd.ID, "result": result})
		_, _ = out.Write(append(b, 0))
		if cmd.Method == "Browser.close" {
			os.Exit(0)
		}
	}
}

func TestRelaunchDecision(t *testing.T) {
	now := time.Date(2026, 11, 28, 12, 0, 0, 0, time.UTC)
	ago := func(d time.Duration) time.Time { return now.Add(-d) }
	quiet := usage{agentLeft: ago(time.Hour), looked: ago(time.Hour)}
	base := relaunchFacts{Updated: true, Installed: true, Changed: ago(time.Hour), Now: now, Use: quiet}
	cases := []struct {
		name string
		edit func(*relaunchFacts)
		due  bool
	}{
		{"updated and quiet", func(*relaunchFacts) {}, true},
		{"nothing installed changed", func(f *relaunchFacts) { f.Updated = false }, false},
		{"no program at the path (mid-upgrade)", func(f *relaunchFacts) { f.Installed = false }, false},
		{"the upgrade is still replacing files", func(f *relaunchFacts) { f.Changed = ago(30 * time.Second) }, false},
		{"settled just now", func(f *relaunchFacts) { f.Changed = ago(relaunchSettle) }, true},
		{"the person drives", func(f *relaunchFacts) { f.Use.person = true }, false},
		{"the person drives, even when opening", func(f *relaunchFacts) { f.Use.person = true; f.Opening = true }, false},
		{"an agent command holds the browser", func(f *relaunchFacts) { f.Use.agent = true }, false},
		{"an agent command holds it, even when opening", func(f *relaunchFacts) { f.Use.agent = true; f.Opening = true }, false},
		{"the agent waits for the person", func(f *relaunchFacts) { f.Use.request = true; f.Opening = true }, false},
		{"a viewer looked a moment ago", func(f *relaunchFacts) { f.Use.looked = ago(5 * time.Minute) }, false},
		{"the agent left a moment ago", func(f *relaunchFacts) { f.Use.agentLeft = ago(5 * time.Minute) }, false},
		{"no agent has ever connected", func(f *relaunchFacts) { f.Use.agentLeft = time.Time{} }, true},
		{"opening the view after the agent went", func(f *relaunchFacts) {
			f.Opening = true
			f.Use.looked = now
			f.Use.agentLeft = ago(relaunchOpening)
		}, true},
		{"opening the view between the agent's steps", func(f *relaunchFacts) {
			f.Opening = true
			f.Use.looked = now
			f.Use.agentLeft = ago(30 * time.Second)
		}, false},
		{"opening, but not updated", func(f *relaunchFacts) { f.Opening = true; f.Updated = false }, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			f := base
			tc.edit(&f)
			if got := relaunchDue(f); got != tc.due {
				t.Fatalf("relaunchDue = %v, want %v (%+v)", got, tc.due, f)
			}
		})
	}
}

// replaceBinary installs a new copy of the program at path the way dpkg
// does: a new file renamed over the old one, which the running process
// keeps.
func replaceBinary(t *testing.T, path string) {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	tmp := path + ".dpkg-new"
	if err := os.WriteFile(tmp, b, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(tmp, path); err != nil {
		t.Fatal(err)
	}
}

func TestRelaunchReplacesAnUpdatedChromeOnlyWhenNobodyUsesIt(t *testing.T) {
	self, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	chrome := filepath.Join(dir, "chrome")
	b, err := os.ReadFile(self)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(chrome, b, 0o700); err != nil {
		t.Fatal(err)
	}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	cfg := Config{Chrome: chrome, Profile: filepath.Join(dir, "profile"), Width: 1280, Height: 800, Env: []string{"BROWSERHOST_FAKE_CHROME=1"}}
	cur, err := startChrome(cfg, "99", filepath.Join(dir, "xauthority"), log)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { cur.close(log) })
	// Fresh from its start: nobody has looked or driven for long.
	later := time.Now().Add(time.Hour)
	h := &host{cfg: cfg, log: log, mux: cur.mux, clock: func() time.Time { return later }}

	if next, ok := h.relaunchIfDue(cur, "99", "", false); !ok && next != cur {
		t.Fatal("relaunch failed")
	} else if ok {
		t.Fatal("relaunched a Chrome nobody updated")
	}
	if updated, installed, _ := cur.updated(); updated || !installed {
		t.Fatalf("updated %v installed %v before the upgrade", updated, installed)
	}

	replaceBinary(t, chrome)
	if updated, installed, _ := cur.updated(); !updated || !installed {
		t.Fatalf("updated %v installed %v after the upgrade", updated, installed)
	}

	// The person drives: never.
	cur.mux.setControl(true)
	if _, ok := h.relaunchIfDue(cur, "99", "", true); ok {
		t.Fatal("relaunched while the person drives")
	}
	cur.mux.setControl(false)
	// Giving control back is use: a quiet relaunch waits, an opening view
	// does not. Three minutes on, the upgrade has settled.
	soon := time.Now().Add(3 * time.Minute)
	h.clock = func() time.Time { return soon }
	if _, ok := h.relaunchIfDue(cur, "99", "", false); ok {
		t.Fatal("relaunched right after the person gave control back")
	}
	cur.mux.setRequest("A", "Kirjaudu", "")
	if _, ok := h.relaunchIfDue(cur, "99", "", true); ok {
		t.Fatal("relaunched while the agent waits for the person")
	}
	cur.mux.clearRequest("", "")
	cur.mux.touch()
	h.clock = func() time.Time { return later }
	before := cur.cmd.Process.Pid
	beforeLooked := cur.mux.usage().looked
	next, ok := h.relaunchIfDue(cur, "99", "", true)
	if !ok || next == nil || next == cur {
		t.Fatal("did not relaunch an updated, unused Chrome when the view opened")
	}
	t.Cleanup(func() { next.close(log) })
	if h.cdp() != next.mux {
		t.Fatal("the host still talks to the old Chrome")
	}
	if next.cmd.Process.Pid == before {
		t.Fatal("the same process")
	}
	// The old Chrome closed itself on Browser.close (saving its session).
	if err := syscall.Kill(before, 0); err == nil {
		t.Fatal("the old Chrome still runs")
	}
	if !next.mux.usage().looked.Equal(beforeLooked) {
		t.Fatal("the relaunch reset the browser's last use")
	}
	// The new Chrome runs the installed program.
	if updated, installed, _ := next.updated(); updated || !installed {
		t.Fatalf("the relaunched Chrome is not the installed one: %v %v", updated, installed)
	}
}

// While a relaunch holds the browser, a status read answers from the last
// list at once and asks the closing Chrome nothing: the daemon would read a
// slow answer as a stopped browser and the person's view would close.
func TestStatusDuringARelaunchAnswersFromTheLastList(t *testing.T) {
	c := newFakeChrome(t)
	main := strings.Repeat("A", 32)
	h := &host{mux: c.mux, windows: []window{{id: main, title: "Laskut", url: "https://energia.example/laskut"}}}
	h.chromeMu.Lock()
	defer h.chromeMu.Unlock()
	for _, path := range []string{StatusPath, WindowPath + "?id=" + main} {
		w := httptest.NewRecorder()
		done := make(chan struct{})
		go func() {
			h.controlHandler().ServeHTTP(w, httptest.NewRequest("GET", path, nil))
			close(done)
		}()
		select {
		case <-done:
		case <-time.After(2 * time.Second):
			t.Fatalf("%s waited for the relaunch", path)
		}
		if path == StatusPath {
			var st Status
			if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &st) != nil || len(st.Windows) != 1 || st.Windows[0].ID != main {
				t.Fatalf("status %d %s", w.Code, w.Body)
			}
		} else if w.Code != 404 {
			t.Fatalf("picture %d", w.Code)
		}
	}
	select {
	case cmd := <-c.got:
		t.Fatalf("asked the closing Chrome %v", cmd)
	default:
	}
}
