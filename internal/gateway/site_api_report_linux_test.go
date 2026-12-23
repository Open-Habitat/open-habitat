//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

// The report, a person's own use and the bell's read, from one projection:
// administrators get the breakdown, a person only their own totals, and a
// key is said to have stopped working only when a lasting run of refused
// calls is confirmed by the server's own test of the stored key.
func TestSiteAPIReportOwnUseAndKeyHealth(t *testing.T) {
	x := newAccessHarness(t)
	ironDir := filepath.Join(x.dir, "iron")
	newFakeIron(t, ironDir)
	alice := x.login("42", "alice")
	bob := x.login("43", "bob")
	csrf := x.csrf(alice)
	const secret = "SYNTHETIC-DEMO-KEY-012345"
	// What the service says to the test of the stored key.
	var answer atomic.Pointer[error]
	var tests atomic.Int64
	probe := func(_ context.Context, target *url.URL, header, value string) error {
		tests.Add(1)
		if target.String() != "https://api.example.test/check" || header != "X-Api-Key" || value != secret {
			t.Errorf("the test left the saved route: %s %s", target, header)
		}
		if err := answer.Load(); err != nil {
			return *err
		}
		return nil
	}
	x.auth.siteAPIProbe = probe
	say := func(err error) { answer.Store(&err) }
	send := func(c *http.Cookie, proof, path string, body any, status int) *httptest.ResponseRecorder {
		t.Helper()
		b, _ := json.Marshal(body)
		r := httptest.NewRequest(http.MethodPost, "https://host.test"+path, bytes.NewReader(b))
		r.AddCookie(c)
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", proof)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		x.h.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s: status %d, want %d: %s", path, w.Code, status, w.Body)
		}
		return w
	}
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	save := func(d ironproxy.SiteAPIDraft) ironproxy.SiteAPI {
		t.Helper()
		var tested struct{ Receipt string }
		must(json.Unmarshal(send(alice, csrf, siteAPIKeysPath+"/test", map[string]any{"draft": d}, 200).Body.Bytes(), &tested))
		var saved struct{ Service ironproxy.SiteAPI }
		must(json.Unmarshal(send(alice, csrf, siteAPIKeysPath+"/save", map[string]any{"draft": d, "receipt": tested.Receipt}, 200).Body.Bytes(), &saved))
		return saved.Service
	}
	demo := save(ironproxy.SiteAPIDraft{SiteAPI: ironproxy.SiteAPI{Name: "Demo", Purpose: "Generate examples", Header: "X-Api-Key", Hosts: []string{"api.example.test"}, TestPath: "/check"}, Secret: secret})
	id := demo.ID
	set := siteAPILimitsPath + "/set"
	send(alice, csrf, set, map[string]any{"service": id, "limit": 50}, 200)
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "limit": 5}, 200)

	now := x.auth.now().In(time.Local)
	day := func(back int) string { return now.AddDate(0, 0, -back).Format("2006-01-02") }
	gone := "0123456789abcdef01234567" // a removed key
	rows := []map[string]any{
		{"day": day(20), "person": "42", "service": id, "admitted": 100, "refused": 0},
		{"day": day(3), "person": "42", "service": id, "admitted": 7, "refused": 0},
		{"day": day(3), "person": "43", "service": id, "admitted": 5, "refused": 4},
		{"day": day(0), "person": "42", "service": id, "admitted": 12, "refused": 0},
		{"day": day(0), "person": "43", "service": id, "admitted": 5, "refused": 2},
		{"day": day(1), "person": "99", "service": id, "admitted": 3, "refused": 1},   // someone who has left
		{"day": day(1), "person": "42", "service": gone, "admitted": 8, "refused": 0}, // a removed key
	}
	project := func(denying ...map[string]any) {
		t.Helper()
		b, _ := json.Marshal(map[string]any{"today": day(0), "rows": rows, "denying": denying,
			"denied": []map[string]any{{"day": day(0), "service": id, "denied": 14}, {"day": day(1), "service": gone, "denied": 2}}})
		must(os.WriteFile(filepath.Join(ironDir, "site-api-usage.json"), b, 0600))
	}
	project()

	type report struct {
		Today, Counts string
		Days          int
		Services      []struct {
			ID, Name string
			Limit    *int64
			Failing  *struct {
				Since  time.Time
				Failed int64
			}
		}
		People []struct{ ID, Name string }
		Rows   []struct {
			Day, Person, Service string
			Used, Refused        int64
		}
		Denied []struct {
			Day, Service string
			Denied       int64
		}
	}
	get := func(path string, c *http.Cookie, v any) {
		t.Helper()
		w := request(x.h, "GET", path, c)
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), v) != nil || strings.Contains(w.Body.String(), "SYNTHETIC") || strings.Contains(w.Body.String(), "ohs_") {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body)
		}
	}
	var v report
	get(siteAPIReportPath, alice, &v)
	if v.Today != day(0) || v.Counts != "available" || v.Days != 30 || len(v.Services) != 1 || v.Services[0].Failing != nil || *v.Services[0].Limit != 50 || len(v.People) != 2 || len(v.Rows) != 7 {
		t.Fatalf("report: %+v", v)
	}
	var left, removed int64
	for _, r := range v.Rows {
		if r.Person == "99" || r.Service == gone {
			t.Fatalf("an unknown person or key is named: %+v", r)
		}
		if r.Person == "" {
			left += r.Used
		}
		if r.Service == "" {
			removed += r.Used
		}
	}
	if left != 3 || removed != 8 || len(v.Denied) != 1 || v.Denied[0].Denied != 14 {
		t.Fatalf("unnamed totals %d %d, denied %+v", left, removed, v.Denied)
	}

	// A person reads their own totals and limit, and nothing of anyone else.
	type own struct {
		Today, Counts string
		Renews        time.Time
		Hidden        int
		Services      []struct {
			Name, Purpose              string
			Hosts                      []string
			Limit                      *int64
			Used, Refused, Week, Month int64
			Working                    bool
		}
	}
	var mine own
	get(siteAPIOwnUsePath, bob, &mine)
	if len(mine.Services) != 1 || mine.Hidden != 0 || mine.Counts != "available" || !mine.Renews.After(now) {
		t.Fatalf("own use: %+v", mine)
	}
	if s := mine.Services[0]; s.Name != "Demo" || *s.Limit != 5 || s.Used != 5 || s.Refused != 2 || s.Week != 10 || s.Month != 10 || !s.Working {
		t.Fatalf("bob's use: %+v", s)
	}
	get(siteAPIOwnUsePath, alice, &mine)
	if s := mine.Services[0]; *s.Limit != 50 || s.Used != 12 || s.Week != 19 || s.Month != 119 {
		t.Fatalf("alice's use: %+v", s)
	}
	if w := request(x.h, "GET", siteAPIOwnUsePath+"?person=42", bob); w.Code != 400 {
		t.Fatal("a request named whose use to read")
	}
	for _, path := range []string{siteAPIReportPath, siteAPIHealthPath} {
		if w := request(x.h, "GET", path, bob); w.Code != 403 {
			t.Fatalf("a non-administrator read %s", path)
		}
		if w := request(x.h, "GET", path); w.Code != 401 {
			t.Fatalf("%s without a session", path)
		}
	}
	if w := request(x.h, "GET", siteAPIOwnUsePath); w.Code != 401 {
		t.Fatal("own use without a session")
	}
	// A limit of 0 hides the service from the person and says only how many.
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "limit": 0}, 200)
	get(siteAPIOwnUsePath, bob, &mine)
	if len(mine.Services) != 0 || mine.Hidden != 1 {
		t.Fatalf("a removed service: %+v", mine)
	}
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "limit": 5}, 200)

	type health struct {
		Counts  string
		Failing []struct {
			ID, Name string
			Since    time.Time
			Failed   int64
		}
	}
	read := func() health {
		t.Helper()
		var h health
		get(siteAPIHealthPath, alice, &h)
		x.auth.siteHealth.tests.Wait()
		get(siteAPIHealthPath, alice, &h)
		x.auth.siteHealth.tests.Wait()
		return h
	}
	run := func(since time.Time, failed int) map[string]any {
		return map[string]any{"service": id, "since": since, "last": now, "failed": failed}
	}
	before := tests.Load()
	// Someone at their limit, one refused call, a short run: nobody is told
	// and nothing is asked of the service.
	if h := read(); len(h.Failing) != 0 {
		t.Fatalf("a limit rang the bell: %+v", h)
	}
	project(run(now.Add(-time.Hour), 1))
	if h := read(); len(h.Failing) != 0 {
		t.Fatalf("one refused call rang the bell: %+v", h)
	}
	project(run(now.Add(-10*time.Second), 40))
	if h := read(); len(h.Failing) != 0 || tests.Load() != before {
		t.Fatalf("a run of seconds rang the bell or was tested: %+v", h)
	}
	// A lasting run on a path the key may not use: the stored key's own
	// test passes, so the key works.
	since := now.Add(-20 * time.Minute)
	project(run(since, 14))
	if h := read(); len(h.Failing) != 0 || tests.Load() != before+1 {
		t.Fatalf("a passing test rang the bell, or ran %d times: %+v", tests.Load()-before, h)
	}
	// A person's read starts no test, even when one is due.
	x.auth.siteHealth.verdicts[id].checked = time.Time{}
	get(siteAPIOwnUsePath, bob, &mine)
	if tests.Load() != before+1 {
		t.Fatal("a person's read tested a key")
	}
	// A test that cannot tell (the service unreachable) settles nothing.
	x.auth.siteHealth.verdicts[id].checked = time.Time{}
	say(errSiteAPIProbe)
	if h := read(); len(h.Failing) != 0 {
		t.Fatalf("an unreachable service rang the bell: %+v", h)
	}
	// The test is refused as well: the key has stopped working.
	x.auth.siteHealth.verdicts[id].checked = time.Time{}
	say(errSiteAPIProbeRefused)
	h := read()
	if len(h.Failing) != 1 || h.Failing[0].ID != id || h.Failing[0].Name != "Demo" || h.Failing[0].Failed != 14 || !h.Failing[0].Since.Equal(since) {
		t.Fatalf("a refused key: %+v", h)
	}
	asked := tests.Load()
	if read(); tests.Load() != asked {
		t.Fatal("the test was repeated at once")
	}
	// A person the key is not for reads their use: the finding and the
	// pause before the next test stay.
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "limit": 0}, 200)
	get(siteAPIOwnUsePath, bob, &mine)
	if h := read(); len(h.Failing) != 1 || tests.Load() != asked {
		t.Fatalf("a person's read forgot the finding or retested: %+v", h)
	}
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "limit": 5}, 200)
	// A test of an edited draft, on a path the key may not use, says nothing
	// of the stored key; nor does a passing one clear it.
	edited := ironproxy.SiteAPIDraft{SiteAPI: demo}
	edited.TestPath = "/other"
	x.auth.siteAPIProbe = func(context.Context, *url.URL, string, string) error { return nil }
	send(alice, csrf, siteAPIKeysPath+"/test", map[string]any{"draft": edited}, 200)
	x.auth.siteAPIProbe = probe
	if h := read(); len(h.Failing) != 1 {
		t.Fatalf("a draft's test cleared the stored key: %+v", h)
	}
	// Another run that has only begun is not the confirmed one.
	project(run(now.Add(-5*time.Second), 1))
	if h := read(); len(h.Failing) != 0 || tests.Load() != asked {
		t.Fatalf("a new short run inherited the finding: %+v", h)
	}
	project(run(since, 14))
	if h := read(); len(h.Failing) != 1 {
		t.Fatalf("the lasting run was not confirmed again: %+v", h)
	}
	asked = tests.Load()
	get(siteAPIReportPath, alice, &v)
	if f := v.Services[0].Failing; f == nil || f.Failed != 14 {
		t.Fatalf("the report does not say the key stopped: %+v", v.Services[0])
	}
	get(siteAPIOwnUsePath, bob, &mine)
	if mine.Services[0].Working {
		t.Fatal("the person is not told the key does not work")
	}
	// The administrator's own passing test of the stored key clears it,
	stored := ironproxy.SiteAPIDraft{SiteAPI: demo}
	say(nil)
	send(alice, csrf, siteAPIKeysPath+"/test", map[string]any{"draft": stored}, 200)
	if h := read(); len(h.Failing) != 0 {
		t.Fatalf("a passing test left the bell: %+v", h)
	}
	// and so does a replaced key, whose revision no verdict is about,
	say(errSiteAPIProbeRefused)
	send(alice, csrf, siteAPIKeysPath+"/test", map[string]any{"draft": stored}, 422)
	if h := read(); len(h.Failing) != 1 {
		t.Fatalf("a refused test did not ring: %+v", h)
	}
	say(nil)
	replaced := stored
	replaced.Secret = secret
	demo = save(replaced)
	if h := read(); len(h.Failing) != 0 {
		t.Fatalf("a replaced key left the bell: %+v", h)
	}
	// and so does the service taking the key again.
	say(errSiteAPIProbeRefused)
	x.auth.siteHealth.verdicts[id].checked = time.Time{}
	if h := read(); len(h.Failing) != 1 {
		t.Fatalf("the replaced key's refusal did not ring: %+v", h)
	}
	project()
	if h := read(); len(h.Failing) != 0 {
		t.Fatalf("an ended run left the bell: %+v", h)
	}
	// Unreadable counts are said, not shown as a quiet week.
	must(os.WriteFile(filepath.Join(ironDir, "site-api-usage.json"), []byte(`{"rows":[{"day":"x"}]}`), 0600))
	get(siteAPIReportPath, alice, &v)
	get(siteAPIOwnUsePath, bob, &mine)
	if v.Counts != "unavailable" || len(v.Rows) != 0 || mine.Counts != "unavailable" || mine.Services[0].Used != 0 {
		t.Fatalf("unreadable counts: %+v %+v", v, mine)
	}
}
