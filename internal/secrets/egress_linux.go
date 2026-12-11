//go:build linux

package secrets

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"errors"
	"io"
	"math/big"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/egress"
	"golang.org/x/sys/unix"
)

// The static-key route (ADR 0042): the person's Brave Search key stays in
// the companion, and the pinned, patched iron-proxy runs as the companion's
// supervised child to put it into exactly one reviewed request shape. The
// person's processes reach iron only through its Unix tunnel listener in
// the use directory, which iron admits by the person's kernel UID alone,
// and they hold a sentinel, never the key. A key is written and replaced
// over gateway control and never read back by anyone.
//
// The route is compiled in: one host, one port, one method, one path and
// one header. There is no route administration, and nothing on a listener
// names a host, header, binary or argument.
type staticRoute struct {
	Name   string
	Host   string
	Port   int
	Method string
	Path   string
	Header string
	// Sentinel is what the person's tools carry instead of the key. It is a
	// placeholder, not authorization: iron replaces it only on the approved
	// route, for the person's kernel UID.
	Sentinel string
}

// braveSearch is the one route this release offers: the Web Search API the
// core runtime's search extension calls, with the key in its own header.
var braveSearch = staticRoute{
	Name:     "brave-search",
	Host:     "api.search.brave.com",
	Port:     443,
	Method:   http.MethodGet,
	Path:     "/res/v1/web/search",
	Header:   "X-Subscription-Token",
	Sentinel: egress.BraveSearchSentinel,
}

// A Brave key is letters, digits, dash and underscore (the daemon's own
// search key shape).
var staticKeyShape = regexp.MustCompile(`^[A-Za-z0-9_-]{16,256}$`)

const (
	egressStoreDir = "egress"
	// proxyUseName is iron's tunnel listener in the use directory and
	// egressUseName the published, non-secret route description beside it.
	proxyUseName  = "proxy.sock"
	egressUseName = "egress.json"
	egressPrefix  = "/v1/egress/"
)

// EgressState is the route's whole status vocabulary; no state carries the
// key or anything derived from it.
type EgressState string

const (
	EgressAbsent EgressState = "absent"
	EgressReady  EgressState = "ready"
	// EgressUnavailable is a stored key whose proxy is not serving (the
	// installed iron is missing or untrusted, or it does not start).
	EgressUnavailable EgressState = "unavailable"
)

// EgressReply is the control answer for a route.
type EgressReply struct {
	Version int         `json:"version"`
	Route   string      `json:"route"`
	State   EgressState `json:"state"`
}

// EgressPublished is the use directory's egress.json: what a person's
// launcher needs to point a tool at the route. It is written by the
// companion into its own directory, so a reader that checks the file is the
// companion's knows it comes from the holder.
type EgressPublished struct {
	Version int              `json:"version"`
	CA      string           `json:"ca_pem"`
	Routes  []EgressUseRoute `json:"routes"`
}

// EgressUseRoute names one protected authority and the sentinel a tool uses
// for it.
type EgressUseRoute struct {
	Name      string `json:"name"`
	Authority string `json:"authority"`
	Sentinel  string `json:"sentinel"`
}

// Installation and test seams. Production uses the release's iron beside
// the companion binary, the system trust store for upstream TLS and the
// fixed deny list.
var (
	ironBinary = "/opt/open-habitat/current/iron-proxy"
	// ironUpstreamRoots, when set, is iron's SSL_CERT_FILE; tests only.
	ironUpstreamRoots = ""
	// The upstream must be on the public internet: never loopback, a
	// private or link-local network, or a metadata address, whatever DNS
	// answers for the route's name.
	ironDenyCIDRs = []string{
		"0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16",
		"172.16.0.0/12", "192.168.0.0/16", "100.100.100.200/32",
		"::1/128", "fc00::/7", "fe80::/10", "fd00:ec2::254/128",
	}
	// ironStart bounds how long a new iron may take to bind its listener.
	ironStart = 10 * time.Second
)

// trustedIron reports whether path is an executable only root can change,
// below root-owned directories, like the companion's own binary.
func trustedIron(path string) bool {
	var st unix.Stat_t
	if !filepath.IsAbs(path) || filepath.Clean(path) != path || unix.Stat(path, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0111 == 0 {
		return false
	}
	if fixtureTools {
		return true
	}
	if st.Uid != 0 || st.Mode&0022 != 0 {
		return false
	}
	for dir := filepath.Dir(path); ; dir = filepath.Dir(dir) {
		var d unix.Stat_t
		if unix.Stat(dir, &d) != nil || d.Uid != 0 || d.Mode&0022 != 0 {
			return false
		}
		if dir == "/" {
			return true
		}
	}
}

// Egress holds the static-key route and supervises its iron child.
type Egress struct {
	c     Config
	route staticRoute
	dir   string // <state>/egress, 0700
	use   string // /run/oh-egress/<person>

	// mu orders every key change, start and stop: a key is replaced only
	// after the iron that held the old one is reaped.
	mu     sync.Mutex
	child  *ironChild
	state  EgressState
	closed bool
	// gen counts serving generations; a supervisor restart applies only to
	// the generation that died.
	gen uint64
	// crashes counts consecutive short-lived generations, for backoff.
	crashes int
}

type ironChild struct {
	cmd     *exec.Cmd
	gen     uint64
	reaped  chan struct{}
	started time.Time
}

// newEgress prepares the route's store and starts iron if a key is held.
// Failures leave the route unavailable, never the companion stopped.
func newEgress(c Config) *Egress {
	return newEgressAt(c, filepath.Join("/run/oh-egress", c.Person))
}

func newEgressAt(c Config, use string) *Egress {
	e := &Egress{c: c, route: braveSearch, dir: filepath.Join(c.State, egressStoreDir), use: use, state: EgressAbsent}
	e.mu.Lock()
	defer e.mu.Unlock()
	if !e.storeReady() {
		e.state = EgressUnavailable
		return e
	}
	if e.hasKey() {
		e.startLocked()
	} else {
		e.unpublishLocked()
	}
	return e
}

func (e *Egress) storeReady() bool {
	if err := unix.Mkdir(e.dir, 0700); err != nil && !errors.Is(err, unix.EEXIST) {
		return false
	}
	var st unix.Stat_t
	if unix.Lstat(e.dir, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != e.c.UID || st.Mode&07777 != 0700 {
		return false
	}
	run := filepath.Join(e.dir, "run")
	if err := unix.Mkdir(run, 0700); err != nil && !errors.Is(err, unix.EEXIST) {
		return false
	}
	return unix.Lstat(run, &st) == nil && st.Mode&unix.S_IFMT == unix.S_IFDIR && int(st.Uid) == e.c.UID && st.Mode&07777 == 0700
}

func (e *Egress) path(name string) string { return filepath.Join(e.dir, name) }

func (e *Egress) hasKey() bool {
	var st unix.Stat_t
	return unix.Lstat(e.path("key"), &st) == nil && st.Mode&unix.S_IFMT == unix.S_IFREG && int(st.Uid) == e.c.UID && st.Mode&0077 == 0
}

// Status reports the route's state.
func (e *Egress) Status() EgressState {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.state
}

// SetKey stores a new or replacement key and serves it from a new iron. The
// iron that held the previous key is stopped and reaped first, which ends
// every stream it carried, so nothing serves the old key after this returns.
func (e *Egress) SetKey(key string) error {
	if !staticKeyShape.MatchString(key) || key == e.route.Sentinel {
		return ErrRefused
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.closed || !e.storeReady() {
		return ErrRefused
	}
	e.stopLocked()
	next := e.path("key.next")
	_ = os.Remove(next)
	if writePrivate(next, []byte(key)) != nil || os.Rename(next, e.path("key")) != nil || syncDir(e.dir) != nil {
		_ = os.Remove(next)
		// The old key file may still be in place; serve nothing rather
		// than guess which one it is.
		e.state = EgressUnavailable
		return ErrRefused
	}
	e.startLocked()
	return nil
}

// Disconnect stops serving, then forgets the key and the route's CA.
func (e *Egress) Disconnect() error {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.unpublishLocked()
	e.stopLocked()
	var failed bool
	for _, name := range []string{"key", "key.next", "ca.key", "ca.crt", "iron.json"} {
		if err := os.Remove(e.path(name)); err != nil && !errors.Is(err, os.ErrNotExist) {
			failed = true
		}
	}
	if syncDir(e.dir) != nil || failed {
		e.state = EgressUnavailable
		return ErrRefused
	}
	e.state = EgressAbsent
	return nil
}

// Close stops iron for good; the companion is ending.
func (e *Egress) Close() {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.closed = true
	e.stopLocked()
}

// startLocked starts a new serving generation from the stored key. Every
// failure stops what it started and leaves the route unavailable.
func (e *Egress) startLocked() {
	e.gen++
	e.state = EgressUnavailable
	if e.closed || !trustedIron(ironBinary) || e.ensureCA() != nil || e.publishLocked() != nil {
		return
	}
	cfg, err := e.ironConfig()
	if err != nil {
		return
	}
	_ = os.Remove(e.path("iron.json"))
	if writePrivate(e.path("iron.json"), cfg) != nil || e.clearProxySocket() != nil || e.clearPrivateSockets() != nil {
		return
	}
	cmd := exec.Command(ironBinary, "-config", e.path("iron.json"))
	cmd.Dir = e.dir
	env := []string{"HOME=" + e.dir, "LANG=C.UTF-8", "PATH=/usr/bin:/bin", "TMPDIR=" + e.dir,
		"IRON_PROXY_UNIX_PEER_UIDS=" + strconv.Itoa(e.c.PersonUID)}
	if ironUpstreamRoots != "" {
		env = append(env, "SSL_CERT_FILE="+ironUpstreamRoots)
	}
	cmd.Env = env
	// iron's log (its audit names the peer UID, never the value) goes to
	// the companion's journal.
	cmd.Stdout, cmd.Stderr = os.Stderr, os.Stderr
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true, Pdeathsig: syscall.SIGKILL}
	if cmd.Start() != nil {
		return
	}
	child := &ironChild{cmd: cmd, gen: e.gen, reaped: make(chan struct{}), started: time.Now()}
	go func() {
		_ = cmd.Wait()
		close(child.reaped)
		e.exited(child)
	}()
	e.child = child
	if !e.awaitListener(child) {
		e.stopLocked()
		e.state = EgressUnavailable
		return
	}
	e.state = EgressReady
}

// awaitListener waits for iron's tunnel socket and opens it to the person's
// group. Until then its mode follows the companion's 0077 umask, so nobody
// but the companion can connect; iron still admits only the person's UID.
func (e *Egress) awaitListener(child *ironChild) bool {
	sock := filepath.Join(e.use, proxyUseName)
	deadline := time.Now().Add(ironStart)
	for time.Now().Before(deadline) {
		select {
		case <-child.reaped:
			return false
		default:
		}
		var st unix.Stat_t
		if unix.Lstat(sock, &st) == nil {
			if st.Mode&unix.S_IFMT != unix.S_IFSOCK || int(st.Uid) != e.c.UID || int(st.Gid) != e.c.PersonUID {
				return false
			}
			if unix.Fchmodat(unix.AT_FDCWD, sock, 0660, 0) != nil {
				return false
			}
			return unix.Lstat(sock, &st) == nil && st.Mode == unix.S_IFSOCK|0660 && int(st.Uid) == e.c.UID && st.Nlink == 1
		}
		time.Sleep(20 * time.Millisecond)
	}
	return false
}

// exited restarts a generation that died on its own, after a pause that
// grows while generations keep dying young, so a crash does not leave the
// route down and a failing iron does not spin.
func (e *Egress) exited(child *ironChild) {
	e.mu.Lock()
	if e.child != child {
		e.mu.Unlock()
		return
	}
	e.child = nil
	e.state = EgressUnavailable
	gen := e.gen
	if time.Since(child.started) > time.Minute {
		e.crashes = 0
	}
	delay := min(2*time.Second<<min(e.crashes, 5), time.Minute)
	e.crashes++
	e.mu.Unlock()
	time.AfterFunc(delay, func() {
		e.mu.Lock()
		defer e.mu.Unlock()
		if e.closed || e.child != nil || e.gen != gen || !e.hasKey() {
			return
		}
		e.startLocked()
	})
}

// stopLocked ends the serving generation and waits until it is reaped. It
// also fences a restart still waiting out a crash's backoff, so a stop is
// never undone by a timer (a failed replacement must serve nothing).
func (e *Egress) stopLocked() {
	e.gen++
	child := e.child
	e.child = nil
	if child != nil {
		pgid := child.cmd.Process.Pid
		_ = syscall.Kill(-pgid, syscall.SIGTERM)
		select {
		case <-child.reaped:
		case <-time.After(3 * time.Second):
			_ = syscall.Kill(-pgid, syscall.SIGKILL)
			<-child.reaped
		}
		// Anything else iron left in its group goes too.
		_ = syscall.Kill(-pgid, syscall.SIGKILL)
	}
	_ = e.clearProxySocket()
	if e.state == EgressReady {
		e.state = EgressUnavailable
	}
}

// clearProxySocket removes a tunnel socket an earlier, reaped iron left
// behind (iron never takes over an existing inode). Anything that is not
// the companion's own socket is left alone and refuses the start.
func (e *Egress) clearProxySocket() error {
	sock := filepath.Join(e.use, proxyUseName)
	var st unix.Stat_t
	switch err := unix.Lstat(sock, &st); {
	case errors.Is(err, unix.ENOENT):
		return nil
	case err == nil && st.Mode&unix.S_IFMT == unix.S_IFSOCK && int(st.Uid) == e.c.UID:
		return unix.Unlink(sock)
	default:
		return ErrRefused
	}
}

// clearPrivateSockets removes listener inodes a killed iron left in the
// private run directory, which only the companion can reach.
func (e *Egress) clearPrivateSockets() error {
	for _, name := range []string{"http.sock", "https.sock", "metrics.sock"} {
		if err := e.removeOwn(filepath.Join(e.path("run"), name), unix.S_IFSOCK); err != nil {
			return err
		}
	}
	return nil
}

// ensureCA creates the route's signing CA once per stored route. Its name
// constraint confines every certificate it can sign to the route's host, so
// the trust a launcher adds for it vouches for nothing else.
func (e *Egress) ensureCA() error {
	if _, err := storedCA(e.path("ca.crt"), e.path("ca.key"), e.route.Host); err == nil {
		return nil
	}
	_ = os.Remove(e.path("ca.crt"))
	_ = os.Remove(e.path("ca.key"))
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return err
	}
	serial, err := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 127))
	if err != nil {
		return err
	}
	now := time.Now()
	tmpl := &x509.Certificate{
		SerialNumber:                serial,
		Subject:                     pkix.Name{CommonName: "Open Habitat protected route (" + e.c.Person + ")"},
		NotBefore:                   now.Add(-time.Hour),
		NotAfter:                    now.AddDate(10, 0, 0),
		KeyUsage:                    x509.KeyUsageCertSign | x509.KeyUsageDigitalSignature,
		BasicConstraintsValid:       true,
		IsCA:                        true,
		MaxPathLenZero:              true,
		PermittedDNSDomainsCritical: true,
		PermittedDNSDomains:         []string{e.route.Host},
	}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	if err != nil {
		return err
	}
	kder, err := x509.MarshalECPrivateKey(key)
	if err != nil {
		return err
	}
	if err := writePrivate(e.path("ca.key"), pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: kder})); err != nil {
		return err
	}
	if err := writePrivate(e.path("ca.crt"), pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})); err != nil {
		return err
	}
	return syncDir(e.dir)
}

// storedCA reads the stored CA and checks that it is still the route's.
func storedCA(certPath, keyPath, host string) (*x509.Certificate, error) {
	cb, err := readSmall(certPath, 16<<10)
	if err != nil {
		return nil, err
	}
	if _, err := readSmall(keyPath, 16<<10); err != nil {
		return nil, err
	}
	block, _ := pem.Decode(cb)
	if block == nil || block.Type != "CERTIFICATE" {
		return nil, ErrRefused
	}
	cert, err := x509.ParseCertificate(block.Bytes)
	if err != nil || !cert.IsCA || time.Now().After(cert.NotAfter.Add(-30*24*time.Hour)) || len(cert.PermittedDNSDomains) != 1 || cert.PermittedDNSDomains[0] != host {
		return nil, ErrRefused
	}
	return cert, nil
}

func readSmall(path string, max int64) ([]byte, error) {
	f, err := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW, 0)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if err != nil || int64(len(b)) > max {
		return nil, ErrRefused
	}
	return b, nil
}

// ironConfig is the whole iron configuration: the tunnel listener in the
// use directory, every other listener private, the route's CONNECT and
// inner request allowed and nothing else, and the key replacing the
// sentinel in one header, only over TLS, only on the route, and required.
func (e *Egress) ironConfig() ([]byte, error) {
	r := e.route
	run := e.path("run")
	connect := map[string]any{"host": r.Host, "port": r.Port, "methods": []string{http.MethodConnect}}
	inner := map[string]any{"host": r.Host, "port": r.Port, "methods": []string{r.Method}, "paths": []string{r.Path}}
	secretRule := map[string]any{"host": r.Host, "port": r.Port, "methods": []string{r.Method}, "paths": []string{r.Path}, "require_tls": true}
	cfg := map[string]any{
		"dns": map[string]any{"enabled": false},
		"proxy": map[string]any{
			"http_listen":            "unix:" + filepath.Join(run, "http.sock"),
			"https_listen":           "unix:" + filepath.Join(run, "https.sock"),
			"tunnel_listen":          "unix:" + filepath.Join(e.use, proxyUseName),
			"upstream_deny_cidrs":    ironDenyCIDRs,
			"max_request_body_bytes": 65536,
		},
		"metrics": map[string]any{"listen": "unix:" + filepath.Join(run, "metrics.sock")},
		"tls":     map[string]any{"mode": "mitm", "ca_cert": e.path("ca.crt"), "ca_key": e.path("ca.key")},
		"transforms": []any{
			map[string]any{"name": "allowlist", "config": map[string]any{"rules": []any{connect, inner}}},
			map[string]any{"name": "secrets", "config": map[string]any{"secrets": []any{map[string]any{
				"source":  map[string]any{"type": "file", "path": e.path("key")},
				"replace": map[string]any{"proxy_value": r.Sentinel, "match_headers": []string{r.Header}, "require": true},
				"rules":   []any{secretRule},
			}}}},
		},
		"log": map[string]any{"level": "info"},
	}
	return json.MarshalIndent(cfg, "", " ")
}

// publishLocked writes egress.json into the use directory when it is absent
// or differs. It changes only when a route or its CA is created, and no
// staging name is ever left in the broker's directory; a launcher that
// reads it mid-write gets invalid JSON and leaves the route out.
func (e *Egress) publishLocked() error {
	cert, err := readSmall(e.path("ca.crt"), 16<<10)
	if err != nil {
		return err
	}
	pub := EgressPublished{Version: 1, CA: string(cert), Routes: []EgressUseRoute{{Name: e.route.Name, Authority: e.route.Host + ":" + strconv.Itoa(e.route.Port), Sentinel: e.route.Sentinel}}}
	data, err := json.Marshal(pub)
	if err != nil {
		return err
	}
	if !e.useDirReady() {
		return ErrRefused
	}
	final := filepath.Join(e.use, egressUseName)
	if old, err := readSmall(final, 64<<10); err == nil && bytes.Equal(old, data) {
		return nil
	}
	if err := e.removeOwn(final, unix.S_IFREG); err != nil {
		return err
	}
	f, err := os.OpenFile(final, os.O_WRONLY|os.O_CREATE|os.O_EXCL|unix.O_NOFOLLOW, 0640)
	if err != nil {
		return err
	}
	_, werr := f.Write(data)
	if werr == nil {
		// The companion's umask is 0077; the person's group reads it.
		werr = f.Chmod(0640)
	}
	if werr == nil {
		werr = f.Sync()
	}
	if cerr := f.Close(); werr == nil {
		werr = cerr
	}
	if werr != nil {
		_ = os.Remove(final)
	}
	return werr
}

func (e *Egress) unpublishLocked() {
	if e.useDirReady() {
		_ = e.removeOwn(filepath.Join(e.use, egressUseName), unix.S_IFREG)
	}
}

// removeOwn removes path only if it is the companion's own entry of the
// given type; anything else refuses.
func (e *Egress) removeOwn(path string, kind uint32) error {
	var st unix.Stat_t
	switch err := unix.Lstat(path, &st); {
	case errors.Is(err, unix.ENOENT):
		return nil
	case err == nil && st.Mode&unix.S_IFMT == kind && int(st.Uid) == e.c.UID:
		return unix.Unlink(path)
	default:
		return ErrRefused
	}
}

// useDirReady checks the broker's use directory: the companion's, in the
// person's group, setgid 2750.
func (e *Egress) useDirReady() bool {
	var st unix.Stat_t
	return unix.Lstat(e.use, &st) == nil && st.Mode&unix.S_IFMT == unix.S_IFDIR && int(st.Uid) == e.c.UID && int(st.Gid) == e.c.PersonUID && st.Mode&07777 == 02750
}

type egressKeyRequest struct {
	Key string `json:"key"`
}

// controlHandler serves /v1/egress/<route>/{status,key,disconnect}. Only
// the key operation carries a body, and no reply carries anything about
// the key beyond whether one is held.
func (e *Egress) controlHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		route, op, ok := strings.Cut(strings.TrimPrefix(r.URL.Path, egressPrefix), "/")
		if !ok || route != e.route.Name {
			http.NotFound(w, r)
			return
		}
		if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.ForceQuery {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		var err error
		switch op {
		case "status":
			if r.ContentLength != 0 {
				http.Error(w, "invalid request", http.StatusBadRequest)
				return
			}
		case "disconnect":
			if r.ContentLength != 0 {
				http.Error(w, "invalid request", http.StatusBadRequest)
				return
			}
			err = e.Disconnect()
		case "key":
			var req egressKeyRequest
			d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10))
			d.DisallowUnknownFields()
			if d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF || !staticKeyShape.MatchString(req.Key) {
				http.Error(w, "invalid request", http.StatusBadRequest)
				return
			}
			err = e.SetKey(req.Key)
		default:
			http.NotFound(w, r)
			return
		}
		if err != nil {
			http.Error(w, "refused", http.StatusConflict)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(EgressReply{Version: 1, Route: e.route.Name, State: e.Status()})
	})
}
