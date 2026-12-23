//go:build linux

package ironproxy

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func demoSiteAPIDraft() SiteAPIDraft {
	return SiteAPIDraft{SiteAPI: SiteAPI{Name: "Demo", Purpose: "Generate examples", Header: "X-Api-Key", Hosts: []string{"images.example", "video.example"}, TestPath: "/check"}, Secret: "SYNTHETIC-DEMO-KEY-012345"}
}

func TestSiteAPIRejectsNonliteralRoutes(t *testing.T) {
	for _, v := range []string{"*.example.com", "example.com:443", "example.com.", "https://example.com", "user@example.com", "127.0.0.1", "[::1]", "api.example.com/path", ""} {
		d := demoSiteAPIDraft()
		d.Hosts = []string{v}
		if d.Validate() == nil {
			t.Errorf("accepted nonliteral host %q", v)
		}
	}
	for _, v := range []string{"Host", "Connection", "Content-Length", "Proxy-Authorization", "/x-.*/", "X-Api-Key:\n", ""} {
		d := demoSiteAPIDraft()
		d.Header = v
		if d.Validate() == nil {
			t.Errorf("accepted unsafe header %q", v)
		}
	}
	for _, v := range []string{"//other.example", "https://other.example/x", "/x?query", "/x#fragment", "/../x", "/%2fother"} {
		d := demoSiteAPIDraft()
		d.TestPath = v
		if d.Validate() == nil {
			t.Errorf("accepted unsafe test path %q", v)
		}
	}
}

// The placeholder is useless without the proxy, so the two arrive together or
// not at all.
func TestSiteAPIDiscoveryNamesTheProxy(t *testing.T) {
	run := t.TempDir()
	services := []SiteAPIForAgent{{Name: "Demo", Placeholder: "ohs_synthetic"}}
	if _, err := DiscoverSiteAPIs(run, services); err == nil {
		t.Fatal("described a call while iron publishes no proxy")
	}
	must(t, os.WriteFile(filepath.Join(run, "proxy"), []byte("127.0.0.1:4321\n"), 0600))
	if _, err := DiscoverSiteAPIs(run, services); err == nil {
		t.Fatal("described a call without the CA it needs")
	}
	must(t, os.WriteFile(filepath.Join(run, "ca.crt"), []byte("synthetic"), 0600))
	found, err := DiscoverSiteAPIs(run, services)
	must(t, err)
	b, err := json.Marshal(found)
	must(t, err)
	var reply map[string]any
	must(t, json.Unmarshal(b, &reply))
	if reply["schema_version"] != 1.0 || reply["proxy_url"] != "http://127.0.0.1:4321" || reply["ca_file"] != filepath.Join(run, "ca.crt") || len(reply["services"].([]any)) != 1 {
		t.Fatalf("discovery reply %s", b)
	}
	for _, bad := range []string{"", "127.0.0.1", "proxy.example.test:80", "192.0.2.1:80", "127.0.0.1:0"} {
		must(t, os.WriteFile(filepath.Join(run, "proxy"), []byte(bad), 0600))
		if _, err := DiscoverSiteAPIs(run, services); err == nil {
			t.Fatalf("accepted proxy address %q", bad)
		}
	}
	if found, err := DiscoverSiteAPIs(t.TempDir(), []SiteAPIForAgent{}); err != nil || found.ProxyURL != "" || found.Services == nil {
		t.Fatalf("no services: %+v %v", found, err)
	}
}

func TestRealIronSiteAPIExactHostAndPerson(t *testing.T) {
	n := newInternet(t)
	dir, store, run, logs := startIronLogs(t, n)
	ctx := context.Background()
	draft := demoSiteAPIDraft()
	saved, err := store.SaveSiteAPI(ctx, draft)
	must(t, err)
	alice, err := store.SiteAPIsFor(ctx, subjAlice)
	must(t, err)
	bob, err := store.SiteAPIsFor(ctx, subjBob)
	must(t, err)
	if len(alice) != 1 || len(bob) != 1 || alice[0].Placeholder == bob[0].Placeholder {
		t.Fatal("people do not have distinct placeholders")
	}
	dialed := map[string]bool{}
	check := func(host, header, token, want string) {
		t.Helper()
		request(t, run, "https://"+host+"/check", header, token)
		got, dials := n.take(), n.takeDialed()
		for _, d := range dials {
			if stripPort(d) != host {
				t.Fatalf("request for %s dialled %s", host, d)
			}
			dialed[host] = true
		}
		// Iron may keep the upstream connection for a later request.
		if len(got) != 1 || stripPort(got[0].host) != host || !dialed[host] {
			t.Fatalf("unexpected upstream or dial: %s (%v)", host, dials)
		}
		wire := got[0].apiKey
		if strings.EqualFold(header, "Authorization") {
			wire = got[0].authorization
		}
		if wire != want {
			t.Fatalf("wrong header at %s", host)
		}
		if host == "other.example" && got[0].server != "second" {
			t.Fatalf("wrong server for %s", host)
		}
	}
	for _, host := range draft.Hosts {
		check(host, draft.Header, alice[0].Placeholder, draft.Secret)
	}
	check(draft.Hosts[0], draft.Header, bob[0].Placeholder, draft.Secret)
	check("other.example", draft.Header, alice[0].Placeholder, alice[0].Placeholder)
	// On a site API host a placeholder that is not exactly its service's call
	// is refused before iron forwards anything.
	refused := func(host, header, token string) {
		t.Helper()
		status := hostRequest(t, run, "https://"+host+"/check", host, header, token)
		if got, dials := n.take(), n.takeDialed(); status != http.StatusForbidden || len(got) != 0 || len(dials) != 0 {
			t.Fatalf("unrecognized placeholder at %s: status %d, upstream %+v", host, status, got)
		}
	}
	refused(draft.Hosts[0], "Authorization", "Bearer "+alice[0].Placeholder)
	tunnel := ironTunnel(t, run)
	for _, v := range []struct{ connect, sni, host string }{{draft.Hosts[0], draft.Hosts[0], "other.example"}, {"other.example", draft.Hosts[0], draft.Hosts[0]}} {
		status, err := tunnel.h1(v.connect, v.sni, "/check", v.host, draft.Header, alice[0].Placeholder)
		must(t, err)
		if status != http.StatusBadRequest || len(n.take()) != 0 || len(n.takeDialed()) != 0 {
			t.Fatal("authority mismatch reached upstream")
		}
	}
	// An allowed name on another port is not the HTTPS origin that passed
	// the administrator's test. A consistent request there keeps its token.
	status, err := tunnel.h1(draft.Hosts[0]+":8443", draft.Hosts[0], "/check", draft.Hosts[0]+":8443", draft.Header, alice[0].Placeholder)
	must(t, err)
	got, dials := n.take(), n.takeDialed()
	if status != 200 || len(got) != 1 || got[0].apiKey != alice[0].Placeholder || len(dials) != 1 || dials[0] != draft.Hosts[0]+":8443" {
		t.Fatal("an untested HTTPS port did not preserve the placeholder")
	}
	// Editing the host and header cannot change the credential a stale route
	// would read: the old revision has no slot in the new catalog.
	draft.ID, draft.Revision = saved.ID, saved.Revision
	draft.Hosts, draft.Header, draft.Prefix, draft.Secret = []string{"other.example"}, "Authorization", "Bearer", "SYNTHETIC-ROTATED-KEY"
	saved, err = store.SaveSiteAPI(ctx, draft)
	must(t, err)
	check("images.example", "X-Api-Key", alice[0].Placeholder, alice[0].Placeholder)
	check("other.example", "Authorization", "Bearer "+alice[0].Placeholder, "Bearer "+draft.Secret)
	must(t, store.Suspend(ctx, subjAlice))
	if _, err := store.SiteAPIsFor(ctx, subjAlice); err == nil {
		t.Fatal("suspension exposed discovery")
	}
	refused("other.example", "Authorization", "Bearer "+alice[0].Placeholder)
	check("other.example", "Authorization", "Bearer "+bob[0].Placeholder, "Bearer "+draft.Secret)
	must(t, store.DeleteSiteAPI(ctx, saved.ID, saved.Revision))
	check("other.example", "Authorization", "Bearer "+bob[0].Placeholder, "Bearer "+bob[0].Placeholder)
	config, err := os.ReadFile(dir.config())
	must(t, err)
	for _, secret := range []string{demoSiteAPIDraft().Secret, draft.Secret} {
		if strings.Contains(string(config), secret) || strings.Contains(logs(), secret) {
			t.Fatal("credential in rendered config or logs")
		}
	}
}
