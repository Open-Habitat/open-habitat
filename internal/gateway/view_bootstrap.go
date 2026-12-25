package gateway

import (
	"bufio"
	"bytes"
	"encoding/json"
	"io"
	"strings"

	"golang.org/x/net/html"
	"golang.org/x/text/encoding/unicode"
)

// Peer connections stay closed: before any of the view's own script, the page
// has none to construct. Each HTML page of a view carries this, so a page
// framed by URL is closed the same way.
//
// The rest is presentation, never authorization: the opaque sandbox and the
// CSP confine a view even if it spoofs or removes this. The view's document
// answers the app's challenge, which is how the app sees that the view has
// navigated itself away. A page at any depth whose policy refused a frame
// tells the app's page directly, which then says so beside the view; the
// view itself stays. A refusal the policy does not see (the entry, a missing
// file) and one inside a srcdoc, data: or blob: frame, which has no script of
// ours, leave only the frame's place empty.
//
// The script takes what it needs from the window before any of the page's own
// runs, since a page may declare parent, frames and the like for itself.
//
// base is the path a public view's files sit under, "" where the view has a
// host of its own. There "/" is above the view, so a Home link written for a
// site's root leads to base instead. Only that one link of the view's own
// host is changed, and the request it makes passes every check of any other;
// a click the page handles itself is left alone.
func viewBootstrap(origin, base string) string {
	parent, _ := json.Marshal(origin)
	home, _ := json.Marshal(base)
	// Match the frame's scheme before the view paints: a mismatched child
	// otherwise gets an opaque browser canvas. Leave background propagation
	// alone so a view's own html/body backgrounds still paint as authored.
	return `<script>(function () {
 ["RTCPeerConnection", "webkitRTCPeerConnection"].forEach(function (name) {
  try { Object.defineProperty(window, name, {value: undefined, writable: false, configurable: false}); } catch (e) {}
 });
 var hint = location.hash;
 var scheme = hint === "#ah-theme=dark" ? "dark" : hint === "#ah-theme=light" ? "light" : "";
 var preferred = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
 var style = document.createElement("style");
 style.textContent = '@layer oh-view-defaults { :where(:root:not(:has(meta[name="color-scheme" i]))) { color-scheme: ' + (scheme && scheme !== preferred ? scheme : "light dark") + '; } }';
 document.head.appendChild(style);
 var origin = ` + string(parent) + `, up = parent, app = top, Anchor = HTMLAnchorElement, Area = HTMLAreaElement;
 var base = ` + string(home) + `;
 function goHome(event) {
  if (event.defaultPrevented) return;
  var link = event.composedPath().find(function (n) { return n instanceof Anchor || n instanceof Area; });
  if (link && link.hasAttribute("href") && link.origin === location.origin && link.pathname === "/") link.pathname = base + "/";
 }
 if (base) ["click", "auxclick"].forEach(function (name) { addEventListener(name, goHome); });
 if (app === window) return;
 addEventListener("message", function (event) {
  var data = event.data;
  if (event.source === up && event.origin === origin && data && data.type === "oh-view-check" && typeof data.challenge === "string")
   up.postMessage({type: "oh-view-status", challenge: data.challenge}, origin);
 });
 addEventListener("securitypolicyviolation", function (event) {
  if (event.disposition === "enforce" && (event.effectiveDirective === "frame-src" || event.effectiveDirective === "child-src")) app.postMessage({type: "oh-view-frame-blocked"}, origin);
 });
})();</script>`
}

// Insert before executable content, retaining the original doctype (including
// quirks mode) and UTF-8 bytes. BOM-marked UTF-16 is decoded first, so the ASCII
// bootstrap cannot hide its encoding marker. All paths stream with bounded
// buffers; the frozen export and downloads are never changed.
func writeViewHTML(w io.Writer, r io.Reader, bootstrap string) {
	reader := bufio.NewReader(r)
	// A leading UTF-8 BOM must stay before both the doctype and our script.
	if bom, _ := reader.Peek(3); bytes.Equal(bom, []byte{0xef, 0xbb, 0xbf}) {
		if _, err := w.Write(bom); err != nil {
			return
		}
		_, _ = reader.Discard(3)
	}
	r = reader
	if bom, _ := reader.Peek(2); bytes.Equal(bom, []byte{0xff, 0xfe}) || bytes.Equal(bom, []byte{0xfe, 0xff}) {
		r = unicode.UTF16(unicode.LittleEndian, unicode.ExpectBOM).NewDecoder().Reader(reader)
	}
	z := html.NewTokenizer(r)
	// Tenant-controlled comments/text must not buffer a whole export in the
	// shared gateway. On oversized preambles we preserve bytes and insert at
	// the bounded tokenizer's stopping point instead.
	const maxToken = 64 << 10
	z.SetMaxBuf(maxToken)
	for {
		kind := z.Next()
		raw := z.Raw()
		// A limit-sized comment may be truncated even though Next reports a
		// CommentToken. Never insert inside that still-open comment.
		if len(raw) < maxToken && (kind == html.DoctypeToken || kind == html.CommentToken || (kind == html.TextToken && strings.TrimSpace(string(raw)) == "")) {
			if _, err := w.Write(raw); err != nil {
				return
			}
			continue
		}
		if _, err := io.WriteString(w, bootstrap); err != nil {
			return
		}
		if _, err := w.Write(raw); err != nil {
			return
		}
		if _, err := w.Write(z.Buffered()); err != nil {
			return
		}
		_, _ = io.Copy(w, r)
		return
	}
}
