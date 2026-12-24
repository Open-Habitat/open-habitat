//go:build linux

package gateway

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"os/user"
	"reflect"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

const siteAPIKeysExperiment = "site-api-keys"

const siteAPIKeysPath = "/api/v1/server/site-api-keys"

// AgentSiteAPIs is called only with the kernel peer of the gateway's local
// discovery socket. No caller-supplied identity can select an iron token.
func (a *Auth) AgentSiteAPIs(ctx context.Context, uid uint32) ([]ironproxy.SiteAPIForAgent, int) {
	if uid != 0 && !a.experiments().Allows(siteAPIKeysExperiment) {
		return []ironproxy.SiteAPIForAgent{}, http.StatusOK
	}
	br, ok := a.broker.(BrokerReader)
	if !ok || uid == 0 {
		return nil, http.StatusForbidden
	}
	id := strconv.FormatUint(uint64(uid), 10)
	account, err := user.LookupId(id)
	if err != nil || account.Uid != id {
		return nil, http.StatusForbidden
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	rows, err := br.ListBound(ctx)
	if err != nil {
		return nil, http.StatusServiceUnavailable
	}
	for _, v := range rows {
		if v.Username != account.Username {
			continue
		}
		a.accessMu.Lock()
		defer a.accessMu.Unlock()
		a.mu.Lock()
		denied := !a.administrationHealthy() || a.deniedLocked(v.ID)
		a.mu.Unlock()
		if denied {
			return nil, http.StatusForbidden
		}
		observed, err := a.broker.Exchange(ctx, BrokerRequest{Operation: "authorize", ID: v.ID})
		identity, ok := brokerIdentity(v.ID, observed)
		if err != nil || !ok || identity.UID != int(uid) || identity.Username != account.Username {
			return nil, http.StatusForbidden
		}
		services, err := a.keys.SiteAPIsFor(ctx, v.ID)
		if err != nil {
			return nil, http.StatusServiceUnavailable
		}
		return services, http.StatusOK
	}
	return nil, http.StatusForbidden
}

// A successful test is bound to the exact draft and current session. Nothing
// from the provider, nor even a bare fingerprint of the key, is sent back.
var siteAPIReceiptKey = func() [32]byte {
	var key [32]byte
	_, _ = rand.Read(key[:]) // crypto/rand cannot return a recoverable error
	return key
}()

func siteAPIReceipt(s session, draft ironproxy.SiteAPIDraft, expiry string) string {
	b, _ := json.Marshal([]any{s.identity.Subject, s.id, s.csrf, draft, expiry})
	mac := hmac.New(sha256.New, siteAPIReceiptKey[:])
	mac.Write(b)
	return expiry + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func validSiteAPIReceipt(s session, d ironproxy.SiteAPIDraft, receipt string, now time.Time) bool {
	exp, _, ok := strings.Cut(receipt, ".")
	unix, err := strconv.ParseInt(exp, 10, 64)
	return ok && err == nil && unix > now.Unix() && hmac.Equal([]byte(receipt), []byte(siteAPIReceipt(s, d, exp)))
}

var (
	errSiteAPIProbe = errors.New("site API test did not succeed")
	// The service answered the test 401 or 403: it does not take the key.
	// Every other failure says nothing of the key.
	errSiteAPIProbeRefused = fmt.Errorf("%w: credential refused", errSiteAPIProbe)
	errSiteAPIUnreachable  = errors.New("site API test got no answer")
	errSiteAPIPathMissing  = errors.New("site API has no such path")
	siteAPIProbeSlots      = make(chan struct{}, 4)
)

// siteAPIAnswer is what the service's status says about the draft. Only this
// class leaves the gateway, never the status, headers or content.
func siteAPIAnswer(status int) error {
	switch {
	case status >= 200 && status < 300:
		return nil
	case status == http.StatusUnauthorized || status == http.StatusForbidden:
		return errSiteAPIProbeRefused
	case status == http.StatusNotFound:
		return errSiteAPIPathMissing
	}
	return errSiteAPIProbe
}

// Address checks run on the IPs we actually dial, not a preliminary DNS lookup
// that the transport can re-resolve. Test requests never enter private address
// space, use environment proxies, follow redirects, or return upstream content.
var probeDenyPrefixes = func() []netip.Prefix {
	var out []netip.Prefix
	for _, v := range []string{
		"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4",
		"2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20",
	} {
		out = append(out, netip.MustParsePrefix(v))
	}
	return out
}()

var probeGlobalIPv6 = netip.MustParsePrefix("2000::/3")

func publicProbeIP(a netip.Addr) bool {
	a = a.Unmap()
	if !a.IsGlobalUnicast() || a.IsPrivate() || a.Zone() != "" || (a.Is6() && !probeGlobalIPv6.Contains(a)) {
		return false
	}
	for _, p := range probeDenyPrefixes {
		if p.Contains(a) {
			return false
		}
	}
	return true
}

func probeSiteAPI(ctx context.Context, target *url.URL, header, value string) error {
	select {
	case siteAPIProbeSlots <- struct{}{}:
		defer func() { <-siteAPIProbeSlots }()
	default:
		return errSiteAPIProbe
	}
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		return errSiteAPIProbe
	}
	req.Header.Set(header, value)
	t := &http.Transport{
		DisableKeepAlives: true, DisableCompression: true, MaxResponseHeaderBytes: 32 << 10,
		DialContext: func(ctx context.Context, network, endpoint string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(endpoint)
			if err != nil || port != "443" || host != target.Host {
				return nil, errSiteAPIProbe
			}
			ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", host+".")
			if err != nil || len(ips) == 0 {
				return nil, errSiteAPIProbe
			}
			for _, ip := range ips {
				if !publicProbeIP(ip) {
					return nil, errSiteAPIProbe
				}
			}
			dialer := net.Dialer{Timeout: 2 * time.Second}
			for _, ip := range ips {
				if c, err := dialer.DialContext(ctx, network, net.JoinHostPort(ip.Unmap().String(), port)); err == nil {
					return c, nil
				}
			}
			return nil, errSiteAPIProbe
		},
	}
	res, err := t.RoundTrip(req)
	if err != nil {
		// One answer for a name that does not resolve, an address the probe
		// must not reach and a failed connection: the difference would map
		// the server's own network.
		return errSiteAPIUnreachable
	}
	res.Body.Close()
	return siteAPIAnswer(res.StatusCode)
}

func siteAPIKeysError(w http.ResponseWriter, err error) {
	var draft ironproxy.SiteAPIDraftError
	switch {
	case errors.As(err, &draft):
		safe(w, 400, "site_api_"+string(draft))
	case errors.Is(err, ironproxy.ErrSiteAPIDraft):
		safe(w, 400, "invalid_request")
	case errors.Is(err, ironproxy.ErrSiteAPISecretNeeded):
		safe(w, 400, "site_api_key_secret_required")
	case errors.Is(err, ironproxy.ErrSiteAPIChanged):
		safe(w, 409, "site_api_key_changed")
	case errors.Is(err, ironproxy.ErrSiteAPIFull):
		safe(w, 409, "site_api_keys_full")
	case errors.Is(err, errSiteAPIProbeRefused): // wraps the general failure
		safe(w, 422, "site_api_test_key_refused")
	case errors.Is(err, errSiteAPIProbe):
		safe(w, 422, "site_api_test_failed")
	case errors.Is(err, errSiteAPIUnreachable):
		safe(w, 422, "site_api_test_unreachable")
	case errors.Is(err, errSiteAPIPathMissing):
		safe(w, 422, "site_api_test_path_missing")
	default:
		safe(w, 503, "site_api_keys_unavailable")
	}
}

func (a *Auth) siteAPIKeysHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	path := r.URL.Path
	read := path == siteAPIKeysPath
	if !a.exact(r, path) {
		safe(w, 400, "invalid_request")
		return
	}
	if read && r.Method != http.MethodGet || !read && r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	reply := func(safeFields map[string]any) {
		w.Header().Set("Content-Type", "application/json")
		safeFields["schema_version"] = 1
		_ = json.NewEncoder(w).Encode(safeFields)
	}
	if read {
		v, err := a.keys.SiteAPIs()
		if err != nil {
			siteAPIKeysError(w, err)
			return
		}
		reply(map[string]any{"services": v})
		return
	}
	if reason := a.authorizeWrite(r, s); reason != "" {
		safe(w, 403, reason)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		safe(w, 400, "invalid_request")
		return
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 20<<10))
	dec.DisallowUnknownFields()
	decode := func(v any) bool { return dec.Decode(v) == nil && dec.Decode(new(any)) == io.EOF }
	if path == siteAPIKeysPath+"/delete" {
		var body struct {
			ID       string `json:"id"`
			Revision string `json:"revision"`
		}
		if !decode(&body) || body.ID == "" || body.Revision == "" {
			safe(w, 400, "invalid_request")
			return
		}
		if err := a.keys.DeleteSiteAPI(r.Context(), body.ID, body.Revision); err != nil {
			siteAPIKeysError(w, err)
			return
		}
		reply(map[string]any{})
		return
	}
	if !a.experiments().Allows(siteAPIKeysExperiment) {
		safe(w, 409, siterules.CapabilityOff)
		return
	}
	var body struct {
		Draft   ironproxy.SiteAPIDraft `json:"draft"`
		Receipt string                 `json:"receipt,omitempty"`
	}
	if !decode(&body) {
		safe(w, 400, "invalid_request")
		return
	}
	if err := body.Draft.Validate(); err != nil {
		siteAPIKeysError(w, err)
		return
	}
	switch path {
	case siteAPIKeysPath + "/test":
		if body.Receipt != "" {
			safe(w, 400, "invalid_request")
			return
		}
		probe := a.siteAPIProbe
		if probe == nil {
			probe = probeSiteAPI
		}
		err := a.keys.SiteAPIProbe(body.Draft, func(target *url.URL, header, value string) error {
			return probe(r.Context(), target, header, value)
		})
		if body.Draft.Secret == "" {
			// Only the stored key on exactly its saved route says anything
			// of the key the bell is about; an edited draft is a draft's test.
			if stored, listErr := a.keys.SiteAPIs(); listErr == nil {
				for _, v := range stored {
					if reflect.DeepEqual(v, body.Draft.SiteAPI) {
						a.noteSiteAPITest(v, err)
					}
				}
			}
		}
		if err != nil {
			siteAPIKeysError(w, err)
			return
		}
		reply(map[string]any{"receipt": siteAPIReceipt(s, body.Draft, strconv.FormatInt(a.now().Add(10*time.Minute).Unix(), 10))})
	case siteAPIKeysPath + "/save":
		if !validSiteAPIReceipt(s, body.Draft, body.Receipt, a.now()) {
			safe(w, 409, "site_api_test_required")
			return
		}
		v, err := a.keys.SaveSiteAPI(r.Context(), body.Draft)
		if err != nil {
			siteAPIKeysError(w, err)
			return
		}
		reply(map[string]any{"service": v})
	default:
		safe(w, 404, "not_found")
	}
}
