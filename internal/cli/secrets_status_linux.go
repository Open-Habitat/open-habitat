package cli

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

func secretsStatus(args []string, input io.Reader, transport http.RoundTripper) (any, error) {
	if len(args) != 2 || args[0] != "--origin" {
		return nil, usage("expected secrets status --origin https://<app-host>; pass the trusted Settings session on stdin")
	}
	origin := args[1]
	u, err := url.Parse(origin)
	if err != nil || u.Hostname() == "" || origin != "https://"+u.Host {
		return nil, usage("--origin must be the exact HTTPS app origin, without credentials, path, query or fragment")
	}
	var auth struct {
		Session string `json:"session"`
		CSRF    string `json:"csrf"`
	}
	b, err := io.ReadAll(io.LimitReader(input, 1025))
	if err != nil || len(b) > 1024 || json.Unmarshal(b, &auth) != nil || !secretsSessionValue(auth.Session) || !secretsSessionValue(auth.CSRF) {
		return nil, usage("stdin must contain JSON with the trusted Settings session and csrf; do not pass them as flags")
	}
	req, err := http.NewRequest(http.MethodPost, origin+secrets.StatusPath, nil)
	if err != nil {
		return nil, usage("invalid app origin")
	}
	req.Header.Set("Origin", origin)
	req.Header.Set("X-Agent-Host-CSRF", auth.CSRF)
	req.AddCookie(&http.Cookie{Name: "__Host-agent-host", Value: auth.Session})
	client := &http.Client{Transport: transport, Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	resp, err := client.Do(req)
	if err != nil {
		return nil, system("status_unavailable", "could not reach the HTTPS app origin")
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case http.StatusOK:
		status, err := secrets.DecodeStatus(resp.Body, false)
		if err != nil {
			return nil, system("invalid_status", "gateway did not return a valid companion status")
		}
		return status, nil
	case http.StatusUnauthorized, http.StatusForbidden:
		return nil, system("status_denied", "gateway refused the session, origin or current access")
	default:
		return nil, system("status_unavailable", "gateway did not return companion status")
	}
}

func secretsSessionValue(s string) bool {
	b, err := base64.RawURLEncoding.Strict().DecodeString(s)
	return err == nil && len(s) == 43 && len(b) == 32
}

func statusTransport() *http.Transport {
	// Do not let a proxy environment or a redirect change where the session
	// credential is sent. The trusted client still verifies ordinary HTTPS.
	return &http.Transport{DisableKeepAlives: true, DisableCompression: true, MaxResponseHeaderBytes: 16 << 10}
}
