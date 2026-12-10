package secrets

import (
	"context"
	"net"
	"net/http"
	"strconv"

	"github.com/open-habitat/open-habitat/internal/udssecure"
)

// ReadControlStatus sends a new request to the fixed, systemd-owned listener.
// No headers, cookies, selectors or body from the caller cross this boundary.
func ReadControlStatus(ctx context.Context, person string, personUID int) (ControlStatus, error) {
	account := Account(person)
	if account == "" || personUID <= 0 {
		return ControlStatus{}, ErrRefused
	}
	owner, err := lookup(account)
	if err != nil {
		return ControlStatus{}, ErrRefused
	}
	uid, err := strconv.Atoi(owner.Uid)
	path := SocketPath(person)
	if err != nil || uid == personUID || udssecure.Companion(path, uid) != nil {
		return ControlStatus{}, ErrRefused
	}
	dialer := net.Dialer{}
	transport := &http.Transport{
		DisableKeepAlives:      true,
		DisableCompression:     true,
		MaxResponseHeaderBytes: maxHeaders,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			conn, err := dialer.DialContext(ctx, "unix", path)
			if err != nil {
				return nil, ErrRefused
			}
			// PID 1 binds this listener, even though its pathname is chowned to
			// the companion. Do not speak HTTP to a person-owned replacement.
			if peerUID(conn.(*net.UnixConn)) != 0 {
				conn.Close()
				return nil, ErrRefused
			}
			return conn, nil
		},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://companion/v1/status", nil)
	if err != nil {
		return ControlStatus{}, ErrRefused
	}
	resp, err := transport.RoundTrip(req)
	if err != nil {
		return ControlStatus{}, ErrRefused
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ControlStatus{}, ErrRefused
	}
	return DecodeStatus(resp.Body, true)
}
