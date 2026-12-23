//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"
)

func namedShareDesk(t *testing.T) *viewDesk {
	t.Helper()
	d := newLinkDesk(t)
	d.a.cfg.ViewInternalSharing = "named"
	d.a.broker = &peopleBroker{fakeBroker: newFakeBroker(), rows: []AccessRow{
		{ID: "42", State: "joined", LoginHint: "writer"},
		{ID: "43", State: "joined", LoginHint: "reader"},
		{ID: "44", State: "joined", LoginHint: "other"},
		{ID: "45", State: "withdrawn", LoginHint: "removed"},
	}}
	d.files[accountPreferencesPath] = `{"schema_version":1,"experimental":{"internal-sharing":true}}`
	owner := d.a.sessions["browser"]
	owner.profile.Name = "Example Owner"
	d.a.sessions["browser"] = owner
	for _, id := range []string{"43", "44"} {
		s := owner
		s.id, s.csrf, s.identity.Subject = "s"+id, "csrf"+id, id
		d.a.sessions["browser"+id] = s
	}
	return d
}

func shareBrowser(id string) func(*http.Request) {
	return func(r *http.Request) {
		r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser" + id})
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", "csrf"+id)
	}
}

func updateNamedShare(d *viewDesk, id, revision string, recipients []string, actor func(*http.Request), want int) ownedViewShare {
	d.t.Helper()
	b, _ := json.Marshal(map[string]any{"id": id, "revision": revision, "recipients": recipients})
	res := d.do("POST", "host.test", viewSharesPath, string(b), actor)
	var reply struct{ Share ownedViewShare }
	if res.StatusCode != want || want == 200 && json.NewDecoder(res.Body).Decode(&reply) != nil {
		body, _ := io.ReadAll(res.Body)
		d.t.Fatalf("replace named grants: %d != %d (%s)", res.StatusCode, want, body)
	}
	d.drain()
	return reply.Share
}

func mintReceived(d *viewDesk, id string, actor func(*http.Request), want int) *url.URL {
	d.t.Helper()
	res := d.do("POST", "host.test", viewShareOpenPath, `{"id":"`+id+`"}`, actor)
	if res.StatusCode != want {
		d.t.Fatalf("share handoff: %d != %d", res.StatusCode, want)
	}
	if want != 200 {
		return nil
	}
	var reply struct{ URL string }
	if json.NewDecoder(res.Body).Decode(&reply) != nil || reply.URL == "" {
		d.t.Fatal("missing share handoff")
	}
	u, err := url.Parse(reply.URL)
	if err != nil {
		d.t.Fatal(err)
	}
	return u
}

func redeemReceived(d *viewDesk, u *url.URL) *http.Cookie {
	d.t.Helper()
	res := d.do("GET", u.Host, u.RequestURI(), "", nil)
	for _, c := range res.Cookies() {
		if res.StatusCode == 303 && c.Name == viewCookie {
			return c
		}
	}
	d.t.Fatalf("no view cookie: %d", res.StatusCode)
	return nil
}

func TestNamedViewShare(t *testing.T) {
	d := namedShareDesk(t)
	addr := d.ensure(viewTestA)
	reader, other := shareBrowser("43"), shareBrowser("44")
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, reader, 404)
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appCookie, 403)
	updateNamedShare(d, addr.AddressID, "", []string{"github:45"}, appWrite, 409)
	ownerShare := updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appWrite, 200)
	if r := d.open(addr.ContentURL, "site/app.js"); r.StatusCode != 404 {
		t.Fatalf("named share opened on public path: %d", r.StatusCode)
	}
	for _, check := range []struct {
		actor func(*http.Request)
		count int
	}{{reader, 1}, {other, 0}, {appCookie, 0}} {
		r := d.do("GET", "host.test", viewSharesPath, "", check.actor)
		var reply struct{ Received []receivedViewShare }
		if r.StatusCode != 200 || json.NewDecoder(r.Body).Decode(&reply) != nil || len(reply.Received) != check.count {
			t.Fatalf("received share list: %d %+v", r.StatusCode, reply)
		}
	}
	mintReceived(d, addr.AddressID, other, 404)
	mintReceived(d, addr.AddressID, nil, 401)
	mintReceived(d, addr.AddressID, appWrite, 404)
	u := mintReceived(d, addr.AddressID, reader, 200)
	c := redeemReceived(d, u)
	if r := d.do("GET", u.Host, "/site/app.js", "", nil); r.StatusCode != 401 {
		t.Fatalf("view hostname alone lets a reader in: %d", r.StatusCode)
	}
	if r := d.do("GET", d.host(viewTestA), "/site/app.js", "", withCookie(c)); r.StatusCode != 401 {
		t.Fatalf("recipient cookie worked on owner host: %d", r.StatusCode)
	}
	r := d.do("GET", u.Host, "/site/app.js", "", withCookie(c))
	assertViewCSP(t, r, "received view")
	if body, _ := io.ReadAll(r.Body); r.StatusCode != 200 || string(body) != "1" || r.Header.Get("Set-Cookie") != "" {
		t.Fatalf("received view file: %d %q", r.StatusCode, body)
	}
	d.drain()
	if r := d.do("GET", u.Host, "/secret/index.html", "", withCookie(c)); r.StatusCode != 404 || d.drain() != 0 {
		t.Fatalf("non-shared file: %d", r.StatusCode)
	}
	d.mu.Lock()
	d.files["/view-export/"+viewTestA+"/site/app.js"] = "2"
	d.mu.Unlock()
	public := d.publish(addr.AddressID, 1)
	if r := d.open(public.ContentURL, "site/app.js"); r.StatusCode != 200 {
		t.Fatalf("independent publication: %d", r.StatusCode)
	}
	if r := d.do("GET", u.Host, "/site/app.js", "", withCookie(c)); r.StatusCode != 409 {
		t.Fatalf("share changed with public publication: %d", r.StatusCode)
	}
	pending := mintReceived(d, addr.AddressID, reader, 200)
	updateNamedShare(d, addr.AddressID, ownerShare.Revision, []string{}, appWrite, 200)
	mintReceived(d, addr.AddressID, reader, 404)
	if r := d.do("GET", pending.Host, pending.RequestURI(), "", nil); r.StatusCode != 401 {
		t.Fatalf("unredeemed handoff survived withdrawal: %d", r.StatusCode)
	}
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appWrite, 200)
	if r := d.do("GET", u.Host, "/site/app.js", "", withCookie(c)); r.StatusCode != 401 {
		t.Fatalf("old cookie worked after a new grant: %d", r.StatusCode)
	}
	updateNamedShare(d, addr.AddressID, ownerShare.Revision, []string{"github:44"}, appWrite, 409)
}

func TestNamedShareRevoke(t *testing.T) {
	d := namedShareDesk(t)
	addr := d.ensure(viewTestA)
	reader := shareBrowser("43")
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appWrite, 200)
	u := mintReceived(d, addr.AddressID, reader, 200)
	c := redeemReceived(d, u)
	d.a.mu.Lock()
	s := d.a.sessions["browser43"]
	_, err := d.a.revokeSessionsLocked(context.Background(), "43")
	v := d.a.viewAddresses[addr.AddressID]
	d.a.sessions["browser43"] = s // A fresh admitted session does not get the old grant back.
	d.a.mu.Unlock()
	if err != nil || v.InternalFrozen != "" || len(v.Recipients) != 1 || v.Recipients[0].Grant != "" {
		t.Fatalf("recipient removal did not clear the grant: %v", err)
	}
	mintReceived(d, addr.AddressID, reader, 404)
	if r := d.do("GET", u.Host, "/site/app.js", "", withCookie(c)); r.StatusCode != 401 {
		t.Fatalf("removed recipient's frame: %d", r.StatusCode)
	}
	updateNamedShare(d, addr.AddressID, viewShareRevision(v.Recipients), []string{}, appWrite, 200)
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appWrite, 200)
	d.a.mu.Lock()
	_, err = d.a.revokeSessionsLocked(context.Background(), "42")
	d.a.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	mintReceived(d, addr.AddressID, reader, 404)
}

func TestNamedShareOnlyYou(t *testing.T) {
	d := namedShareDesk(t)
	addr := d.publish(d.ensure(viewTestA).AddressID, 1)
	share := updateNamedShare(d, addr.AddressID, "", []string{"github:43", "github:44"}, appWrite, 200)
	reader, other := shareBrowser("43"), shareBrowser("44")
	u := mintReceived(d, addr.AddressID, reader, 200)
	c := redeemReceived(d, u)
	updateNamedShare(d, addr.AddressID, share.Revision, []string{"github:44"}, appWrite, 200)
	mintReceived(d, addr.AddressID, reader, 404)
	mintReceived(d, addr.AddressID, other, 200)
	res := d.do("POST", "host.test", viewSharesPath, `{"id":"`+addr.AddressID+`","revision":"","recipients":[],"private":true}`, appWrite)
	if res.StatusCode != 200 {
		t.Fatalf("Only you did not clear the share: %d", res.StatusCode)
	}
	mintReceived(d, addr.AddressID, other, 404)
	if res := d.open(addr.ContentURL, "site/app.js"); res.StatusCode != 404 {
		t.Fatalf("Only you did not end publication: %d", res.StatusCode)
	}
	if res := d.do("GET", u.Host, "/site/app.js", "", withCookie(c)); res.StatusCode != 401 {
		t.Fatalf("an old session survived Only you: %d", res.StatusCode)
	}
	d.a.mu.Lock()
	row := d.a.viewAddresses[addr.AddressID]
	d.a.mu.Unlock()
	// The HTTP fixture points to a temporary daemon socket. The production
	// store decoder requires a canonical broker binding.
	row.Owner.UID = 1001
	row.Owner.Socket = "/run/open-habitat/users/" + row.Owner.Username + "/daemon.sock"
	b, err := json.Marshal(viewAddressState{Version: viewLinkStoreVersion, Addresses: []viewAddress{row}})
	if err != nil {
		t.Fatal(err)
	}
	if _, reason := decodeViewAddressStore(b); reason != "" {
		t.Fatalf("unpublished address could not be loaded on restart: %s", reason)
	}
}

func TestNamedSharePolicy(t *testing.T) {
	d := namedShareDesk(t)
	addr := d.ensure(viewTestA)
	d.mu.Lock()
	d.files[accountPreferencesPath] = `{"schema_version":1,"experimental":{}}`
	d.mu.Unlock()
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appWrite, 403)
	d.mu.Lock()
	d.files[accountPreferencesPath] = `{"schema_version":1,"experimental":{"internal-sharing":true}}`
	d.mu.Unlock()
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appWrite, 200)
	v := d.a.viewAddresses[addr.AddressID]
	actor := d.a.sessions["browser43"].identity
	for _, policy := range []string{"off", "named", "server"} {
		a := &Auth{cfg: OAuthConfig{ViewOrigin: "https://oh-view-*.test", ViewInternalSharing: policy}}
		_, allowed := a.viewRecipientLocked(v, actor)
		if allowed != (policy != "off") {
			t.Fatalf("named authorization with %s policy: %v", policy, allowed)
		}
	}
}

func TestNamedShareStore(t *testing.T) {
	dir := t.TempDir()
	now := time.Now()
	a := storeAuth(dir, &now)
	a.loadViewLinks()
	v := viewAddress{
		ID: "a" + strings.Repeat("a", 26), Entry: strings.Repeat("E", 43), Token: strings.Repeat("T", 43),
		ViewID: viewTestA, Created: now, Title: "Example report", InternalOwnerName: "Example Owner", InternalFrozen: strings.Repeat("1", 64),
		Owner:      Identity{"github", "42", 1001, "example-owner", "/run/open-habitat/users/example-owner/daemon.sock"},
		Recipients: []viewRecipient{{viewSharePerson: viewSharePerson{Subject: "github:43", DisplayName: "Example Reader"}, Grant: strings.Repeat("G", 43)}},
	}
	if err := a.changeViewAddresses(func(next map[string]viewAddress) bool { next[v.ID] = v; return true }); err != nil {
		t.Fatal(err)
	}
	a.loadViewLinks()
	if got := a.viewAddresses[v.ID]; got.InternalFrozen != v.InternalFrozen || len(got.Recipients) != 1 || got.Recipients[0] != v.Recipients[0] {
		t.Fatalf("named share did not survive reload: %+v", got)
	}
	if _, err := a.removeViewLinksLocked("43"); err != nil {
		t.Fatal(err)
	}
	a.loadViewLinks()
	if got := a.viewAddresses[v.ID]; got.InternalFrozen != "" || len(got.Recipients) != 1 || got.Recipients[0].Grant != "" {
		t.Fatalf("withdrawn recipient did not survive reload as a tombstone: %+v", got)
	}
}

func TestNamedShareOffer(t *testing.T) {
	d := namedShareDesk(t)
	d.files[fileOffersPath+"/"+offerPageA] = `{"schema_version":1,"offer":{"offer_id":"` + offerPageA + `","title":"Example files","created_at":"2026-01-01T10:00:00Z"},"items":[{"path":"report.txt","bytes":6,"kind":"text"}]}`
	d.files[fileOffersPath+"/"+offerPageA+"/files/report.txt"] = "report"
	addr := d.addressCall(viewAddressesPath, `{"offer_id":"`+offerPageA+`"}`, 200)
	updateNamedShare(d, addr.AddressID, "", []string{"github:43"}, appWrite, 200)
	u := mintReceived(d, addr.AddressID, shareBrowser("43"), 200)
	c := redeemReceived(d, u)
	r := d.do("GET", u.Host, "/", "", withCookie(c))
	if body, _ := io.ReadAll(r.Body); r.StatusCode != 200 || !strings.Contains(string(body), "Example files") || !strings.Contains(r.Header.Get("Content-Security-Policy"), "frame-ancestors https://host.test") {
		t.Fatalf("received files page: %d %s", r.StatusCode, body)
	}
	r = d.do("GET", u.Host, "/d/report.txt", "", withCookie(c))
	if body, _ := io.ReadAll(r.Body); r.StatusCode != 200 || string(body) != "report" || !strings.HasPrefix(r.Header.Get("Content-Disposition"), "attachment;") {
		t.Fatalf("received download: %d %s", r.StatusCode, body)
	}
}
