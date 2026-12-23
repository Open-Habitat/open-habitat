//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

func TestSiteAPIKeySaveRequiresCurrentTest(t *testing.T) {
	x := newAccessHarness(t)
	var logs bytes.Buffer
	x.captureKeyLogs(t, &logs)
	iron := newFakeIron(t, filepath.Join(x.dir, "iron"))
	alice := x.login("42", "alice")
	bob := x.login("43", "bob")
	csrf := x.csrf(alice)
	const secret = "SYNTHETIC-DEMO-KEY-012345"
	d := ironproxy.SiteAPIDraft{SiteAPI: ironproxy.SiteAPI{Name: "Demo", Purpose: "Generate examples", Header: "Authorization", Prefix: "Bearer", Hosts: []string{"api.example.test", "extra.example.test"}, TestPath: "/check"}, Secret: secret}
	tests := 0
	var failProbe bool
	x.auth.siteAPIProbe = func(_ context.Context, target *url.URL, header, value string) error {
		tests++
		if target.String() != "https://api.example.test/check" || header != "Authorization" || value != "Bearer "+secret {
			t.Fatalf("unexpected probe: %s %s", target, header)
		}
		if failProbe {
			return errSiteAPIProbe
		}
		return nil
	}
	post := func(c *http.Cookie, proof, verb string, body any, status int) *httptest.ResponseRecorder {
		t.Helper()
		b, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		r := httptest.NewRequest(http.MethodPost, "https://host.test"+siteAPIKeysPath+"/"+verb, bytes.NewReader(b))
		r.AddCookie(c)
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", proof)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		x.h.ServeHTTP(w, r)
		if w.Code != status || strings.Contains(w.Body.String(), secret) {
			t.Fatalf("%s: status = %d, want %d, or credential read-back", verb, w.Code, status)
		}
		return w
	}
	body := func(d ironproxy.SiteAPIDraft, r string) map[string]any {
		b := map[string]any{"draft": d}
		if r != "" {
			b["receipt"] = r
		}
		return b
	}
	post(bob, x.csrf(bob), "test", body(d, ""), 403)
	post(alice, "wrong", "test", body(d, ""), 403)
	post(alice, csrf, "save", body(d, ""), 409)
	if tests != 0 || iron.last() != "" {
		t.Fatal("unauthorized or untested request reached the provider or installed a route")
	}
	failProbe = true
	post(alice, csrf, "test", body(d, ""), 422)
	failProbe = false
	getReceipt := func(d ironproxy.SiteAPIDraft) string {
		var v struct{ Receipt string }
		w := post(alice, csrf, "test", body(d, ""), 200)
		if json.Unmarshal(w.Body.Bytes(), &v) != nil || v.Receipt == "" {
			t.Fatal("missing test receipt")
		}
		return v.Receipt
	}
	receipt := getReceipt(d)
	if iron.last() != "" {
		t.Fatal("test installed a route")
	}
	changed := d
	changed.Hosts = []string{"api.example.test", "other.example.test"}
	post(alice, csrf, "save", body(changed, receipt), 409)
	changed = d
	changed.Header = "X-Api-Key"
	post(alice, csrf, "save", body(changed, receipt), 409)
	changed = d
	changed.Secret = "ANOTHER-SYNTHETIC-SECRET"
	post(alice, csrf, "save", body(changed, receipt), 409)
	w := post(alice, csrf, "save", body(d, receipt), 200)
	var saved struct{ Service ironproxy.SiteAPI }
	if json.Unmarshal(w.Body.Bytes(), &saved) != nil || saved.Service.ID == "" {
		t.Fatal("missing saved metadata")
	}
	d.SiteAPI, d.Secret = saved.Service, ""
	dials := tests
	for _, reroute := range []ironproxy.SiteAPI{
		{Hosts: []string{"other.example.test", "api.example.test"}, Header: d.Header, Prefix: d.Prefix},
		{Hosts: d.Hosts, Header: "X-Api-Key"},
		{Hosts: d.Hosts, Header: d.Header, Prefix: "Token"},
	} {
		changed := d
		changed.Hosts, changed.Header, changed.Prefix = reroute.Hosts, reroute.Header, reroute.Prefix
		post(alice, csrf, "test", body(changed, ""), 400)
	}
	if tests != dials {
		t.Fatal("a test sent the stored secret outside its saved route")
	}
	receipt = getReceipt(d) // The saved route can be retested without read-back.
	post(alice, csrf, "save", body(d, receipt), 200)
	post(alice, csrf, "save", body(d, receipt), 409) // stale revision cannot win
	read := request(x.h, "GET", siteAPIKeysPath, alice)
	if read.Code != 200 || strings.Contains(read.Body.String(), secret) || strings.Contains(logs.String(), secret) || strings.Contains(iron.last(), secret) {
		t.Fatal("key in read-back, rendered rules or logs")
	}
	if read := request(x.h, "GET", siteAPIKeysPath, bob); read.Code != 403 {
		t.Fatal("non-administrator received key metadata")
	}
}

// Every refusal names what to correct and nothing the service answered.
func TestSiteAPIKeyRefusalsNameTheirReason(t *testing.T) {
	x := newAccessHarness(t)
	newFakeIron(t, filepath.Join(x.dir, "iron"))
	alice := x.login("42", "alice")
	csrf := x.csrf(alice)
	const secret = "SYNTHETIC-DEMO-KEY-012345"
	good := ironproxy.SiteAPIDraft{SiteAPI: ironproxy.SiteAPI{Name: "Demo", Purpose: "Generate examples", Header: "Authorization", Prefix: "Bearer", Hosts: []string{"api.example.test"}, TestPath: "/check"}, Secret: secret}
	answer := 0
	x.auth.siteAPIProbe = func(context.Context, *url.URL, string, string) error { return siteAPIAnswer(answer) }
	code := func(edit func(*ironproxy.SiteAPIDraft)) string {
		t.Helper()
		d := good
		edit(&d)
		b, _ := json.Marshal(map[string]any{"draft": d})
		r := httptest.NewRequest(http.MethodPost, "https://host.test"+siteAPIKeysPath+"/test", bytes.NewReader(b))
		r.AddCookie(alice)
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		x.h.ServeHTTP(w, r)
		var v struct{ Error struct{ Code string } }
		if err := json.Unmarshal(w.Body.Bytes(), &v); err != nil || strings.Contains(w.Body.String(), secret) {
			t.Fatalf("reply %s: %v", w.Body, err)
		}
		return v.Error.Code
	}
	for want, edit := range map[string]func(*ironproxy.SiteAPIDraft){
		"site_api_name_invalid":    func(d *ironproxy.SiteAPIDraft) { d.Name = strings.Repeat("n", 121) },
		"site_api_purpose_invalid": func(d *ironproxy.SiteAPIDraft) { d.Purpose = strings.Repeat("p", 801) },
		"site_api_header_invalid":  func(d *ironproxy.SiteAPIDraft) { d.Header = "Host" },
		"site_api_prefix_invalid":  func(d *ironproxy.SiteAPIDraft) { d.Prefix = "two words" },
		"site_api_prefix_basic":    func(d *ironproxy.SiteAPIDraft) { d.Prefix = "Basic" },
		"site_api_hosts_invalid":   func(d *ironproxy.SiteAPIDraft) { d.Hosts = []string{"https://api.example.test"} },
		"site_api_host_in_use":     func(d *ironproxy.SiteAPIDraft) { d.Hosts = []string{"slack.com"} },
		"site_api_path_invalid":    func(d *ironproxy.SiteAPIDraft) { d.TestPath = "/check?key=1" },
		"site_api_secret_invalid":  func(d *ironproxy.SiteAPIDraft) { d.Secret = "two words" },
		"site_api_secret_in_text":  func(d *ironproxy.SiteAPIDraft) { d.Purpose = "Key " + secret },
	} {
		if got := code(edit); got != want {
			t.Errorf("draft refusal = %s, want %s", got, want)
		}
	}
	for status, want := range map[int]string{
		401: "site_api_test_key_refused", 403: "site_api_test_key_refused", 404: "site_api_test_path_missing",
		302: "site_api_test_failed", 500: "site_api_test_failed",
	} {
		answer = status
		if got := code(func(*ironproxy.SiteAPIDraft) {}); got != want {
			t.Errorf("service answer %d = %s, want %s", status, got, want)
		}
	}
	x.auth.siteAPIProbe = func(context.Context, *url.URL, string, string) error { return errSiteAPIUnreachable }
	if got := code(func(*ironproxy.SiteAPIDraft) {}); got != "site_api_test_unreachable" {
		t.Errorf("no answer = %s", got)
	}
}

func TestSiteAPIProbeAllowsOnlyPublicAddresses(t *testing.T) {
	for _, v := range []string{"127.0.0.1", "10.0.0.1", "100.64.0.1", "169.254.169.254", "192.0.2.1", "::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1", "fc00::1", "fe80::1", "2002:7f00:1::"} {
		if publicProbeIP(netip.MustParseAddr(v)) {
			t.Errorf("allowed nonpublic address %s", v)
		}
	}
	for _, v := range []string{"1.1.1.1", "2606:4700:4700::1111"} {
		if !publicProbeIP(netip.MustParseAddr(v)) {
			t.Errorf("refused public address %s", v)
		}
	}
}

func TestSiteAPILimitsTableAndChanges(t *testing.T) {
	x := newAccessHarness(t)
	ironDir := filepath.Join(x.dir, "iron")
	newFakeIron(t, ironDir)
	alice := x.login("42", "alice")
	bob := x.login("43", "bob")
	csrf := x.csrf(alice)
	x.auth.siteAPIProbe = func(context.Context, *url.URL, string, string) error { return nil }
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
			t.Fatalf("%s %v: status %d, want %d: %s", path, body, w.Code, status, w.Body)
		}
		return w
	}
	d := ironproxy.SiteAPIDraft{SiteAPI: ironproxy.SiteAPI{Name: "Demo", Purpose: "Generate examples", Header: "X-Api-Key", Hosts: []string{"api.example.test"}, TestPath: "/check"}, Secret: "SYNTHETIC-DEMO-KEY-012345"}
	var tested struct{ Receipt string }
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(json.Unmarshal(send(alice, csrf, siteAPIKeysPath+"/test", map[string]any{"draft": d}, 200).Body.Bytes(), &tested))
	var saved struct{ Service ironproxy.SiteAPI }
	must(json.Unmarshal(send(alice, csrf, siteAPIKeysPath+"/save", map[string]any{"draft": d, "receipt": tested.Receipt}, 200).Body.Bytes(), &saved))
	id := saved.Service.ID
	set := siteAPILimitsPath + "/set"

	// Only an administrator's confirmed write changes a limit.
	send(bob, x.csrf(bob), set, map[string]any{"service": id, "limit": 5}, 403)
	send(alice, "wrong", set, map[string]any{"service": id, "limit": 5}, 403)
	for _, bad := range []map[string]any{
		{"service": id},                              // neither a limit nor a reset
		{"service": id, "reset": true},               // a default has nothing to reset to
		{"service": id, "limit": 5, "reset": true},   // both
		{"service": id, "limit": -1},                 // the internal marker is not on the wire
		{"service": id, "limit": 1000001},            // beyond the largest limit
		{"service": id, "limit": "5"},                // not a number
		{"service": id, "limit": 5, "person": "x y"}, // not a person
		{"service": "not-an-id", "limit": 5},         // not a key
		{"service": id, "limit": 5, "extra": true},   // unknown field
	} {
		send(alice, csrf, set, bad, 400)
	}
	send(alice, csrf, set, map[string]any{"service": "0123456789abcdef01234567", "limit": 5}, 409)

	send(alice, csrf, set, map[string]any{"service": id, "limit": 50}, 200)
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "limit": 0}, 200)
	// The projection is another account's file: only its counts are taken.
	today := x.auth.now().In(time.Local).Format("2006-01-02")
	usage, _ := json.Marshal(map[string]any{"today": today, "rows": []map[string]any{
		{"day": today, "person": "42", "service": id, "admitted": 12, "refused": 3},
		{"day": "2020-01-01", "person": "42", "service": id, "admitted": 999, "refused": 999},
	}})
	must(os.WriteFile(filepath.Join(ironDir, "site-api-usage.json"), usage, 0600))
	type table struct {
		Today, Counts string
		Services      []struct {
			ID, Name string
			Limit    *int64
		}
		People []struct {
			ID, Name string
			Cells    []struct {
				Service       string
				Used, Refused int64
				Limit         *int64
				Own           bool
			}
		}
	}
	read := func() table {
		t.Helper()
		w := request(x.h, "GET", siteAPILimitsPath, alice)
		var v table
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &v) != nil || strings.Contains(w.Body.String(), "SYNTHETIC") || strings.Contains(w.Body.String(), "ohs_") {
			t.Fatalf("table: %d %s", w.Code, w.Body)
		}
		return v
	}
	v := read()
	if v.Today != today || v.Counts != "available" || len(v.Services) != 1 || v.Services[0].Limit == nil || *v.Services[0].Limit != 50 || len(v.People) != 2 {
		t.Fatalf("table: %+v", v)
	}
	a, b := v.People[0].Cells[0], v.People[1].Cells[0]
	if v.People[0].ID != "42" || a.Used != 12 || a.Refused != 3 || a.Limit == nil || *a.Limit != 50 || a.Own ||
		v.People[1].ID != "43" || b.Used != 0 || b.Limit == nil || *b.Limit != 0 || !b.Own {
		t.Fatalf("cells: %+v %+v", a, b)
	}
	// A person's own "no limit", and back to the default.
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "limit": nil}, 200)
	if c := read().People[1].Cells[0]; c.Limit != nil || !c.Own {
		t.Fatalf("own no limit: %+v", c)
	}
	send(alice, csrf, set, map[string]any{"service": id, "person": "43", "reset": true}, 200)
	if c := read().People[1].Cells[0]; c.Limit == nil || *c.Limit != 50 || c.Own {
		t.Fatalf("reset to default: %+v", c)
	}
	send(alice, csrf, set, map[string]any{"service": id, "limit": nil}, 200)
	if v := read(); v.Services[0].Limit != nil || v.People[0].Cells[0].Limit != nil {
		t.Fatalf("no default limit: %+v", v)
	}
	// Unreadable counts are said, not shown as zero use.
	must(os.WriteFile(filepath.Join(ironDir, "site-api-usage.json"), []byte(`{"rows":[{"day":"x"}]}`), 0600))
	if v := read(); v.Counts != "unavailable" || v.People[0].Cells[0].Used != 0 {
		t.Fatalf("unreadable counts: %+v", v)
	}
	if w := request(x.h, "GET", siteAPILimitsPath, bob); w.Code != 403 {
		t.Fatal("a non-administrator read the table")
	}
}
