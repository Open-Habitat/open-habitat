//go:build linux

// Package ironproxy is the installation's one iron-proxy (ADR 0044): its
// state directory, its configuration and the two small programs that touch
// them. The gateway uses Store to save a key and a person's proxy token and
// to ask the running iron to reload; `open-habitat iron exec` (Run) prepares
// the state directory and starts the pinned upstream iron-proxy.
//
// The real key is only ever in files under the state directory, which belongs
// to iron's own account and is shared with the gateway alone through a group
// (the gateway files keys there and cannot be reached from there).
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

	"golang.org/x/sys/unix"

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
	// which the gateway copies into iron's state; iron reads the copies (their
	// `key` field).
	siteKeyRecord   = "site-search-key.json"
	siteAIKeyRecord = "site-ai-key.json"
)

// StateDirectory is iron's own state directory, owned by iron's account
// (systemd StateDirectory open-habitat-iron). Its group is the gateway's way
// in: the directory is setgid, so what the gateway files there stays readable
// by iron. Iron's account has no access to the gateway's state.
const StateDirectory = "/var/lib/open-habitat-iron"

// Paths of one state directory. Every file is 0660 in a 02770 directory.
func (d Dir) caCert() string    { return filepath.Join(string(d), "ca.crt") }
func (d Dir) caKey() string     { return filepath.Join(string(d), "ca.key") }
func (d Dir) config() string    { return filepath.Join(string(d), "config.yaml") }
func (d Dir) listen() string    { return filepath.Join(string(d), "listen.json") }
func (d Dir) tokens() string    { return filepath.Join(string(d), "tokens.json") }
func (d Dir) mgmtToken() string { return filepath.Join(string(d), "management-token") }
func (d Dir) suspended() string { return filepath.Join(string(d), "suspended.json") }

// own is the file holding a person's own key. People are told apart by
// subject, never by Unix account name, which a later person may be given
// after a removal: the new person must not inherit the old one's token or key.
func (d Dir) own(svc Service, who string) string {
	return filepath.Join(string(d), "keys", "own-"+svc.Name+"-"+strings.ReplaceAll(who, ":", "_"))
}

// Dir is iron's state directory.
type Dir string

// SitePath is iron's copy of the gateway's site search key record. The gateway
// keeps its own record in its own state and copies it here at every Apply.
func (d Dir) SitePath() string { return filepath.Join(string(d), siteKeyRecord) }

// SiteAIPath is iron's copy of the gateway's site AI key record (ADR 0030).
func (d Dir) SiteAIPath() string { return filepath.Join(string(d), siteAIKeyRecord) }

type listenAddrs struct {
	Tunnel     string `json:"tunnel"`
	Management string `json:"management"`
	// Decision is where the supervisor answers iron about requests to site
	// API hosts; "" when no decision service runs.
	Decision string `json:"decision,omitempty"`
}

func (d Dir) listenAddrs() (listenAddrs, error) {
	var a listenAddrs
	b, err := d.readFile(d.listen())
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
	held, err := d.readSuspended()
	if err != nil {
		return nil, err
	}
	users := make([]string, 0, len(tokens))
	for u := range tokens {
		// A suspended person's token has no route: it reaches the provider
		// as it is, which refuses it. Their keys and token stay on file.
		if !held[u] {
			users = append(users, u)
		}
	}
	sort.Strings(users)
	q := func(v string) string { b, _ := json.Marshal(v); return string(b) }
	var b strings.Builder
	// Only the tunnel listener is used. iron has no switch for its other
	// listeners, so they are bound to loopback ports nobody is told about.
	fmt.Fprintf(&b, "dns:\n  enabled: false\nproxy:\n  http_listen: \"127.0.0.1:0\"\n  https_listen: \"127.0.0.1:0\"\n  tunnel_listen: %s\n", q(addrs.Tunnel))
	fmt.Fprintf(&b, "tls:\n  mode: mitm\n  ca_cert: %s\n  ca_key: %s\n", q(d.caCert()), q(d.caKey()))
	fmt.Fprintf(&b, "metrics:\n  listen: \"127.0.0.1:0\"\nmanagement:\n  listen: %s\n  api_key_env: IRON_MANAGEMENT_API_KEY\nlog:\n  level: info\n", q(addrs.Management))
	b.WriteString("transforms:")
	if err := d.renderDecision(&b, addrs, q); err != nil {
		return nil, err
	}
	b.WriteString("\n  - name: secrets\n    config:\n      secrets:")
	// Site API swaps come first. Iron applies the swaps in order to the same
	// headers, so a swap rendered before them could put a site placeholder
	// into a header after the decision service looked at it.
	siteRoutes, err := d.renderSiteAPIs(&b, addrs, users, tokens, q)
	if err != nil {
		return nil, err
	}
	routes := 0
	for _, u := range users {
		for _, svc := range Services {
			source := ""
			switch {
			case d.exists(d.own(svc, u)):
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
	if routes+slackRoutes+siteRoutes == 0 {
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
	b, err := d.readFile(d.sitePath(svc))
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

// rel is path relative to the state directory, which it must be inside.
func (d Dir) rel(path string) (string, error) {
	rel, err := filepath.Rel(string(d), path)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, "../") {
		return "", errors.New("path outside the state directory")
	}
	return rel, nil
}

// open opens a file (or, with wantDir, a directory) below the state directory
// without following a symlink anywhere below it, one component at a time with
// O_NOFOLLOW (openat2 is not available under iron's own unit, whose
// RestrictSUIDSGID filter disables it). Iron's account can write this
// directory, and the gateway, which reads and writes in it, has authority
// iron's account lacks: a path iron replaced with a link to something only the
// gateway can reach must not be read, written or removed through that link.
// Files are opened non-blocking, so a pipe iron planted cannot hold a caller.
func (d Dir) open(path string, wantDir bool) (*os.File, error) {
	rel, err := d.rel(path)
	if err != nil {
		return nil, err
	}
	fd, err := unix.Open(string(d), unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, err
	}
	parts := strings.Split(rel, "/")
	for i, part := range parts {
		if part == "" || part == "." || part == ".." {
			unix.Close(fd)
			return nil, errors.New("path outside the state directory")
		}
		flags := unix.O_RDONLY | unix.O_NOFOLLOW | unix.O_CLOEXEC | unix.O_NONBLOCK
		if i < len(parts)-1 || wantDir {
			flags |= unix.O_DIRECTORY
		}
		next, err := unix.Openat(fd, part, flags, 0)
		unix.Close(fd)
		if err != nil {
			return nil, err
		}
		fd = next
	}
	return os.NewFile(uintptr(fd), path), nil
}

// maxStateFile bounds what is read from a file iron's account can write.
const maxStateFile = 4 << 20

// readFile reads a regular file below the state directory (see open).
func (d Dir) readFile(path string) ([]byte, error) {
	f, err := d.open(path, false)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	if st, err := f.Stat(); err != nil || !st.Mode().IsRegular() {
		return nil, errors.New("state file is not a regular file")
	}
	b, err := io.ReadAll(io.LimitReader(f, maxStateFile+1))
	if err == nil && len(b) > maxStateFile {
		err = errors.New("state file too large")
	}
	return b, err
}

// readDir lists a directory below the state directory (see open).
func (d Dir) readDir(path string) ([]os.DirEntry, error) {
	f, err := d.open(path, true)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return f.ReadDir(-1)
}

// syncDir flushes a directory below the state directory.
func (d Dir) syncDir(path string) error {
	f, err := d.open(path, true)
	if err != nil {
		return err
	}
	defer f.Close()
	return f.Sync()
}

// exists reports whether path below the state directory is a regular file.
func (d Dir) exists(path string) bool {
	f, err := d.open(path, false)
	if err != nil {
		return false
	}
	defer f.Close()
	st, err := f.Stat()
	return err == nil && st.Mode().IsRegular()
}

// validMgmtToken is the token Prepare makes: 32 random bytes in hex.
func validMgmtToken(t string) bool {
	b, err := hex.DecodeString(t)
	return err == nil && len(b) == 32 && len(t) == 64
}

// remove removes a file below the state directory, as Root.Remove does: a link
// in the path cannot lead outside the directory.
func (d Dir) remove(path string) error {
	rel, err := d.rel(path)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(string(d))
	if err != nil {
		return err
	}
	defer root.Close()
	return root.Remove(rel)
}

// removeAll removes path and what it holds below the state directory.
func (d Dir) removeAll(path string) error {
	rel, err := d.rel(path)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(string(d))
	if err != nil {
		return err
	}
	defer root.Close()
	return root.RemoveAll(rel)
}

func (d Dir) readTokens() (map[string]string, error) {
	tokens := map[string]string{}
	b, err := d.readFile(d.tokens())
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

// readSuspended is the set of people whose token iron does not honour: those
// withdrawn from the installation, until they are admitted again.
func (d Dir) readSuspended() (map[string]bool, error) {
	b, err := d.readFile(d.suspended())
	if errors.Is(err, os.ErrNotExist) {
		return map[string]bool{}, nil
	}
	if err != nil {
		return nil, err
	}
	var list []string
	if json.Unmarshal(b, &list) != nil {
		return nil, errors.New("iron suspension file unreadable")
	}
	out := make(map[string]bool, len(list))
	for _, u := range list {
		if !validSubject(u) {
			return nil, errors.New("iron suspension file unreadable")
		}
		out[u] = true
	}
	return out, nil
}

func (d Dir) writeSuspended(held map[string]bool) error {
	list := make([]string, 0, len(held))
	for u := range held {
		list = append(list, u)
	}
	sort.Strings(list)
	b, err := json.Marshal(list)
	if err != nil {
		return err
	}
	return d.writeFile(d.suspended(), b)
}

func (d Dir) writeTokens(tokens map[string]string) error {
	b, err := json.Marshal(tokens)
	if err != nil {
		return err
	}
	return d.writeFile(d.tokens(), b)
}

// stateFileMode and stateDirMode are what the gateway and iron share: both
// accounts are in the state directory's group and nothing else is.
const (
	stateFileMode = 0660
	stateDirMode  = 0770 | os.ModeSetgid
)

// writeFile replaces path (below the state directory) atomically, readable by
// iron's account and the gateway's alone. Every directory it makes is
// group-writable and setgid whatever the process umask, so what the gateway
// files in it stays readable by iron; only the gateway makes directories, as
// iron's unit may not set a setgid bit. Nothing is reached through a link:
// the work is done in a Root on the state directory.
func (d Dir) writeFile(path string, data []byte) error {
	rel, err := d.rel(path)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(string(d))
	if err != nil {
		return err
	}
	defer root.Close()
	parts := strings.Split(rel, "/")
	for i := 1; i < len(parts); i++ {
		dir := strings.Join(parts[:i], "/")
		err := root.Mkdir(dir, 0700)
		if errors.Is(err, os.ErrExist) {
			continue
		}
		if err != nil {
			return err
		}
		if err = root.Chmod(dir, stateDirMode); err != nil {
			return err
		}
	}
	var tmp [8]byte
	if _, err = rand.Read(tmp[:]); err != nil {
		return err
	}
	name := filepath.Join(filepath.Dir(rel), ".tmp-"+hex.EncodeToString(tmp[:]))
	f, err := root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(name)
	if err = f.Chmod(stateFileMode); err == nil {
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
	return root.Rename(name, rel)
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

// ErrReload means iron could not be reached to take a change that is already
// on disk: a restarted iron starts from it.
var ErrReload = errors.New("iron did not take the change")

// Store is the gateway's side: it changes the state directory and asks the
// running iron to reload. One lock orders every change.
type Store struct {
	dir Dir
	// records is the gateway's own state directory when the store mirrors the
	// site key records from it into dir; "" when there is nothing to copy.
	records string
	mu      sync.Mutex
	client  *http.Client
	// stale is set while the last reload failed, so that the next change,
	// even one that alters nothing on disk, asks iron again.
	stale bool
}

// NewStore returns the store of one state directory.
func NewStore(dir string) *Store {
	return &Store{dir: Dir(dir), client: &http.Client{Timeout: 10 * time.Second}}
}

// NewMirroringStore is NewStore for the gateway: iron cannot read the
// gateway's state, so every Apply copies the site key records from records (the
// gateway's state directory) into iron's, and removes the copy of one the
// gateway no longer has.
func NewMirroringStore(dir, records string) *Store {
	s := NewStore(dir)
	s.records = records
	return s
}

// mirror makes iron's copies of the site key records the gateway's.
func (s *Store) mirror() error {
	if s.records == "" {
		return nil
	}
	for _, name := range []string{siteKeyRecord, siteAIKeyRecord} {
		b, err := os.ReadFile(filepath.Join(s.records, name))
		switch {
		case err == nil:
			err = s.dir.writeFile(filepath.Join(string(s.dir), name), b)
		case errors.Is(err, os.ErrNotExist):
			err = s.dir.remove(filepath.Join(string(s.dir), name))
			if errors.Is(err, os.ErrNotExist) {
				err = nil
			}
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// Sync makes iron's copies of the site key records the gateway's without
// asking a running iron to reload, so that an iron that is down starts from
// what the gateway holds now.
func (s *Store) Sync() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.mirror()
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
	return s.tokenLocked(ctx, who)
}

func (s *Store) tokenLocked(ctx context.Context, who string) (string, error) {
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
		if s.dir.exists(s.dir.own(peer, who)) {
			return ErrProviderConflict
		}
	}
	path := s.dir.own(svc, who)
	previous, err := s.dir.readFile(path)
	hadKey := err == nil
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if err := s.dir.writeFile(path, []byte(key)); err != nil {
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
		restoreErr = s.dir.writeFile(path, previous)
	} else {
		restoreErr = s.dir.remove(path)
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
	if err := s.dir.remove(s.dir.own(svc, who)); err != nil && !errors.Is(err, os.ErrNotExist) {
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
	if err := s.dir.removeAll(s.dir.slackPerson(who)); err != nil {
		return err
	}
	for _, svc := range Services {
		if err := s.dir.remove(s.dir.own(svc, who)); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	// Tidying only: limits of a subject without a token bind nobody, and an
	// unreadable limits file must not stand in the way of a revocation.
	_ = s.dir.forgetSiteAPILimits(who, "")
	tokens, err := s.dir.readTokens()
	if err != nil {
		return err
	}
	delete(tokens, who)
	if err = s.dir.writeTokens(tokens); err != nil {
		return err
	}
	held, err := s.dir.readSuspended()
	if err != nil {
		return err
	}
	if held[who] {
		delete(held, who)
		if err = s.dir.writeSuspended(held); err != nil {
			return err
		}
	}
	return s.applyLocked(ctx)
}

// Suspend makes iron stop honouring the person's token, as the person is
// withdrawn. Their token and keys stay on file, so Resume brings back exactly
// what they had. The record is written before iron is told: if iron cannot be
// reached the error is ErrReload, and a restarted iron starts without the
// person.
func (s *Store) Suspend(ctx context.Context, who string) error {
	return s.setSuspended(ctx, who, true)
}

// Resume undoes Suspend when the person is admitted again. A person who was
// not suspended costs one file read and no reload.
func (s *Store) Resume(ctx context.Context, who string) error {
	return s.setSuspended(ctx, who, false)
}

func (s *Store) setSuspended(ctx context.Context, who string, suspend bool) error {
	if err := validUser(who); err != nil {
		return err
	}
	if !s.Present() {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	held, err := s.dir.readSuspended()
	if err != nil {
		return err
	}
	if held[who] == suspend {
		// A suspension is always passed on to iron again: it is the one
		// change whose silent failure leaves someone able to spend keys.
		// A resume asks again only after a reload that failed.
		if suspend || s.stale {
			return s.applyLocked(ctx)
		}
		return nil
	}
	if suspend {
		held[who] = true
	} else {
		delete(held, who)
	}
	if err = s.dir.writeSuspended(held); err != nil {
		return err
	}
	if err = s.applyLocked(ctx); err != nil && !suspend {
		// Iron did not take the resume, so the person stays suspended on
		// file as well: the next sign-in or admission tries again, with no
		// need to remember that this attempt failed.
		held[who] = true
		_ = s.dir.writeSuspended(held)
	}
	return err
}

// Holders lists the people iron holds anything for, suspended or not: a
// token, or a Slack workspace's key, which routes without one.
func (s *Store) Holders() ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	tokens, err := s.dir.readTokens()
	if err != nil {
		return nil, err
	}
	seen := make(map[string]bool, len(tokens))
	out := make([]string, 0, len(tokens))
	add := func(who string) {
		if !seen[who] {
			seen[who] = true
			out = append(out, who)
		}
	}
	for u := range tokens {
		add(u)
	}
	people, err := s.dir.readDir(filepath.Join(string(s.dir), "slack"))
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	for _, p := range people {
		if !p.IsDir() {
			continue
		}
		// slackPerson maps a subject to its directory by replacing ':'.
		who := p.Name()
		if rest, local := strings.CutPrefix(who, "local_"); local {
			who = "local:" + rest
		}
		if validSubject(who) {
			add(who)
		}
	}
	sort.Strings(out)
	return out, nil
}

// Suspended reports whether who's token is currently suspended.
func (s *Store) Suspended(who string) (bool, error) {
	if err := validUser(who); err != nil {
		return false, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	held, err := s.dir.readSuspended()
	return held[who], err
}

// Apply makes iron use what the state directory holds now, after the site's
// key record changed.
func (s *Store) Apply(ctx context.Context) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.applyLocked(ctx)
}

func (s *Store) applyLocked(ctx context.Context) (err error) {
	defer func() { s.stale = err != nil }()
	if err := s.mirror(); err != nil {
		return err
	}
	cfg, err := s.dir.Render()
	if err != nil {
		return err
	}
	if err = s.dir.writeFile(s.dir.config(), cfg); err != nil {
		return err
	}
	a, err := s.dir.listenAddrs()
	if err != nil {
		return err
	}
	token, err := s.dir.readFile(s.dir.mgmtToken())
	if err != nil {
		return err
	}
	// Iron's account can write this directory, so what the gateway sends as a
	// credential must be the token's own shape, never what a replaced file holds.
	if !validMgmtToken(strings.TrimSpace(string(token))) {
		return errors.New("iron management token unreadable")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://"+a.Management+"/v1/reload", http.NoBody)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(string(token)))
	res, err := s.client.Do(req)
	if err != nil {
		return ErrReload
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
// listen addresses and the configuration. The directory itself is systemd's
// (StateDirectoryMode makes it group-writable and setgid); iron's unit forbids
// setgid bits (RestrictSUIDSGID), so iron makes no directory and changes no
// mode of one. The gateway makes the subdirectories it files into.
//
// The chosen addresses are returned, not written to listen.json: that file is
// what the gateway and people's processes act on, so Run writes it only once
// the listeners are known to belong to iron.
//
// decision is where the caller already answers iron about site API key calls,
// or "" when it does not; the address is the caller's own listener, bound
// before iron's ports are picked here.
func Prepare(ctx context.Context, dir Dir, decision string, generateCA func(ctx context.Context, outdir string) error) (mgmtToken string, addrs listenAddrs, err error) {
	// systemd made the directory; this only matters where nothing did (tests,
	// lab runs).
	if err = os.MkdirAll(string(dir), 0770); err != nil {
		return "", addrs, err
	}
	// A previous run's addresses are stale and must not be trusted.
	if err = dir.remove(dir.listen()); err != nil && !errors.Is(err, os.ErrNotExist) {
		return "", addrs, err
	}
	if !dir.exists(dir.caCert()) || !dir.exists(dir.caKey()) {
		_ = os.Remove(dir.caCert())
		_ = os.Remove(dir.caKey())
		if err = generateCA(ctx, string(dir)); err != nil {
			return "", addrs, err
		}
	}
	b, err := dir.readFile(dir.mgmtToken())
	if errors.Is(err, os.ErrNotExist) {
		var raw [32]byte
		if _, err = rand.Read(raw[:]); err != nil {
			return "", addrs, err
		}
		b = []byte(hex.EncodeToString(raw[:]))
		err = dir.writeFile(dir.mgmtToken(), b)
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
	addrs = listenAddrs{Tunnel: tunnel, Management: mgmt, Decision: decision}
	cfg, err := dir.render(addrs)
	if err != nil {
		return "", addrs, err
	}
	if err = dir.writeFile(dir.config(), cfg); err != nil {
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
