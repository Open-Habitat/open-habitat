//go:build linux

package secrets

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"os/user"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// asUser re-runs this test binary in a role, as uid:gid with no
// supplementary group and an empty environment, like a systemd service.
func asUser(uid, gid int, role string) *exec.Cmd {
	self, err := os.Executable()
	if err != nil {
		self = os.Args[0]
	}
	cmd := exec.Command(self, "-test.run=^TestCompanionDistinctUIDs$", "-test.count=1")
	cmd.Dir = "/"
	cmd.Env = []string{"PATH=/usr/bin:/bin", "SECRETS_UID_CONTAINER=1", "SECRETS_ROLE=" + role}
	cmd.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: uint32(uid), Gid: uint32(gid), Groups: []uint32{}}}
	return cmd
}

func TestAccountNames(t *testing.T) {
	for person, want := range map[string]string{
		"alice":                     "alice-secrets",
		"a":                         "a-secrets",
		"abcdefghijklmnopqrstuvwx":  "abcdefghijklmnopqrstuvwx-secrets",
		"abcdefghijklmnopqrstuvwxy": "",
		"Alice":                     "",
		"../x":                      "",
		"":                          "",
	} {
		if got := Account(person); got != want {
			t.Errorf("Account(%q) = %q, want %q", person, got, want)
		}
	}
	if SocketPath("alice") != "/run/open-habitat/users/alice/secrets.sock" || StatePath("alice") != "/var/lib/oh-secrets/alice" {
		t.Fatal("fixed paths changed")
	}
}

func stubLookup(t *testing.T, accounts map[string][2]int) {
	t.Helper()
	old := lookup
	lookup = func(name string) (*user.User, error) {
		ids, ok := accounts[name]
		if !ok {
			return nil, user.UnknownUserError(name)
		}
		return &user.User{Username: name, Uid: strconv.Itoa(ids[0]), Gid: strconv.Itoa(ids[1])}, nil
	}
	t.Cleanup(func() { lookup = old })
}

func TestResolveRunsOnlyAsTheCompanion(t *testing.T) {
	uid, gid := os.Geteuid(), os.Getegid()
	if uid == 0 {
		t.Skip("the companion never runs as root; this case needs an ordinary account")
	}
	if groups, _ := os.Getgroups(); len(groups) > 1 || len(groups) == 1 && groups[0] != gid {
		t.Skip("the runner has supplementary groups, which Resolve refuses by design")
	}
	ok := map[string][2]int{"alice-secrets": {uid, gid}, "alice": {uid + 1, uid + 1}, GatewayAccount: {uid + 2, uid + 2}}
	stubLookup(t, ok)
	c, err := Resolve("alice")
	if err != nil || c.UID != uid || c.GatewayUID != uid+2 || c.GatewayGID != uid+2 || c.Socket != SocketPath("alice") || c.State != StatePath("alice") {
		t.Fatalf("resolve: %+v %v", c, err)
	}
	for name, accounts := range map[string]map[string][2]int{
		"another companion":      {"alice-secrets": {uid + 5, gid}, "alice": {uid + 1, uid + 1}, GatewayAccount: {uid + 2, uid + 2}},
		"another primary group":  {"alice-secrets": {uid, gid + 1}, "alice": {uid + 1, uid + 1}, GatewayAccount: {uid + 2, uid + 2}},
		"running as the person":  {"alice-secrets": {uid, gid}, "alice": {uid, uid}, GatewayAccount: {uid + 2, uid + 2}},
		"running as the gateway": {"alice-secrets": {uid, gid}, "alice": {uid + 1, uid + 1}, GatewayAccount: {uid, uid}},
		"no gateway account":     {"alice-secrets": {uid, gid}, "alice": {uid + 1, uid + 1}},
		"no such person":         {"alice-secrets": {uid, gid}, GatewayAccount: {uid + 2, uid + 2}},
		"no companion account":   {"alice": {uid + 1, uid + 1}, GatewayAccount: {uid + 2, uid + 2}},
	} {
		stubLookup(t, accounts)
		if _, err := Resolve("alice"); err == nil {
			t.Errorf("%s: resolved", name)
		}
	}
	stubLookup(t, ok)
	if _, err := Resolve("abcdefghijklmnopqrstuvwxy"); err == nil {
		t.Fatal("resolved a person whose companion name cannot exist")
	}
}

func TestPinnedPersonUIDMustMatchTheBoundAccount(t *testing.T) {
	stubLookup(t, map[string][2]int{"alice": {21001, 21001}, "drifted": {21001, 21002}})
	if got, err := pinnedPersonUID("alice", "21001"); err != nil || got != 21001 {
		t.Fatalf("valid pin: %d %v", got, err)
	}
	for _, pin := range []string{"", "0", "21002", "021001", "21001\n"} {
		if _, err := pinnedPersonUID("alice", pin); err == nil {
			t.Errorf("accepted pin %q", pin)
		}
	}
	if _, err := pinnedPersonUID("drifted", "21001"); err == nil {
		t.Error("accepted drifted primary group")
	}
}

func TestControlRouteIsDefaultDenyAndHoldsNoSecret(t *testing.T) {
	h := Handler(Config{Person: "alice", State: "/nonexistent-state"}, nil, nil)
	for _, tc := range []struct {
		method, target string
		code           int
	}{
		{"GET", "/v1/status", 200},
		{"POST", "/v1/status", 405},
		{"PUT", "/v1/status", 405},
		{"GET", "/v1/status?x=1", 405},
		{"GET", "/v1/token", 404},
		{"GET", "/v1/secret", 404},
		{"GET", "/v1/status/", 404},
		{"GET", "/v1/%73tatus", 404},
		{"GET", "/", 404},
		{"GET", "/v1/connections/x/token", 404},
	} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(tc.method, tc.target, nil))
		if rec.Code != tc.code {
			t.Errorf("%s %s = %d, want %d", tc.method, tc.target, rec.Code, tc.code)
		}
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/v1/status", nil))
	var body map[string]json.RawMessage
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body) != 3 || string(body["version"]) != "1" || string(body["connections"]) != "[]" {
		t.Fatalf("status body %s", rec.Body.String())
	}
	// The state directory is not this companion's: the reply says so, and
	// still carries nothing from it.
	if string(body["state"]) != `"state_unavailable"` || rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("status %s", rec.Body.String())
	}
}

func TestValidateListenerRequiresTheSystemdPath(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "secrets.sock")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	c := Config{Person: "alice", UID: os.Geteuid(), GatewayUID: 65534, GatewayGID: os.Getegid(), Socket: path}
	if ValidateListener(c, ln) == nil {
		t.Fatal("accepted a socket outside the person's runtime directory")
	}
	c.Socket = SocketPath("alice")
	if ValidateListener(c, ln) == nil {
		t.Fatal("accepted a descriptor bound at another path")
	}
}

// A same-UID peer is not the gateway: the companion closes the connection
// before the HTTP server reads anything.
func TestServeClosesEveryPeerButTheGateway(t *testing.T) {
	path := filepath.Join(t.TempDir(), "secrets.sock")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	gateway := os.Geteuid() + 7
	c := Config{Person: "alice", UID: os.Geteuid(), GatewayUID: gateway, Socket: path}
	ctx, cancel := context.WithCancel(context.Background())
	served := make(chan error, 1)
	reached := make(chan struct{}, 1)
	go func() {
		served <- Serve(ctx, ln, c, http.HandlerFunc(func(http.ResponseWriter, *http.Request) { reached <- struct{}{} }))
	}()
	conn, err := net.DialTimeout("unix", path, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	conn.SetDeadline(time.Now().Add(3 * time.Second))
	fmt.Fprint(conn, "GET /v1/status HTTP/1.1\r\nHost: unix\r\n\r\n")
	if _, err := http.ReadResponse(bufio.NewReader(conn), nil); err == nil {
		t.Fatal("a non-gateway peer got a response")
	}
	conn.Close()
	select {
	case <-reached:
		t.Fatal("a non-gateway peer reached the handler")
	default:
	}
	cancel()
	if err := <-served; err != nil {
		t.Fatal(err)
	}
	if Serve(context.Background(), ln, Config{Person: "alice", UID: os.Geteuid(), GatewayUID: os.Geteuid(), Socket: path}, Handler(c, nil, nil)) == nil {
		t.Fatal("served with the gateway equal to the companion")
	}
}

// TestCompanionDistinctUIDs runs as root in scripts/test-secrets-companion-uids.sh,
// in a disposable networkless container with synthetic accounts: the person
// alice (21001), her companion alice-secrets (21101), another person bob
// (21002) and the gateway (21900, group 21900). Root plays systemd: it binds
// the control socket at the production path, owned by the companion in the
// gateway's group, and starts the production companion (Resolve, StateReady,
// Activated, Serve) as alice-secrets with the socket passed as fd 3.
func TestCompanionDistinctUIDs(t *testing.T) {
	if os.Getenv("SECRETS_UID_CONTAINER") != "1" {
		t.Skip("requires scripts/test-secrets-companion-uids.sh disposable container")
	}
	switch os.Getenv("SECRETS_ROLE") {
	case "companion":
		if os.Getenv("LISTEN_PID") == "self" {
			os.Setenv("LISTEN_PID", strconv.Itoa(os.Getpid()))
		}
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		defer cancel()
		// One synthetic Microsoft connection whose native server is this
		// binary, run by the slot under the companion's UID.
		self, _ := os.Executable()
		// A synthetic Entra on loopback inside this networkless container,
		// and native tools whose server is this binary again: a connection
		// signed in over control is then served by the real resolver.
		entraSrv := httptest.NewServer(&entra{upn: "a@example.test", scope: "User.Read Mail.ReadWrite Mail.Send"})
		defer entraSrv.Close()
		microsoftLoginBase, microsoftGraphMe, microsoftPollFloor = entraSrv.URL+"/", entraSrv.URL+"/me", 10*time.Millisecond
		tools := fakeToolsIn(t.TempDir(), self, "")
		fixtureTools = true
		loadOperator = func() (integrationapps.MicrosoftOperator, bool) {
			return integrationapps.MicrosoftOperator{Sections: map[string]integrationapps.MicrosoftRegistration{"microsoft": {ClientID: synthClient, TenantID: synthTenant}}, Tools: tools}, true
		}
		microsoftResolver = func(c Config, store *microsoftStore) msmcp.Resolver {
			return func(account string) (msmcp.Binding, error) {
				if account != "a@example.test" {
					return store.resolver()(account)
				}
				return msmcp.Binding{Account: account, Key: "synthetic-1", Path: self, Env: []string{"PATH=/usr/bin:/bin", "SECRETS_FAKE_NATIVE=" + c.State}, Dir: c.State}, nil
			}
		}
		if err := Run(ctx, "alice"); err != nil {
			t.Fatal("companion refused", err)
		}
		return
	case "messaging-client":
		conn, err := net.DialTimeout("unix", messagingUseSocket("alice"), time.Second)
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		_ = conn.SetDeadline(time.Now().Add(3 * time.Second))
		body := `{"app":"signal","operation":"list_chats"}`
		fmt.Fprintf(conn, "POST %s HTTP/1.1\r\nHost: unix\r\nConnection: close\r\nContent-Length: %d\r\n\r\n%s", messagingUsePath, len(body), body)
		res, err := http.ReadResponse(bufio.NewReader(conn), nil)
		if err == nil {
			defer res.Body.Close()
		}
		if os.Geteuid() == 21001 {
			var reply messagingUseReply
			if err != nil || res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&reply) != nil || reply.Chats == nil || len(*reply.Chats) != 0 {
				t.Fatal("owner did not receive empty chat list", err)
			}
		} else if err == nil || errors.Is(err, os.ErrDeadlineExceeded) {
			t.Fatal("foreign peer was not closed before reading the use request", err)
		}
		return
	case "control-client":
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		status, err := ReadControlStatus(ctx, "alice", 21001)
		if os.Getenv("SECRETS_EXPECT") == "denied" {
			if err != ErrRefused || status != (ControlStatus{}) {
				t.Fatal("unauthorized control client received a reply")
			}
		} else if err != nil || status != (ControlStatus{Version: 1, State: "ready"}) {
			t.Fatal("gateway control client did not receive bounded status", err)
		}
		if os.Getenv("SECRETS_EXPECT") == "denied" {
			if l, err := ReadMicrosoftPending(ctx, "alice", 21001); err != ErrRefused || l != nil {
				t.Fatal("unauthorized control client listed pending calls")
			}
			if DecideMicrosoft(ctx, "alice", 21001, MicrosoftDecision{ID: "x", Approve: true}) != ErrRefused {
				t.Fatal("unauthorized control client reached a decision")
			}
		}
		return
	case "relay":
		relayRole(t)
		return
	case "decider":
		deciderRole(t)
		return
	case "signer":
		signerRole(t)
		return
	case "held-relay":
		heldRelayRole(t)
		return
	case "probe":
		probe(t)
		return
	}
	if os.Geteuid() != 0 {
		t.Fatal("container root required")
	}
	const alice, companion, bob, gateway = 21001, 21101, 21002, 21900
	// The runtime directories as installed: root's, searchable only by the
	// gateway (production adds the person's named ACL on the last two; the
	// companion has none, so it works from its inherited descriptor alone).
	dirs := []string{"/run/open-habitat", "/run/open-habitat/users", "/run/open-habitat/users/alice"}
	for _, dir := range dirs {
		if err := os.MkdirAll(dir, 0710); err != nil {
			t.Fatal(err)
		}
		os.Chown(dir, 0, gateway)
		os.Chmod(dir, 0710)
	}
	state := StatePath("alice")
	if err := os.MkdirAll(state, 0700); err != nil {
		t.Fatal(err)
	}
	os.Chmod("/var/lib/oh-secrets", 0755)
	os.Chown(state, companion, companion)
	os.Chmod(state, 0700)
	secret := filepath.Join(state, "refresh-token")
	if err := os.WriteFile(secret, []byte("synthetic-refresh-token-not-real"), 0600); err != nil {
		t.Fatal(err)
	}
	os.Chown(secret, companion, companion)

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
	// The Microsoft use socket as its unit would bind it, in the broker's
	// use directory: the companion's, in the person's group.
	useDir := filepath.Dir(MicrosoftSocketPath("alice"))
	if err := os.MkdirAll(useDir, 0700); err != nil {
		t.Fatal(err)
	}
	os.Chown(useDir, companion, alice)
	syscall.Chmod(useDir, 02750)
	useLn, err := net.ListenUnix("unix", &net.UnixAddr{Name: MicrosoftSocketPath("alice"), Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	useLn.SetUnlinkOnClose(false)
	os.Chown(MicrosoftSocketPath("alice"), 0, alice)
	os.Chmod(MicrosoftSocketPath("alice"), 0660)
	useF, err := useLn.File()
	if err != nil {
		t.Fatal(err)
	}
	srv := asUser(companion, companion, "companion")
	srv.ExtraFiles = []*os.File{f, useF}
	srv.Env = append(srv.Env, "LISTEN_PID=self", "LISTEN_FDS=2", "LISTEN_FDNAMES=secrets:microsoft", "OH_SECRETS_PERSON_UID=21001")
	out := &strings.Builder{}
	srv.Stdout, srv.Stderr = out, out
	if err := srv.Start(); err != nil {
		t.Fatal(err)
	}
	f.Close()
	ln.Close()
	useF.Close()
	useLn.Close()
	defer func() {
		srv.Process.Kill()
		srv.Wait()
	}()
	time.Sleep(500 * time.Millisecond)
	pid := strconv.Itoa(srv.Process.Pid)

	expect := func(name string, uid, gid int, env ...string) {
		t.Helper()
		cmd := asUser(uid, gid, "probe")
		cmd.Env = append(cmd.Env, env...)
		cmd.Env = append(cmd.Env, "SECRETS_PID="+pid, "SECRETS_FILE="+secret)
		if b, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("%s: %v\n%s\ncompanion: %s", name, err, b, out.String())
		}
	}
	// The gateway reaches the control route, and its reply holds nothing
	// from the state directory.
	expect("gateway status", gateway, gateway, "SECRETS_EXPECT=status")
	// The person, the person's other processes and another person cannot
	// even connect; root can connect but the companion closes it unread.
	expect("person connect", alice, alice, "SECRETS_EXPECT=eacces")
	expect("other person connect", bob, bob, "SECRETS_EXPECT=eacces")
	expect("root connect", 0, 0, "SECRETS_EXPECT=closed")
	// The person cannot read the companion's files, memory or environment,
	// nor signal it.
	expect("person reads state", alice, alice, "SECRETS_EXPECT=private")
	expect("other person reads state", bob, bob, "SECRETS_EXPECT=private")

	// Defence in depth: with the directories and the socket opened to
	// everyone by mistake, the companion's kernel peer check still closes
	// every non-gateway peer.
	for _, dir := range dirs {
		os.Chmod(dir, 0711)
	}
	os.Chmod(path, 0666)
	expect("person through a widened socket", alice, alice, "SECRETS_EXPECT=closed")
	expect("other person through a widened socket", bob, bob, "SECRETS_EXPECT=closed")
	expect("gateway through a widened socket", gateway, gateway, "SECRETS_EXPECT=status")
	os.Chmod(path, 0660)
	for _, uid := range []int{gateway, alice, bob} {
		cmd := asUser(uid, uid, "control-client")
		if uid != gateway {
			cmd.Env = append(cmd.Env, "SECRETS_EXPECT=denied")
		}
		if b, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("control client uid %d: %v: %s", uid, err, b)
		}
	}
	os.Chmod(path, 0660)

	// Microsoft through the companion: only the person reaches the use
	// socket; another person cannot connect and root is closed unread.
	expect("other person connects to use", bob, bob, "SECRETS_EXPECT=use-eacces")
	expect("root connects to use", 0, 0, "SECRETS_EXPECT=use-closed")
	// The person's relay asks; only the gateway's decisions over control
	// decide, exactly once, in the conversation the relay named.
	relay := asUser(alice, alice, "relay")
	relayOut := &strings.Builder{}
	relay.Stdout, relay.Stderr = relayOut, relayOut
	if err := relay.Start(); err != nil {
		t.Fatal(err)
	}
	if b, err := asUser(gateway, gateway, "decider").CombinedOutput(); err != nil {
		relay.Process.Kill()
		relay.Wait()
		t.Fatalf("decider: %v\n%s\nrelay: %s\ncompanion: %s", err, b, relayOut, out.String())
	}
	if err := relay.Wait(); err != nil {
		t.Fatalf("relay: %v\n%s\ncompanion: %s", err, relayOut, out.String())
	}
	calls, err := os.ReadFile(filepath.Join(state, "native-calls"))
	if want := "21101 send-mail approve\n21101 list-mail-folders read\n"; err != nil || string(calls) != want {
		t.Fatalf("native calls %q, want %q (%v)", calls, want, err)
	}
	if srv.ProcessState != nil {
		t.Fatalf("companion ended: %s", out.String())
	}

	// A Microsoft connection signed in to the companion: only the gateway
	// can sign in, read or disconnect over control; the cache is the
	// companion's alone and holds no part of the grant; the person's relay
	// uses it and the native server runs as the companion.
	t.Run("held connection", func(t *testing.T) {
		run := func(name string, uid int, env ...string) {
			t.Helper()
			cmd := asUser(uid, uid, name)
			cmd.Env = append(cmd.Env, env...)
			if b, err := cmd.CombinedOutput(); err != nil {
				t.Fatalf("%s: %v\n%s\ncompanion: %s", name, err, b, out.String())
			}
		}
		run("signer", alice, "SECRETS_EXPECT=denied")
		run("signer", bob, "SECRETS_EXPECT=denied")
		run("signer", gateway, "SECRETS_EXPECT=signin")
		dir := filepath.Join(state, "microsoft", synthName)
		filepath.Walk(filepath.Join(state, "microsoft"), func(p string, info os.FileInfo, err error) error {
			if err != nil {
				t.Fatal(err)
			}
			st := info.Sys().(*syscall.Stat_t)
			if st.Uid != companion || info.Mode().Perm()&0077 != 0 {
				t.Errorf("%s is %v uid %d", p, info.Mode(), st.Uid)
			}
			if b, _ := os.ReadFile(p); info.Mode().IsRegular() && strings.Contains(string(b), synthRefresh) {
				t.Errorf("%s holds the grant", p)
			}
			return nil
		})
		expect("person reads the held cache", alice, alice, "SECRETS_EXPECT=private", "SECRETS_FILE="+filepath.Join(dir, ".token-cache.json"))
		run("held-relay", alice, "SECRETS_EXPECT=served")
		// Another person's held relay finds no companion of theirs and
		// never reaches Alice's.
		run("held-relay", bob, "SECRETS_EXPECT=unreachable")
		calls, err := os.ReadFile(filepath.Join(dir, "native-calls"))
		if want := "21101 list-mail-folders held\n"; err != nil || string(calls) != want {
			t.Fatalf("native calls %q, want %q (%v)", calls, want, err)
		}
		run("signer", gateway, "SECRETS_EXPECT=disconnect")
		if _, err := os.Stat(dir); !os.IsNotExist(err) {
			t.Fatalf("disconnect left the connection: %v", err)
		}
		run("held-relay", alice, "SECRETS_EXPECT=refused")
	})
	t.Run("messaging use kernel peer", func(t *testing.T) {
		// The running companion created its own messaging use socket in the
		// use directory, owned by it in the person's group.
		path := messagingUseSocket("alice")
		var st syscall.Stat_t
		if err := syscall.Lstat(path, &st); err != nil || st.Uid != companion || st.Gid != alice || st.Mode&07777 != 0660 {
			t.Fatalf("companion use socket %+v %v", st, err)
		}
		// Widen for this probe so foreign UIDs are refused by the peer
		// check, not by file mode. Do not copy these modes into installation.
		if err := os.Chmod(filepath.Dir(path), 0711); err != nil {
			t.Fatal(err)
		}
		if err := os.Chmod(path, 0666); err != nil {
			t.Fatal(err)
		}
		defer func() {
			os.Chmod(path, 0660)
			syscall.Chmod(filepath.Dir(path), 02750)
		}()
		for _, uid := range []int{alice, bob, gateway} {
			if b, err := asUser(uid, uid, "messaging-client").CombinedOutput(); err != nil {
				t.Fatalf("messaging client uid %d: %v: %s", uid, err, b)
			}
		}
	})
}

// relayRole is the person's relay: it speaks to the companion's use socket
// as `open-habitat mcp-relay` would and checks what each call came to.
func relayRole(t *testing.T) {
	dial := func(conversation string) (*net.UnixConn, *bufio.Reader) {
		conn, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: MicrosoftSocketPath("alice"), Net: "unix"})
		if err != nil {
			t.Fatal(err)
		}
		hello, _ := json.Marshal(msmcp.Hello{Version: 1, Provider: "microsoft", Account: "a@example.test", Area: "mail", Conversation: conversation})
		conn.Write(append(hello, '\n'))
		return conn, bufio.NewReader(conn)
	}
	call := func(conn *net.UnixConn, r *bufio.Reader, id int, tool, tag string) (string, bool) {
		req, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": id, "method": "tools/call", "params": map[string]any{"name": tool, "arguments": map[string]any{"tag": tag}}})
		conn.Write(append(req, '\n'))
		conn.SetReadDeadline(time.Now().Add(30 * time.Second))
		line, err := r.ReadBytes('\n')
		if err != nil {
			t.Fatalf("%s %s: %v", tool, tag, err)
		}
		var reply struct {
			Result *struct {
				Content []struct {
					Text string `json:"text"`
				} `json:"content"`
			} `json:"result"`
		}
		if json.Unmarshal(line, &reply) != nil || reply.Result == nil || len(reply.Result.Content) == 0 {
			return string(line), false
		}
		return reply.Result.Content[0].Text, true
	}
	conn, r := dial("pi:qualification")
	defer conn.Close()
	for _, tag := range []string{"deny", "elsewhere"} {
		if got, ok := call(conn, r, 1, "send-mail", tag); ok {
			t.Fatalf("%s call was made: %s", tag, got)
		}
	}
	if got, ok := call(conn, r, 2, "send-mail", "approve"); !ok || got != "send-mail:approve" {
		t.Fatalf("approved call: %s", got)
	}
	// A relay that names no conversation (a worker's) cannot be asked for.
	other, or := dial("")
	defer other.Close()
	if got, ok := call(other, or, 1, "send-mail", "unasked"); ok {
		t.Fatalf("call from a relay with no conversation was made: %s", got)
	}
	if got, ok := call(other, or, 2, "list-mail-folders", "read"); !ok || got != "list-mail-folders:read" {
		t.Fatalf("read: %s", got)
	}
}

// signerRole signs a connection in over control as the gateway, and checks
// that nobody else can.
func signerRole(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	call := func(op, conn, level string) (MicrosoftControlReply, error) {
		return CallMicrosoftControl(ctx, "alice", 21001, MicrosoftCall{Operation: op, Session: msSessionA, Connection: conn, Level: level})
	}
	switch os.Getenv("SECRETS_EXPECT") {
	case "denied":
		for _, op := range []string{"status", "signin", "disconnect"} {
			conn, level := "", ""
			if op != "status" {
				conn = synthName
			}
			if op == "signin" {
				level = "full"
			}
			if r, err := call(op, conn, level); err != ErrRefused || r.Connections != nil {
				t.Fatalf("%s by a non-gateway peer: %+v %v", op, r, err)
			}
		}
	case "signin":
		r, err := call("signin", synthName, "full")
		if err != nil || r.SignIn == nil {
			t.Fatalf("signin: %+v %v", r, err)
		}
		for r.SignIn != nil && r.SignIn.State != SignInDone {
			if r.SignIn.State == SignInFailed || ctx.Err() != nil {
				t.Fatalf("sign-in: %+v", r.SignIn)
			}
			time.Sleep(20 * time.Millisecond)
			if r, err = call("status", "", ""); err != nil {
				t.Fatal(err)
			}
		}
		if len(r.Connections) != 1 || r.Connections[0] != (MicrosoftConnectionView{Name: synthName, Level: "full", State: "ready"}) {
			t.Fatalf("connections %+v", r.Connections)
		}
		// Another session sees the connection, never a sign-in of this one.
		other, err := CallMicrosoftControl(ctx, "alice", 21001, MicrosoftCall{Operation: "status", Session: msSessionB})
		if err != nil || other.SignIn != nil || len(other.Connections) != 1 {
			t.Fatalf("other session: %+v %v", other, err)
		}
	case "disconnect":
		r, err := call("disconnect", synthName, "")
		if err != nil || len(r.Connections) != 0 {
			t.Fatalf("disconnect: %+v %v", r, err)
		}
	}
}

// heldRelayRole is the person's held relay for the signed-in connection:
// the product's dial (`mcp-relay microsoft ... --held`), which finds the
// use socket from the kernel's view of the caller and checks the directory,
// the socket and the root peer before it sends a byte.
func heldRelayRole(t *testing.T) {
	conn, err := msmcp.DialHeld(msmcp.Hello{Provider: "microsoft", Account: synthName, Area: "mail", Conversation: "pi:qualification"}, 2*time.Second)
	if os.Getenv("SECRETS_EXPECT") == "unreachable" {
		if err == nil {
			conn.Close()
			t.Fatal("another person's held relay reached a companion")
		}
		return
	}
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	req, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": map[string]any{"name": "list-mail-folders", "arguments": map[string]any{"tag": "held"}}})
	conn.Write(append(req, '\n'))
	conn.SetReadDeadline(time.Now().Add(30 * time.Second))
	line, err := bufio.NewReader(conn).ReadBytes('\n')
	if err != nil {
		t.Fatal(err)
	}
	served := strings.Contains(string(line), `"list-mail-folders:held"`)
	if want := os.Getenv("SECRETS_EXPECT") == "served"; served != want {
		t.Fatalf("held connection call (want served=%v): %s", want, line)
	}
}

// deciderRole is the gateway: it lists what the companion holds over the
// control socket and decides each call.
func deciderRole(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	next := func(tag string) MicrosoftPending {
		for {
			l, err := ReadMicrosoftPending(ctx, "alice", 21001)
			if err != nil {
				t.Fatal("list:", err)
			}
			if len(l) == 1 && strings.Contains(string(l[0].Params), `"`+tag+`"`) {
				p := l[0]
				if p.Conversation != "pi:qualification" || p.Tool != "send-mail" || p.Account != "a@example.test" || p.Area != "mail" {
					t.Fatalf("pending: %+v", p)
				}
				return p
			}
			if ctx.Err() != nil {
				t.Fatalf("no pending %s call", tag)
			}
			time.Sleep(20 * time.Millisecond)
		}
	}
	decision := func(p MicrosoftPending) MicrosoftDecision {
		return MicrosoftDecision{ID: p.ID, Digest: p.Digest, Generation: p.Generation, Conversation: p.Conversation, Approve: true}
	}
	p := next("deny")
	if err := DecideMicrosoft(ctx, "alice", 21001, MicrosoftDecision{ID: p.ID}); err != nil {
		t.Fatal("deny:", err)
	}
	p = next("elsewhere")
	d := decision(p)
	d.Conversation = "pi:another"
	if err := DecideMicrosoft(ctx, "alice", 21001, d); err != ErrDecisionRefused {
		t.Fatal("approval for another conversation:", err)
	}
	p = next("approve")
	if err := DecideMicrosoft(ctx, "alice", 21001, decision(p)); err != nil {
		t.Fatal("approve:", err)
	}
	if err := DecideMicrosoft(ctx, "alice", 21001, decision(p)); err != ErrDecisionRefused {
		t.Fatal("replayed approval:", err)
	}
	time.Sleep(500 * time.Millisecond)
	if l, err := ReadMicrosoftPending(ctx, "alice", 21001); err != nil || len(l) != 0 {
		t.Fatalf("left pending: %+v %v", l, err)
	}
}

func probe(t *testing.T) {
	path := SocketPath("alice")
	switch os.Getenv("SECRETS_EXPECT") {
	case "private":
		if _, err := os.ReadFile(os.Getenv("SECRETS_FILE")); !errors.Is(err, os.ErrPermission) {
			t.Fatal("read the companion's state:", err)
		}
		if _, err := os.ReadDir(filepath.Dir(os.Getenv("SECRETS_FILE"))); !errors.Is(err, os.ErrPermission) {
			t.Fatal("listed the companion's state:", err)
		}
		pid := os.Getenv("SECRETS_PID")
		for _, f := range []string{"environ", "mem", "maps", "cmdline"} {
			b, err := os.ReadFile("/proc/" + pid + "/" + f)
			if f == "cmdline" {
				// The command line is public on Linux without hidepid,
				// and carries only the person's name.
				if err == nil && strings.Contains(string(b), "token") {
					t.Fatal("command line carries a secret")
				}
				continue
			}
			if err == nil {
				t.Fatalf("read /proc/<companion>/%s", f)
			}
		}
		n, _ := strconv.Atoi(pid)
		if p, err := os.FindProcess(n); err == nil {
			if err := p.Signal(os.Interrupt); err == nil {
				t.Fatal("signalled the companion")
			}
		}
		return
	case "use-eacces", "use-closed":
		conn, err := net.DialTimeout("unix", MicrosoftSocketPath("alice"), time.Second)
		if os.Getenv("SECRETS_EXPECT") == "use-eacces" {
			if err == nil {
				conn.Close()
				t.Fatal("connected to the use socket")
			}
			if !errors.Is(err, os.ErrPermission) {
				t.Fatal("refused for another reason:", err)
			}
			return
		}
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		conn.SetDeadline(time.Now().Add(3 * time.Second))
		fmt.Fprint(conn, `{"habitat_mcp":1,"provider":"microsoft","account":"a@example.test","area":"mail"}`+"\n"+`{"jsonrpc":"2.0","id":1,"method":"ping"}`+"\n")
		if n, err := conn.Read(make([]byte, 64)); n != 0 || err == nil {
			t.Fatal("a peer who is not the person was answered on the use socket")
		}
		return
	case "eacces":
		conn, err := net.DialTimeout("unix", path, time.Second)
		if err == nil {
			conn.Close()
			t.Fatal("connected to the companion socket")
		}
		if !errors.Is(err, os.ErrPermission) {
			t.Fatal("refused for another reason:", err)
		}
		return
	}
	conn, err := net.DialTimeout("unix", path, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(3 * time.Second))
	fmt.Fprint(conn, "GET /v1/status HTTP/1.1\r\nHost: unix\r\nConnection: close\r\n\r\n")
	res, err := http.ReadResponse(bufio.NewReader(conn), nil)
	if os.Getenv("SECRETS_EXPECT") == "closed" {
		if err == nil {
			res.Body.Close()
			t.Fatal("a non-gateway peer got a reply")
		}
		return
	}
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var s Status
	if res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&s) != nil || s.Version != 1 || s.State != "ready" || len(s.Connections) != 0 {
		t.Fatalf("status %d %+v", res.StatusCode, s)
	}
	// No route hands back a stored value.
	for _, target := range []string{"/v1/token", "/v1/state/refresh-token", "/v1/status/../state"} {
		c, err := net.DialTimeout("unix", path, time.Second)
		if err != nil {
			t.Fatal(err)
		}
		c.SetDeadline(time.Now().Add(3 * time.Second))
		fmt.Fprint(c, "GET "+target+" HTTP/1.1\r\nHost: unix\r\nConnection: close\r\n\r\n")
		r, err := http.ReadResponse(bufio.NewReader(c), nil)
		if err != nil {
			t.Fatal(err)
		}
		body := make([]byte, 4096)
		n, _ := r.Body.Read(body)
		r.Body.Close()
		c.Close()
		if r.StatusCode == 200 || strings.Contains(string(body[:n]), "synthetic-refresh-token") {
			t.Fatalf("%s answered %d", target, r.StatusCode)
		}
	}
}
