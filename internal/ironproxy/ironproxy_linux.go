//go:build linux

// Package ironproxy is the installation's one iron-proxy (ADR 0044): its
// state directory, its configuration and the two small programs that touch
// them. The gateway uses Store to save a key and a person's proxy token and
// to ask the running iron to reload; `open-habitat iron exec` (Run) prepares
// the state directory and starts the pinned upstream iron-proxy.
//
// The real key is only ever in files under the state directory, which only the
// service account can read (and the gateway's own site key records beside it).
// A person holds one proxy token, which iron swaps for that person's key of a
// service on requests to that service's own host over TLS and which means
// nothing anywhere else. Nothing here defends against a hostile agent:
// it keeps the key out of what an agent in ordinary work can read.
package ironproxy

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

// Service is one provider whose key sits behind iron: the host its requests go
// to and the header that carries the key there.
type Service struct{ Name, Host, Header string }

var Search = Service{"search", SearchHost, SearchHeader}

var Services = func() []Service {
	services := []Service{Search}
	for _, id := range providerregistry.KeyIDs() {
		svc, _ := ModelService(id)
		services = append(services, svc)
	}
	return services
}()

// ModelService is the model provider named by Pi's provider id.
func ModelService(provider string) (Service, bool) {
	host, header, ok := providerregistry.KeyBinding(provider)
	if !ok {
		return Service{}, false
	}
	return Service{provider, host, header}, true
}

// ErrProviderConflict means another plan already occupies the same regional
// upstream slot for this person. Nothing was changed.
var ErrProviderConflict = errors.New("provider_conflict")

const (
	// SearchHost and SearchHeader are where the search extension sends its
	// key: Brave's API host and the header that carries it.
	SearchHost   = "api.search.brave.com"
	SearchHeader = "X-Subscription-Token"

	// TokenPrefix marks a proxy token. It is letters, digits and underscore
	// so it passes everywhere a search key does, and it tells the daemon that
	// the key file holds a token, not a key.
	TokenPrefix = "ohp_"

	// RunDirectory is what iron publishes for people's processes to read:
	// the tunnel address in `proxy` and the CA certificate in `ca.crt`. It is
	// the service's RuntimeDirectory, so it exists only while iron runs.
	RunDirectory = "/run/open-habitat-iron"

	// The gateway's records of the site's search key and of the site AI key,
	// which iron reads directly (their `key` field) so each key has one copy.
	siteKeyRecord   = "site-search-key.json"
	siteAIKeyRecord = "site-ai-key.json"
)

// Paths of one state directory. Every file is 0600 in a 0700 directory.
func (d Dir) caCert() string    { return filepath.Join(string(d), "ca.crt") }
func (d Dir) caKey() string     { return filepath.Join(string(d), "ca.key") }
func (d Dir) config() string    { return filepath.Join(string(d), "config.yaml") }
func (d Dir) listen() string    { return filepath.Join(string(d), "listen.json") }
func (d Dir) tokens() string    { return filepath.Join(string(d), "tokens.json") }
func (d Dir) mgmtToken() string { return filepath.Join(string(d), "management-token") }

// own is the file holding a person's own key. People are told apart by
// subject, never by Unix account name, which a later person may be given
// after a removal: the new person must not inherit the old one's token or key.
func (d Dir) own(svc Service, who string) string {
	return filepath.Join(string(d), "keys", "own-"+svc.Name+"-"+strings.ReplaceAll(who, ":", "_"))
}

// Dir is iron's state directory, a subdirectory of the gateway's own.
type Dir string

// SitePath is where the gateway keeps the site's search key record, beside
// the state directory.
func (d Dir) SitePath() string { return filepath.Join(filepath.Dir(string(d)), siteKeyRecord) }

// SiteAIPath is where the gateway keeps the site AI key record (ADR 0030).
func (d Dir) SiteAIPath() string { return filepath.Join(filepath.Dir(string(d)), siteAIKeyRecord) }

type listenAddrs struct {
	Tunnel     string `json:"tunnel"`
	Management string `json:"management"`
}

func (d Dir) listenAddrs() (listenAddrs, error) {
	var a listenAddrs
	b, err := os.ReadFile(d.listen())
	if err != nil {
		return a, err
	}
	if json.Unmarshal(b, &a) != nil || a.Tunnel == "" || a.Management == "" {
		return a, errors.New("iron listen addresses unreadable")
	}
	return a, nil
}

// validSubject is a person's name in this package: their subject (ADR 0041),
// which is also safe in a file name once ":" is replaced.
func validSubject(who string) bool { return subject.GitHub(who) || subject.Local(who) }

// Render is iron's configuration for what the state directory holds now: for
// each person with a proxy token and each service, one swap of that token for
// the person's own key of the service, or else the site's, whichever exists.
// A person with a token but no key behind a service has no route there, and
// their token reaches the provider as it is, which refuses it.
func (d Dir) Render() ([]byte, error) {
	addrs, err := d.listenAddrs()
	if err != nil {
		return nil, err
	}
	return d.render(addrs)
}

func (d Dir) render(addrs listenAddrs) ([]byte, error) {
	tokens, err := d.readTokens()
	if err != nil {
		return nil, err
	}
	users := make([]string, 0, len(tokens))
	for u := range tokens {
		users = append(users, u)
	}
	sort.Strings(users)
	q := func(v string) string { b, _ := json.Marshal(v); return string(b) }
	var b strings.Builder
	// Only the tunnel listener is used. iron has no switch for its other
	// listeners, so they are bound to loopback ports nobody is told about.
	fmt.Fprintf(&b, "dns:\n  enabled: false\nproxy:\n  http_listen: \"127.0.0.1:0\"\n  https_listen: \"127.0.0.1:0\"\n  tunnel_listen: %s\n", q(addrs.Tunnel))
	fmt.Fprintf(&b, "tls:\n  mode: mitm\n  ca_cert: %s\n  ca_key: %s\n", q(d.caCert()), q(d.caKey()))
	fmt.Fprintf(&b, "metrics:\n  listen: \"127.0.0.1:0\"\nmanagement:\n  listen: %s\n  api_key_env: IRON_MANAGEMENT_API_KEY\nlog:\n  level: info\n", q(addrs.Management))
	b.WriteString("transforms:\n  - name: secrets\n    config:\n      secrets:")
	routes := 0
	for _, u := range users {
		for _, svc := range Services {
			source := ""
			switch {
			case exists(d.own(svc, u)):
				source = fmt.Sprintf("{type: file, path: %s}", q(d.own(svc, u)))
			default:
				field := d.siteField(svc)
				if field == "" {
					continue
				}
				source = fmt.Sprintf("{type: file, path: %s, json_key: %s}", q(d.sitePath(svc)), field)
			}
			routes++
			fmt.Fprintf(&b, "\n        - source: %s\n          replace:\n            proxy_value: %s\n            match_headers: [%s]\n          rules:\n            - host: %s\n              require_tls: true", source, q(tokens[u]), q(svc.Header), q(svc.Host))
		}
	}
	slackRoutes, err := d.renderSlack(&b, q)
	if err != nil {
		return nil, err
	}
	if routes+slackRoutes == 0 {
		b.WriteString(" []")
	}
	b.WriteString("\n")
	return []byte(b.String()), nil
}

func (d Dir) sitePath(svc Service) string {
	if svc == Search {
		return d.SitePath()
	}
	return d.SiteAIPath()
}

// siteField names the secret in the current record for svc. New AI records
// use a route-specific field: if the record changes before iron loads the
// rendered rules, a stale source cannot use the new key on the old host.
func (d Dir) siteField(svc Service) string {
	if svc != Search && !providerregistry.SiteKeyRoute(svc.Name) {
		return ""
	}
	b, err := os.ReadFile(d.sitePath(svc))
	if err != nil {
		return ""
	}
	var fields map[string]json.RawMessage
	if json.Unmarshal(b, &fields) != nil {
		return ""
	}
	var field = "key"
	var name string
	if svc == Search {
		if json.Unmarshal(fields["backend"], &name) != nil || name != "brave" {
			return ""
		}
	} else {
		var version int
		if json.Unmarshal(fields["provider"], &name) != nil || name != svc.Name || json.Unmarshal(fields["version"], &version) != nil {
			return ""
		}
		switch version {
		case 1:
		case 2:
			field = providerregistry.SiteKeyField(svc.Name)
		default:
			return ""
		}
	}
	var key string
	if json.Unmarshal(fields[field], &key) != nil || key == "" {
		return ""
	}
	return field
}

func exists(path string) bool {
	st, err := os.Lstat(path)
	return err == nil && st.Mode().IsRegular()
}

func (d Dir) readTokens() (map[string]string, error) {
	tokens := map[string]string{}
	b, err := os.ReadFile(d.tokens())
	if errors.Is(err, os.ErrNotExist) {
		return tokens, nil
	}
	if err != nil {
		return nil, err
	}
	if json.Unmarshal(b, &tokens) != nil {
		return nil, errors.New("iron token file unreadable")
	}
	for u, t := range tokens {
		if !validSubject(u) || !strings.HasPrefix(t, TokenPrefix) {
			return nil, errors.New("iron token file unreadable")
		}
	}
	return tokens, nil
}

func (d Dir) writeTokens(tokens map[string]string) error {
	b, err := json.Marshal(tokens)
	if err != nil {
		return err
	}
	return writeFile(d.tokens(), b)
}

// writeFile replaces path atomically, readable by the service account only.
func writeFile(path string, data []byte) error {
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".tmp-")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if err = f.Chmod(0600); err == nil {
		_, err = f.Write(data)
	}
	if err == nil {
		err = f.Sync()
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}

// NewToken is a random proxy token: 192 bits, accepted wherever a search key
// is.
func NewToken() (string, error) {
	var b [24]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return TokenPrefix + base64.RawURLEncoding.EncodeToString(b[:]), nil
}

// IsToken reports whether a stored search key is a proxy token.
func IsToken(key string) bool { return strings.HasPrefix(key, TokenPrefix) }

// Store is the gateway's side: it changes the state directory and asks the
// running iron to reload. One lock orders every change.
type Store struct {
	dir    Dir
	mu     sync.Mutex
	client *http.Client
}

// NewStore returns the store of one state directory.
func NewStore(dir string) *Store {
	return &Store{dir: Dir(dir), client: &http.Client{Timeout: 10 * time.Second}}
}

// Ready reports whether an iron is running for this directory: it published
// its addresses and answers on its management port.
func (s *Store) Ready() bool {
	a, err := s.dir.listenAddrs()
	if err != nil {
		return false
	}
	c, err := net.DialTimeout("tcp", a.Management, 500*time.Millisecond)
	if err != nil {
		return false
	}
	c.Close()
	return true
}

// Present reports whether the state directory exists, which it does once an
// iron has run here or a key has been saved.
func (s *Store) Present() bool {
	st, err := os.Stat(string(s.dir))
	return err == nil && st.IsDir()
}

func validUser(who string) error {
	if !validSubject(who) {
		return errors.New("invalid person")
	}
	return nil
}

// Token is the person's proxy token, made on first use. A new token reaches
// iron before it is returned, so the person can use it at once.
func (s *Store) Token(ctx context.Context, who string) (string, error) {
	if err := validUser(who); err != nil {
		return "", err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	tokens, err := s.dir.readTokens()
	if err != nil {
		return "", err
	}
	if t, ok := tokens[who]; ok {
		return t, nil
	}
	t, err := NewToken()
	if err != nil {
		return "", err
	}
	tokens[who] = t
	if err = s.dir.writeTokens(tokens); err != nil {
		return "", err
	}
	if err = s.applyLocked(ctx); err != nil {
		// A token iron may not know must not be handed out by a retry that
		// finds it stored: take it back, so the retry makes and applies one.
		delete(tokens, who)
		_ = s.dir.writeTokens(tokens)
		return "", err
	}
	return t, nil
}

// TokenIfAny is the person's proxy token, or "" if they have none yet. It
// changes nothing.
func (s *Store) TokenIfAny(who string) (string, error) {
	if err := validUser(who); err != nil {
		return "", err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	tokens, err := s.dir.readTokens()
	if err != nil {
		return "", err
	}
	return tokens[who], nil
}

// SetOwn stores the person's own key of a service, which their token swaps
// for from now on.
func (s *Store) SetOwn(ctx context.Context, who string, svc Service, key string) error {
	return s.SetOwnChecked(ctx, who, svc, key, nil)
}

// SetOwnChecked orders filing a key and handing the token to Pi. If an apply
// fails, or commit can prove Pi did not change, restore the previous key while
// still holding the lock. After an uncertain daemon reply commit must keep the
// key: Pi may already hold its token. commit must not call Store methods.
func (s *Store) SetOwnChecked(ctx context.Context, who string, svc Service, key string, commit func() (keep bool, err error)) error {
	if err := validUser(who); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, id := range providerregistry.ExclusivePeer(svc.Name) {
		peer, _ := ModelService(id)
		if exists(s.dir.own(peer, who)) {
			return ErrProviderConflict
		}
	}
	path := s.dir.own(svc, who)
	previous, err := os.ReadFile(path)
	hadKey := err == nil
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if err := writeFile(path, []byte(key)); err != nil {
		return err
	}
	err = s.applyLocked(ctx)
	if err == nil {
		if commit == nil {
			return nil
		}
		keep, commitErr := commit()
		if keep {
			return commitErr
		}
		err = commitErr
	}
	var restoreErr error
	if hadKey {
		restoreErr = writeFile(path, previous)
	} else {
		restoreErr = os.Remove(path)
	}
	if restoreErr == nil {
		restoreErr = s.applyLocked(context.WithoutCancel(ctx))
	}
	if restoreErr != nil {
		return fmt.Errorf("restore iron binding: %w", restoreErr)
	}
	return err
}

// RemoveOwn removes the person's own key of a service. Their token stays: it
// serves their other services, and is useless where no key is behind it.
func (s *Store) RemoveOwn(ctx context.Context, who string, svc Service) error {
	if err := validUser(who); err != nil {
		return err
	}
	if !s.Present() {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := os.Remove(s.dir.own(svc, who)); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return s.applyLocked(ctx)
}

// Revoke removes the person's keys and their token. The files go even if
// iron cannot be told; a restarted iron starts from them.
func (s *Store) Revoke(ctx context.Context, who string) error {
	if err := validUser(who); err != nil {
		return err
	}
	if !s.Present() {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := os.RemoveAll(s.dir.slackPerson(who)); err != nil {
		return err
	}
	for _, svc := range Services {
		if err := os.Remove(s.dir.own(svc, who)); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	tokens, err := s.dir.readTokens()
	if err != nil {
		return err
	}
	delete(tokens, who)
	if err = s.dir.writeTokens(tokens); err != nil {
		return err
	}
	return s.applyLocked(ctx)
}

// Apply makes iron use what the state directory holds now, after the site's
// key record changed.
func (s *Store) Apply(ctx context.Context) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.applyLocked(ctx)
}

func (s *Store) applyLocked(ctx context.Context) error {
	cfg, err := s.dir.Render()
	if err != nil {
		return err
	}
	if err = writeFile(s.dir.config(), cfg); err != nil {
		return err
	}
	a, err := s.dir.listenAddrs()
	if err != nil {
		return err
	}
	token, err := os.ReadFile(s.dir.mgmtToken())
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://"+a.Management+"/v1/reload", http.NoBody)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(string(token)))
	res, err := s.client.Do(req)
	if err != nil {
		return errors.New("iron did not take the change")
	}
	defer res.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 4096))
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("iron refused the change (HTTP %d)", res.StatusCode)
	}
	return nil
}

// Prepare makes the state directory ready for iron to start and returns the
// management token: the CA (made by the pinned iron itself), the token, the
// listen addresses and the configuration.
//
// The chosen addresses are returned, not written to listen.json: that file is
// what the gateway and people's processes act on, so Run writes it only once
// the listeners are known to belong to iron.
func Prepare(ctx context.Context, dir Dir, generateCA func(ctx context.Context, outdir string) error) (mgmtToken string, addrs listenAddrs, err error) {
	// A previous run's addresses are stale and must not be trusted.
	if err = os.Remove(dir.listen()); err != nil && !errors.Is(err, os.ErrNotExist) {
		return "", addrs, err
	}
	if err = os.MkdirAll(filepath.Join(string(dir), "keys"), 0700); err != nil {
		return "", addrs, err
	}
	if err = os.Chmod(string(dir), 0700); err != nil {
		return "", addrs, err
	}
	if !exists(dir.caCert()) || !exists(dir.caKey()) {
		_ = os.Remove(dir.caCert())
		_ = os.Remove(dir.caKey())
		if err = generateCA(ctx, string(dir)); err != nil {
			return "", addrs, err
		}
	}
	b, err := os.ReadFile(dir.mgmtToken())
	if errors.Is(err, os.ErrNotExist) {
		var raw [32]byte
		if _, err = rand.Read(raw[:]); err != nil {
			return "", addrs, err
		}
		b = []byte(hex.EncodeToString(raw[:]))
		err = writeFile(dir.mgmtToken(), b)
	}
	if err != nil {
		return "", addrs, err
	}
	// The addresses change at every start. Ports picked this way can be taken
	// by someone else before iron binds them; Run therefore checks, after iron
	// is listening, that every listener on them is iron's own.
	tunnel, mgmt, err := freePorts()
	if err != nil {
		return "", addrs, err
	}
	addrs = listenAddrs{Tunnel: tunnel, Management: mgmt}
	cfg, err := dir.render(addrs)
	if err != nil {
		return "", addrs, err
	}
	if err = writeFile(dir.config(), cfg); err != nil {
		return "", addrs, err
	}
	return strings.TrimSpace(string(b)), addrs, nil
}

func freePorts() (a, b string, err error) {
	var ls []net.Listener
	defer func() {
		for _, l := range ls {
			l.Close()
		}
	}()
	var out [2]string
	for i := range out {
		l, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			return "", "", err
		}
		ls = append(ls, l)
		out[i] = l.Addr().String()
	}
	return out[0], out[1], nil
}

// Publish writes what people's processes read to run, which must be a
// directory only the service can write: the tunnel address and the CA
// certificate, both public.
func Publish(dir Dir, run string) error {
	a, err := dir.listenAddrs()
	if err != nil {
		return err
	}
	ca, err := os.ReadFile(dir.caCert())
	if err != nil {
		return err
	}
	for name, data := range map[string][]byte{"ca.crt": ca, "proxy": []byte(a.Tunnel + "\n")} {
		if err = writePublic(filepath.Join(run, name), data); err != nil {
			return err
		}
	}
	return nil
}

func writePublic(path string, data []byte) error {
	f, err := os.CreateTemp(filepath.Dir(path), ".tmp-")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if err = f.Chmod(0644); err == nil {
		_, err = io.Copy(f, bytes.NewReader(data))
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}
