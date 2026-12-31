//go:build linux

package cli

import (
	"bufio"
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"testing"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/secrets"
)

// TestMicrosoftProtectedDistinctUIDs is the end-to-end proof of ADR 0049's
// first slice, run by scripts/test-microsoft-protected-uids.sh as root of a
// disposable networkless container. Real: the product binary as companion
// under its own UID, the installed relay as the person, the gateway's routes
// and private endpoint under the gateway's UID, pinned MSAL. Synthetic:
// GitHub sign-in, the broker, Entra and Graph, which this process serves on
// the providers' own names and counts every connection to.
const (
	labAlice, labBob, labCompanion, labGateway = 21001, 21002, 21101, 21900

	labTenant = "11111111-2222-4333-8444-555555555555"
	labClient = "22222222-2222-4333-8444-555555555555"
	labObject = "33333333-2222-4333-8444-555555555555"
	labHome   = "33333333-2222-4333-8444-666666666666.11111111-2222-4333-8444-777777777777"
	labSite   = "contoso.example.test,44444444-2222-4333-8444-555555555555,55555555-2222-4333-8444-555555555555"
	labDrive  = "b!synthetic_drive-123"
	labItem   = "01SYNTHETICITEM"
	labMail   = "AAkSynthetic_mail-1="
	// The storage host has a public address here, because the companion
	// refuses any other. The container has no network it could lead to.
	labStorage   = "contoso.sharepoint.com"
	labStorageIP = "13.107.136.10"
	labOrigin    = "https://habitat.example.test"

	labBinary    = "/opt/lab/open-habitat"
	labUse       = "/run/oh-egress/alice/microsoft.sock"
	labState     = "/var/lib/oh-secrets/alice"
	labWithdrawn = "/run/oh-lab/withdrawn"
)

type labProvider struct{}

func (labProvider) AuthorizationURL(state, _ string, _ []string) string {
	return "https://github.com/login/oauth/authorize?state=" + url.QueryEscape(state)
}
func (labProvider) Exchange(context.Context, string, string) (string, string, string, error) {
	return strings.Repeat("Z", 64), "42", "alice", nil
}

type labSink struct{}

func (labSink) Deliver(context.Context, gateway.Identity, string, string) (gateway.Handoff, error) {
	return gateway.HandoffInUse, nil
}

type labBroker struct{}

func (labBroker) Exchange(_ context.Context, r gateway.BrokerRequest) (gateway.BrokerReply, error) {
	if _, err := os.Stat(labWithdrawn); err == nil || r.ID != "42" {
		return gateway.BrokerReply{}, gateway.BrokerDenied
	}
	return gateway.BrokerReply{Route: &gateway.BrokerRoute{UID: labAlice, Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}, Epoch: 1, Generation: 1}, nil
}
func (labBroker) ListBound(context.Context) ([]gateway.BoundUser, error) {
	return []gateway.BoundUser{{ID: "42", Username: "alice"}}, nil
}
func (labBroker) LookupBound(context.Context, string) (bool, error) { return true, nil }

// labGatewayProcess is the installed gateway's composition with synthetic
// sign-in and broker, as the gateway's UID.
func labGatewayProcess(t *testing.T) {
	a, err := gateway.NewAuth(gateway.OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: labOrigin, CallbackURL: labOrigin + "/auth/github/callback"},
		gateway.AuthOptions{Provider: labProvider{}, Sink: labSink{}, Broker: labBroker{}, MicrosoftAppsFile: gateway.MicrosoftAppsFile, Log: gateway.CallbackLogger(os.Stderr)})
	if err != nil {
		t.Fatal(err)
	}
	apps, err := listenMicrosoftApps()
	if err != nil {
		t.Fatal(err)
	}
	go microsoftAppsServer(context.Background(), a, "").Serve(companionsOnly{apps})
	cert, err := tls.LoadX509KeyPair("/run/oh-lab/tls.pem", "/run/oh-lab/tls.key")
	if err != nil {
		t.Fatal(err)
	}
	ln, err := tls.Listen("tcp", "127.0.0.1:8443", &tls.Config{Certificates: []tls.Certificate{cert}})
	if err != nil {
		t.Fatal(err)
	}
	t.Fatal(http.Serve(ln, gateway.NewWithAuth("", a)))
}

func labUser(uid int, name string, args ...string) *exec.Cmd {
	cmd := exec.Command(name, args...)
	cmd.Dir = "/"
	cmd.Env = []string{"PATH=/usr/bin:/bin"}
	cmd.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: uint32(uid), Gid: uint32(uid), Groups: []uint32{}}}
	return cmd
}

func labRole(uid int, role string, env ...string) *exec.Cmd {
	self, _ := os.Executable()
	cmd := labUser(uid, self, "-test.run=^TestMicrosoftProtectedDistinctUIDs$", "-test.count=1")
	cmd.Env = append(append(cmd.Env, "MICROSOFT_UID_CONTAINER=1", "LAB_ROLE="+role), env...)
	return cmd
}

// entra is Microsoft, as far as this slice asks it for anything. It is strict
// where the real one is: single-use codes, PKCE, the app's own signature. It
// is stricter with refresh tokens: only the newest is honoured.
type entra struct {
	t      *testing.T
	public *rsa.PublicKey
	dials  atomic.Int32
	// world, when set, answers for Graph and storage instead of the fixed
	// replies below.
	world http.Handler

	mu       sync.Mutex
	codes    map[string]url.Values // code → the authorize request it answers
	refresh  string
	bearer   string
	issued   int
	lifetime int
	requests []string
	// slow makes the storage host send without end until it is cut off.
	slow      bool
	streaming chan struct{}
	hold      chan struct{} // a refresh waits for it after rotating
	held      chan struct{}
	// renewed is a second registered certificate, and byRenewed how many
	// assertions it made. withdrawn is an administrator taking consent back.
	renewed   *rsa.PublicKey
	byRenewed int
	withdrawn bool
	noMail    bool // the application has no mail permission
	calendar  bool // the administrator granted calendar reading
}

func (e *entra) approve(q url.Values) string {
	e.mu.Lock()
	defer e.mu.Unlock()
	code := fmt.Sprintf("synthetic-code-%d", len(e.codes)+1)
	e.codes[code] = q
	return code
}

func (e *entra) set(f func()) { e.mu.Lock(); defer e.mu.Unlock(); f() }

func (e *entra) seen() []string {
	e.mu.Lock()
	defer e.mu.Unlock()
	return slices.Clone(e.requests)
}

func (e *entra) assertion(form url.Values) bool {
	parts := strings.Split(form.Get("client_assertion"), ".")
	if len(parts) != 3 || form.Get("client_assertion_type") != "urn:ietf:params:oauth:client-assertion-type:jwt-bearer" {
		return false
	}
	sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	sig, _ := base64.RawURLEncoding.DecodeString(parts[2])
	raw, _ := base64.RawURLEncoding.DecodeString(parts[1])
	var claims struct {
		Aud, Iss string
		Exp      int64
	}
	if json.Unmarshal(raw, &claims) != nil || claims.Iss != labClient || claims.Aud != "https://login.microsoftonline.com/"+labTenant+"/oauth2/v2.0/token" || claims.Exp <= time.Now().Unix() {
		return false
	}
	if e.renewed != nil && rsa.VerifyPSS(e.renewed, crypto.SHA256, sum[:], sig, nil) == nil {
		e.byRenewed++
		return true
	}
	return rsa.VerifyPSS(e.public, crypto.SHA256, sum[:], sig, nil) == nil
}

func (e *entra) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	refuse := func(code string) {
		w.WriteHeader(400)
		fmt.Fprintf(w, `{"error":%q,"error_description":"synthetic"}`, code)
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	e.requests = append(e.requests, r.Method+" "+r.Host+r.URL.Path)
	if e.world != nil && r.Host != "login.microsoftonline.com" {
		authorized := r.Host == labStorage || r.Header.Get("Authorization") == "Bearer "+e.bearer
		e.mu.Unlock()
		defer e.mu.Lock() // before the deferred unlock
		if !authorized {
			w.WriteHeader(401)
			return
		}
		e.world.ServeHTTP(w, r)
		return
	}
	if r.Host == "graph.microsoft.com" {
		if r.Method == "POST" && r.URL.Path == "/v1.0/me/messages" && r.Header.Get("Authorization") == "Bearer "+e.bearer {
			w.WriteHeader(201)
			fmt.Fprintf(w, `{"id":%q,"isDraft":true,"changeKey":"k1"}`, labMail)
			return
		}
		if r.Method != "GET" && r.URL.Path != "/v1.0/search/query" || r.Header.Get("Authorization") != "Bearer "+e.bearer {
			w.WriteHeader(401)
			return
		}
		switch r.URL.Path {
		case "/v1.0/me":
			fmt.Fprintf(w, `{"id":%q,"userPrincipalName":"aino@example.test"}`, labObject)
		case "/v1.0/sites":
			fmt.Fprintf(w, `{"value":[{"id":%q,"displayName":"Projects"}]}`, labSite)
		case "/v1.0/sites/" + labSite + "/drives":
			fmt.Fprintf(w, `{"value":[{"id":%q,"name":"Documents","driveType":"documentLibrary"}]}`, labDrive)
		case "/v1.0/drives/" + labDrive + "/root/children":
			fmt.Fprint(w, `{"value":[{"name":"Plan.docx","file":{},"@microsoft.graph.downloadUrl":"https://store.invalid/capability"}]}`)
		case "/v1.0/search/query":
			fmt.Fprintf(w, `{"value":[{"hitsContainers":[{"hits":[{"resource":{"@odata.type":"#microsoft.graph.driveItem","id":%q,"name":"Plan.docx","size":14,"parentReference":{"driveId":%q}}},
				{"resource":{"@odata.type":"#microsoft.graph.message","id":"x","name":"Salary","parentReference":{"driveId":%q}}}]}]}]}`, labItem, labDrive, labDrive)
		case "/v1.0/drives/" + labDrive + "/items/" + labItem:
			fmt.Fprint(w, `{"name":"Plan.docx","size":14,"file":{}}`)
		case "/v1.0/drives/" + labDrive + "/items/" + labItem + "/content":
			w.Header().Set("Location", "https://"+labStorage+"/download.aspx?tempauth=synthetic-capability")
			w.WriteHeader(302)
		case "/v1.0/me/mailFolders/inbox/messages":
			fmt.Fprintf(w, `{"value":[{"id":%q,"subject":"Offer","bodyPreview":"synthetic mail"}]}`, labMail)
		case "/v1.0/me/messages/" + labMail:
			fmt.Fprint(w, `{"subject":"Offer","isDraft":true,"changeKey":"k1","body":{"contentType":"text","content":"synthetic mail"}}`)
		case "/v1.0/me/calendarView", "/v1.0/me/calendar/events/AAkSynthetic_lab_event=":
			if !e.calendar {
				e.t.Error("calendar reached Graph without its grant")
				w.WriteHeader(403)
				return
			}
			const event = `{"id":"AAkSynthetic_lab_event=","subject":"Synthetic private event","sensitivity":"private","type":"occurrence","isAllDay":false,"isCancelled":false,"showAs":"workingElsewhere","start":{"dateTime":"2027-03-26T07:00:00","timeZone":"UTC"},"end":{"dateTime":"2027-03-26T07:30:00","timeZone":"UTC"}}`
			if r.URL.Path == "/v1.0/me/calendarView" {
				fmt.Fprint(w, `{"value":[`+event+`]}`)
			} else {
				fmt.Fprint(w, event)
			}
		default:
			w.WriteHeader(404)
		}
		return
	}
	if r.Host == labStorage {
		if r.Header.Get("Authorization") != "" || r.URL.Query().Get("tempauth") == "" {
			e.t.Errorf("storage was sent %s %v", r.URL, r.Header)
		}
		if !e.slow {
			fmt.Fprint(w, "synthetic file")
			return
		}
		e.mu.Unlock()
		defer e.mu.Lock()
		close(e.streaming)
		for r.Context().Err() == nil {
			if _, err := w.Write(make([]byte, 64<<10)); err != nil {
				return
			}
			w.(http.Flusher).Flush()
			time.Sleep(20 * time.Millisecond)
		}
		return
	}
	if r.Host != "login.microsoftonline.com" || r.Method != "POST" || r.URL.Path != "/"+labTenant+"/oauth2/v2.0/token" || r.ParseForm() != nil {
		e.t.Errorf("unexpected request %s %s%s", r.Method, r.Host, r.URL.Path)
		w.WriteHeader(404)
		return
	}
	if !e.assertion(r.PostForm) || r.PostForm.Get("client_id") != labClient {
		refuse("invalid_client")
		return
	}
	nonce := ""
	switch r.PostForm.Get("grant_type") {
	case "authorization_code":
		q, ok := e.codes[r.PostForm.Get("code")]
		sum := sha256.Sum256([]byte(r.PostForm.Get("code_verifier")))
		if !ok || q == nil || base64.RawURLEncoding.EncodeToString(sum[:]) != q.Get("code_challenge") || r.PostForm.Get("redirect_uri") != q.Get("redirect_uri") {
			refuse("invalid_grant")
			return
		}
		e.codes[r.PostForm.Get("code")] = nil
		nonce = q.Get("nonce")
	case "refresh_token":
		if e.withdrawn || r.PostForm.Get("refresh_token") != e.refresh {
			refuse("invalid_grant")
			return
		}
	default:
		refuse("unsupported_grant_type")
		return
	}
	e.issued++
	e.refresh, e.bearer = fmt.Sprintf("synthetic-refresh-%d", e.issued), fmt.Sprintf("synthetic-access-%d", e.issued)
	if hold := e.hold; hold != nil && nonce == "" {
		e.hold = nil
		close(e.held)
		e.mu.Unlock()
		<-hold
		e.mu.Lock()
	}
	b64 := func(v any) string { b, _ := json.Marshal(v); return base64.RawURLEncoding.EncodeToString(b) }
	now := time.Now().Unix()
	uid, utid, _ := strings.Cut(labHome, ".")
	mail := "https://graph.microsoft.com/Mail.ReadWrite "
	if e.noMail {
		mail = ""
	}
	calendar := ""
	if e.calendar {
		calendar = "https://graph.microsoft.com/Calendars.Read "
	}
	_ = json.NewEncoder(w).Encode(map[string]any{
		"token_type": "Bearer", "scope": "openid profile offline_access https://graph.microsoft.com/User.Read https://graph.microsoft.com/Files.Read.All " + mail + calendar + "https://graph.microsoft.com/Sites.Read.All",
		"expires_in": e.lifetime, "ext_expires_in": e.lifetime, "access_token": e.bearer, "refresh_token": e.refresh, "client_info": b64(map[string]string{"uid": uid, "utid": utid}),
		"id_token": b64(map[string]string{"alg": "none"}) + "." + b64(map[string]any{"aud": labClient, "iss": "https://login.microsoftonline.com/" + labTenant + "/v2.0", "iat": now, "nbf": now, "exp": now + 3600,
			"tid": labTenant, "oid": labObject, "sub": "s", "preferred_username": "aino@example.test", "nonce": nonce}) + ".c2ln",
	})
}

type countingListener struct {
	net.Listener
	n *atomic.Int32
}

func (l countingListener) Accept() (net.Conn, error) {
	c, err := l.Listener.Accept()
	if err == nil {
		l.n.Add(1)
	}
	return c, err
}

func labKeyPair(t *testing.T, names ...string) (certPEM, keyPEM []byte, public *rsa.PublicKey) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	c := &x509.Certificate{SerialNumber: big.NewInt(time.Now().UnixNano()), Subject: pkix.Name{CommonName: "synthetic"}, DNSNames: names, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour), IsCA: true, BasicConstraintsValid: true}
	der, err := x509.CreateCertificate(rand.Reader, c, c, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	pkcs8, _ := x509.MarshalPKCS8PrivateKey(key)
	return pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: pkcs8}), &key.PublicKey
}

// labAddress gives the loopback interface one more address.
func labAddress(t *testing.T, address string) {
	t.Helper()
	fd, err := unix.Socket(unix.AF_INET, unix.SOCK_DGRAM, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(fd)
	r, err := unix.NewIfreq("lo:1")
	if err != nil || r.SetInet4Addr(net.ParseIP(address).To4()) != nil {
		t.Fatal("address", err)
	}
	if err := unix.IoctlIfreq(fd, unix.SIOCSIFADDR, r); err != nil {
		t.Fatal("the lab needs NET_ADMIN in its own network namespace:", err)
	}
}

func labDir(t *testing.T, path string, uid, gid int, mode uint32) {
	t.Helper()
	if err := os.MkdirAll(path, 0755); err != nil {
		t.Fatal(err)
	}
	if os.Chown(path, uid, gid) != nil || syscall.Chmod(path, mode) != nil {
		t.Fatal("prepare", path)
	}
}

func labFile(t *testing.T, path string, b []byte, uid int, mode os.FileMode) {
	t.Helper()
	if err := os.WriteFile(path, b, 0600); err != nil || os.Chown(path, uid, uid) != nil || os.Chmod(path, mode) != nil {
		t.Fatal("prepare", path, err)
	}
}

// browser is the person's own signed-in browser.
type browser struct {
	t       *testing.T
	client  *http.Client
	cookies []*http.Cookie
	csrf    string
}

func (b *browser) do(method, path, body string) (*http.Response, string) {
	b.t.Helper()
	r, _ := http.NewRequest(method, labOrigin+path, strings.NewReader(body))
	for _, c := range b.cookies {
		r.AddCookie(c)
	}
	if method == "POST" {
		r.Header.Set("Origin", labOrigin)
		r.Header.Set("X-Agent-Host-CSRF", b.csrf)
	}
	resp, err := b.client.Do(r)
	if err != nil {
		b.t.Fatal(err)
	}
	defer resp.Body.Close()
	out, _ := io.ReadAll(resp.Body)
	return resp, string(out)
}

type labView struct {
	Available   bool
	SignIn      string `json:"sign_in"`
	Connections []struct {
		ID, State, Generation string
		Granted, Allowed      []string
	}
}

func (b *browser) view() labView {
	b.t.Helper()
	resp, body := b.do("POST", "/api/v1/account/microsoft/status", "")
	var v labView
	if resp.StatusCode != 200 || json.Unmarshal([]byte(body), &v) != nil {
		b.t.Fatalf("status %d %s", resp.StatusCode, body)
	}
	return v
}

func (b *browser) allow(switches string) {
	b.t.Helper()
	c := b.view().Connections[0]
	if resp, body := b.do("POST", "/api/v1/account/microsoft/allow", fmt.Sprintf(`{"connection":%q,"generation":%q,"allowed":[%s]}`, c.ID, c.Generation, switches)); resp.StatusCode != 200 {
		b.t.Fatalf("allow %d %s", resp.StatusCode, body)
	}
}

func (b *browser) connect(e *entra) string {
	b.t.Helper()
	resp, body := b.do("POST", "/api/v1/account/microsoft/connect", `{"tenant_id":"`+labTenant+`"}`)
	var reply struct{ Location string }
	if resp.StatusCode != 200 || json.Unmarshal([]byte(body), &reply) != nil {
		b.t.Fatalf("connect %d %s", resp.StatusCode, body)
	}
	at, _ := url.Parse(reply.Location)
	back := url.Values{"code": {e.approve(at.Query())}, "state": {at.Query().Get("state")}, "session_state": {"x"}}
	if resp, body := b.do("GET", "/auth/microsoft/callback?"+back.Encode(), ""); resp.StatusCode != 303 || resp.Header.Get("Location") != "/settings/agent-data#protected-microsoft" {
		b.t.Fatalf("callback %d %s", resp.StatusCode, body)
	}
	return b.view().SignIn
}

// microsoftLab is one host with one connected-to-be person: the gateway and
// the companion as their own processes, and a synthetic Microsoft.
type microsoftLab struct {
	e             *entra
	b             *browser
	log           bytes.Buffer
	apps          []byte // the operator's file as first written
	gw, companion *exec.Cmd

	startGateway, startCompanion, signInBrowser func()
	stop                                        func(syscall.Signal) // the companion
}

func (l *microsoftLab) end() {
	l.stop(syscall.SIGKILL)
	l.gw.Process.Kill()
	l.gw.Wait()
}

func newMicrosoftLab(t *testing.T) *microsoftLab {
	t.Helper()
	// The host as activation leaves it.
	labDir(t, "/run/oh-lab", 0, 0, 0755)
	labDir(t, "/run/open-habitat", 0, labGateway, 0710)
	labDir(t, "/run/open-habitat/users", 0, labGateway, 0710)
	labDir(t, "/run/open-habitat/users/alice", 0, labGateway, 0710)
	labDir(t, "/run/open-habitat-site-services", labGateway, labGateway, 0755)
	labDir(t, gateway.StateDir, labGateway, labGateway, 0700)
	labDir(t, "/var/lib/oh-secrets", 0, 0, 0755)
	labDir(t, labState, labCompanion, labCompanion, 0700)
	labDir(t, "/run/oh-egress", 0, 0, 0711)
	labDir(t, "/run/oh-egress/alice", labCompanion, labAlice, 02750)
	labDir(t, "/home/alice", labAlice, labAlice, 0700)

	labAddress(t, labStorageIP)
	webCert, webKey, _ := labKeyPair(t, "login.microsoftonline.com", "graph.microsoft.com", labStorage, "habitat.example.test")
	labFile(t, "/run/oh-lab/tls.pem", webCert, 0, 0644)
	labFile(t, "/run/oh-lab/tls.key", webKey, labGateway, 0600)
	labDir(t, "/etc/ssl/certs", 0, 0, 0755)
	labFile(t, "/etc/ssl/certs/ca-certificates.crt", webCert, 0, 0644)
	appCert, appKey, appPublic := labKeyPair(t)
	apps, _ := json.Marshal(map[string]any{"version": 1, "apps": []map[string]string{{"tenant_id": labTenant, "label": "Example Oy", "client_id": labClient, "certificate": string(appCert), "private_key": string(appKey)}}})
	labFile(t, gateway.MicrosoftAppsFile, apps, labGateway, 0600)
	labFile(t, "/opt/open-habitat/integrations.json", []byte(`{"tools":{"microsoft-protected":"/opt/lab/microsoft-protected"}}`), 0, 0644)

	e := &entra{t: t, public: appPublic, codes: map[string]url.Values{}, lifetime: 3600}
	pair, err := tls.X509KeyPair(webCert, webKey)
	if err != nil {
		t.Fatal(err)
	}
	tcp, err := net.Listen("tcp", "0.0.0.0:443")
	if err != nil {
		t.Fatal(err)
	}
	go http.Serve(tls.NewListener(countingListener{tcp, &e.dials}, &tls.Config{Certificates: []tls.Certificate{pair}}), e)

	l := &microsoftLab{e: e, apps: apps}
	l.startGateway = func() {
		t.Helper()
		os.Remove(secrets.MicrosoftAppsSocket)
		l.gw = labRole(labGateway, "gateway")
		l.gw.Stdout, l.gw.Stderr = &l.log, &l.log
		if err := l.gw.Start(); err != nil {
			t.Fatal(err)
		}
		labEventually(t, "gateway", func() bool {
			c, err := net.Dial("tcp", "127.0.0.1:8443")
			if err == nil {
				c.Close()
			}
			return err == nil
		})
	}
	l.startCompanion = func() {
		t.Helper()
		path := secrets.SocketPath("alice")
		os.Remove(path)
		os.Remove(labUse)
		ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
		if err != nil {
			t.Fatal(err)
		}
		ln.SetUnlinkOnClose(false)
		os.Chown(path, labCompanion, labGateway)
		os.Chmod(path, 0660)
		f, _ := ln.File()
		// systemd's activation: the listener as fd 3, named, for this PID.
		l.companion = labUser(labCompanion, "/bin/sh", "-c", `LISTEN_PID=$$ exec "$0" secrets exec --person alice`, labBinary)
		l.companion.Env = append(l.companion.Env, "LISTEN_FDS=1", "LISTEN_FDNAMES=secrets", "OH_SECRETS_PERSON_UID="+strconv.Itoa(labAlice))
		l.companion.ExtraFiles = []*os.File{f}
		l.companion.Stdout, l.companion.Stderr = &l.log, &l.log
		if err := l.companion.Start(); err != nil {
			t.Fatal(err)
		}
		f.Close()
		ln.Close()
		labEventually(t, "use socket", func() bool { _, err := os.Lstat(labUse); return err == nil })
	}
	l.stop = func(sig syscall.Signal) { t.Helper(); l.companion.Process.Signal(sig); l.companion.Wait() }
	b := &browser{t: t, client: &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }, Transport: &http.Transport{
		TLSClientConfig: &tls.Config{InsecureSkipVerify: true}, DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, "tcp", "127.0.0.1:8443")
		}}}}
	l.b = b
	l.signInBrowser = func() {
		t.Helper()
		b.cookies = nil
		resp, _ := b.do("GET", "/auth/github/start", "")
		at, _ := url.Parse(resp.Header.Get("Location"))
		b.cookies = resp.Cookies()
		resp, _ = b.do("GET", "/auth/github/callback?state="+url.QueryEscape(at.Query().Get("state"))+"&code=x", "")
		b.cookies = resp.Cookies()
		_, session := b.do("GET", "/auth/session", "")
		m := regexp.MustCompile(`"csrf":"([^"]+)"`).FindStringSubmatch(session)
		if m == nil {
			t.Fatal("session", session)
		}
		b.csrf = m[1]
	}
	l.startGateway()
	l.startCompanion()
	l.signInBrowser()
	return l
}

func TestMicrosoftProtectedDistinctUIDs(t *testing.T) {
	if os.Getenv("MICROSOFT_UID_CONTAINER") != "1" {
		t.Skip("requires scripts/test-microsoft-protected-uids.sh disposable container")
	}
	switch os.Getenv("LAB_ROLE") {
	case "gateway":
		labGatewayProcess(t)
	case "raw-use":
		// A program that speaks to the socket itself, without the relay.
		c, err := net.DialTimeout("unix", labUse, time.Second)
		if err != nil {
			fmt.Println("LAB unreachable")
			return
		}
		body := os.Getenv("LAB_BODY")
		fmt.Fprintf(c, "POST /v1/microsoft/use HTTP/1.1\r\nHost: x\r\nConnection: close\r\nContent-Length: %d\r\n\r\n%s", len(body), body)
		b, _ := io.ReadAll(c)
		fmt.Printf("LAB %q\n", b)
		return
	case "reach":
		// What else an account can touch: the control socket, the
		// gateway's private endpoint and the companion's state.
		for _, path := range []string{"/run/open-habitat/users/alice/secrets.sock", secrets.MicrosoftAppsSocket} {
			answer := "none"
			if c, err := net.DialTimeout("unix", path, time.Second); err == nil {
				_ = c.SetDeadline(time.Now().Add(5 * time.Second))
				fmt.Fprintf(c, "POST /v1/microsoft/app HTTP/1.1\r\nHost: x\r\nContent-Length: 52\r\n\r\n{\"tenant_id\":\"%s\"}", labTenant)
				if b, _ := io.ReadAll(c); len(b) > 0 {
					answer = string(b)
				}
			}
			fmt.Printf("LAB %s %q\n", path, answer)
		}
		for _, path := range []string{labState, labState + "/microsoft", gateway.MicrosoftAppsFile, "/proc/" + os.Getenv("LAB_PID") + "/environ", "/proc/" + os.Getenv("LAB_PID") + "/mem"} {
			_, err := os.ReadFile(path)
			fmt.Printf("LAB %s denied=%v\n", path, os.IsPermission(err))
		}
		return
	}
	if os.Geteuid() != 0 {
		t.Fatal("container root required")
	}

	l := newMicrosoftLab(t)
	defer l.end()
	e, b, apps := l.e, l.b, l.apps
	startGateway, startCompanion, stop, signInBrowser := l.startGateway, l.startCompanion, l.stop, l.signInBrowser

	// The three callers of the brief. The kernel sees one UID for all.
	rpc := func(tool, args string) string {
		return fmt.Sprintf(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":%q,"arguments":%s}}`+"\n", tool, args)
	}
	relay := func(uid int, tool, args string) string {
		t.Helper()
		cmd := labUser(uid, labBinary, "mcp-relay", "microsoft-protected")
		cmd.Stdin = strings.NewReader(rpc(tool, args))
		out, err := cmd.Output()
		if err != nil {
			t.Fatal("relay", err)
		}
		return labText(t, out)
	}
	worker := func(tool, args string) string {
		t.Helper()
		cmd := labUser(labAlice, "/bin/sh", "-c", `"$0" mcp-relay microsoft-protected`, labBinary)
		cmd.Env = append(cmd.Env, "TASKFLEET_RUN_ID=synthetic", "HOME=/home/alice")
		cmd.SysProcAttr.Setsid = true
		cmd.Stdin = strings.NewReader(rpc(tool, args))
		out, err := cmd.Output()
		if err != nil {
			t.Fatal("worker relay", err)
		}
		return labText(t, out)
	}
	raw := func(uid int, body string) string {
		t.Helper()
		out, err := labRole(uid, "raw-use", "LAB_BODY="+body).Output()
		if err != nil {
			t.Fatal("raw", err)
		}
		return string(out)
	}
	field := func(reply, list, name string) string {
		t.Helper()
		var v map[string]json.RawMessage
		var rows []map[string]any
		if json.Unmarshal([]byte(reply), &v) != nil || json.Unmarshal(v[list], &rows) != nil || len(rows) != 1 {
			t.Fatalf("no %s in %s", list, reply)
		}
		return rows[0][name].(string)
	}

	if out := b.connect(e); out != "connected" {
		t.Fatalf("sign-in: %s\n%s", out, l.log.String())
	}
	id := field(relay(labAlice, "list_connections", "{}"), "connections", "id")
	search := fmt.Sprintf(`{"connection":%q,"search":"Projects"}`, id)
	dials := e.dials.Load()
	if got := relay(labAlice, "find_sites", search); !strings.Contains(got, "not_allowed") || e.dials.Load() != dials {
		t.Fatal("a new connection was not off:", got)
	}
	b.allow(`"files_read"`)
	walk := func() string {
		t.Helper()
		site := field(relay(labAlice, "find_sites", search), "sites", "reference")
		library := field(relay(labAlice, "list_libraries", fmt.Sprintf(`{"connection":%q,"site":%q}`, id, site)), "libraries", "reference")
		return fmt.Sprintf(`{"connection":%q,"library":%q}`, id, library)
	}
	list := walk()
	rawList := func() string {
		return strings.Replace(strings.Replace(list, `"library"`, `"reference"`, 1), "{", `{"operation":"list_library",`, 1)
	}
	for who, got := range map[string]string{"conversation": relay(labAlice, "list_library", list), "worker": worker("list_library", list), "direct client": raw(labAlice, rawList())} {
		if !strings.Contains(got, "Plan.docx") || strings.Contains(got, "store.invalid") || strings.Contains(got, labDrive) {
			t.Fatalf("%s could not list the library, or saw too much: %s", who, got)
		}
	}

	// Off: the same call from each, before and after a restart.
	b.allow("")
	refused := func(when, want string) {
		t.Helper()
		before, seen := e.dials.Load(), len(e.seen())
		for who, got := range map[string]string{"conversation": relay(labAlice, "list_library", list), "worker": worker("list_library", list), "direct client": raw(labAlice, rawList())} {
			if !strings.Contains(got, want) || strings.Contains(got, "Plan.docx") {
				t.Errorf("%s, %s: %s", when, who, got)
			}
		}
		if e.dials.Load() != before || len(e.seen()) != seen {
			t.Errorf("%s: a refused call reached the network", when)
		}
	}
	refused("turned off", "not_allowed")
	stop(syscall.SIGTERM)
	startCompanion()
	refused("turned off, after a restart", "not_allowed")

	// Opening files, mail and drafts arrive blocked, and allowing names
	// allows none of them. Then the same three callers with them on, with
	// some of them on, and with them off again, also after a restart.
	others := map[string]string{
		"search_files": `"search":"Plan"`, "recent_mail": "", "search_mail": `"search":"Offer"`, "create_draft": `"text":"Hello"`,
	}
	each := func(when, want string, tools ...string) {
		t.Helper()
		before, seen := e.dials.Load(), len(e.seen())
		for _, tool := range tools {
			args := strings.TrimSuffix(fmt.Sprintf(`{"connection":%q,%s`, id, others[tool]), ",") + "}"
			body := strings.Replace(args, "{", fmt.Sprintf(`{"operation":%q,`, tool), 1)
			if tool == "create_draft" {
				body = strings.Replace(body, `"text":"Hello"`, `"draft":{"text":"Hello"}`, 1)
			}
			for who, got := range map[string]string{"conversation": relay(labAlice, tool, args), "worker": worker(tool, args), "direct client": raw(labAlice, body)} {
				if !strings.Contains(got, want) || strings.Contains(got, "synthetic mail") || strings.Contains(got, "Plan.docx") {
					t.Errorf("%s, %s, %s: %s", when, tool, who, got)
				}
			}
		}
		if e.dials.Load() != before || len(e.seen()) != seen {
			t.Errorf("%s: a refused call reached the network", when)
		}
	}
	b.allow(`"files_read"`)
	each("only names allowed", "not_allowed", "search_files", "recent_mail", "search_mail", "create_draft")
	b.allow(`"files_read","files_content","mail_read"`)
	each("reading allowed, drafts not", "not_allowed", "create_draft")
	found := relay(labAlice, "search_files", fmt.Sprintf(`{"connection":%q,"search":"Plan"}`, id))
	if strings.Contains(found, "Salary") || strings.Contains(found, labItem) {
		t.Fatal("the search passed on more than files:", found)
	}
	file := field(found, "files", "reference")
	fetch := func(uid int, to string) string {
		return relay(uid, "fetch_file", fmt.Sprintf(`{"connection":%q,"file":%q,"save_to":%q}`, id, file, to))
	}
	saved := fetch(labAlice, "/home/alice/Plan.docx")
	var st syscall.Stat_t
	if content, err := os.ReadFile("/home/alice/Plan.docx"); err != nil || string(content) != "synthetic file" || syscall.Lstat("/home/alice/Plan.docx", &st) != nil || st.Uid != labAlice || st.Mode&0777 != 0600 {
		t.Fatalf("fetched file: %q %v %+v: %s", content, err, st, saved)
	}
	if strings.Contains(saved, "tempauth") || strings.Contains(saved, "sharepoint") {
		t.Fatal("the download's address reached the agent:", saved)
	}
	message := field(relay(labAlice, "recent_mail", fmt.Sprintf(`{"connection":%q}`, id)), "messages", "reference")
	if got := relay(labAlice, "read_mail", fmt.Sprintf(`{"connection":%q,"message":%q}`, id, message)); !strings.Contains(got, "synthetic mail") || strings.Contains(got, labMail) {
		t.Fatal("read mail:", got)
	}
	b.allow(`"files_read","files_content","mail_read","mail_drafts"`)
	if got := relay(labAlice, "create_draft", fmt.Sprintf(`{"connection":%q,"subject":"Offer","text":"Hello","to":["b@example.test"]}`, id)); !strings.Contains(got, `"draft"`) || strings.Contains(got, labMail) {
		t.Fatal("draft:", got)
	}

	// An existing files-and-mail connection is usable without calendar consent.
	calendarArg := fmt.Sprintf(`{"connection":%q,"time_zone":"Europe/Helsinki","start":"2027-03-26T00:00:00+02:00","end":"2027-03-27T00:00:00+02:00"}`, id)
	rawCalendar := strings.Replace(calendarArg, "{", `{"operation":"list_events",`, 1)
	calendarRefused := func(want string) {
		t.Helper()
		before := e.dials.Load()
		for who, got := range map[string]string{"conversation": relay(labAlice, "list_events", calendarArg), "worker": worker("list_events", calendarArg), "direct client": raw(labAlice, rawCalendar)} {
			if !strings.Contains(got, want) || strings.Contains(got, "Synthetic private event") {
				t.Errorf("calendar %s (%s): %s", who, want, got)
			}
		}
		if e.dials.Load() != before {
			t.Fatal("calendar refusal caused a dial")
		}
	}
	calendarRefused("not_granted")
	e.set(func() { e.calendar = true })
	if out := b.connect(e); out != "connected" {
		t.Fatalf("sign-in after calendar consent: %s", out)
	}
	calendarRefused("not_allowed")
	b.allow(`"calendar_read","files_read","files_content","mail_read","mail_drafts"`)
	gotCalendar := relay(labAlice, "list_events", calendarArg)
	if !strings.Contains(gotCalendar, "Synthetic private event") || !strings.Contains(gotCalendar, "2027-03-26T09:00:00+02:00") || strings.Contains(gotCalendar, "AAkSynthetic_lab_event") {
		t.Fatal("calendar list:", gotCalendar)
	}
	var calendarReply struct {
		Calendar struct{ Events []struct{ Reference string } }
	}
	if json.Unmarshal([]byte(gotCalendar), &calendarReply) != nil || len(calendarReply.Calendar.Events) != 1 || calendarReply.Calendar.Events[0].Reference == "" {
		t.Fatal("no event reference:", gotCalendar)
	}
	if got := relay(labAlice, "read_event", fmt.Sprintf(`{"connection":%q,"event":%q,"time_zone":"Europe/Helsinki"}`, id, calendarReply.Calendar.Events[0].Reference)); !strings.Contains(got, "Synthetic private event") {
		t.Fatal("calendar detail:", got)
	}
	if got := relay(labAlice, "calendar_availability", calendarArg); !strings.Contains(got, "workingElsewhere") || strings.Contains(got, "Synthetic private event") {
		t.Fatal("calendar availability:", got)
	}
	dials = e.dials.Load()
	if got := raw(labBob, rawCalendar); !strings.Contains(got, "unreachable") {
		t.Fatal("another person reached the calendar:", got)
	}
	if got := raw(labAlice, strings.Replace(rawCalendar, "Europe/Helsinki", "not-a-zone", 1)); !strings.Contains(got, "invalid request") {
		t.Fatal("malformed calendar request:", got)
	}
	if e.dials.Load() != dials {
		t.Fatal("malformed or cross-UID calendar call caused a dial")
	}
	b.allow(`"files_read","files_content","mail_read","mail_drafts"`)
	calendarRefused("not_allowed")

	// A download that is under way when opening files is turned off.
	file = field(relay(labAlice, "search_files", fmt.Sprintf(`{"connection":%q,"search":"Plan"}`, id)), "files", "reference")
	streaming := make(chan struct{})
	e.set(func() { e.slow, e.streaming = true, streaming })
	stopped := make(chan string, 1)
	go func() { stopped <- fetch(labAlice, "/home/alice/half") }()
	<-streaming
	b.allow(`"files_read","mail_read"`)
	if got := <-stopped; !strings.Contains(got, "unavailable") {
		t.Error("a cut download:", got)
	}
	if _, err := os.Lstat("/home/alice/half"); !os.IsNotExist(err) {
		t.Error("half a file was left behind")
	}
	e.set(func() { e.slow = false })
	each("files off, mail on", "not_allowed", "search_files")
	b.allow("")
	each("all off", "not_allowed", "search_files", "recent_mail", "search_mail", "create_draft")
	stop(syscall.SIGTERM)
	startCompanion()
	each("all off, after a restart", "not_allowed", "search_files", "recent_mail", "search_mail", "create_draft")
	calendarRefused("not_allowed")
	if err := os.Remove("/home/alice/Plan.docx"); err != nil {
		t.Fatal(err)
	}

	// Another person, and what the person's own programs can reach.
	b.allow(`"files_read"`)
	list = walk()
	before := e.dials.Load()
	if got := raw(labBob, rawList()); !strings.Contains(got, "unreachable") {
		t.Fatal("another person reached the use socket:", got)
	}
	if got := relay(labBob, "list_library", list); !strings.Contains(got, "unavailable") {
		t.Fatal("another person's relay:", got)
	}
	if got := raw(labGateway, rawList()); !strings.Contains(got, "unreachable") {
		t.Fatal("the gateway reached the use socket:", got)
	}
	for _, uid := range []int{labAlice, labBob} {
		out, err := labRole(uid, "reach", "LAB_PID="+strconv.Itoa(l.companion.Process.Pid)).Output()
		if err != nil || strings.Count(string(out), `"none"`) != 2 || strings.Count(string(out), "denied=true") != 5 {
			t.Errorf("uid %d reached more than the use socket:\n%s", uid, out)
		}
	}
	if e.dials.Load() != before {
		t.Fatal("a refused caller caused a dial")
	}

	// Silent refresh: tokens that are spent at once, over a restart.
	e.set(func() { e.lifetime = 90 })
	stop(syscall.SIGTERM)
	startCompanion()
	for range 2 {
		list = walk() // three calls, each with its own rotation
	}
	e.set(func() {
		if e.issued < 6 {
			t.Errorf("only %d tokens were issued", e.issued)
		}
	})

	// The operator, the gateway and admission each stop the next dispatch.
	e.set(func() { e.lifetime = 3600 })
	list = walk()
	labFile(t, labWithdrawn, nil, 0, 0644)
	refused("withdrawn", "unavailable")
	os.Remove(labWithdrawn)
	labFile(t, gateway.MicrosoftAppsFile, []byte(`{"version":1,"apps":[]}`), labGateway, 0600)
	refused("application removed", "unavailable")
	labFile(t, gateway.MicrosoftAppsFile, apps, labGateway, 0600)
	l.gw.Process.Kill()
	l.gw.Wait()
	refused("gateway stopped", "unavailable")
	startGateway()
	signInBrowser()

	// The companion killed after Microsoft rotated and before it heard so.
	e.set(func() { e.lifetime = 90 })
	stop(syscall.SIGTERM)
	startCompanion()
	hold, held := make(chan struct{}), make(chan struct{})
	e.set(func() { e.hold, e.held = hold, held })
	pending := labUser(labAlice, labBinary, "mcp-relay", "microsoft-protected")
	pending.Stdin = strings.NewReader(rpc("find_sites", search))
	if err := pending.Start(); err != nil {
		t.Fatal(err)
	}
	<-held
	labNothingInProc(t)
	stop(syscall.SIGKILL)
	close(hold)
	pending.Wait()
	startCompanion()
	if v := b.view(); v.Connections[0].State != "sign_in_required" {
		t.Fatalf("after an interrupted rotation: %+v", v)
	}
	before = e.dials.Load()
	if got := relay(labAlice, "find_sites", search); !strings.Contains(got, "sign_in_required") || e.dials.Load() != before {
		t.Fatal("an interrupted rotation was tried again:", got)
	}
	if out := b.connect(e); out != "connected" {
		t.Fatal("fresh sign-in:", out)
	}
	if v := b.view(); len(v.Connections) != 1 || !slices.Equal(v.Connections[0].Allowed, []string{"files_read"}) {
		t.Fatalf("the same account's choice after a fresh sign-in: %+v", v)
	}
	walk()

	// Disconnect leaves nothing here to call with.
	if resp, body := b.do("POST", "/api/v1/account/microsoft/disconnect", fmt.Sprintf(`{"connection":%q}`, id)); resp.StatusCode != 200 || len(b.view().Connections) != 0 {
		t.Fatal("disconnect", resp.StatusCode, body)
	}
	if entries, err := os.ReadDir(labState + "/microsoft"); err != nil || len(entries) != 0 {
		t.Fatal("disconnect left state", entries, err)
	}
	before = e.dials.Load()
	if got := relay(labAlice, "find_sites", search); !strings.Contains(got, "unknown_reference") || e.dials.Load() != before {
		t.Fatal("after disconnect:", got)
	}
	if entries, _ := os.ReadDir("/home/alice"); len(entries) != 0 {
		t.Fatal("something was written in the home", entries)
	}
	if s := l.log.String(); strings.Contains(s, "synthetic-") || strings.Contains(s, labObject) {
		t.Fatal("a credential or provider identity in the logs:\n" + s)
	}
	for _, r := range e.seen() {
		if !strings.HasPrefix(r, "GET graph.microsoft.com/v1.0/") && r != "GET "+labStorage+"/download.aspx" && r != "POST graph.microsoft.com/v1.0/search/query" && r != "POST graph.microsoft.com/v1.0/me/messages" && r != "POST login.microsoftonline.com/"+labTenant+"/oauth2/v2.0/token" {
			t.Errorf("unexpected request %s", r)
		}
	}
}

func labText(t *testing.T, out []byte) string {
	t.Helper()
	var reply struct {
		Result struct{ Content []struct{ Text string } }
	}
	line, _ := bufio.NewReader(bytes.NewReader(out)).ReadBytes('\n')
	if json.Unmarshal(line, &reply) != nil || len(reply.Result.Content) != 1 {
		t.Fatalf("relay said %q", out)
	}
	return reply.Result.Content[0].Text
}

// labNothingInProc looks, as root and while a refresh is running, at every
// process's arguments and environment.
func labNothingInProc(t *testing.T) {
	t.Helper()
	pids, _ := filepath.Glob("/proc/[0-9]*")
	adapter := false
	for _, dir := range pids {
		for _, name := range []string{"cmdline", "environ"} {
			b, _ := os.ReadFile(filepath.Join(dir, name))
			if bytes.Contains(b, []byte("synthetic-refresh")) || bytes.Contains(b, []byte("synthetic-access")) || bytes.Contains(b, []byte("PRIVATE KEY")) {
				t.Errorf("a credential in %s/%s", dir, name)
			}
			adapter = adapter || bytes.Contains(b, []byte("microsoft-protected-cli.mjs"))
		}
	}
	if !adapter {
		t.Error("the MSAL step was not running while its answer was held")
	}
}

func labEventually(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(20 * time.Second); time.Now().Before(deadline); time.Sleep(20 * time.Millisecond) {
		if ok() {
			return
		}
	}
	t.Fatal("timed out waiting for", what)
}
