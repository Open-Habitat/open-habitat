//go:build linux

package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"regexp"
	"time"
)

// MicrosoftAppsSocket is the gateway's private endpoint for companions. The
// gateway creates it in a runtime directory it already owns and admits only
// the kernel UID of an admitted person's recorded companion.
const MicrosoftAppsSocket = "/run/open-habitat-site-services/microsoft.sock"

const (
	MicrosoftAppPath       = "/v1/microsoft/app"
	MicrosoftAssertionPath = "/v1/microsoft/assertion"
)

// MicrosoftAppRequest names a tenant, and for an assertion the application
// the companion believes is approved. It carries nothing to sign.
type MicrosoftAppRequest struct {
	Tenant string `json:"tenant_id"`
	Client string `json:"client_id,omitempty"`
}

type MicrosoftAppReply struct {
	Client    string `json:"client_id"`
	Assertion string `json:"assertion,omitempty"`
}

var microsoftAssertion = regexp.MustCompile(`^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$`)

type gatewayApps struct {
	socket     string
	gatewayUID int
}

func (g gatewayApps) App(ctx context.Context, tenant string) (string, error) {
	reply, err := g.ask(ctx, MicrosoftAppPath, MicrosoftAppRequest{Tenant: tenant})
	if err != nil || reply.Assertion != "" {
		return "", ErrRefused
	}
	return reply.Client, nil
}

func (g gatewayApps) Assertion(ctx context.Context, tenant, client string) (string, error) {
	reply, err := g.ask(ctx, MicrosoftAssertionPath, MicrosoftAppRequest{Tenant: tenant, Client: client})
	if err != nil || reply.Client != client || len(reply.Assertion) > 8<<10 || !microsoftAssertion.MatchString(reply.Assertion) {
		return "", ErrRefused
	}
	return reply.Assertion, nil
}

func (g gatewayApps) ask(ctx context.Context, path string, body MicrosoftAppRequest) (MicrosoftAppReply, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	b, err := json.Marshal(body)
	if err != nil {
		return MicrosoftAppReply{}, ErrRefused
	}
	transport := &http.Transport{
		DisableKeepAlives: true, DisableCompression: true, MaxResponseHeaderBytes: maxHeaders,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			conn, err := (&net.Dialer{}).DialContext(ctx, "unix", g.socket)
			if err != nil {
				return nil, ErrRefused
			}
			// Speak only to the gateway itself, never to a replacement.
			if peerUID(conn.(*net.UnixConn)) != g.gatewayUID {
				conn.Close()
				return nil, ErrRefused
			}
			return conn, nil
		},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://gateway"+path, bytes.NewReader(b))
	if err != nil {
		return MicrosoftAppReply{}, ErrRefused
	}
	resp, err := transport.RoundTrip(req)
	if err != nil {
		return MicrosoftAppReply{}, ErrRefused
	}
	defer resp.Body.Close()
	var reply MicrosoftAppReply
	d := json.NewDecoder(io.LimitReader(resp.Body, 16<<10))
	d.DisallowUnknownFields()
	if resp.StatusCode != http.StatusOK || d.Decode(&reply) != nil || !microsoftGUID.MatchString(reply.Client) {
		return MicrosoftAppReply{}, ErrRefused
	}
	return reply, nil
}
