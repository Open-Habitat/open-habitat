//go:build linux

package ironproxy

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func pbMessage(fields ...[]byte) []byte {
	var out []byte
	for _, f := range fields {
		out = append(out, f...)
	}
	return out
}

func pbHeader(name string, values ...string) []byte {
	var list []byte
	for _, v := range values {
		list = pbBytes(list, 1, v)
	}
	return pbBytes(nil, 3, string(pbBytes(pbBytes(nil, 1, name), 2, string(list))))
}

func pbRequest(sni, method, url, host string, headers ...[]byte) []byte {
	request := pbMessage(pbBytes(nil, 1, method), pbBytes(nil, 2, url), pbBytes(nil, 5, host), pbBytes(nil, 6, "127.0.0.1:1"), pbMessage(headers...))
	context := pbBytes(pbBytes(nil, 1, sni), 3, string(pbBytes(nil, 1, host+":443")))
	return pbBytes(pbBytes(nil, 1, string(context)), 2, string(request))
}

func TestDecisionWireReadsIronsRequestAndRefusesAmbiguity(t *testing.T) {
	q, err := parseDecisionRequest(pbRequest("api.example.test", "POST", "/v1/x?y=1", "api.example.test", pbHeader("X-Api-Key", "one", "two"), pbHeader("Accept", "*/*")))
	must(t, err)
	if q.sni != "api.example.test" || q.method != "POST" || q.url != "/v1/x?y=1" || q.host != "api.example.test" || q.tunnel != "api.example.test:443" ||
		len(q.headers) != 2 || q.headers[0].name != "X-Api-Key" || strings.Join(q.headers[0].values, ",") != "one,two" {
		t.Fatalf("read %+v", q)
	}
	valid := pbRequest("h.test", "GET", "/", "h.test")
	for name, b := range map[string][]byte{
		"empty":             nil,
		"truncated":         valid[:len(valid)-2],
		"length past end":   append([]byte{0x12}, binary.AppendUvarint(nil, 1<<20)...),
		"field number zero": {0x02, 0x00},
		"group wire type":   {0x0b},
		"two requests":      append(append([]byte{}, valid...), pbBytes(nil, 2, string(pbBytes(nil, 1, "GET")))...),
		"two methods":       pbBytes(nil, 2, string(pbMessage(pbBytes(nil, 1, "GET"), pbBytes(nil, 1, "POST")))),
		"two hosts":         pbBytes(nil, 2, string(pbMessage(pbBytes(nil, 5, "a.test"), pbBytes(nil, 5, "b.test")))),
		"header no name":    pbBytes(nil, 2, string(pbBytes(nil, 3, string(pbBytes(nil, 2, string(pbBytes(nil, 1, "v"))))))),
	} {
		if _, err := parseDecisionRequest(b); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	// A reject answer carries the status, headers and body iron sends on.
	out := refusal(429, refusalLimit, "x", retryAfter(60)).marshal()
	if out[0] != 0x08 || out[1] != 0x02 || !strings.Contains(string(out), "Retry-After") || !strings.Contains(string(out), refusalLimit) {
		t.Fatalf("reject answer % x", out)
	}
	if got := (decisionReply{}).marshal(); string(got) != "\x08\x01" {
		t.Fatalf("continue answer % x", got)
	}
}

func testLedger(t *testing.T, now func() time.Time) (Dir, *usageLedger) {
	t.Helper()
	dir := Dir(t.TempDir())
	l, err := openUsageLedger(dir, now)
	must(t, err)
	t.Cleanup(l.close)
	return dir, l
}

func TestUsageLedgerCountsByCalendarDayAndKeepsThirtyDays(t *testing.T) {
	zone, err := time.LoadLocation("Europe/Helsinki")
	must(t, err)
	// The night the clocks go back: this day is 25 hours long.
	var clock atomic.Pointer[time.Time]
	set := func(v time.Time) time.Time { clock.Store(&v); return v }
	now := set(time.Date(2026, 10, 24, 23, 59, 0, 0, zone))
	dir, l := testLedger(t, func() time.Time { return *clock.Load() })
	admit := func(want bool) {
		t.Helper()
		got, err := l.admit(subjAlice, "aaaaaaaaaaaaaaaaaaaaaaaa", 2)
		if err != nil || got != want {
			t.Fatalf("admitted %v (%v), want %v", got, err, want)
		}
	}
	admit(true)
	admit(true)
	admit(false)
	now = set(now.Add(2 * time.Minute)) // 25 October
	admit(true)
	admit(true)
	now = set(time.Date(2026, 10, 25, 23, 30, 0, 0, zone))
	admit(false)
	if next := nextMidnight(now); next.Sub(time.Date(2026, 10, 25, 0, 0, 0, 0, zone)) != 25*time.Hour {
		t.Fatalf("the long day ends at %s", next)
	}
	// No limit still counts.
	if ok, err := l.admit(subjBob, "aaaaaaaaaaaaaaaaaaaaaaaa", -1); err != nil || !ok {
		t.Fatal("a call without a limit was refused")
	}
	// Thirty complete days and today stay; the day before them goes.
	set(time.Date(2026, 11, 23, 12, 0, 0, 0, zone))
	admit(true)
	set(time.Date(2026, 11, 24, 12, 0, 0, 0, zone))
	admit(true)
	l.close() // publishes what is not yet in the projection
	b, err := os.ReadFile(dir.UsagePath())
	must(t, err)
	var usage SiteAPIUsage
	must(t, json.Unmarshal(b, &usage))
	days := map[string]int64{}
	for _, r := range usage.Rows {
		days[r.Day] += r.Admitted
	}
	if len(days) != 3 || days["2026-10-25"] != 3 || days["2026-11-23"] != 1 || days["2026-11-24"] != 1 || usage.Today != "2026-11-24" || !usage.Renews.Equal(time.Date(2026, 11, 25, 0, 0, 0, 0, zone)) {
		t.Fatalf("kept %v, today %s, renews %s", days, usage.Today, usage.Renews)
	}
	if st, err := os.Stat(dir.usageDB()); err != nil || st.Mode().Perm() != 0600 {
		t.Fatalf("the counts are not private: %v %v", st.Mode(), err)
	}
}

// Counts that cannot be written admit nobody, and a second process cannot
// open them beside the first.
func TestUsageLedgerFailsClosed(t *testing.T) {
	dir, l := testLedger(t, time.Now)
	if _, err := openUsageLedger(dir, time.Now); err == nil {
		t.Fatal("a second writer opened the counts")
	}
	if ok, err := l.admit(subjAlice, "aaaaaaaaaaaaaaaaaaaaaaaa", 5); err != nil || !ok {
		t.Fatal(err)
	}
	l.db.Close()
	if ok, err := l.admit(subjAlice, "aaaaaaaaaaaaaaaaaaaaaaaa", 5); err == nil || ok {
		t.Fatal("admitted without a durable count")
	}
	// A decider whose counts never opened refuses site calls and nothing else.
	blocked := Dir(t.TempDir())
	must(t, os.Mkdir(blocked.usageDB(), 0700))
	s := NewDecider(blocked, time.Now)
	defer s.Close()
	site := decisionRequest{sni: "api.example.test", method: "GET", host: "api.example.test", headers: []decisionHeader{{"X-Api-Key", []string{siteAPIPlaceholder("ohp_x", "aaaaaaaaaaaaaaaaaaaaaaaa")}}}}
	other := decisionRequest{sni: "api.example.test", method: "GET", host: "api.example.test", headers: []decisionHeader{{"Authorization", []string{"Bearer ohp_token"}}}}
	if s.Counting() || s.decide(site).status != 503 || s.decide(other).status != 0 {
		t.Fatal("unopened counts did not refuse exactly the site key calls")
	}
}

func TestRenderAsksTheDecisionServiceOnlyForSiteAPIHosts(t *testing.T) {
	dir, store := stateDir(t, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	addrs := listenAddrs{Tunnel: "127.0.0.1:1", Management: "127.0.0.1:2"}
	plain, err := dir.render(addrs)
	must(t, err)
	addrs.Decision = "127.0.0.1:3"
	with, err := dir.render(addrs)
	must(t, err)
	if string(plain) != string(with) || strings.Contains(string(with), "grpc") {
		t.Fatal("without a site API the configuration changed")
	}
	_, err = store.SaveSiteAPI(context.Background(), demoSiteAPIDraft())
	must(t, err)
	with, err = dir.render(addrs)
	must(t, err)
	text := string(with)
	ask, swap := strings.Index(text, "- name: grpc"), strings.Index(text, "- name: secrets")
	if ask < 0 || ask > swap || strings.Count(text, "- name: grpc") != 1 ||
		!strings.Contains(text[ask:swap], `target: "127.0.0.1:3"`) || !strings.Contains(text[ask:swap], "tls: {enabled: true") ||
		!strings.Contains(text[ask:swap], "send_request_body: false") || !strings.Contains(text[ask:swap], "send_response_body: false") ||
		!strings.Contains(text[ask:swap], "- host: \"images.example\"\n          ports: [443]\n        - host: \"video.example\"\n          ports: [443]\n") ||
		strings.Contains(text[ask:swap], SearchHost) || strings.Contains(text[ask:swap], "paths") || strings.Contains(text[ask:swap], "methods") {
		t.Fatalf("decision transform:\n%s", text)
	}
}

// A site rule pauses calls with a site key before anything is counted, and
// leaves calls without one alone.
func TestDecisionUnderASiteRule(t *testing.T) {
	s := NewDecider(Dir(t.TempDir()), time.Now)
	defer s.Close()
	paused := true
	s.paused = func() bool { return paused }
	plain := decisionRequest{}
	if got := s.decide(plain); got.status != 0 {
		t.Fatalf("a call without a site key: %+v", got)
	}
	keyed := decisionRequest{headers: []decisionHeader{{"X-Api-Key", []string{siteAPIPlaceholder("token", "service")}}}}
	if got := s.decide(keyed); got.status != 403 || !strings.Contains(got.body, refusalPaused) {
		t.Fatalf("under the rule: %+v", got)
	}
	paused = false
	if got := s.decide(keyed); strings.Contains(got.body, refusalPaused) {
		t.Fatalf("after the rule: %+v", got)
	}
}
