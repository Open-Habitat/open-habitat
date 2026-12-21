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
	"path/filepath"
	"strings"
	"testing"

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
