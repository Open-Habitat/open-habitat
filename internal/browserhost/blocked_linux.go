//go:build linux

package browserhost

import (
	"encoding/json"
	"net/url"
	"strings"
)

// The server browser does not open the site's own address. A person signed
// in to GitHub in it would let a page, or an agent driving it, complete the
// site's sign-in there and obtain a session for the site: more than the
// Unix user's own reach. Nothing the browser is for lives on that origin
// (views have their own), so the whole host is refused rather than a list
// of paths that grows with each sign-in method.
//
// The refusal is Chrome's own host resolver (--host-resolver-rules), which
// every request of every page passes: top-level navigation, redirects,
// frames, fetch, popups and targets created over DevTools. The mux also
// answers the agent's direct attempts with a plain message, because Chrome
// would only say the name did not resolve. That answer is a courtesy, not
// the barrier.

// blockedMessage is the agent's error for a refused address.
const blockedMessage = "the server browser does not open this site's own address (its sign-in must not be completed from here); the person uses their own browser for it"

// normalHosts lowercases the names and drops empty ones and a trailing dot.
func normalHosts(hosts []string) []string {
	var out []string
	for _, h := range hosts {
		if h = strings.TrimSuffix(strings.ToLower(strings.TrimSpace(h)), "."); h != "" {
			out = append(out, h)
		}
	}
	return out
}

// resolverRules is Chrome's --host-resolver-rules value that makes each host
// unresolvable. Names are expected to have passed ValidHost.
func resolverRules(hosts []string) string {
	var rules []string
	for _, h := range normalHosts(hosts) {
		// The dotted spelling is another name to Chrome's rule matcher.
		rules = append(rules, "MAP "+h+" ~NOTFOUND", "MAP "+h+". ~NOTFOUND")
	}
	return strings.Join(rules, ", ")
}

// ValidHost accepts a plain DNS name, an IPv4 literal or a bracketed IPv6
// literal: nothing that could add a rule of its own to the resolver's
// comma-separated list.
func ValidHost(h string) bool {
	if h == "" || len(h) > 253 {
		return false
	}
	if strings.HasPrefix(h, "[") {
		if !strings.HasSuffix(h, "]") || len(h) < 4 {
			return false
		}
		for _, c := range h[1 : len(h)-1] {
			if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f' || c >= 'A' && c <= 'F' || c == ':') {
				return false
			}
		}
		return true
	}
	for _, c := range h {
		switch {
		case c >= 'a' && c <= 'z', c >= 'A' && c <= 'Z', c >= '0' && c <= '9', c == '.', c == '-':
		default:
			return false
		}
	}
	return true
}

func (m *cdpMux) blockedHost(raw string) bool {
	if len(m.blocked) == 0 {
		return false
	}
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return false
	}
	host := strings.TrimSuffix(strings.ToLower(u.Hostname()), ".")
	if strings.Contains(host, ":") {
		host = "[" + host + "]"
	}
	for _, b := range m.blocked {
		if host == b {
			return true
		}
	}
	return false
}

// refusesAddress is a DevTools command that names a blocked address, or one
// that would send a context's requests around Chrome's resolver through a
// proxy of the agent's choosing.
func (m *cdpMux) refusesAddress(fields map[string]json.RawMessage) bool {
	if len(m.blocked) == 0 {
		return false
	}
	var method string
	_ = json.Unmarshal(fields["method"], &method)
	switch method {
	case "Page.navigate", "Target.createTarget":
		var p struct {
			URL string `json:"url"`
		}
		return json.Unmarshal(fields["params"], &p) != nil || m.blockedHost(p.URL)
	case "Target.exposeDevToolsProtocol":
		// A binding hands a page a channel to the browser target that does
		// not pass through this multiplexer, so none of these checks would
		// see what it sends.
		return true
	case "Target.createBrowserContext":
		if len(fields["params"]) == 0 {
			return false
		}
		var p struct {
			ProxyServer string `json:"proxyServer"`
		}
		return json.Unmarshal(fields["params"], &p) != nil || p.ProxyServer != ""
	}
	return false
}
