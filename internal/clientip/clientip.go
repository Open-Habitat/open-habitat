// Package clientip resolves addresses for per-client rate limiting. Its result
// is not an authenticated identity.
package clientip

import (
	"errors"
	"net/http"
	"net/netip"
	"regexp"
	"strings"
)

const (
	xff       = "X-Forwarded-For"
	cf        = "CF-Connecting-IP"
	forwarded = "Forwarded"
)

// Config is optional; a nil config never trusts a forwarded address.
type Config struct {
	TrustedProxies []string `json:"trusted_proxies"`
	Header         string   `json:"header"`
}

type Resolver struct {
	trusted []netip.Prefix
	header  string
}

func New(cfg *Config) (Resolver, error) {
	if cfg == nil {
		return Resolver{}, nil
	}
	switch cfg.Header {
	case xff, cf, forwarded:
	default:
		return Resolver{}, errors.New("header must be X-Forwarded-For, CF-Connecting-IP or Forwarded")
	}
	if len(cfg.TrustedProxies) == 0 || len(cfg.TrustedProxies) > 64 {
		return Resolver{}, errors.New("trusted_proxies must contain 1 to 64 addresses or CIDRs")
	}
	r := Resolver{header: cfg.Header}
	for _, v := range cfg.TrustedProxies {
		if addr, err := netip.ParseAddr(v); err == nil && addr.Zone() == "" {
			addr = addr.Unmap()
			r.trusted = append(r.trusted, netip.PrefixFrom(addr, addr.BitLen()))
			continue
		}
		p, err := netip.ParsePrefix(v)
		if err != nil || p.Bits() == 0 || p.Addr().Is4In6() {
			return Resolver{}, errors.New("trusted_proxies must use IP literals or nonzero IPv4 or IPv6 CIDRs; use IPv4 notation for mapped IPv4 ranges")
		}
		r.trusted = append(r.trusted, p.Masked())
	}
	return r, nil
}

func (r Resolver) trusts(addr netip.Addr) bool {
	for _, p := range r.trusted {
		if p.Contains(addr) {
			return true
		}
	}
	return false
}

// Addr falls back to the TCP peer when there is no usable trusted assertion.
func (r Resolver) Addr(req *http.Request) netip.Addr {
	peer, _ := netip.ParseAddr(req.RemoteAddr)
	if ap, err := netip.ParseAddrPort(req.RemoteAddr); err == nil {
		peer = ap.Addr()
	}
	// The allowlist has no interface scope. A scoped peer can spend from its
	// ordinary address bucket, but cannot vouch for a forwarding header.
	if peer.Zone() != "" {
		return peer.WithZone("").Unmap()
	}
	peer = peer.Unmap()
	if !r.trusts(peer) {
		return peer
	}
	values := req.Header.Values(r.header)
	// Bound work independently of the server's general header limit.
	remaining := 8192
	for _, v := range values {
		remaining -= len(v) + 1
		if remaining < 0 {
			return peer
		}
	}
	switch r.header {
	case cf:
		if len(values) == 1 {
			if addr := literal(strings.Trim(values[0], " \t")); addr.IsValid() {
				return addr
			}
		}
	case xff:
		for i := len(values) - 1; i >= 0; i-- {
			line := values[i]
			for {
				j := strings.LastIndexByte(line, ',')
				addr := literal(strings.Trim(line[j+1:], " \t"))
				if !addr.IsValid() {
					return peer // Do not jump over a missing or invalid hop.
				}
				if !r.trusts(addr) {
					return addr
				}
				if j < 0 {
					break
				}
				line = line[:j]
			}
		}
	case forwarded:
		var hops []netip.Addr
		for _, value := range values {
			var ok bool
			hops, ok = parseForwarded(hops, value)
			if !ok {
				return peer
			}
		}
		for i := len(hops) - 1; i >= 0; i-- {
			if !hops[i].IsValid() {
				return peer
			}
			if !r.trusts(hops[i]) {
				return hops[i]
			}
		}
	}
	return peer
}

func literal(s string) netip.Addr {
	addr, _ := netip.ParseAddr(s)
	if addr.Zone() != "" {
		return netip.Addr{}
	}
	return addr.Unmap()
}

// RFC 7239 pairs. Consume each whole value before treating commas and
// semicolons as delimiters; other parameters can contain either inside quotes.
const token = "[!#$%&'*+.^_`|~0-9A-Za-z-]+"

var pair = regexp.MustCompile(`^(` + token + `)=(` + token + `|"(?:[\t !#-\[\]-~\x80-\xFF]|\\[\t -~\x80-\xFF])*")`)

func parseForwarded(hops []netip.Addr, s string) ([]netip.Addr, bool) {
	for {
		var addr netip.Addr
		seen := false
		for {
			s = strings.TrimLeft(s, " \t")
			m := pair.FindStringSubmatch(s)
			if m == nil {
				return nil, false
			}
			if strings.EqualFold(m[1], "for") {
				if seen {
					return nil, false
				}
				seen = true
				addr = forwardedNode(m[2])
			}
			s = strings.TrimLeft(s[len(m[0]):], " \t")
			if !strings.HasPrefix(s, ";") {
				break
			}
			s = s[1:]
		}
		hops = append(hops, addr)
		if s == "" {
			return hops, true
		}
		if s[0] != ',' {
			return nil, false
		}
		s = s[1:]
	}
}

func forwardedNode(s string) netip.Addr {
	// The address needs no escaping. Accept literals and numeric ports,
	// not obfuscated node names, unknown nodes or IPv6 zones.
	if s[0] == '"' {
		s = s[1 : len(s)-1]
	}
	if ap, err := netip.ParseAddrPort(s); err == nil && ap.Addr().Zone() == "" {
		return ap.Addr().Unmap()
	}
	if strings.HasPrefix(s, "[") && strings.HasSuffix(s, "]") {
		addr, _ := netip.ParseAddr(s[1 : len(s)-1])
		if addr.Is6() && addr.Zone() == "" {
			return addr.Unmap()
		}
		return netip.Addr{}
	}
	addr := literal(s)
	if addr.Is4() && !strings.Contains(s, ":") {
		return addr
	}
	return netip.Addr{}
}
