//go:build linux

// Package secrets is the person's secrets companion: a service that runs as
// the person's own companion system account (`<person>-secrets`), never as
// the person, the gateway or root, so the kernel keeps what it holds out of
// the reach of the person's agents (ADR 0040). The broker creates the
// account; systemd runs this service from open-habitat-secrets@.service with
// the companion socket open-habitat-secrets@.socket.
//
// Its one listener is the control socket in the person's root-owned runtime
// directory, owned by the companion in the gateway's group (0660), and every
// accepted peer must be the gateway's kernel UID: the person, their agents,
// root and every other account are closed before a byte is read. The control
// route never answers with a credential, token or key. Nothing here listens
// on TCP.
package secrets

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"os"
	"os/user"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"golang.org/x/sys/unix"
)

// Suffix names a person's companion account: person "alice" has "alice-secrets".
const Suffix = "-secrets"

// GatewayAccount is the gateway's fixed system account (sysusers.d).
const GatewayAccount = "open-habitat-gateway"

const (
	socketBase = "/run/open-habitat/users"
	stateBase  = "/var/lib/oh-secrets"
	// FDName is the socket unit's FileDescriptorName.
	FDName = "secrets"
)

// SocketPath is the control socket of person's companion.
func SocketPath(person string) string { return filepath.Join(socketBase, person, "secrets.sock") }

// StatePath is the companion's private state directory (systemd's
// StateDirectory=oh-secrets/%i, 0700, owned by the companion).
func StatePath(person string) string { return filepath.Join(stateBase, person) }

// Account is person's companion account name, or "" when the name would not
// be a valid account name (the person's name is too long for the suffix).
func Account(person string) string {
	name := person + Suffix
	if !accountName(person) || !accountName(name) {
		return ""
	}
	return name
}

func accountName(s string) bool {
	if len(s) < 1 || len(s) > 32 || s[0] < 'a' || s[0] > 'z' {
		return false
	}
	for _, c := range s[1:] {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '_' || c == '-') {
			return false
		}
	}
	return true
}

// Config is the companion's identity. Run pins PersonUID from the broker's
// systemd environment file; NSS is only a consistency check.
type Config struct {
	Person     string
	PersonUID  int
	UID        int
	GatewayUID int
	GatewayGID int
	Socket     string
	State      string
}

// lookup is NSS; tests replace it.
var lookup = user.Lookup

// Resolve builds the companion's configuration for person. The process must
// already run as exactly person's companion account: never root, never the
// person, never the gateway. The gateway's UID and group come from its fixed
// account name, never from an argument.
func Resolve(person string) (Config, error) {
	account := Account(person)
	if account == "" {
		return Config{}, ErrRefused
	}
	uid := os.Geteuid()
	if uid <= 0 || os.Getuid() != uid {
		return Config{}, ErrRefused
	}
	own, err := lookup(account)
	if err != nil || own.Uid != strconv.Itoa(uid) || own.Gid != strconv.Itoa(os.Getegid()) {
		return Config{}, ErrRefused
	}
	// The companion holds no supplementary group: a group would be
	// authority the broker did not give it.
	if groups, err := os.Getgroups(); err != nil || len(groups) > 1 || len(groups) == 1 && groups[0] != os.Getegid() {
		return Config{}, ErrRefused
	}
	if p, err := lookup(person); err != nil || p.Uid == own.Uid {
		return Config{}, ErrRefused
	}
	gw, err := lookup(GatewayAccount)
	if err != nil {
		return Config{}, ErrRefused
	}
	gwUID, e1 := strconv.Atoi(gw.Uid)
	gwGID, e2 := strconv.Atoi(gw.Gid)
	if e1 != nil || e2 != nil || gwUID <= 0 || gwGID <= 0 || gwUID == uid {
		return Config{}, ErrRefused
	}
	return Config{Person: person, UID: uid, GatewayUID: gwUID, GatewayGID: gwGID, Socket: SocketPath(person), State: StatePath(person)}, nil
}

// Activated takes the systemd-passed sockets: the control socket, and the
// Microsoft use socket when its unit passes one (none ships yet). The
// companion cannot traverse the person's runtime directory (it has no ACL
// there, by design), so the control socket's owner, group, mode and
// directories are checked by the socket's root activation check
// (secrets-activation-check) before systemd binds it; here each descriptor
// must be the named one, bound at exactly its path. The use socket lies in
// the companion's own use directory, so its metadata is checked here too.
func Activated(c Config) (*net.UnixListener, *net.UnixListener, error) {
	defer func() {
		for _, k := range []string{"LISTEN_PID", "LISTEN_FDS", "LISTEN_FDNAMES"} {
			os.Unsetenv(k)
		}
	}()
	names := strings.Split(os.Getenv("LISTEN_FDNAMES"), ":")
	if os.Getenv("LISTEN_PID") != strconv.Itoa(os.Getpid()) || os.Getenv("LISTEN_FDS") != strconv.Itoa(len(names)) {
		return nil, nil, ErrRefused
	}
	switch strings.Join(names, ":") {
	case FDName, FDName + ":" + MicrosoftFDName, MicrosoftFDName + ":" + FDName:
	default:
		return nil, nil, ErrRefused
	}
	var control, use *net.UnixListener
	fail := func() (*net.UnixListener, *net.UnixListener, error) {
		for _, l := range []*net.UnixListener{control, use} {
			if l != nil {
				l.Close()
			}
		}
		return nil, nil, ErrRefused
	}
	for i, name := range names {
		fd := 3 + i
		unix.CloseOnExec(fd)
		f := os.NewFile(uintptr(fd), name)
		ln, err := net.FileListener(f)
		f.Close()
		if err != nil {
			return fail()
		}
		ul, ok := ln.(*net.UnixListener)
		if !ok {
			ln.Close()
			return fail()
		}
		if name == FDName {
			control = ul
		} else {
			use = ul
		}
	}
	if ValidateListener(c, control) != nil || use != nil && ValidateUseListener(c, use) != nil {
		return fail()
	}
	return control, use, nil
}

// ValidateListener checks that the descriptor is a listening Unix stream
// socket bound at exactly the person's control socket path.
func ValidateListener(c Config, ln *net.UnixListener) error {
	if ln == nil || c.Socket != SocketPath(c.Person) || ln.Addr().String() != c.Socket {
		return ErrRefused
	}
	raw, err := ln.SyscallConn()
	if err != nil {
		return ErrRefused
	}
	var name string
	var serr error
	if raw.Control(func(fd uintptr) {
		var sa unix.Sockaddr
		sa, serr = unix.Getsockname(int(fd))
		if u, ok := sa.(*unix.SockaddrUnix); ok {
			name = u.Name
		}
	}) != nil || serr != nil || name != c.Socket {
		return ErrRefused
	}
	return nil
}

// StateReady checks the companion's private state directory: a real
// directory owned by the companion, mode 0700, below root-owned parents.
func StateReady(c Config) error {
	if c.State != StatePath(c.Person) {
		return ErrRefused
	}
	for dir := filepath.Dir(c.State); ; dir = filepath.Dir(dir) {
		var st unix.Stat_t
		if unix.Lstat(dir, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Uid != 0 || st.Mode&0022 != 0 {
			return ErrRefused
		}
		if dir == "/" {
			break
		}
	}
	var st unix.Stat_t
	if unix.Lstat(c.State, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != c.UID || st.Mode&07777 != 0700 {
		return ErrRefused
	}
	return nil
}

func peerUID(c *net.UnixConn) int {
	raw, err := c.SyscallConn()
	if err != nil {
		return -1
	}
	var cred *unix.Ucred
	var cerr error
	if raw.Control(func(fd uintptr) { cred, cerr = unix.GetsockoptUcred(int(fd), unix.SOL_SOCKET, unix.SO_PEERCRED) }) != nil || cerr != nil || cred == nil {
		return -1
	}
	return int(cred.Uid)
}

// uidOnly closes every connection whose kernel peer differs from the
// listener's fixed UID, before HTTP reads from it, and bounds concurrency.
type uidOnly struct {
	*net.UnixListener
	uid   int
	ctx   context.Context
	slots chan struct{}
}

func (l *uidOnly) Accept() (net.Conn, error) {
	for {
		if l.ctx.Err() != nil {
			return nil, net.ErrClosed
		}
		_ = l.UnixListener.SetDeadline(time.Now().Add(time.Second))
		c, err := l.UnixListener.AcceptUnix()
		if err != nil {
			if ne, ok := err.(net.Error); ok && ne.Timeout() {
				continue
			}
			return nil, err
		}
		if peerUID(c) != l.uid {
			_ = c.Close()
			continue
		}
		select {
		case l.slots <- struct{}{}:
			return &slotConn{UnixConn: c, release: func() { <-l.slots }}, nil
		default:
			_ = c.Close()
		}
	}
}

type slotConn struct {
	*net.UnixConn
	once    sync.Once
	release func()
}

func (c *slotConn) Close() error {
	err := c.UnixConn.Close()
	c.once.Do(c.release)
	return err
}

const (
	deadline   = 10 * time.Second
	maxHeaders = 8 << 10
)

// Status is the companion's whole control reply in this release: whether it
// runs, and which isolated connections it holds (none yet). It never carries
// a credential, token, key or account secret.
type Status struct {
	Version     int      `json:"version"`
	State       string   `json:"state"`
	Connections []string `json:"connections"`
}

// Handler is the control route table. It is default-deny: the status read,
// the Microsoft holder's pending list and decision, its connections'
// sign-in, status and disconnect, and the messaging
// Settings operations, and no route returns stored material. Every request
// has already passed the gateway peer check, so a decision can only come
// from the gateway.
func Handler(c Config, ms *Microsoft, messaging *MessagingHost) http.Handler {
	return handler(c, ms, messaging, nil)
}

// handler adds the static-key route's write-only key, status and
// disconnect operations when the companion holds one.
func handler(c Config, ms *Microsoft, messaging *MessagingHost, egress *Egress) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/v1/status", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.RawQuery != "" || r.ContentLength > 0 {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		state := "ready"
		if StateReady(c) != nil {
			state = "state_unavailable"
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(Status{Version: 1, State: state, Connections: []string{}})
	})
	if ms != nil {
		mux.HandleFunc("/v1/microsoft/pending", ms.pending)
		mux.HandleFunc("/v1/microsoft/decide", ms.decide)
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.RawPath != "" || strings.Contains(r.URL.Path, "%") {
			http.NotFound(w, r)
			return
		}
		if ms != nil && strings.HasPrefix(r.URL.Path, microsoftControlPrefix) {
			ms.connections(w, r)
			return
		}
		if messaging != nil && strings.HasPrefix(r.URL.Path, messagingControlPrefix) {
			messaging.controlHandler().ServeHTTP(w, r)
			return
		}
		if egress != nil && strings.HasPrefix(r.URL.Path, egressPrefix) {
			egress.controlHandler().ServeHTTP(w, r)
			return
		}
		switch r.URL.Path {
		case "/v1/status", "/v1/microsoft/pending", "/v1/microsoft/decide":
		default:
			http.NotFound(w, r)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

// Serve answers the control route on ln until ctx ends.
func Serve(ctx context.Context, ln *net.UnixListener, c Config, h http.Handler) error {
	if ln == nil || h == nil || c.UID <= 0 || c.UID != os.Geteuid() || c.GatewayUID <= 0 || c.GatewayUID == c.UID || ln.Addr().String() != c.Socket {
		return ErrRefused
	}
	return servePeer(ctx, ln, c.GatewayUID, h)
}

func servePeer(ctx context.Context, ln *net.UnixListener, uid int, h http.Handler) error {
	guard := &uidOnly{UnixListener: ln, uid: uid, ctx: ctx, slots: make(chan struct{}, 16)}
	srv := &http.Server{Handler: h, ReadHeaderTimeout: deadline, ReadTimeout: deadline, WriteTimeout: deadline, IdleTimeout: deadline, MaxHeaderBytes: maxHeaders}
	srv.SetKeepAlivesEnabled(false)
	done := make(chan struct{})
	stop := context.AfterFunc(ctx, func() {
		defer close(done)
		grace, cancel := context.WithTimeout(context.Background(), deadline)
		defer cancel()
		_ = srv.Shutdown(grace)
	})
	defer func() {
		if !stop() {
			<-done
		}
	}()
	err := srv.Serve(guard)
	if ctx.Err() != nil || errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return ErrRefused
}

func pinnedPersonUID(person, pin string) (int, error) {
	uid, err := strconv.Atoi(pin)
	if err != nil || uid < 1000 || uid > 60000 || strconv.Itoa(uid) != pin {
		return 0, ErrRefused
	}
	p, err := lookup(person)
	if err != nil || p.Uid != pin || p.Gid != pin {
		return 0, ErrRefused
	}
	return uid, nil
}

// Run serves the gateway control protocol on the single inherited listener.
func Run(ctx context.Context, person string) error {
	// Native programs write the caches; nothing the companion or they
	// create is for anyone else, whatever umask the unit gave.
	unix.Umask(0o077)
	c, err := Resolve(person)
	if err != nil {
		return err
	}
	c.PersonUID, err = pinnedPersonUID(person, os.Getenv("OH_SECRETS_PERSON_UID"))
	if err != nil {
		return err
	}
	if StateReady(c) != nil {
		return ErrRefused
	}
	ln, use, err := Activated(c)
	if err != nil {
		return err
	}
	defer ln.Close()
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	ms := newMicrosoft(ctx, c)
	ms.holding = use != nil
	defer func() {
		cancel()
		ms.wg.Wait()
	}()
	runtimes, unusable := discoverMessaging()
	messaging, err := NewMessagingHost(ctx, c.State, c.UID, runtimes)
	usable := err == nil
	if !usable {
		// Unusable messaging state fails messaging closed, not the
		// companion's other connections, and Settings reports it as
		// needing an operator.
		messaging = unusableMessagingHost(runtimes)
	}
	messaging.markUnusable(unusable)
	if usable {
		// The companion creates the messaging use socket itself and it
		// exists only while it runs; a missing or foreign use directory
		// leaves the agent's messaging tools absent.
		if msgUse, err := listenMessagingUse(c); err == nil {
			defer msgUse.Close()
			go func() {
				_ = ServeMessagingUse(ctx, msgUse, c, messaging.m)
			}()
		}
	}
	// The static-key route's iron runs only while the companion does; a
	// route that cannot serve stays unavailable without stopping the rest.
	egress := newEgress(c)
	defer egress.Close()
	if use == nil {
		return Serve(ctx, ln, c, handler(c, ms, messaging, egress))
	}
	// Either Microsoft listener failing ends both: a companion serving use
	// without control could hold a guarded call nobody can decide.
	slot := make(chan error, 1)
	go func() {
		err := ms.serve(ctx, use, c)
		cancel()
		slot <- err
	}()
	err = Serve(ctx, ln, c, handler(c, ms, messaging, egress))
	cancel()
	if serr := <-slot; serr != nil && err == nil {
		err = ErrRefused
	}
	return err
}
