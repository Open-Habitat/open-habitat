//go:build linux

package gateway

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

const linkHost = "share.test"

// newLinkHostDesk is a link desk whose operator configured the fixed public
// link host.
func newLinkHostDesk(t *testing.T) *viewDesk {
	t.Helper()
	d := newOfferLinkDesk(t)
	d.a.cfg.ViewLinkOrigin = "https://" + linkHost
	return d
}

func linkToken(t *testing.T, a addressReply) string {
	t.Helper()
	u, err := url.Parse(a.ContentURL)
	if err != nil || u.Host != linkHost {
		t.Fatalf("content address %q is not on the public link host", a.ContentURL)
	}
	return strings.Trim(u.Path, "/")
}

// assertNoCookieNoIndex: every answer of the public link host is uncached,
// unindexed, sends no referrer and sets no cookie.
func assertNoCookieNoIndex(t *testing.T, res *http.Response, what string) {
	t.Helper()
	if res.Header.Get("Set-Cookie") != "" || res.Header.Get("Cache-Control") != "no-store" || res.Header.Get("Referrer-Policy") != "no-referrer" {
		t.Fatalf("%s: headers %v", what, res.Header)
	}
}

func TestViewLinkHostServesPublishedViewsDirectly(t *testing.T) {
	d := newLinkHostDesk(t)
	a := d.publish(d.ensure(viewTestA).AddressID, 7)
	b := d.publish(d.ensure(viewTestB).AddressID, 7)
	ta, tb := linkToken(t, a), linkToken(t, b)
	// The shown and copied address is the content's own; the entry stays on
	// the app origin for the owner's private open and for old links.
	if a.ShareURL != a.ContentURL || a.ContentURL != "https://"+linkHost+"/"+ta+"/" || !strings.HasPrefix(a.URL, "https://host.test"+viewEntryPrefix) || len(ta) != 43 || ta == tb {
		t.Fatalf("address %+v", a)
	}
	// The root goes to the entry file below the same token on the same host;
	// the file itself is served there, sandboxed, with no cookie.
	assertViewRoot(t, d.open(a.ContentURL, ""), "/"+ta+"/site/index.html")
	assertViewRoot(t, d.open(strings.TrimSuffix(a.ContentURL, "/"), ""), "/"+ta+"/site/index.html")
	self := "https://" + linkHost + "/" + ta + "/"
	for _, edit := range []func(*http.Request){nil, appCookie, withCookie(&http.Cookie{Name: viewCookie, Value: ta})} {
		res := d.do("GET", linkHost, "/"+ta+"/site/app.js", "", edit)
		if body := readBody(res); res.StatusCode != 200 || body != "1" || res.Header.Get("X-Robots-Tag") != "noindex, nofollow, noarchive" {
			t.Fatalf("file: %d %q", res.StatusCode, body)
		}
		assertViewCSP(t, res, "file")
		assertNoCookieNoIndex(t, res, "file")
		csp := res.Header.Get("Content-Security-Policy")
		for _, src := range []string{"script-src " + self + " ", "style-src " + self + " ", "img-src " + self + " ", "font-src " + self + " ", "media-src " + self + " ", "frame-src " + self + " data: blob:;", "child-src " + self + " data: blob:;"} {
			if !strings.Contains(csp, src) {
				t.Fatalf("CSP lacks %q: %q", src, csp)
			}
		}
		// No source names the bare host, which would cover every public view.
		if strings.Contains(csp, "https://"+linkHost+" ") || strings.Contains(csp, "https://"+linkHost+";") || strings.Contains(csp, tb) {
			t.Fatalf("CSP widened beyond the view's own token: %q", csp)
		}
	}
	d.drain()
	// One view's token never reaches another view's files, and the second
	// view's own pages name only its own token.
	res := d.do("GET", linkHost, "/"+ta+"/secret/index.html", "", nil)
	if res.StatusCode != 404 {
		t.Fatalf("A's token on B's path: %d", res.StatusCode)
	}
	for drained := false; !drained; {
		select {
		case r := <-d.seen:
			if !strings.HasPrefix(r.URL.Path, "/view-export/"+viewTestA+"/") {
				t.Fatalf("daemon was asked for %q", r.URL.Path)
			}
		default:
			drained = true
		}
	}
	res = d.do("GET", linkHost, "/"+tb+"/secret/index.html", "", nil)
	if body := readBody(res); res.StatusCode != 200 || body == "" || !strings.Contains(res.Header.Get("Content-Security-Policy"), "script-src https://"+linkHost+"/"+tb+"/ ") || strings.Contains(res.Header.Get("Content-Security-Policy"), ta) {
		t.Fatalf("B: %d %q", res.StatusCode, res.Header.Get("Content-Security-Policy"))
	}
	d.drain()
	// Unknown, truncated and malformed tokens, the entry secret, the bare
	// root, traversal and the reserved namespace answer alike.
	wrong := []byte(ta)
	wrong[0] ^= 1
	entrySecret := strings.TrimPrefix(entryPath(a), viewEntryPrefix)
	for _, path := range []string{"/", "/" + string(wrong) + "/site/app.js", "/" + ta[:42] + "/site/app.js", "/" + entrySecret + "/site/app.js", "/site/app.js", "/" + ta + "/../" + tb + "/secret/index.html", "/" + ta + "/%2e%2e/" + tb + "/secret/index.html", "/_open-habitat/handoff?token=" + ta, "/" + ta + "/.env", "/api/v1/views", "/auth/session"} {
		res := d.do("GET", linkHost, path, "", appCookie)
		assertViewCSP(t, res, path)
		assertNoCookieNoIndex(t, res, path)
		if res.StatusCode != 404 {
			t.Fatalf("%s: %d", path, res.StatusCode)
		}
	}
	if n := d.drain(); n != 0 {
		t.Fatalf("refused paths reached the daemon %d times", n)
	}
	for _, method := range []string{"POST", "PUT", "DELETE"} {
		if res := d.do(method, linkHost, "/"+ta+"/site/index.html", "", nil); res.StatusCode != 405 {
			t.Fatalf("%s on the link host: %d", method, res.StatusCode)
		}
	}
	res = d.do("GET", linkHost, "/robots.txt", "", nil)
	if body := readBody(res); res.StatusCode != 200 || body != "User-agent: *\nDisallow: /\n" {
		t.Fatalf("robots: %d %q", res.StatusCode, body)
	}
	// The token authorizes nothing on the owner's private view host, and a
	// private view host's handoff is not the link host's.
	if res := d.do("GET", d.host(viewTestA), "/"+ta+"/site/app.js", "", nil); res.StatusCode != 404 || d.drain() != 0 {
		t.Fatalf("token on the owner's view host: %d", res.StatusCode)
	}
	if res := d.do("POST", "host.test", "/auth/view", `{"view_id":"`+viewTestA+`"}`, appWrite); res.StatusCode != 200 {
		t.Fatalf("private views still open on their own hosts: %d", res.StatusCode)
	}
}

func TestViewLinkHostKeepsOldLinksAndEndsWithThePublication(t *testing.T) {
	d, _ := entryDesk(t)
	d.a.cfg.ViewLinkOrigin = "https://" + linkHost
	a := d.publish(d.ensure(viewTestA).AddressID, 7)
	ta := linkToken(t, a)
	// An entry address shared before resolves once, to the new address.
	res, _ := d.entryOpen(entryPath(a)+"?fbclid=x", nil)
	if res.StatusCode != 302 || res.Header.Get("Location") != a.ContentURL {
		t.Fatalf("old entry: %d %q", res.StatusCode, res.Header.Get("Location"))
	}
	// A content URL on the address's own host from before keeps answering in
	// place: no response of a view host moves the reader to another origin.
	oldHost := d.a.viewLinkHost(a.AddressID)
	res = d.do("GET", oldHost, "/"+ta+"/site/app.js?x=1", "", nil)
	readBody(res)
	d.drain()
	if res.StatusCode != 200 || res.Header.Get("Location") != "" {
		t.Fatalf("old content host: %d %q", res.StatusCode, res.Header.Get("Location"))
	}
	assertViewCSP(t, res, "old content host")
	if res := d.do("GET", oldHost, "/"+strings.Repeat("A", 43)+"/site/app.js", "", nil); res.StatusCode != 404 || res.Header.Get("Location") != "" {
		t.Fatalf("old host with a wrong token: %d", res.StatusCode)
	}
	open := func() int {
		t.Helper()
		res := d.do("GET", linkHost, "/"+ta+"/site/app.js", "", nil)
		readBody(res)
		d.drain()
		return res.StatusCode
	}
	if open() != 200 {
		t.Fatal("published view not served")
	}
	// Private, paused by the site, and expired all end the read on the next
	// request, and so does deletion; the old links then find nothing either.
	d.addressCall(viewAddressPrivatePath, `{"address_id":"`+a.AddressID+`"}`, 200)
	if open() != 404 {
		t.Fatal("private view still served")
	}
	if res, _ := d.entryOpen(entryPath(a), nil); res.StatusCode != 200 || res.Header.Get("Location") != "" {
		t.Fatalf("private entry: %d", res.StatusCode)
	}
	if res := d.do("GET", oldHost, "/"+ta+"/site/app.js", "", nil); res.StatusCode != 404 || res.Header.Get("Location") != "" {
		t.Fatalf("private old host: %d", res.StatusCode)
	}
	d.publish(a.AddressID, 1)
	d.a.cfg.ViewLinkMaxDays = 0
	if open() != 403 {
		t.Fatal("served, or not told apart from a missing link, while the site shares nothing")
	}
	d.a.cfg.ViewLinkMaxDays = 90
	if open() != 200 {
		t.Fatal("not resumed")
	}
	*d.now = d.now.Add(25 * time.Hour)
	if open() != 404 {
		t.Fatal("expired view still served")
	}
	d.publish(a.AddressID, 1)
	d.addressCall(viewAddressDeletePath, `{"address_id":"`+a.AddressID+`"}`, 204)
	if open() != 404 {
		t.Fatal("deleted view still served")
	}
}

// Without the setting every address is exactly as before: its own host in
// the view namespace, and the app origin's entry as the shared address.
func TestViewLinkHostAbsentKeepsPerAddressHosts(t *testing.T) {
	d := newLinkDesk(t)
	a := d.publish(d.ensure(viewTestA).AddressID, 7)
	u, _ := url.Parse(a.ContentURL)
	if a.ShareURL != a.URL || !d.a.isViewHost(u.Host) {
		t.Fatalf("address %+v", a)
	}
	if res := d.do("GET", linkHost, u.Path+"site/app.js", "", nil); res.StatusCode != http.StatusMisdirectedRequest {
		t.Fatalf("an unconfigured host: %d", res.StatusCode)
	}
}

// A published prototype frames its own pages on the link host; its CSP
// names only its own token, and the entry keeps the app as its only framer.
func TestViewLinkHostFramesOnlyTheViewsOwnPages(t *testing.T) {
	d := newLinkHostDesk(t)
	a := d.publish(d.ensure(viewTestA).AddressID, 7)
	ta := linkToken(t, a)
	self := "https://" + linkHost + "/" + ta + "/"
	for _, p := range []struct {
		what, path string
		edit       func(*http.Request)
		released   bool
	}{
		{"sub-page as a view's frame", "/" + ta + "/site/part.html", framedAs(nil, "iframe", "cross-site"), true},
		{"entry as a frame", "/" + ta + "/site/index.html", framedAs(nil, "iframe", "cross-site"), false},
		{"sub-page framed same-site", "/" + ta + "/site/part.html", framedAs(nil, "iframe", "same-site"), false},
		{"sub-page as a document", "/" + ta + "/site/part.html", framedAs(nil, "document", "cross-site"), false},
	} {
		res := d.do("GET", linkHost, p.path, "", p.edit)
		csp := res.Header.Get("Content-Security-Policy")
		if !strings.Contains(csp, "; frame-src "+self+" data: blob:; child-src "+self+" data: blob:; ") || strings.Contains(csp, "*") {
			t.Fatalf("%s: frame sources %q", p.what, csp)
		}
		if released := !strings.Contains(csp, "frame-ancestors"); released != p.released || !p.released && !strings.HasSuffix(csp, "; frame-ancestors https://host.test") {
			t.Fatalf("%s: %d %q", p.what, res.StatusCode, csp)
		}
		if res.StatusCode != 200 {
			t.Fatalf("%s: %d", p.what, res.StatusCode)
		}
	}
}

func TestViewLinkHostServesPublishedOfferPages(t *testing.T) {
	d := newLinkHostDesk(t)
	l := d.publish(d.ensureOffer(pubOfferA).AddressID, 7)
	token := linkToken(t, l)
	res := d.open(l.ContentURL, "")
	body := readBody(res)
	csp := res.Header.Get("Content-Security-Policy")
	if res.StatusCode != 200 || !strings.HasPrefix(csp, "sandbox allow-downloads;") || strings.Contains(csp, "allow-same-origin") || !strings.Contains(csp, "img-src https://"+linkHost+"/"+token+"/;") || !strings.Contains(body, `<img src="f/kuvat/a%20b.png"`) {
		t.Fatalf("offer page: %d %q", res.StatusCode, csp)
	}
	assertNoCookieNoIndex(t, res, "offer page")
	res = d.open(l.ContentURL, "f/kuvat/a%20b.png")
	fileCSP := res.Header.Get("Content-Security-Policy")
	if b := readBody(res); res.StatusCode != 200 || b != "png" || res.Header.Get("Set-Cookie") != "" || !strings.HasPrefix(fileCSP, "sandbox;") || !strings.Contains(fileCSP, "img-src https://"+linkHost+"/"+token+"/;") || strings.Contains(fileCSP, "'self'") {
		t.Fatalf("offer file: %d %q %q", res.StatusCode, b, fileCSP)
	}
}

// The access pin's exemption covers exactly the currently public reads on
// the link host, never a refused token or another path.
func TestViewLinkHostUnderTheAccessPin(t *testing.T) {
	d := newLinkHostDesk(t)
	public := d.publish(d.ensure(viewTestA).AddressID, 7)
	private := d.ensure(viewTestB)
	d.drain()
	d.a.access = &accessVerifier{} // Missing assertions must never invoke verification.
	h := NewWithAuth("", d.a)
	request := func(method, target string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, target, nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	w := request("GET", public.ContentURL+"site/app.js")
	if w.Code != 200 || w.Body.String() != "1" || w.Header().Get("Set-Cookie") != "" {
		t.Fatalf("public read: %d", w.Code)
	}
	assertViewCSP(t, w.Result(), "public read")
	d.drain()
	for _, target := range []string{private.ContentURL + "secret/index.html", "https://" + linkHost + "/robots.txt", "https://" + linkHost + "/" + strings.Repeat("A", 43) + "/site/app.js", "https://" + linkHost + "/"} {
		w := request("GET", target)
		if w.Code != 403 || w.Header().Get("Set-Cookie") != "" {
			t.Fatalf("protected %s: %d", target, w.Code)
		}
		assertViewCSP(t, w.Result(), target)
	}
	if w := request("POST", public.ContentURL+"site/app.js"); w.Code != 403 {
		t.Fatalf("write: %d", w.Code)
	}
	if n := d.drain(); n != 0 {
		t.Fatalf("protected requests reached the daemon %d times", n)
	}
}

func TestViewLinkOriginConfiguration(t *testing.T) {
	base := OAuthConfig{ClientID: "id", ClientSecret: "secret", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback", ViewOrigin: "https://oh-view-*.test", ViewLinkMaxDays: 90, EditorOrigin: "https://code.example.test"}
	for _, tc := range []struct {
		link string
		ok   bool
	}{
		{"https://share.test", true},
		{"https://share.example.org", true},
		{"", true},
		{"https://host.test", false},
		{"https://oh-view-abc.test", false},
		{"https://abc.code.example.test", false},
		{"https://code.example.test", false},
		{"https://share.test/", false},
		{"https://share.test:443", false},
		{"http://share.test", false},
		{"https://*.share.test", false},
		{"https://share", false},
		{"https://Share.test", false},
		{"https://127.0.0.1", false},
		{"https://user@share.test", false},
	} {
		cfg := base
		cfg.ViewLinkOrigin = tc.link
		_, err := NewAuth(cfg, AuthOptions{Provider: GitHubProvider{}, Sink: nopSink{}, Broker: newFakeBroker(), Log: CallbackLogger(io.Discard)})
		if (err == nil) != tc.ok {
			t.Errorf("link origin %q: %v", tc.link, err)
		}
	}
	cfg := base
	cfg.ViewOrigin, cfg.ViewLinkMaxDays, cfg.ViewLinkOrigin = "", 0, "https://share.test"
	if _, err := NewAuth(cfg, AuthOptions{Provider: GitHubProvider{}, Sink: nopSink{}, Broker: newFakeBroker(), Log: CallbackLogger(io.Discard)}); err == nil {
		t.Error("a link origin without a view origin was accepted")
	}
}
