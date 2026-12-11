//go:build linux

package secrets

import (
	"bufio"
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"
)

const (
	egressLabRoots = "/var/tmp/egress-lab/roots.pem"
	egressLabGo    = "/run/oh-lab/egress-go"
	labKeyA        = "BSAlabKeyAAAAAAAAAAAAAAAAAAAAAA"
	labKeyB        = "BSAlabKeyBBBBBBBBBBBBBBBBBBBBBB"
)

func asEgressUser(uid, gid int, role string, env ...string) *exec.Cmd {
	self, err := os.Executable()
	if err != nil {
		self = os.Args[0]
	}
	cmd := exec.Command(self, "-test.run=^TestEgressDistinctUIDs$", "-test.count=1")
	cmd.Dir = "/"
	cmd.Env = append([]string{"PATH=/usr/bin:/bin", "SECRETS_UID_CONTAINER=1", "SECRETS_ROLE=" + role}, env...)
	cmd.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: uint32(uid), Gid: uint32(gid), Groups: []uint32{}}}
	return cmd
}

// egressClient is a person-side request through the companion's tunnel:
// CONNECT to authority, TLS to sni trusting only the published route CA,
// then one GET (or two on one stream with hold) carrying the sentinel.
func egressClient() {
	out := func(s string, a ...any) { fmt.Printf("LAB "+s+"\n", a...) }
	raw, err := os.ReadFile(filepath.Join("/run/oh-egress/alice", egressUseName))
	if err != nil {
		out("published %v", errors.Is(err, os.ErrPermission))
		return
	}
	var st syscall.Stat_t
	if syscall.Lstat(filepath.Join("/run/oh-egress/alice", egressUseName), &st) != nil || st.Uid != 21101 {
		out("published foreign")
		return
	}
	var pub EgressPublished
	if json.Unmarshal(raw, &pub) != nil || len(pub.Routes) != 1 {
		out("published invalid")
		return
	}
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM([]byte(pub.CA))
	auth, sni, host, path := os.Getenv("EG_AUTH"), os.Getenv("EG_SNI"), os.Getenv("EG_HOST"), os.Getenv("EG_PATH")
	conn, err := net.DialTimeout("unix", filepath.Join("/run/oh-egress/alice", proxyUseName), 2*time.Second)
	if err != nil {
		out("dial %v", errors.Is(err, os.ErrPermission))
		return
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(20 * time.Second))
	fmt.Fprintf(conn, "CONNECT %s HTTP/1.1\r\nHost: %s\r\n\r\n", auth, auth)
	br := bufio.NewReader(conn)
	resp, err := http.ReadResponse(br, &http.Request{Method: http.MethodConnect})
	if err != nil {
		out("closed")
		return
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		out("connect %d", resp.StatusCode)
		return
	}
	tc := tls.Client(conn, &tls.Config{ServerName: sni, RootCAs: pool})
	if err := tc.Handshake(); err != nil {
		out("tls")
		return
	}
	tr := bufio.NewReader(tc)
	get := func() string {
		req, _ := http.NewRequest(http.MethodGet, "https://"+host+path, nil)
		req.Host = host
		req.Header.Set("X-Subscription-Token", pub.Routes[0].Sentinel)
		if req.Write(tc) != nil {
			return "closed"
		}
		resp, err := http.ReadResponse(tr, req)
		if err != nil {
			return "closed"
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return strconv.Itoa(resp.StatusCode) + " " + strings.TrimSpace(string(b))
	}
	out("first %s", get())
	if os.Getenv("EG_HOLD") == "1" {
		for i := 0; i < 400; i++ {
			if _, err := os.Stat(egressLabGo); err == nil {
				break
			}
			time.Sleep(50 * time.Millisecond)
		}
		out("second %s", get())
	}
}

type upstreamHit struct {
	Addr, Host, Path, Token string
}

// TestEgressDistinctUIDs runs the static-key route under real, distinct
// kernel UIDs in scripts/test-secrets-companion-uids.sh: the production
// companion Run supervising the release's pinned iron (mounted at
// /opt/iron-proxy, root's), a synthetic TLS upstream named like the real
// route, the gateway's control client, and the person, another person and
// the gateway as clients.
func TestEgressDistinctUIDs(t *testing.T) {
	if os.Getenv("SECRETS_UID_CONTAINER") != "1" {
		t.Skip("requires scripts/test-secrets-companion-uids.sh disposable container")
	}
	switch os.Getenv("SECRETS_ROLE") {
	case "egress-companion":
		if os.Getenv("LISTEN_PID") == "self" {
			os.Setenv("LISTEN_PID", strconv.Itoa(os.Getpid()))
		}
		// The release path is /opt/open-habitat/current/iron-proxy; the lab
		// mounts the same pinned build elsewhere and checks it as root's.
		ironBinary = "/opt/iron-proxy"
		ironUpstreamRoots = egressLabRoots
		// The synthetic upstream lives on loopback, which production denies.
		ironDenyCIDRs = []string{"127.0.0.1/32"}
		discoverMessaging = func() (map[MessagingApp]MessagingRuntime, []MessagingApp) { return nil, nil }
		ctx, stop := context.WithTimeout(context.Background(), 240*time.Second)
		defer stop()
		if err := Run(ctx, "alice"); err != nil {
			t.Fatal("companion refused", err)
		}
		return
	case "egress-gateway":
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		state, err := CallEgressControl(ctx, "alice", 21001, "brave-search", os.Getenv("EG_OP"), os.Getenv("EG_KEY"))
		if err != nil {
			fmt.Printf("LAB refused\n")
			return
		}
		fmt.Printf("LAB %s\n", state)
		return
	case "egress-client":
		egressClient()
		return
	case "egress-reads":
		// The person's own UID against the companion's state.
		for _, p := range []string{filepath.Join(StatePath("alice"), egressStoreDir, "key"), filepath.Join(StatePath("alice"), egressStoreDir, "ca.key"), StatePath("alice")} {
			if _, err := os.ReadFile(p); !errors.Is(err, os.ErrPermission) {
				if _, derr := os.ReadDir(p); !errors.Is(derr, os.ErrPermission) {
					t.Fatal("reached companion state", p, err, derr)
				}
			}
		}
		return
	}
	if os.Geteuid() != 0 {
		t.Fatal("container root required")
	}
	const alice, companion, gateway, bob = 21001, 21101, 21900, 21002
	var st syscall.Stat_t
	if syscall.Stat("/opt/iron-proxy", &st) != nil || st.Uid != 0 || st.Mode&0022 != 0 {
		t.Fatal("lab iron must be root's /opt/iron-proxy")
	}
	for _, dir := range []string{"/run/open-habitat", "/run/open-habitat/users", "/run/open-habitat/users/alice"} {
		if err := os.MkdirAll(dir, 0710); err != nil {
			t.Fatal(err)
		}
		os.Chown(dir, 0, gateway)
		os.Chmod(dir, 0710)
	}
	state := StatePath("alice")
	os.RemoveAll(state)
	if err := os.MkdirAll(state, 0700); err != nil {
		t.Fatal(err)
	}
	os.Chmod("/var/lib/oh-secrets", 0755)
	os.Chown(state, companion, companion)
	use := "/run/oh-egress/alice"
	os.RemoveAll(use)
	if err := os.Mkdir(use, 0700); err != nil {
		t.Fatal(err)
	}
	os.Chown(use, companion, alice)
	if err := syscall.Chmod(use, 02750); err != nil {
		t.Fatal(err)
	}
	os.MkdirAll(filepath.Dir(egressLabGo), 0755)
	os.Remove(egressLabGo)

	// A synthetic public CA and upstream named like the real route, plus a
	// second port on it and an unrelated host.
	caKey, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	caTmpl := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "lab public CA"}, IsCA: true, BasicConstraintsValid: true,
		KeyUsage: x509.KeyUsageCertSign, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	caDER, _ := x509.CreateCertificate(rand.Reader, caTmpl, caTmpl, &caKey.PublicKey, caKey)
	caCert, _ := x509.ParseCertificate(caDER)
	leafKey, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	leafTmpl := &x509.Certificate{SerialNumber: big.NewInt(2), Subject: pkix.Name{CommonName: braveSearch.Host}, DNSNames: []string{braveSearch.Host, "evil.test"},
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	leafDER, _ := x509.CreateCertificate(rand.Reader, leafTmpl, caCert, &leafKey.PublicKey, caKey)
	if err := os.MkdirAll(filepath.Dir(egressLabRoots), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(egressLabRoots, pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: caDER}), 0644); err != nil {
		t.Fatal(err)
	}
	hosts, _ := os.ReadFile("/etc/hosts")
	if !bytes.Contains(hosts, []byte(braveSearch.Host)) {
		f, _ := os.OpenFile("/etc/hosts", os.O_APPEND|os.O_WRONLY, 0)
		fmt.Fprintf(f, "127.0.0.10 %s\n127.0.0.11 evil.test\n", braveSearch.Host)
		f.Close()
	}
	var mu sync.Mutex
	var hits []upstreamHit
	tlsCert := tls.Certificate{Certificate: [][]byte{leafDER}, PrivateKey: leafKey}
	for _, addr := range []string{"127.0.0.10:443", "127.0.0.10:8443", "127.0.0.11:443"} {
		ln, err := tls.Listen("tcp", addr, &tls.Config{Certificates: []tls.Certificate{tlsCert}})
		if err != nil {
			t.Fatal(err)
		}
		defer ln.Close()
		addr := addr
		go http.Serve(ln, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token := r.Header.Get("X-Subscription-Token")
			mu.Lock()
			hits = append(hits, upstreamHit{Addr: addr, Host: r.Host, Path: r.URL.Path, Token: token})
			mu.Unlock()
			if r.URL.Path == "/echo" {
				fmt.Fprint(w, token) // a reflector the route must never reach
				return
			}
			switch token {
			case labKeyA:
				fmt.Fprint(w, "results-for-A")
			case labKeyB:
				fmt.Fprint(w, "results-for-B")
			default:
				http.Error(w, "unauthorized", http.StatusUnauthorized)
			}
		}))
	}
	resetHits := func() []upstreamHit {
		mu.Lock()
		defer mu.Unlock()
		h := hits
		hits = nil
		return h
	}

	var companionLog bytes.Buffer
	var logMu sync.Mutex
	logW := writerFunc(func(p []byte) (int, error) {
		logMu.Lock()
		defer logMu.Unlock()
		os.Stderr.Write(p)
		return companionLog.Write(p)
	})
	startCompanion := func() *exec.Cmd {
		path := SocketPath("alice")
		os.Remove(path)
		ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
		if err != nil {
			t.Fatal(err)
		}
		ln.SetUnlinkOnClose(false)
		os.Chown(path, companion, gateway)
		os.Chmod(path, 0660)
		f, err := ln.File()
		if err != nil {
			t.Fatal(err)
		}
		srv := asEgressUser(companion, companion, "egress-companion", "LISTEN_PID=self", "LISTEN_FDS=1", "LISTEN_FDNAMES=secrets", "OH_SECRETS_PERSON_UID=21001")
		srv.ExtraFiles = []*os.File{f}
		srv.Stdout, srv.Stderr = logW, logW
		if err := srv.Start(); err != nil {
			t.Fatal(err)
		}
		f.Close()
		ln.Close()
		return srv
	}
	var outputs []string
	lab := func(cmd *exec.Cmd) []string {
		t.Helper()
		b, err := cmd.CombinedOutput()
		outputs = append(outputs, string(b))
		if err != nil {
			t.Fatalf("%v: %v\n%s", cmd.Env, err, b)
		}
		var lines []string
		for _, l := range strings.Split(string(b), "\n") {
			if strings.HasPrefix(l, "LAB ") {
				lines = append(lines, strings.TrimPrefix(l, "LAB "))
			}
		}
		return lines
	}
	control := func(uid int, op, key string) string {
		t.Helper()
		l := lab(asEgressUser(uid, uid, "egress-gateway", "EG_OP="+op, "EG_KEY="+key))
		if len(l) != 1 {
			t.Fatal("control", op, l)
		}
		return l[0]
	}
	request := func(uid int, auth, sni, host, path string, hold bool) []string {
		t.Helper()
		env := []string{"EG_AUTH=" + auth, "EG_SNI=" + sni, "EG_HOST=" + host, "EG_PATH=" + path}
		if hold {
			env = append(env, "EG_HOLD=1")
		}
		return lab(asEgressUser(uid, uid, "egress-client", env...))
	}
	route := braveSearch.Host + ":443"
	good := func(uid int) string {
		t.Helper()
		l := request(uid, route, braveSearch.Host, braveSearch.Host, braveSearch.Path, false)
		if len(l) != 1 {
			t.Fatal("request", l)
		}
		return l[0]
	}

	srv := startCompanion()
	defer func() { srv.Process.Kill(); srv.Wait() }()
	eventually(t, "companion", func() bool { return control(gateway, "status", "") == "absent" })
	if got := good(alice); got != "published false" {
		t.Fatal("route without a key", got)
	}

	// The gateway writes a key; the person's sentinel reaches the upstream
	// as the key, only on the route.
	if got := control(gateway, "key", labKeyA); got != "ready" {
		t.Fatal("key", got)
	}
	if got := good(alice); got != "first 200 results-for-A" {
		t.Fatal("person through the route", got)
	}
	if h := resetHits(); len(h) != 1 || h[0] != (upstreamHit{Addr: "127.0.0.10:443", Host: braveSearch.Host, Path: braveSearch.Path, Token: labKeyA}) {
		t.Fatal("upstream saw", h)
	}
	t.Log("PASS person's sentinel becomes the key on the exact route")

	for name, c := range map[string][4]string{
		"reflector path": {route, braveSearch.Host, braveSearch.Host, "/echo"},
		"other path":     {route, braveSearch.Host, braveSearch.Host, "/res/v1/images/search"},
		"other port":     {braveSearch.Host + ":8443", braveSearch.Host, braveSearch.Host + ":8443", braveSearch.Path},
		"other host":     {"evil.test:443", "evil.test", "evil.test", braveSearch.Path},
		"host mismatch":  {route, braveSearch.Host, "evil.test", braveSearch.Path},
		"port in host":   {route, braveSearch.Host, braveSearch.Host + ":8443", braveSearch.Path},
	} {
		l := request(alice, c[0], c[1], c[2], c[3], false)
		if len(l) != 1 || strings.HasPrefix(l[0], "first 200") || strings.Contains(l[0], labKeyA) {
			t.Fatal(name, l)
		}
		for _, h := range resetHits() {
			if h.Token == labKeyA {
				t.Fatal(name, "carried the key to", h)
			}
		}
	}
	t.Log("PASS other paths, ports, hosts and Host headers get no key")

	// Nobody but the person reaches the tunnel or the published file, and
	// the person reaches neither the key nor control.
	for _, uid := range []int{bob, gateway} {
		if got := good(uid); got != "published true" {
			t.Fatal("another UID read the route", uid, got)
		}
	}
	lab(asEgressUser(alice, alice, "egress-reads"))
	for _, uid := range []int{alice, bob} {
		if got := control(uid, "key", labKeyB); got != "refused" {
			t.Fatal("control from", uid, got)
		}
	}
	// With the directory and socket widened by mistake, iron's own peer
	// check still refuses another UID.
	syscall.Chmod(use, 02755)
	os.Chmod(filepath.Join(use, proxyUseName), 0666)
	os.Chmod(filepath.Join(use, egressUseName), 0644)
	if got := good(bob); got != "closed" && !strings.HasPrefix(got, "connect ") {
		t.Fatal("iron admitted another UID", got)
	}
	syscall.Chmod(use, 02750)
	os.Chmod(filepath.Join(use, proxyUseName), 0660)
	os.Chmod(filepath.Join(use, egressUseName), 0640)
	if h := resetHits(); len(h) != 0 {
		t.Fatal("refused clients reached upstream", h)
	}
	t.Log("PASS other UIDs refused, even with widened permissions; person cannot read key or use control")

	// Replacement: a stream open across it is closed, and no request after
	// it carries the old key.
	held := asEgressUser(alice, alice, "egress-client", "EG_AUTH="+route, "EG_SNI="+braveSearch.Host, "EG_HOST="+braveSearch.Host, "EG_PATH="+braveSearch.Path, "EG_HOLD=1")
	heldFile, err := os.CreateTemp("", "held")
	if err != nil {
		t.Fatal(err)
	}
	defer os.Remove(heldFile.Name())
	held.Stdout, held.Stderr = heldFile, heldFile
	if err := held.Start(); err != nil {
		t.Fatal(err)
	}
	heldOut := func() string { b, _ := os.ReadFile(heldFile.Name()); return string(b) }
	eventually(t, "held stream", func() bool { return strings.Contains(heldOut(), "LAB first 200") })
	if got := control(gateway, "key", labKeyB); got != "ready" {
		t.Fatal("replace", got)
	}
	resetHits()
	os.WriteFile(egressLabGo, nil, 0644)
	held.Wait()
	heldFile.Close()
	outputs = append(outputs, heldOut())
	if !strings.Contains(heldOut(), "LAB second closed") {
		t.Fatal("a stream survived replacement", heldOut())
	}
	if got := good(alice); got != "first 200 results-for-B" {
		t.Fatal("after replace", got)
	}
	for _, h := range resetHits() {
		if h.Token == labKeyA {
			t.Fatal("old key served after replacement", h)
		}
	}
	t.Log("PASS replacement closes open streams and serves only the new key")

	// A crashed iron comes back with the stored key.
	if pid := ironPID(companion); pid == 0 || syscall.Kill(pid, syscall.SIGKILL) != nil {
		t.Fatal("no iron to kill")
	}
	eventually(t, "iron restart", func() bool { return good(alice) == "first 200 results-for-B" })
	resetHits()
	t.Log("PASS crashed iron restarts")

	// Disconnect closes the route and forgets the key.
	if got := control(gateway, "disconnect", ""); got != "absent" {
		t.Fatal("disconnect", got)
	}
	if got := good(alice); got != "published false" {
		t.Fatal("route after disconnect", got)
	}
	for _, p := range []string{filepath.Join(use, proxyUseName), filepath.Join(state, egressStoreDir, "key"), filepath.Join(state, egressStoreDir, "ca.key")} {
		if _, err := os.Lstat(p); !os.IsNotExist(err) {
			t.Fatal("disconnect left", p, err)
		}
	}
	if ironPID(companion) != 0 {
		t.Fatal("iron survived disconnect")
	}
	if h := resetHits(); len(h) != 0 {
		t.Fatal("upstream reached after disconnect", h)
	}
	t.Log("PASS disconnect closes the route and removes the key")

	// Stopping the companion takes iron with it.
	if got := control(gateway, "key", labKeyA); got != "ready" {
		t.Fatal("key again", got)
	}
	srv.Process.Kill()
	srv.Wait()
	eventually(t, "iron ends with companion", func() bool { return ironPID(companion) == 0 })
	t.Log("PASS iron ends with the companion")

	logMu.Lock()
	all := companionLog.String() + strings.Join(outputs, "\n")
	logMu.Unlock()
	if strings.Contains(all, labKeyA) || strings.Contains(all, labKeyB) {
		t.Fatal("a key reached a client output or the companion's log")
	}
	t.Log("PASS no key in any client output or log")
}

type writerFunc func([]byte) (int, error)

func (f writerFunc) Write(p []byte) (int, error) { return f(p) }

// ironPID finds the companion's iron, or 0.
func ironPID(uid int) int {
	entries, _ := os.ReadDir("/proc")
	for _, e := range entries {
		pid, err := strconv.Atoi(e.Name())
		if err != nil {
			continue
		}
		comm, _ := os.ReadFile("/proc/" + e.Name() + "/comm")
		var st syscall.Stat_t
		if strings.TrimSpace(string(comm)) == "iron-proxy" && syscall.Stat("/proc/"+e.Name(), &st) == nil && int(st.Uid) == uid {
			status, _ := os.ReadFile("/proc/" + e.Name() + "/status")
			if !strings.Contains(string(status), "State:\tZ") {
				return pid
			}
		}
	}
	return 0
}
