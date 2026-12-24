//go:build linux

package ironproxy

import (
	"context"
	"net"
	"net/http"
	"net/netip"
	"time"
)

// Answering checks the published tunnel and asks the management listener for
// an HTTP response without credentials or a reload. Only the numeric IPv4
// loopback addresses produced by Prepare are accepted; never follow redirects.
func Answering(ctx context.Context, stateDir string) bool {
	a, err := Dir(stateDir).listenAddrs()
	if err != nil {
		return false
	}
	for _, addr := range []string{a.Tunnel, a.Management} {
		ap, err := netip.ParseAddrPort(addr)
		if err != nil || ap.Addr() != netip.AddrFrom4([4]byte{127, 0, 0, 1}) || ap.Port() == 0 {
			return false
		}
	}
	ctx, cancel := context.WithTimeout(ctx, time.Second)
	defer cancel()
	c, err := (&net.Dialer{}).DialContext(ctx, "tcp", a.Tunnel)
	if err != nil {
		return false
	}
	c.Close()
	tr := &http.Transport{DisableKeepAlives: true}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://"+a.Management+"/", nil)
	if err != nil {
		return false
	}
	resp, err := tr.RoundTrip(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return resp.StatusCode >= 200 && resp.StatusCode < 500
}
