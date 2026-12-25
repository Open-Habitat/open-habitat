//go:build linux

package gateway

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base32"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"net/url"
	"path"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/publication"
	"github.com/open-habitat/open-habitat/internal/udssecure"
)

// Agent HTML views (ADR 0032) are agent-written HTML with scripts, so they are
// served on their own per-view hosts, never the app's or the editor's. The
// app hands a view host a one-time token; redeeming it gives a view session
// whose only authority is reading that one export of the same person through
// their daemon's fixed export-read route. Every response on a view host,
// errors included, carries the sandbox CSP, so a direct open of a view URL is
// as confined as the panel's sandboxed frame: an opaque origin, scripts but
// no fetches, sockets or workers, no forms, no popups, no top navigation. The
// document can still navigate itself away, which the CSP does not stop; the
// connection policy of viewHeaders does, in browsers that handle it.
// View sessions live in gateway memory only and end with their app session;
// the app cookie is host-only on the app's host and never reaches a view
// host, and the view cookie is never accepted anywhere but its own view host.
//
// An offered HTML file opens the same way: its handoff names the file offer
// and the HTML file, the host is the offer's own, and the session reads only
// that offer's frozen files through the daemon's offer-read route, so a
// folder offer's page finds its sibling scripts and images as a view does.
// It is agent-written HTML of the same person under the same policy; the app
// origin still presents an offered file only as media or an attachment.

const (
	viewCookie       = "__Host-oh-view"
	viewHandoffPath  = "/auth/view"
	viewsPath        = "/api/v1/views"
	viewHandoffRoute = "/_open-habitat/handoff"
	// viewEntryHeader is the daemon's mark on a view's entry file
	// (daemon.ViewEntryHeader).
	viewEntryHeader   = "Open-Habitat-View-Entry"
	viewGrantLifetime = 60 * time.Second
	// A view session also ends with its app session; this only bounds a tab
	// left open for days.
	viewSessionLifetime = 12 * time.Hour
	viewPerSession      = 32
	viewMaxSessions     = 4096
	viewLabelLength     = 52
)

var viewIDPattern = regexp.MustCompile(`^v[a-z2-7]{26}$`)

// offerPagePattern is an offered file that opens as a page: an HTML file.
var offerPagePattern = regexp.MustCompile(`(?i)\.html?$`)

// viewContentTypes are the only types a view host announces; anything else is
// opaque octets. The CSP sandbox applies to every one of them, SVG included.
var viewContentTypes = map[string]string{
	".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
	".json": "application/json", ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8", ".csv": "text/plain; charset=utf-8",
	".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon",
	".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
	".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".mp4": "video/mp4", ".webm": "video/webm",
}

// A grant or session's viewID is a view's or a file offer's; an offer's
// entry is the HTML file it opens at.
type viewGrant struct {
	parent, parentID string
	identity         Identity
	accessEmail      string
	viewID, entry    string
	shareID, grant   string
	// The version a recipient opened: its item (empty for the share's own)
	// and the digest of its record. shareVersion only tells the browser.
	shareItem, shareFrozen string
	shareVersion           int64
	until                  time.Time
}

type viewSession = viewGrant

func (a *Auth) viewSessionOrigin(v viewSession) string {
	if v.shareID != "" {
		// Another version has another origin: one browser holds one view
		// cookie per host, and an open frame must not read a later version.
		if v.shareItem != "" {
			return a.viewOrigin(v.identity, "share:"+v.shareID+":"+v.shareItem)
		}
		return a.viewOrigin(v.identity, "share:"+v.shareID)
	}
	return a.viewOrigin(v.identity, v.viewID)
}

// viewSessionValidLocked checks the recipient's own session and exact grant.
// The owner binding comes only from the address, never the URL.
func (a *Auth) viewSessionValidLocked(v viewSession) bool {
	if !a.now().Before(v.until) || !a.viewParentValid(v.parent, v.parentID, v.identity) {
		return false
	}
	if v.shareID != "" {
		p, ok := a.viewRecipientLocked(a.viewAddresses[v.shareID], v.identity)
		return ok && p.Grant == v.grant && a.viewAddresses[v.shareID].versionReadable(v.shareItem, v.shareFrozen)
	}
	return true
}

// validViewOrigin accepts a template with one * in its first label that can
// hold a 52-character view label, and that can never name the app host or an
// editor host. Wildcard DNS and certificate coverage belong to the operator.
func validViewOrigin(app, editor, view string) bool {
	u, err := url.Parse(view)
	appURL, appErr := url.Parse(app)
	if err != nil || appErr != nil || u.Scheme != "https" || u.Host == "" || u.User != nil ||
		view != "https://"+u.Host || u.Port() != "" || strings.Contains(u.Host, ":") {
		return false
	}
	host := u.Host
	if strings.Count(host, "*") != 1 || strings.Index(host, ".") < 0 || strings.Index(host, "*") > strings.Index(host, ".") {
		return false
	}
	if !validEditorDNSName(strings.Replace(host, "*", strings.Repeat("a", viewLabelLength), 1)) {
		return false
	}
	prefix, suffix, _ := strings.Cut(host, "*")
	if strings.HasPrefix(appURL.Hostname(), prefix) && strings.HasSuffix(appURL.Hostname(), suffix) {
		return false
	}
	if editor == "" {
		return true
	}
	// Editor hosts are prefix+52+suffix too (a base namespace is "*."+base).
	editorHost := strings.TrimPrefix(editor, "https://")
	if !strings.Contains(editorHost, "*") {
		editorHost = "*." + editorHost
	}
	ep, es, _ := strings.Cut(editorHost, "*")
	overlap := len(ep)+len(es) == len(prefix)+len(suffix) &&
		(strings.HasPrefix(ep, prefix) || strings.HasPrefix(prefix, ep)) &&
		(strings.HasSuffix(es, suffix) || strings.HasSuffix(suffix, es))
	return !overlap
}

// validViewLinkOrigin accepts the fixed public link host: one exact HTTPS
// DNS name without port, path or wildcard that is not the app host and that
// neither the view namespace nor the editor namespace can name, so no view
// session, editor session or app cookie ever belongs to it.
func validViewLinkOrigin(app, editor, view, link string) bool {
	u, err := url.Parse(link)
	appURL, appErr := url.Parse(app)
	if err != nil || appErr != nil || u.Scheme != "https" || u.Host == "" || u.User != nil ||
		link != "https://"+u.Host || u.Port() != "" || strings.ContainsAny(u.Host, ":*") || !validEditorDNSName(u.Host) {
		return false
	}
	host := u.Host
	if host == appURL.Hostname() {
		return false
	}
	// A template's hosts are prefix + label + suffix; refuse any host the
	// template could produce with a label of any length.
	covers := func(template string) bool {
		prefix, suffix, _ := strings.Cut(template, "*")
		return len(host) > len(prefix)+len(suffix) && strings.HasPrefix(host, prefix) && strings.HasSuffix(host, suffix)
	}
	if covers(strings.TrimPrefix(view, "https://")) {
		return false
	}
	if editor == "" {
		return true
	}
	editorHost := strings.TrimPrefix(editor, "https://")
	if !strings.Contains(editorHost, "*") {
		if host == editorHost {
			return false
		}
		editorHost = "*." + editorHost
	}
	return !covers(editorHost)
}

// isViewLinkHost is the configured fixed public link host.
func (a *Auth) isViewLinkHost(host string) bool {
	return a.cfg.ViewLinkOrigin != "" && "https://"+host == a.cfg.ViewLinkOrigin
}

// viewSelf is the CSP source a content response may load and frame from.
// A per-view host's files are all the view's, so it is the exact host. On
// the shared public link host every published view is a sibling, so it is
// that view's own token path (a CSP source path ending in "/" matches only
// URLs below it): a published prototype still frames and loads its own
// pages, and no other public view's.
func (a *Auth) viewSelf(r *http.Request) string {
	if a.isViewHost(r.Host) {
		return "https://" + r.Host
	}
	if a.isViewLinkHost(r.Host) {
		if token, _, _ := strings.Cut(strings.TrimPrefix(r.URL.Path, "/"), "/"); validViewLinkToken(token) {
			return "https://" + r.Host + "/" + token + "/"
		}
	}
	return "'none'"
}

func (a *Auth) viewTemplate() string { return strings.TrimPrefix(a.cfg.ViewOrigin, "https://") }

// viewOrigin is the per-view host: a full SHA-256 of the authenticated
// identity and the view ID (or file offer ID). Two views, or two people's
// views, never share an origin, and no registry maps hosts to views.
func (a *Auth) viewOrigin(identity Identity, viewID string) string {
	h := sha256.Sum256([]byte("view\x00" + identity.Provider + "\x00" + identity.Subject + "\x00" + viewID))
	label := strings.ToLower(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(h[:]))
	return "https://" + strings.Replace(a.viewTemplate(), "*", label, 1)
}

func (a *Auth) isViewHost(host string) bool {
	if a.cfg.ViewOrigin == "" || !validEditorDNSName(host) {
		return false
	}
	prefix, suffix, _ := strings.Cut(a.viewTemplate(), "*")
	if !strings.HasPrefix(host, prefix) || !strings.HasSuffix(host, suffix) || len(host) != len(prefix)+viewLabelLength+len(suffix) {
		return false
	}
	for _, c := range host[len(prefix) : len(host)-len(suffix)] {
		if !(c >= 'a' && c <= 'z' || c >= '2' && c <= '7') {
			return false
		}
	}
	return true
}

// viewParentValid reports whether the app session behind a grant or view
// session still exists unchanged. Call under mu.
func (a *Auth) viewParentValid(parent, parentID string, identity Identity) bool {
	return a.editorParentValid(parent, parentID, identity)
}

// pruneViewSessions drops grants and view sessions whose app session has gone
// or that have expired. Call under mu.
func (a *Auth) pruneViewSessions() {
	for k, g := range a.viewGrants {
		if !a.viewSessionValidLocked(g) {
			delete(a.viewGrants, k)
		}
	}
	for k, v := range a.views {
		if !a.viewSessionValidLocked(v) {
			delete(a.views, k)
		}
	}
}

// viewHandoffBody reads a handoff request: a view, or one HTML file of a
// file offer. A file's path may be long, so the bound is the path's own.
func viewHandoffBody(w http.ResponseWriter, r *http.Request) (id, entry string, ok bool) {
	var body struct {
		ViewID  string `json:"view_id"`
		OfferID string `json:"offer_id"`
		Path    string `json:"path"`
	}
	if r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 || r.ContentLength < 2 || r.ContentLength > 4096 {
		return "", "", false
	}
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	d.DisallowUnknownFields()
	if d.Decode(&body) != nil || d.Decode(new(any)) != io.EOF {
		return "", "", false
	}
	switch {
	case body.ViewID != "" && body.OfferID == "" && body.Path == "" && viewIDPattern.MatchString(body.ViewID):
		return body.ViewID, "", true
	case body.ViewID == "" && fileOfferIDPattern.MatchString(body.OfferID) && publication.ValidOfferPath(body.Path) && offerPagePattern.MatchString(body.Path):
		if entry, ok := viewRelPath(&http.Request{URL: &url.URL{Path: "/" + body.Path}}); ok && entry == body.Path {
			return body.OfferID, body.Path, true
		}
	}
	return "", "", false
}

// mintViewHandoff gives the signed-in app a one-minute, single-use URL that
// opens one view, or one offered HTML file, on its own host. It checks only
// who asks; whether the view or file exists is the person's daemon's answer
// when the host reads it.
func (a *Auth) mintViewHandoff(w http.ResponseWriter, r *http.Request) {
	if a.cfg.ViewOrigin == "" {
		http.NotFound(w, r)
		return
	}
	if !a.exact(r, viewHandoffPath) {
		safe(w, 400, "invalid_request")
		return
	}
	id, entry, ok := viewHandoffBody(w, r)
	if !ok {
		safe(w, 400, "invalid_request")
		return
	}
	s, key, ok := a.currentSession(w, r, true)
	if !ok {
		return
	}
	a.issueViewHandoff(w, viewGrant{parent: key, parentID: s.id, identity: s.identity, accessEmail: s.accessEmail, viewID: id, entry: entry})
}

func (a *Auth) issueViewHandoff(w http.ResponseWriter, g viewGrant) {
	token, err := a.secret()
	if err != nil {
		safe(w, 503, "authentication_required")
		return
	}
	a.mu.Lock()
	a.pruneViewSessions()
	g.until = a.now().Add(viewGrantLifetime)
	if !a.viewSessionValidLocked(g) {
		a.mu.Unlock()
		safe(w, 404, "view_not_found")
		return
	}
	if a.viewGrants == nil {
		a.viewGrants = map[string]viewGrant{}
	}
	outstanding := 0
	for _, existing := range a.viewGrants {
		if existing.parent == g.parent {
			outstanding++
		}
	}
	if outstanding >= viewPerSession || len(a.viewGrants) >= viewMaxSessions {
		a.mu.Unlock()
		safe(w, 429, "view_handoff_limited")
		return
	}
	a.viewGrants[editorKey("view-grant", token)] = g
	a.mu.Unlock()
	reply := map[string]any{"schema_version": 1, "url": a.viewSessionOrigin(g) + viewHandoffRoute + "?token=" + token}
	if g.shareVersion > 0 {
		reply["version"] = g.shareVersion
	}
	writeJSON(w, reply)
}

// viewList is the app origin's list of the person's views, one page at a
// time and optionally one conversation's; the daemon checks the values.
// Where no view origin is configured it is an empty 204, so the browser
// offers nothing (and an ordinary page load logs no failed request).
func (a *Auth) viewList(w http.ResponseWriter, r *http.Request) {
	exact := a.exact(r, viewsPath) || a.exact(r, viewsPath, "conversation_id") || a.exact(r, viewsPath, "cursor") || a.exact(r, viewsPath, "conversation_id", "cursor")
	if r.Method != http.MethodGet || !exact || r.ContentLength > 0 {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if a.cfg.ViewOrigin == "" {
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(http.StatusNoContent)
		return
	}
	a.proxy(w, r, s, false)
}

// viewZip is the app origin's download of one view's frozen files as one
// zip (GET /api/v1/views/<id>/zip), for the owner's own session. The bytes
// are an attachment like an offered file's: a view's content is presented
// only on its own view host.
func (a *Auth) viewZip(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead || !a.exact(r, r.URL.Path) || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	id, ok := strings.CutSuffix(strings.TrimPrefix(r.URL.Path, viewsPath+"/"), "/zip")
	if a.cfg.ViewOrigin == "" || !ok || !viewIDPattern.MatchString(id) || r.URL.RawPath != "" {
		safe(w, 404, "view_not_found")
		return
	}
	a.fileRelay(w, r, s.identity, id, "", "view-zip")
}

// viewHeaders are set before anything else on a view host, so an error from
// any layer still runs sandboxed. Sources name the exact view host, never a
// sibling, and only the app frames a response unless viewRelay releases a
// non-entry page (viewCSP). Eval (which also
// lets WebAssembly compile) is allowed: the content's own scripts already
// run, so code built from a string gains nothing they lack and stays under
// the same policy, while bundles that compile at load (schema validators,
// templates) otherwise open blank. Workers stay off: their confinement would
// rest on each browser carrying this policy into the worker.
func (a *Auth) viewHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", a.viewCSP(r, true))
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-store")
		setConnectionAllowlist(w, r)
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), usb=(), serial=(), bluetooth=(), payment=(), clipboard-read=(), clipboard-write=(), publickey-credentials-get=(), publickey-credentials-create=()")
		next.ServeHTTP(w, r)
	})
}

// viewCSP is a view host's policy. A view may frame only its own files
// (viewSelf: its host, or its token path on the public link host), so a
// same-view page can embed another; the app, the editor, other views and
// external pages stay refused. data: and blob: documents are allowed: each is
// confined exactly as a srcdoc frame of the same page is, by the policy and
// sandbox it inherits (web/tests/view-frames.spec.ts, in three engines).
// framedByApp keeps frame-ancestors, which every response carries except a
// view's non-entry HTML page loaded as a frame (viewFrameable): a sandboxed
// view's origin is opaque and matches no frame-ancestors source, so only a
// page without the directive can load inside it.
func (a *Auth) viewCSP(r *http.Request, framedByApp bool) string {
	self := a.viewSelf(r)
	csp := "sandbox allow-scripts; default-src 'none'; script-src " + self + " 'unsafe-inline' 'unsafe-eval'; style-src " + self + " 'unsafe-inline'; img-src " + self + " data: blob:; font-src " + self + " data:; media-src " + self + " data: blob:; connect-src 'none'; frame-src " + self + " data: blob:; child-src " + self + " data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'"
	if framedByApp {
		csp += "; frame-ancestors " + a.cfg.Origin
	}
	return csp
}

// viewFrameable reports whether an HTML page of a view may answer without
// frame-ancestors. The entry keeps the app as its only framer; another page
// is released only for a request shaped as a sandboxed document's frame
// load (a frame destination from a cross-site initiator, which an opaque
// origin always is). That does not stop an outside site from framing the
// page if it knows the host: the page is still read-only, sandboxed with an
// opaque origin and no network, and a private view still needs its cookie.
// It does keep the page out of frames opened by same-site pages and out of
// browsers that send no fetch metadata.
func viewFrameable(r *http.Request, entry bool) bool {
	return !entry && r.Header.Get("Sec-Fetch-Dest") == "iframe" && r.Header.Get("Sec-Fetch-Site") == "cross-site"
}

// A view host's own failure is a short page the person reads in place of
// the view. The view origin carries no session with their language choice,
// so it follows the browser's first language as the app does before
// sign-in: Finnish for fi*, English for everything else.
type viewText struct{ fi, en string }

var (
	viewBadRequest     = viewText{"Virheellinen pyyntö.", "Invalid request."}
	viewHandoffExpired = viewText{"Avauslinkki on vanhentunut. Avaa näkymä uudelleen Habitatista.", "The opening link has expired. Open the view again from Habitat."}
	viewSessionEnded   = viewText{"Näkymän istunto on päättynyt. Avaa näkymä uudelleen Habitatista.", "The view's session has ended. Open the view again from Habitat."}
	viewShareGone      = viewText{"Jaettu näkymä ei ole enää saatavilla.", "The shared view is no longer available."}
	viewLinkPaused     = viewText{"Tämän palvelimen ylläpito on asettanut julkiset linkit tauolle. Linkkiä ei ole poistettu; kysy sen lähettäjältä.", "This server's administrator has paused public links. The link has not been removed; ask the person who sent it."}
	viewFileMissing    = viewText{"Tiedostoa ei löydy tästä näkymästä.", "The file is not in this view."}
	viewReadOnly       = viewText{"Näkymää voi vain lukea.", "The view can only be read."}
	viewLinkBusy       = viewText{"Linkkiä luetaan juuri nyt liian monesta paikasta. Yritä hetken päästä uudelleen.", "The link is being read from too many places right now. Try again in a moment."}
	viewLinkDailyLimit = viewText{"Tämän linkin päivän siirtoraja on täynnä. Yritä huomenna uudelleen.", "This link's transfer limit for today is used up. Try again tomorrow."}
	viewChanged        = viewText{"Julkaistu sisältö on muuttunut julkaisun jälkeen, joten sitä ei näytetä. Omistaja voi julkaista sen uudelleen.", "The content has changed since it was published, so it is not shown. Its owner can publish it again."}
	viewUnavailable    = viewText{"Näkymä ei ole juuri nyt käytettävissä.", "The view is not available right now."}
)

func viewFailure(w http.ResponseWriter, r *http.Request, status int, text viewText) {
	lang, body := viewLanguage(r), text.en
	if lang == "fi" {
		body = text.fi
	}
	writeViewFailure(w, status, lang, body)
}

func writeViewFailure(w http.ResponseWriter, status int, lang, body string) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Content-Language", lang)
	w.WriteHeader(status)
	_, _ = io.WriteString(w, body+"\n")
}

// The same notice for expired, withdrawn and unknown public content links
// does not confirm whether a link still belongs to somebody or ever did.
func closedPublicLink(w http.ResponseWriter, r *http.Request) {
	first, _, _ := strings.Cut(r.Header.Get("Accept-Language"), ",")
	first, _, _ = strings.Cut(first, ";")
	tag := strings.ToLower(strings.TrimSpace(first))
	base, _, _ := strings.Cut(tag, "-")
	lang, body := "en", "This link has expired or been closed."
	switch base {
	case "fi":
		lang, body = "fi", "Linkki on vanhentunut tai suljettu."
	case "ja":
		lang, body = "ja", "このリンクは期限切れか、公開が終了しています。"
	case "zh":
		lang, body = "zh-CN", "此链接已过期或已关闭。"
		if strings.HasPrefix(tag, "zh-hant") || tag == "zh-tw" || tag == "zh-hk" || tag == "zh-mo" {
			lang, body = "zh-TW", "此連結已過期或已關閉。"
		}
	}
	w.Header().Set("Cache-Control", "no-store")
	writeViewFailure(w, http.StatusNotFound, lang, body)
}

// viewServe is the whole of a view host. It never serves the app, its API,
// its static files or the editor, and never reads the app or editor cookie.
func (a *Auth) viewServe(w http.ResponseWriter, r *http.Request) {
	if r.TLS == nil || !a.isViewHost(r.Host) {
		viewFailure(w, r, 400, viewBadRequest)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead || r.Header.Get("Upgrade") != "" || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
		viewFailure(w, r, 405, viewReadOnly)
		return
	}
	a.mu.Lock()
	link, linked := a.viewLinkHosts[r.Host]
	a.mu.Unlock()
	if linked {
		a.viewLinkServe(w, r, link)
		return
	}
	if r.URL.Path == viewHandoffRoute {
		a.redeemViewHandoff(w, r)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/_open-habitat/") {
		viewFailure(w, r, 404, viewFileMissing)
		return
	}
	v, ok := a.viewAuthenticated(r)
	if token, _, _ := strings.Cut(strings.TrimPrefix(r.URL.Path, "/"), "/"); !ok && validViewLinkToken(token) {
		// A revoked link's host is an ordinary view host again; its
		// recipient has no view session to be told about.
		closedPublicLink(w, r)
		return
	}
	if !ok {
		viewFailure(w, r, 401, viewSessionEnded)
		return
	}
	if v.shareID != "" {
		a.internalViewServe(w, r, v)
		return
	}
	a.viewRelay(w, r, v.identity, v.viewID, v.entry, "", nil, nil, "user", v.identity.Username)
}

func (a *Auth) redeemViewHandoff(w http.ResponseWriter, r *http.Request) {
	q, err := url.ParseQuery(r.URL.RawQuery)
	token := q.Get("token")
	if r.Method != http.MethodGet || err != nil || len(q) != 1 || len(q["token"]) != 1 || len(token) != 43 || strings.ContainsAny(token, "=+/") {
		viewFailure(w, r, 400, viewBadRequest)
		return
	}
	secret, err := a.secret()
	if err != nil {
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	a.mu.Lock()
	a.pruneViewSessions()
	gk := editorKey("view-grant", token)
	g, ok := a.viewGrants[gk]
	// Single use: the grant is consumed whatever happens next.
	delete(a.viewGrants, gk)
	if !ok || "https://"+r.Host != a.viewSessionOrigin(g) || subtle.ConstantTimeCompare([]byte(g.accessEmail), []byte(accessEmail(r))) != 1 {
		a.mu.Unlock()
		viewFailure(w, r, 401, viewHandoffExpired)
		return
	}
	if a.views == nil {
		a.views = map[string]viewSession{}
	}
	var mine []string
	for k, v := range a.views {
		if v.parent == g.parent {
			mine = append(mine, k)
		}
	}
	for len(mine) >= viewPerSession {
		oldest := 0
		for i := range mine {
			if a.views[mine[i]].until.Before(a.views[mine[oldest]].until) {
				oldest = i
			}
		}
		delete(a.views, mine[oldest])
		mine = append(mine[:oldest], mine[oldest+1:]...)
	}
	if len(a.views) >= viewMaxSessions {
		a.mu.Unlock()
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	g.until = a.now().Add(viewSessionLifetime)
	a.views[editorKey("view-session", secret)] = g
	a.mu.Unlock()
	if a.log != nil {
		if g.shareID != "" {
			a.log.Info("view_share", "outcome", "accepted", "reason", "handoff", "level", "named", "address", g.shareID)
		} else {
			a.log.Info("view_session", "outcome", "accepted", "reason", "handoff", "user", g.identity.Username)
		}
	}
	// SameSite=None: a sandboxed document has an opaque origin, so its own
	// subresource requests count as cross-site and a Lax or Strict cookie
	// would not go with them. The cookie authorizes only reading this one
	// view on this one host, and the host has no state-changing route; only
	// the app may frame its entry, and a page framed elsewhere is still read
	// in the view's opaque sandbox. The app always frames a view, in its own tab too:
	// a browser that blocks third-party cookies drops even this one from
	// every request of a top-level sandboxed document (no top-level site is
	// the same as an opaque one), while a frame keeps the app's site.
	// It keeps it only while the view host is the app's site by the public
	// suffix list: WebKit refuses the cookie in the frame when the two names
	// do not share a registrable domain there, whatever fetch metadata says,
	// which is why the operator's view namespace must be same-site.
	http.SetCookie(w, &http.Cookie{Name: viewCookie, Value: secret, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteNoneMode})
	// An offered page goes straight to its own file: two files of one offer
	// share the host and its one cookie, so a later redemption's session
	// must not choose what an earlier one opens.
	location := "/"
	if g.entry != "" {
		location = (&url.URL{Path: "/" + g.entry}).EscapedPath()
	}
	w.Header().Set("Location", location)
	w.WriteHeader(http.StatusSeeOther)
}

// viewAuthenticated resolves the view cookie to its live view session on the
// view's own host.
func (a *Auth) viewAuthenticated(r *http.Request) (viewSession, bool) {
	cookies := 0
	value := ""
	for _, c := range r.Cookies() {
		if c.Name == viewCookie {
			cookies++
			value = c.Value
		}
	}
	if cookies != 1 || len(value) != 43 || strings.ContainsAny(value, "=+/") {
		return viewSession{}, false
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	v, ok := a.views[editorKey("view-session", value)]
	if !ok || "https://"+r.Host != a.viewSessionOrigin(v) || !a.viewSessionValidLocked(v) || v.accessEmail != accessEmail(r) {
		return viewSession{}, false
	}
	return v, true
}

// viewRelPath turns a view URL path into a path inside the export, or false.
// "dir/" means "dir/index.html", as a static host would serve it.
func viewRelPath(r *http.Request) (string, bool) {
	p := r.URL.Path
	// Browsers leave ( ) ! ' [ ] unescaped where Go would escape them, so
	// RawPath alone is no refusal; an encoded separator is. The decoded path
	// is checked below either way.
	raw := strings.ToUpper(r.URL.RawPath)
	if strings.Contains(raw, "%2F") || strings.Contains(raw, "%5C") {
		return "", false
	}
	return publication.ViewRelPath(p)
}

// viewRelay reads one file of viewID from target's daemon. base is the path
// prefix the view's files sit under on this host (a link's token); charge,
// when set, takes the file's size from a budget before it is sent. A file
// offer's ID reads that offer's frozen files instead, and its host's root
// goes to entry, the HTML file it was opened at. A public address passes
// the record of what was published (rec): its entry, its files and only
// bytes that match them, whatever the export holds now.
func (a *Auth) viewRelay(w http.ResponseWriter, r *http.Request, target Identity, viewID, entry, base string, rec *publication.Record, charge func(int64) bool, logKey, logValue string) {
	u := *r.URL
	u.Path = strings.TrimPrefix(u.Path, base)
	u.RawPath = strings.TrimPrefix(u.RawPath, base)
	if base != "" && u.Path == "" {
		u.Path = "/"
	}
	rel, ok := viewRelPath(&http.Request{URL: &u})
	if !ok {
		viewFailure(w, r, 404, viewFileMissing)
		return
	}
	if rec != nil {
		a.frozenViewRelay(w, r, target, viewID, rel, base, rec, charge, logValue)
		return
	}
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	transport := &http.Transport{
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 16 << 10,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, target)
		},
	}
	defer transport.CloseIdleConnections()
	offer := fileOfferIDPattern.MatchString(viewID)
	if offer && rel == "" {
		openViewRoot(w, r, base, entry)
		return
	}
	method := r.Method
	if rel == "" {
		method = http.MethodGet
	}
	out := &url.URL{Scheme: "http", Host: "unix", Path: "/view-export/" + viewID + "/" + rel}
	if offer {
		out.Path = fileOffersPath + "/" + viewID + "/files/" + rel
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Minute)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, method, out.String(), http.NoBody)
	if err != nil {
		viewFailure(w, r, 404, viewFileMissing)
		return
	}
	res, err := transport.RoundTrip(req)
	if err != nil {
		if a.log != nil && r.Context().Err() == nil {
			a.log.Warn("view_relay", "outcome", "failed", "reason", "daemon_exchange_failed", logKey, logValue)
		}
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	defer res.Body.Close()
	switch {
	case res.StatusCode == 404 && rel == "" && base != "":
		viewFailure(w, r, 404, viewShareGone)
		return
	case res.StatusCode == 404:
		viewFailure(w, r, 404, viewFileMissing)
		return
	case res.StatusCode != 200:
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	if rel == "" {
		// The export's own summary names its entry; the browser goes there so
		// the entry's relative links resolve against its directory.
		var body struct {
			View struct {
				Entry string `json:"entry"`
			} `json:"view"`
		}
		// The summary also lists the export's files, up to the daemon's
		// bounds, which the decoder has to read past.
		if json.NewDecoder(io.LimitReader(res.Body, publication.ManifestBytes)).Decode(&body) != nil {
			viewFailure(w, r, 503, viewUnavailable)
			return
		}
		openViewRoot(w, r, base, body.View.Entry)
		return
	}
	size, err := strconv.ParseInt(res.Header.Get("Content-Length"), 10, 64)
	if err != nil || size < 0 {
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	if charge != nil && r.Method == http.MethodGet && !charge(size) {
		if a.log != nil {
			a.log.Warn("view_relay", "outcome", "rejected", "reason", "daily_budget", logKey, logValue)
		}
		viewFailure(w, r, 429, viewLinkDailyLimit)
		return
	}
	// The daemon marks a view's entry; an offered file's is the page the
	// app opened.
	isEntry := res.Header.Get(viewEntryHeader) == "1"
	if offer {
		isEntry = rel == entry
	}
	a.presentViewFile(w, r, rel, base, isEntry, size, res.Body, charge != nil)
}

// Chromium refuses HTTP redirects initiated by a document with the view's
// Connection-Allowlist, even to the same origin. A sandboxed landing page
// makes a new navigation instead. Keep the entry's own URL so its relative
// links resolve normally and the entry request repeats the usual checks.
func openViewRoot(w http.ResponseWriter, r *http.Request, base, entry string) {
	if rel, ok := publication.ViewRelPath("/" + entry); !ok || rel == "" || rel != entry {
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	target := (&url.URL{Path: base + "/" + entry}).EscapedPath()
	lang, label := viewLanguage(r), "Open view"
	if lang == "fi" {
		label = "Avaa näkymä"
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Content-Language", lang)
	w.WriteHeader(http.StatusOK)
	if r.Method == http.MethodGet {
		fmt.Fprintf(w, `<!doctype html><html lang="%s"><meta charset="utf-8"><title>%s</title><a id="entry" href="%s">%s</a><script>location.replace(document.getElementById("entry").href + location.hash)</script>`,
			lang, label, html.EscapeString(target), label)
	}
}

// presentViewFile sends size bytes of src as the view file rel, which sits
// under base on this host. A public
// read bounds the whole response.
func (a *Auth) presentViewFile(w http.ResponseWriter, r *http.Request, rel, base string, isEntry bool, size int64, src io.Reader, public bool) {
	kind, ok := viewContentTypes[strings.ToLower(path.Ext(rel))]
	if !ok {
		kind = "application/octet-stream"
	}
	if public {
		// A public reader that stops reading must not hold its relay slot
		// past the relay's own bound; the server sets no write timeout.
		err := http.NewResponseController(w).SetWriteDeadline(time.Now().Add(5 * time.Minute))
		if err != nil && !errors.Is(err, http.ErrNotSupported) {
			viewFailure(w, r, 503, viewUnavailable)
			return
		}
	}
	bootstrap := ""
	if strings.HasPrefix(kind, "text/html") {
		bootstrap = viewBootstrap(a.cfg.Origin, base)
		if viewFrameable(r, isEntry) {
			w.Header().Set("Content-Security-Policy", a.viewCSP(r, false))
		}
	}
	w.Header().Set("Content-Type", kind)
	if bootstrap == "" {
		w.Header().Set("Content-Length", strconv.FormatInt(size, 10))
	}
	// HTML is streamed with a bootstrap, and BOM-marked UTF-16 is decoded to
	// the announced UTF-8. Its wire length need not equal the export's size.
	w.WriteHeader(200)
	if r.Method == http.MethodGet {
		body := &countedReader{r: io.LimitReader(src, size)}
		if bootstrap != "" {
			writeViewHTML(w, body, bootstrap)
		} else {
			_, _ = io.Copy(w, body)
		}
		if body.n != size {
			// A stream cut before the file's end, or a published file that
			// no longer matches, must not look complete: HTML goes out
			// without a length, so a cleanly ended reply would be a whole,
			// blank document to the browser.
			panic(http.ErrAbortHandler)
		}
	}
}

// frozenViewRelay is a public address's read of one published view file:
// the root goes to the recorded entry, a path the record does not hold is
// missing whatever the export holds now, and only matching bytes are sent.
func (a *Auth) frozenViewRelay(w http.ResponseWriter, r *http.Request, target Identity, viewID, rel, base string, rec *publication.Record, charge func(int64) bool, id string) {
	if rel == "" {
		// A removed view reads as gone; one that exists opens at the
		// published entry, whatever its manifest names now.
		switch publication.ItemStatus(r.Context(), a.publicationDaemon(target), publication.Key{ViewID: viewID}) {
		case 404:
			viewFailure(w, r, 404, viewShareGone)
		case 200:
			openViewRoot(w, r, base, rec.Entry)
		default:
			viewFailure(w, r, 503, viewUnavailable)
		}
		return
	}
	f, ok := rec.File(rel)
	if !ok {
		viewFailure(w, r, 404, viewFileMissing)
		return
	}
	var src io.Reader = http.NoBody
	if r.Method == http.MethodGet {
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Minute)
		defer cancel()
		z, closer, err := publication.Open(ctx, a.publicationDaemon(target), publication.Key{ViewID: viewID}, f, 0, f.Bytes)
		if err != nil {
			a.frozenFailure(w, r, err, id)
			return
		}
		defer closer.Close()
		src = z
		if charge != nil && !charge(f.Bytes) {
			if a.log != nil {
				a.log.Warn("view_relay", "outcome", "rejected", "reason", "daily_budget", "link", id)
			}
			viewFailure(w, r, 429, viewLinkDailyLimit)
			return
		}
	}
	a.presentViewFile(w, r, rel, base, rel == rec.Entry, f.Bytes, src, true)
}

// countedReader counts the bytes read through it.
type countedReader struct {
	r io.Reader
	n int64
}

func (c *countedReader) Read(p []byte) (int, error) {
	n, err := c.r.Read(p)
	c.n += int64(n)
	return n, err
}
