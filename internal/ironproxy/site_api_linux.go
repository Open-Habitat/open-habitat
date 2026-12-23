//go:build linux

package ironproxy

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

const MaxSiteAPIs = 32

var (
	ErrSiteAPIDraft        = errors.New("invalid site API key")
	ErrSiteAPIChanged      = errors.New("site API key changed")
	ErrSiteAPISecretNeeded = errors.New("re-enter the site API key to expand its route")
	ErrSiteAPIFull         = errors.New("site API key list is full")
	ErrSiteAPIUnavailable  = errors.New("site API keys unavailable")
	siteAPIID              = regexp.MustCompile(`^[0-9a-f]{24}$`)
	dnsLabel               = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`)
	schemeWord             = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_-]{0,31}$`)
	headerWord             = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_-]{0,63}$`)
)

// SiteAPIDraftError is ErrSiteAPIDraft with what to correct, as the browser's
// error code after "site_api_". It never carries a value from the draft.
type SiteAPIDraftError string

func (e SiteAPIDraftError) Error() string        { return "invalid site API key: " + string(e) }
func (e SiteAPIDraftError) Is(target error) bool { return target == ErrSiteAPIDraft }

// SiteAPI is safe metadata. The revision is a compare-and-swap value, not a credential.
// A blank ID and revision describe a new service.
type SiteAPI struct {
	ID       string   `json:"id"`
	Revision string   `json:"revision"`
	Name     string   `json:"name"`
	Purpose  string   `json:"purpose"`
	Header   string   `json:"header"`
	Prefix   string   `json:"prefix"`
	Hosts    []string `json:"hosts"`
	TestPath string   `json:"test_path"`
}

type SiteAPIDraft struct {
	SiteAPI
	Secret string `json:"secret"`
}

// SiteAPIForAgent discloses only this person's placeholder. The same credential's
// placeholders differ both across people and across services on the same host.
type SiteAPIForAgent struct {
	Name        string   `json:"name"`
	Purpose     string   `json:"purpose"`
	Header      string   `json:"header"`
	Prefix      string   `json:"prefix"`
	Hosts       []string `json:"hosts"`
	Placeholder string   `json:"placeholder"`
}

// SiteAPIDiscovery is what a person's agent is told about its services. The
// placeholder only means something to iron: a call that skips the proxy sends
// it to the service as if it were a key, so the reply that carries it also
// says where iron listens and which CA the call has to trust.
type SiteAPIDiscovery struct {
	SchemaVersion int               `json:"schema_version"`
	ProxyURL      string            `json:"proxy_url,omitempty"`
	CAFile        string            `json:"ca_file,omitempty"`
	Services      []SiteAPIForAgent `json:"services"`
}

// DiscoverSiteAPIs reads the proxy from run, where iron publishes it. With
// services but no proxy there is no working call to describe, so it fails.
func DiscoverSiteAPIs(run string, services []SiteAPIForAgent) (SiteAPIDiscovery, error) {
	out := SiteAPIDiscovery{SchemaVersion: 1, Services: services}
	if len(services) == 0 {
		return out, nil
	}
	b, err := os.ReadFile(filepath.Join(run, "proxy"))
	if err != nil {
		return SiteAPIDiscovery{}, ErrSiteAPIUnavailable
	}
	addr, err := netip.ParseAddrPort(strings.TrimSpace(string(b)))
	if err != nil || !addr.Addr().IsLoopback() || addr.Port() == 0 {
		return SiteAPIDiscovery{}, ErrSiteAPIUnavailable
	}
	ca := filepath.Join(run, "ca.crt")
	if info, err := os.Stat(ca); err != nil || !info.Mode().IsRegular() {
		return SiteAPIDiscovery{}, ErrSiteAPIUnavailable
	}
	out.ProxyURL, out.CAFile = "http://"+addr.String(), ca
	return out, nil
}

func siteAPIPlaceholder(token, id string) string {
	mac := hmac.New(sha256.New, []byte(token))
	mac.Write([]byte("open-habitat site API placeholder v1\x00" + id))
	return "ohs_" + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func visible(v string, max int) bool {
	return len(v) <= max && utf8.ValidString(v) && strings.IndexFunc(v, unicode.IsControl) < 0 && strings.TrimSpace(v) == v
}

func exactDNSHost(host string) bool {
	if len(host) > 253 || !strings.Contains(host, ".") || net.ParseIP(host) != nil || strings.HasSuffix(host, ".localhost") || strings.HasSuffix(host, ".local") {
		return false
	}
	for label := range strings.SplitSeq(host, ".") {
		if !dnsLabel.MatchString(label) {
			return false
		}
	}
	return true
}

func siteAPIHeader(v string) bool {
	if !headerWord.MatchString(v) {
		return false
	}
	v = strings.ToLower(v)
	if strings.HasPrefix(v, "proxy-") || strings.HasPrefix(v, "sec-") || strings.HasPrefix(v, "x-forwarded-") {
		return false
	}
	switch v {
	case "host", "connection", "keep-alive", "content-length", "transfer-encoding", "te", "trailer", "upgrade", "expect", "forwarded":
		return false
	}
	return true
}

// TestTarget constructs an origin-form GET at the first configured host. The
// editable path cannot select an authority, userinfo, query or fragment.
func (d SiteAPI) TestTarget() *url.URL {
	return &url.URL{Scheme: "https", Host: d.Hosts[0], Path: d.TestPath}
}

func (d SiteAPIDraft) HeaderValue(secret string) string {
	if d.Prefix != "" {
		return d.Prefix + " " + secret
	}
	return secret
}

func (d SiteAPIDraft) Validate() error {
	switch {
	case (d.ID == "") != (d.Revision == "") || (d.ID != "" && (!siteAPIID.MatchString(d.ID) || !siteAPIID.MatchString(d.Revision))):
		return ErrSiteAPIDraft
	case !visible(d.Name, 120) || d.Name == "":
		return SiteAPIDraftError("name_invalid")
	case !visible(d.Purpose, 800) || d.Purpose == "":
		return SiteAPIDraftError("purpose_invalid")
	case !siteAPIHeader(d.Header):
		return SiteAPIDraftError("header_invalid")
	case strings.EqualFold(d.Prefix, "basic"):
		return SiteAPIDraftError("prefix_basic")
	case d.Prefix != "" && !schemeWord.MatchString(d.Prefix):
		return SiteAPIDraftError("prefix_invalid")
	case len(d.Hosts) == 0 || len(d.Hosts) > 8:
		return SiteAPIDraftError("hosts_invalid")
	case !visible(d.TestPath, 512) || !strings.HasPrefix(d.TestPath, "/") || strings.HasPrefix(d.TestPath, "//") || strings.ContainsAny(d.TestPath, "?%#\\"):
		return SiteAPIDraftError("path_invalid")
	}
	for segment := range strings.SplitSeq(d.TestPath, "/") {
		if segment == "." || segment == ".." {
			return SiteAPIDraftError("path_invalid")
		}
	}
	for i, host := range d.Hosts {
		if !exactDNSHost(host) || slices.Contains(d.Hosts[:i], host) {
			return SiteAPIDraftError("hosts_invalid")
		}
	}
	if d.Secret == "" && d.ID != "" {
		return nil
	}
	return d.validateSecret(d.Secret)
}

func (d SiteAPIDraft) validateSecret(secret string) error {
	if secret == "" || len(secret) > 4096 || strings.Contains(secret, "ohs_") || strings.Contains(secret, TokenPrefix) ||
		strings.IndexFunc(secret, func(r rune) bool { return r < '!' || r > '~' }) >= 0 {
		return SiteAPIDraftError("secret_invalid")
	}
	// Never read back a credential accidentally entered in the same draft's
	// visible metadata. Short keys may appear coincidentally in normal words.
	for _, field := range append([]string{d.Name, d.Purpose, d.Header, d.Prefix, d.TestPath}, d.Hosts...) {
		if field == secret || (len(secret) >= 8 && strings.Contains(field, secret)) {
			return SiteAPIDraftError("secret_in_text")
		}
	}
	return nil
}

// This single private file is both the catalog and iron's credential source.
// A distinct top-level slot per revision prevents an old ruleset from loading
// a new secret under an old host/header while a reload is in flight.
func (d Dir) siteAPIs() string { return string(d) + "/site-api-keys.json" }

type siteAPIRecords struct {
	list    []SiteAPI
	secrets map[string]string
}

func (d Dir) readSiteAPIs() (siteAPIRecords, error) {
	r := siteAPIRecords{list: []SiteAPI{}, secrets: map[string]string{}}
	b, err := d.readFile(d.siteAPIs())
	if errors.Is(err, os.ErrNotExist) {
		return r, nil
	}
	if err != nil {
		return r, ErrSiteAPIUnavailable
	}
	var fields map[string]json.RawMessage
	if json.Unmarshal(b, &fields) != nil || json.Unmarshal(fields["services"], &r.list) != nil || r.list == nil || len(r.list) > MaxSiteAPIs || len(fields) != len(r.list)+1 {
		return r, ErrSiteAPIUnavailable
	}
	ids := map[string]bool{}
	for _, v := range r.list {
		var secret string
		if v.ID == "" || ids[v.ID] || r.secrets[v.Revision] != "" || json.Unmarshal(fields[v.Revision], &secret) != nil || secret == "" || (SiteAPIDraft{v, secret}).Validate() != nil {
			return r, ErrSiteAPIUnavailable
		}
		ids[v.ID], r.secrets[v.Revision] = true, secret
	}
	return r, nil
}

func (r siteAPIRecords) marshal() ([]byte, error) {
	out := map[string]any{"services": r.list}
	for rev, secret := range r.secrets {
		out[rev] = secret
	}
	return json.Marshal(out)
}

func (r siteAPIRecords) find(id string) int {
	return slices.IndexFunc(r.list, func(v SiteAPI) bool { return v.ID == id })
}

// builtInHost reports a host whose calls iron already serves with model,
// search or Slack keys. A site API key may not name one: every call to a
// site API host passes the decision service in both of iron's calls, and the
// built-in calls must stay exactly as they are without it.
func builtInHost(host string) bool {
	return host == "slack.com" || slices.ContainsFunc(Services, func(svc Service) bool { return svc.Host == host })
}

func (r siteAPIRecords) secret(d SiteAPIDraft) (string, error) {
	if err := d.Validate(); err != nil {
		return "", err
	}
	if slices.ContainsFunc(d.Hosts, builtInHost) {
		return "", SiteAPIDraftError("host_in_use")
	}
	if d.ID != "" {
		i := r.find(d.ID)
		if i < 0 || r.list[i].Revision != d.Revision {
			return "", ErrSiteAPIChanged
		}
		if d.Secret == "" {
			// Write-only custody would mean nothing if an administrator could
			// redirect someone else's stored secret to a newly named endpoint.
			old := r.list[i]
			if !strings.EqualFold(d.Header, old.Header) || d.Prefix != old.Prefix || slices.ContainsFunc(d.Hosts, func(host string) bool { return !slices.Contains(old.Hosts, host) }) {
				return "", ErrSiteAPISecretNeeded
			}
			d.Secret = r.secrets[d.Revision]
		}
	}
	if err := d.validateSecret(d.Secret); err != nil {
		return "", err
	}
	return d.Secret, nil
}

func (s *Store) SiteAPIs() ([]SiteAPI, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	r, err := s.dir.readSiteAPIs()
	if err != nil {
		return nil, err
	}
	return r.list, nil
}

// SiteAPIProbe runs a probe with the requested revision, never returning the
// credential to the caller. The callback must not consume any response data.
func (s *Store) SiteAPIProbe(d SiteAPIDraft, probe func(*url.URL, string, string) error) error {
	s.mu.Lock()
	r, err := s.dir.readSiteAPIs()
	s.mu.Unlock()
	if err != nil {
		return err
	}
	secret, err := r.secret(d)
	if err != nil {
		return err
	}
	return probe(d.TestTarget(), http.CanonicalHeaderKey(d.Header), d.HeaderValue(secret))
}

func siteAPIIdentifier() (string, error) {
	var b [12]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(b[:]), nil
}

func (s *Store) SaveSiteAPI(ctx context.Context, d SiteAPIDraft) (SiteAPI, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.Ready() {
		return SiteAPI{}, ErrSiteAPIUnavailable
	}
	r, err := s.dir.readSiteAPIs()
	if err != nil {
		return SiteAPI{}, err
	}
	secret, err := r.secret(d)
	if err != nil {
		return SiteAPI{}, err
	}
	v := d.SiteAPI
	i := r.find(v.ID)
	if i == -1 {
		if len(r.list) >= MaxSiteAPIs {
			return SiteAPI{}, ErrSiteAPIFull
		}
		v.ID, err = siteAPIIdentifier()
		if err != nil {
			return SiteAPI{}, err
		}
	}
	v.Revision, err = siteAPIIdentifier()
	if err != nil {
		return SiteAPI{}, err
	}
	prev, err := r.marshal()
	if err != nil {
		return SiteAPI{}, err
	}
	if i == -1 {
		r.list = append(r.list, v)
	} else {
		delete(r.secrets, d.Revision)
		r.list[i] = v
	}
	r.secrets[v.Revision] = secret
	return v, s.applySiteAPIs(ctx, r, prev)
}

func (s *Store) DeleteSiteAPI(ctx context.Context, id, rev string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.Ready() {
		return ErrSiteAPIUnavailable
	}
	r, err := s.dir.readSiteAPIs()
	if err != nil {
		return err
	}
	i := r.find(id)
	if i < 0 || r.list[i].Revision != rev {
		return ErrSiteAPIChanged
	}
	prev, err := r.marshal()
	if err != nil {
		return err
	}
	r.list = slices.Delete(r.list, i, i+1)
	delete(r.secrets, rev)
	if err := s.applySiteAPIs(ctx, r, prev); err != nil {
		return err
	}
	// The service is gone and its identifier is never used again, so its
	// limits bind nothing; removing them is tidying. Its counts stay until
	// they age out, for the report.
	_ = s.dir.forgetSiteAPILimits("", id)
	return nil
}

func (s *Store) applySiteAPIs(ctx context.Context, r siteAPIRecords, prev []byte) error {
	b, err := r.marshal()
	if err != nil {
		return err
	}
	path := s.dir.siteAPIs()
	if err := s.dir.writeFile(path, b); err != nil {
		return err
	}
	if err := s.applyLocked(ctx); err != nil {
		if s.dir.writeFile(path, prev) != nil || s.applyLocked(context.WithoutCancel(ctx)) != nil {
			return ErrSiteAPIUnavailable
		}
		return err
	}
	return nil
}

func (s *Store) SiteAPIsFor(ctx context.Context, who string) ([]SiteAPIForAgent, error) {
	if err := validUser(who); err != nil {
		return nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	r, err := s.dir.readSiteAPIs()
	if err != nil {
		return nil, err
	}
	out := []SiteAPIForAgent{}
	if len(r.list) == 0 {
		return out, nil
	}
	held, err := s.dir.readSuspended()
	if err != nil || held[who] || !s.Ready() {
		return nil, ErrSiteAPIUnavailable
	}
	limits, err := s.dir.readSiteAPILimits()
	if err != nil {
		return nil, ErrSiteAPIUnavailable
	}
	token, err := s.tokenLocked(ctx, who)
	if err != nil {
		return nil, err
	}
	for _, v := range r.list {
		// A limit of 0 takes the service away: the person is not told of it.
		if !limits.removed(who, v.ID) {
			out = append(out, SiteAPIForAgent{v.Name, v.Purpose, v.Header, v.Prefix, v.Hosts, siteAPIPlaceholder(token, v.ID)})
		}
	}
	return out, nil
}

func (d Dir) renderSiteAPIs(b *strings.Builder, addrs listenAddrs, users []string, tokens map[string]string, q func(string) string) (int, error) {
	r, err := d.readSiteAPIs()
	if err != nil {
		return 0, err
	}
	// A site key is swapped only where the decision service is asked first:
	// without one there is no route, never an uncounted one.
	if addrs.Decision == "" {
		return 0, nil
	}
	limits, err := d.readSiteAPILimits()
	if err != nil {
		return 0, err
	}
	routes := 0
	for _, v := range r.list {
		for _, u := range users {
			if limits.removed(u, v.ID) {
				continue
			}
			routes++
			fmt.Fprintf(b, "\n        - source: {type: file, path: %s, json_key: %s}\n          replace:\n            proxy_value: %s\n            match_headers: [%s]\n          rules:", q(d.siteAPIs()), q(v.Revision), q(siteAPIPlaceholder(tokens[u], v.ID)), q(v.Header))
			for _, host := range v.Hosts {
				fmt.Fprintf(b, "\n            - host: %s\n              ports: [443]\n              require_tls: true", q(host))
			}
		}
	}
	return routes, nil
}

// renderDecision puts the decision service before the swaps for every site
// API host, so iron asks it about each request there before substituting. The
// rule is the host and port alone: a narrower one would let a request the
// swap rule still matches go unasked. Without a site API there is no such
// transform, and iron's configuration is what it was without this feature.
func (d Dir) renderDecision(b *strings.Builder, addrs listenAddrs, q func(string) string) error {
	if addrs.Decision == "" {
		return nil
	}
	r, err := d.readSiteAPIs()
	if err != nil {
		return err
	}
	var hosts []string
	for _, v := range r.list {
		for _, host := range v.Hosts {
			if !slices.Contains(hosts, host) {
				hosts = append(hosts, host)
			}
		}
	}
	if len(hosts) == 0 {
		return nil
	}
	slices.Sort(hosts)
	fmt.Fprintf(b, "\n  - name: grpc\n    config:\n      name: %s\n      target: %s\n      tls: {enabled: true, ca_cert: %s, cert: %s, key: %s}\n      send_request_body: false\n      send_response_body: false\n      rules:",
		decisionTransform, q(addrs.Decision), q(d.decisionCA()), q(d.decisionCert()), q(d.decisionKey()))
	for _, host := range hosts {
		fmt.Fprintf(b, "\n        - host: %s\n          ports: [443]", q(host))
	}
	return nil
}
