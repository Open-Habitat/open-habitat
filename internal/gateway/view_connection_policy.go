package gateway

import (
	"net/http"
	"regexp"
	"strconv"
	"strings"
)

// A view host and the public link host ask the browser to keep a document's
// connections to its own origin (Connection-Allowlist). Older Chromium
// versions mishandle this header (a download navigation ends the browser
// process, a script-less frame ends its page), so it is sent only to a
// browser whose version is known to handle it: Chromium 157.0.8094.0 or
// later. A browser that does not implement the header ignores it, so those
// engines get no header at all.
//
// The version comes from Client Hints. The brand list in Sec-CH-UA is sent on
// every request, including a frame's and a sandboxed document's, and names
// the major version; the full list is a high-entropy hint, which the browser
// sends only after the origin has asked for it, so the first response of a
// new origin is decided by the major version alone. Major 157 straddles the
// cut-off, so it is sent the header only once the full version is known. No
// Critical-CH: it makes the browser repeat the first request, and the
// handoff request spends a single-use token.
const connectionAllowlistValue = "(response-origin)"

var (
	// minConnectionAllowlist is the first Chromium build that handles the
	// header in every document and navigation kind.
	minConnectionAllowlist = [4]int{157, 0, 8094, 0}

	chromiumBrand = regexp.MustCompile(`"([^"]*)"\s*;\s*v\s*=\s*"([^"]*)"`)
)

// connectionAllowlistFor reports whether the request's browser is a Chromium
// that handles Connection-Allowlist. Anything it cannot read counts as no.
func connectionAllowlistFor(r *http.Request) bool {
	if v, ok := chromiumVersion(r.Header.Get("Sec-CH-UA-Full-Version-List")); ok {
		return !versionBefore(v, minConnectionAllowlist)
	}
	v, ok := chromiumVersion(r.Header.Get("Sec-CH-UA"))
	return ok && v[0] > minConnectionAllowlist[0]
}

// chromiumVersion is the version a brand list gives for the "Chromium"
// brand, which Chrome, Edge and the other Chromium browsers all report next
// to their own name. Missing parts are zero.
func chromiumVersion(list string) ([4]int, bool) {
	var v [4]int
	if list == "" || len(list) > 1024 {
		return v, false
	}
	for _, m := range chromiumBrand.FindAllStringSubmatch(list, -1) {
		if m[1] != "Chromium" {
			continue
		}
		parts := strings.Split(m[2], ".")
		if len(parts) > len(v) {
			return v, false
		}
		for i, p := range parts {
			n, err := strconv.Atoi(p)
			if err != nil || n < 0 || len(p) > 9 {
				return v, false
			}
			v[i] = n
		}
		return v, true
	}
	return v, false
}

func versionBefore(a, b [4]int) bool {
	for i := range a {
		if a[i] != b[i] {
			return a[i] < b[i]
		}
	}
	return false
}

// setConnectionAllowlist adds the header where the browser handles it, and
// asks for the hint that tells a 157 build from a later one.
func setConnectionAllowlist(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Accept-CH", "Sec-CH-UA-Full-Version-List")
	h.Add("Vary", "Sec-CH-UA")
	h.Add("Vary", "Sec-CH-UA-Full-Version-List")
	if connectionAllowlistFor(r) {
		h.Set("Connection-Allowlist", connectionAllowlistValue)
	}
}
