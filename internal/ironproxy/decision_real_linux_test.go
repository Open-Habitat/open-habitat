//go:build linux

package ironproxy

import (
	"bufio"
	"context"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// lab is the pinned iron with a decision service the test controls: the
// production wire and listener, a decide function of the test's choosing and
// faults it can switch on for either call.
type lab struct {
	t      *testing.T
	n      *internet
	dir    Dir
	store  *Store
	run    string
	logs   func() string
	addr   string
	tls    *tls.Config
	mu     sync.Mutex
	srv    *http.Server
	decide func(decisionRequest) decisionReply
	// fault[0] is consulted on the request call and fault[1] on the response
	// call; it returns true when it answered (or deliberately did not).
	fault [2]atomic.Pointer[func(http.ResponseWriter, *http.Request) bool]
	calls [2]atomic.Int64
	cmd   *exec.Cmd
	// The production decider on the lab's directory, with a clock the test
	// can move.
	decider *Decider
	ahead   atomic.Int64 // nanoseconds the lab's clock runs ahead
}

func (l *lab) now() time.Time { return time.Now().Add(time.Duration(l.ahead.Load())) }

// reopen stands for a restart of the supervisor: the counts are read again
// from disk.
func (l *lab) reopen() {
	l.t.Helper()
	l.decider.Close()
	l.decider = NewDecider(l.dir, l.now)
	if !l.decider.Counting() {
		l.t.Fatal("the counts did not reopen")
	}
	l.setDecide(l.decider.decide)
}

func (l *lab) charged(person, service string) (admitted, refused int64) {
	l.t.Helper()
	err := l.decider.ledger.db.QueryRow(`SELECT admitted, refused FROM usage WHERE day = ? AND person = ? AND service = ?`, l.now().Format(usageDay), person, service).Scan(&admitted, &refused)
	if err != nil && err != sql.ErrNoRows {
		l.t.Fatal(err)
	}
	return admitted, refused
}

func (l *lab) limits(v SiteAPILimits) {
	l.t.Helper()
	if v.Defaults == nil {
		v.Defaults = map[string]int64{}
	}
	if v.People == nil {
		v.People = map[string]map[string]int64{}
	}
	b, _ := json.Marshal(v)
	must(l.t, l.dir.writeFile(l.dir.siteAPILimits(), b))
}

func (l *lab) placeholder(person string, service int) string {
	l.t.Helper()
	list, err := l.store.SiteAPIsFor(context.Background(), person)
	must(l.t, err)
	return list[service].Placeholder
}

func (l *lab) serve(ln net.Listener) {
	inner := decisionHandler(func(q decisionRequest) decisionReply {
		l.mu.Lock()
		decide := l.decide
		l.mu.Unlock()
		return decide(q)
	})
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		phase := 0
		if r.URL.Path == decisionResponsePath {
			phase = 1
		}
		l.calls[phase].Add(1)
		if f := l.fault[phase].Load(); f != nil && (*f)(w, r) {
			return
		}
		inner.ServeHTTP(w, r)
	})}
	l.mu.Lock()
	l.srv = srv
	l.mu.Unlock()
	go srv.Serve(ln)
}

// stop closes the service and every connection iron holds to it.
func (l *lab) stop() {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.srv.Close()
}

// restart brings the service back on the same address with the same keys.
func (l *lab) restart() {
	l.t.Helper()
	ln, err := tls.Listen("tcp", l.addr, l.tls)
	must(l.t, err)
	l.serve(ln)
}

func (l *lab) setDecide(f func(decisionRequest) decisionReply) {
	l.mu.Lock()
	l.decide = f
	l.mu.Unlock()
}

func (l *lab) setFault(phase int, f func(http.ResponseWriter, *http.Request) bool) {
	if f == nil {
		l.fault[phase].Store(nil)
		return
	}
	l.fault[phase].Store(&f)
}

func startLab(t *testing.T, n *internet, decide func(decisionRequest) decisionReply) *lab {
	t.Helper()
	bin := os.Getenv("OH_IRON_BINARY")
	if bin == "" {
		t.Skip("OH_IRON_BINARY names the pinned iron-proxy")
	}
	l := &lab{t: t, n: n, decide: decide}
	defer func() {
		if decide == nil {
			l.decider = NewDecider(l.dir, l.now)
			t.Cleanup(func() { l.decider.Close() })
			l.setDecide(l.decider.decide)
		}
	}()
	l.dir, l.run = Dir(filepath.Join(t.TempDir(), "iron")), filepath.Join(t.TempDir(), "run")
	must(t, os.Mkdir(l.run, 0755))
	ctx := context.Background()
	// The service binds before iron's ports are chosen, as the supervisor
	// does: a port picked for iron and released must not become this one.
	must(t, os.MkdirAll(string(l.dir), 0770))
	var err error
	l.tls, err = decisionTLS(l.dir)
	must(t, err)
	ln, err := tls.Listen("tcp", "127.0.0.1:0", l.tls)
	must(t, err)
	l.addr = ln.Addr().String()
	l.serve(ln)
	t.Cleanup(l.stop)
	token, addrs, err := Prepare(ctx, l.dir, l.addr, func(ctx context.Context, outdir string) error {
		return exec.CommandContext(ctx, bin, "generate-ca", "--outdir", outdir, "--name", "lab CA", "--expiry-hours", "24", "--alg", "ed25519").Run()
	})
	must(t, err)
	addrs.Decision = l.addr
	cfg, err := l.dir.render(addrs)
	must(t, err)
	must(t, l.dir.writeFile(l.dir.config(), cfg))
	l.cmd = exec.Command(bin, "--config", l.dir.config())
	l.cmd.Env = slices.DeleteFunc(os.Environ(), func(entry string) bool {
		key, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(key) {
		case "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "IRON_PROXY_UPSTREAM_DENY_CIDRS":
			return true
		}
		return false
	})
	l.cmd.Env = append(l.cmd.Env, "IRON_MANAGEMENT_API_KEY="+token, "HTTPS_PROXY="+n.forwarder, "HTTP_PROXY="+n.forwarder, "SSL_CERT_FILE="+n.caPEM,
		"IRON_PROXY_UPSTREAM_DENY_CIDRS=169.254.169.254/32")
	out, _ := l.cmd.StdoutPipe()
	l.cmd.Stderr = l.cmd.Stdout
	must(t, l.cmd.Start())
	t.Cleanup(func() { l.cmd.Process.Kill(); l.cmd.Wait() })
	var logs strings.Builder
	var logsMu sync.Mutex
	l.logs = func() string { logsMu.Lock(); defer logsMu.Unlock(); return logs.String() }
	go func() {
		s := bufio.NewScanner(out)
		s.Buffer(nil, 4<<20)
		for s.Scan() {
			logsMu.Lock()
			logs.WriteString(s.Text() + "\n")
			logsMu.Unlock()
		}
	}()
	listen, _ := json.Marshal(addrs)
	must(t, l.dir.writeFile(l.dir.listen(), listen))
	l.store = NewStore(string(l.dir))
	for i := 0; !l.store.Ready(); i++ {
		if i > 100 {
			t.Fatalf("iron did not start:\n%s", l.logs())
		}
		time.Sleep(100 * time.Millisecond)
	}
	must(t, Publish(l.dir, l.run))
	t.Cleanup(func() {
		if t.Failed() {
			t.Logf("iron log:\n%s", l.logs())
		}
	})
	return l
}

// client is a person's HTTP client through iron's tunnel, HTTP/2 when asked.
func (l *lab) client(h2 bool) *http.Client {
	l.t.Helper()
	proxy, err := os.ReadFile(filepath.Join(l.run, "proxy"))
	must(l.t, err)
	ca, err := os.ReadFile(filepath.Join(l.run, "ca.crt"))
	must(l.t, err)
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM(ca)
	u, _ := url.Parse("http://" + strings.TrimSpace(string(proxy)))
	tr := &http.Transport{Proxy: http.ProxyURL(u), TLSClientConfig: &tls.Config{RootCAs: pool}, ForceAttemptHTTP2: h2, MaxConnsPerHost: 0}
	l.t.Cleanup(tr.CloseIdleConnections)
	return &http.Client{Timeout: 15 * time.Second, Transport: tr, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

// do sends one request with the given headers and returns the status and body.
func (l *lab) do(c *http.Client, method, target string, headers ...string) (int, string, http.Header, error) {
	req, _ := http.NewRequest(method, target, nil)
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Add(headers[i], headers[i+1])
	}
	res, err := c.Do(req)
	if err != nil {
		return 0, "", nil, err
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	res.Header.Set("X-Lab-Proto", res.Proto)
	return res.StatusCode, string(b), res.Header, nil
}

const labURL = "https://images.example/v1/generate"

// Exactly the limit is admitted when many requests arrive at once over one
// HTTP/2 connection, the next is refused before iron forwards anything, and
// the count is the person's own across the service's hosts, a restart, a
// rotated secret and nothing else until midnight.
func TestRealIronAdmitsExactlyTheDailyLimit(t *testing.T) {
	n := newInternet(t)
	l := startLab(t, n, nil)
	ctx := context.Background()
	draft := demoSiteAPIDraft()
	saved, err := l.store.SaveSiteAPI(ctx, draft)
	must(t, err)
	const limit, calls = 25, 80
	l.limits(SiteAPILimits{Defaults: map[string]int64{saved.ID: limit}})
	alice, bob := l.placeholder(subjAlice, 0), l.placeholder(subjBob, 0)
	c := l.client(true)
	var wg sync.WaitGroup
	var ok, refused, other, h1 atomic.Int64
	for i := range calls {
		wg.Add(1)
		go func() {
			defer wg.Done()
			status, _, h, err := l.do(c, "POST", "https://"+draft.Hosts[i%2]+"/v1/generate", "X-Api-Key", alice)
			if err == nil && h.Get("X-Lab-Proto") != "HTTP/2.0" {
				h1.Add(1)
			}
			switch {
			case err == nil && status == 200:
				ok.Add(1)
			case err == nil && status == 429 && h.Get("X-Open-Habitat-Refusal") == refusalLimit && h.Get("Retry-After") != "":
				refused.Add(1)
			default:
				other.Add(1)
			}
		}()
	}
	wg.Wait()
	got := n.take()
	if ok.Load() != limit || refused.Load() != calls-limit || other.Load() != 0 || len(got) != limit {
		t.Fatalf("admitted %d, refused %d, other %d, upstream saw %d", ok.Load(), refused.Load(), other.Load(), len(got))
	}
	for _, g := range got {
		if g.apiKey != draft.Secret {
			t.Fatal("an admitted call reached the service without the key")
		}
	}
	if h1.Load() != 0 {
		t.Fatalf("%d calls did not use HTTP/2", h1.Load())
	}
	if a, r := l.charged(subjAlice, saved.ID); a != limit || r != calls-limit {
		t.Fatalf("recorded %d admitted and %d refused", a, r)
	}
	expect := func(what, placeholder string, want int, secret string) {
		t.Helper()
		status, _, _, err := l.do(c, "POST", labURL, "X-Api-Key", placeholder)
		must(t, err)
		got := n.take()
		if status != want || (want == 200) != (len(got) == 1 && got[0].apiKey == secret) || (want != 200 && len(got) != 0) {
			t.Fatalf("%s: status %d, upstream %+v", what, status, got)
		}
	}
	expect("another person has their own count", bob, 200, draft.Secret)
	l.reopen()
	expect("a restart does not forget the count", alice, 429, "")
	draft.ID, draft.Revision, draft.Secret = saved.ID, saved.Revision, "SYNTHETIC-ROTATED-KEY-98765"
	_, err = l.store.SaveSiteAPI(ctx, draft)
	must(t, err)
	expect("a rotated secret does not reset the count", alice, 429, "")
	expect("the rotated secret serves the others", bob, 200, draft.Secret)
	// The projection the gateway reads says the same, and nothing else.
	time.Sleep(2500 * time.Millisecond)
	b, err := os.ReadFile(l.dir.UsagePath())
	must(t, err)
	var usage SiteAPIUsage
	must(t, json.Unmarshal(b, &usage))
	want := []SiteAPIUseRow{{usage.Today, subjAlice, saved.ID, limit, calls - limit + 2}, {usage.Today, subjBob, saved.ID, 2, 0}}
	if !slices.Equal(usage.Rows, want) || strings.Contains(string(b), "ohs_") || strings.Contains(string(b), "SYNTHETIC") {
		t.Fatalf("projection: %s", b)
	}
	// Midnight, by the calendar.
	l.ahead.Store(int64(time.Until(nextMidnight(time.Now())) + time.Second))
	expect("the count renews at midnight", alice, 200, draft.Secret)
}

// Two services share a host and a header. A placeholder is charged to its own
// service and person, and a header in which iron could find a placeholder
// without the request being exactly one known call is refused before iron
// substitutes: no variant reaches the service with a key and without a charge.
func TestRealIronChargesOrRefusesEveryPlaceholder(t *testing.T) {
	n := newInternet(t)
	l := startLab(t, n, nil)
	ctx := context.Background()
	first := demoSiteAPIDraft() // images.example and video.example
	a, err := l.store.SaveSiteAPI(ctx, first)
	must(t, err)
	second := demoSiteAPIDraft()
	second.Name, second.Hosts, second.Secret = "Second", []string{"images.example"}, "SYNTHETIC-SECOND-KEY-54321"
	b, err := l.store.SaveSiteAPI(ctx, second)
	must(t, err)
	bearer := demoSiteAPIDraft()
	bearer.Name, bearer.Header, bearer.Prefix, bearer.Hosts, bearer.Secret = "Bearer", "Authorization", "Bearer", []string{"speech.example"}, "SYNTHETIC-BEARER-KEY-11111"
	_, err = l.store.SaveSiteAPI(ctx, bearer)
	must(t, err)
	aliceA, aliceB, aliceC, bobA := l.placeholder(subjAlice, 0), l.placeholder(subjAlice, 1), l.placeholder(subjAlice, 2), l.placeholder(subjBob, 0)
	c := l.client(true)
	total := func() (sum int64) {
		must(t, l.decider.ledger.db.QueryRow(`SELECT COALESCE(SUM(admitted), 0) FROM usage`).Scan(&sum))
		return sum
	}
	keys := func(got []seen) (count int) {
		for _, g := range got {
			if strings.Contains(g.apiKey+g.authorization, "SYNTHETIC") {
				count++
			}
		}
		return count
	}
	for _, v := range []struct {
		name, target  string
		headers       []string
		secret        string
		person, where string
	}{
		{"first service", labURL, []string{"X-Api-Key", aliceA}, first.Secret, subjAlice, a.ID},
		{"second service, same host and header", labURL, []string{"X-Api-Key", aliceB}, second.Secret, subjAlice, b.ID},
		{"first service's other host", "https://video.example/v1/generate", []string{"X-Api-Key", aliceA}, first.Secret, subjAlice, a.ID},
		{"another person", labURL, []string{"X-Api-Key", bobA}, first.Secret, subjBob, a.ID},
		{"bearer form", "https://speech.example/v1/generate", []string{"Authorization", "Bearer " + aliceC}, bearer.Secret, subjAlice, ""},
	} {
		before := total()
		status, _, _, err := l.do(c, "POST", v.target, v.headers...)
		must(t, err)
		got := n.take()
		if status != 200 || len(got) != 1 || got[0].apiKey+strings.TrimPrefix(got[0].authorization, "Bearer ") != v.secret || total() != before+1 {
			t.Fatalf("%s: status %d, upstream %+v", v.name, status, got)
		}
		if v.where != "" {
			if admitted, _ := l.charged(v.person, v.where); admitted == 0 {
				t.Fatalf("%s: charged to someone else", v.name)
			}
		}
	}
	basic := func(v string) string { return "Basic " + base64.StdEncoding.EncodeToString([]byte(v)) }
	unknown := siteAPIPlaceholder("ohp_nobody", a.ID)
	for _, v := range []struct {
		name, target string
		headers      []string
	}{
		{"text before", labURL, []string{"X-Api-Key", "x" + aliceA}},
		{"text after", labURL, []string{"X-Api-Key", aliceA + "x"}},
		{"a scheme the service does not use", labURL, []string{"X-Api-Key", "Bearer " + aliceA}},
		{"the header twice", labURL, []string{"X-Api-Key", aliceA, "X-Api-Key", aliceA}},
		{"two services' placeholders", labURL, []string{"X-Api-Key", aliceA, "X-Api-Key", aliceB}},
		{"two placeholders in one value", labURL, []string{"X-Api-Key", aliceA + "," + aliceB}},
		{"a real-looking value beside it", labURL, []string{"X-Api-Key", aliceA, "X-Api-Key", "other"}},
		{"another header as well", labURL, []string{"X-Api-Key", aliceA, "X-Other", aliceB}},
		{"another header only", labURL, []string{"X-Other", aliceA}},
		{"inside a Basic credential", labURL, []string{"Authorization", basic("user:" + aliceA)}},
		{"inside a Basic credential on a bearer service", "https://speech.example/v1/generate", []string{"Authorization", basic(aliceC + ":")}},
		{"bearer service without its scheme", "https://speech.example/v1/generate", []string{"Authorization", aliceC}},
		{"bearer scheme in another case", "https://speech.example/v1/generate", []string{"Authorization", "bearer " + aliceC}},
		{"a placeholder nobody holds", labURL, []string{"X-Api-Key", unknown}},
		{"a service's placeholder on a host it does not name", "https://video.example/v1/generate", []string{"X-Api-Key", aliceB}},
		{"another service's placeholder in this one's header form", "https://speech.example/v1/generate", []string{"Authorization", "Bearer " + aliceA}},
	} {
		before := total()
		status, _, h, err := l.do(c, "POST", v.target, v.headers...)
		must(t, err)
		if got := n.take(); status != 403 || h.Get("X-Open-Habitat-Refusal") != refusalCredential || len(got) != 0 || total() != before {
			t.Fatalf("%s: status %d, upstream %+v, charged %d", v.name, status, got, total()-before)
		}
	}
	// Over HTTP/1.1 and in plain HTTP inside the tunnel the answer is the same.
	tunnel := ironTunnel(t, l.run)
	status, err := tunnel.h1("images.example", "images.example", "/v1/generate", "images.example", "x-api-key", aliceA)
	must(t, err)
	if got := n.take(); status != 200 || keys(got) != 1 {
		t.Fatalf("HTTP/1.1 call: %d %+v", status, got)
	}
	before := total()
	status, err = tunnel.plain("images.example:443", "/v1/generate", "images.example:443", "X-Api-Key", aliceA)
	if got := n.take(); (err == nil && status == 200) || keys(got) != 0 || total() != before {
		t.Fatalf("plain HTTP in the tunnel: %d %v %+v", status, err, got)
	}
}

// legacyShared files a site API on a built-in provider's host, which a save
// no longer allows but an earlier one may have left.
func legacyShared(t *testing.T, l *lab, host, header, secret string) SiteAPI {
	t.Helper()
	v := SiteAPI{ID: strings.Repeat("a", 24), Revision: strings.Repeat("b", 24), Name: "Legacy", Purpose: "Shared host", Header: header, Hosts: []string{host}, TestPath: "/"}
	b, err := json.Marshal(map[string]any{"services": []SiteAPI{v}, v.Revision: secret})
	must(t, err)
	must(t, l.dir.writeFile(l.dir.siteAPIs(), b))
	must(t, l.store.Apply(context.Background()))
	return v
}

// A site API key cannot be saved for a host that model, search or Slack keys
// use, so those calls never meet the decision service. Where an earlier save
// left such a key, a model call there still passes unchanged and uncharged,
// a call to a host no site API names never reaches the service, and a
// person's own key that is itself a site placeholder is not swapped again
// for the site key behind the service's back.
func TestRealIronLeavesCallsWithoutPlaceholderAlone(t *testing.T) {
	n := newInternet(t)
	l := startLab(t, n, nil)
	ctx := context.Background()
	for _, host := range []string{"api.openai.com", SearchHost, "slack.com"} {
		d := demoSiteAPIDraft()
		d.Hosts = []string{"images.example", host}
		if _, err := l.store.SaveSiteAPI(ctx, d); err != ErrSiteAPIDraft {
			t.Fatalf("a site API key was saved for %s: %v", host, err)
		}
	}
	const siteKey = "SYNTHETIC-LEGACY-SITE-KEY-1"
	saved := legacyShared(t, l, "api.openai.com", "Authorization", siteKey)
	token, err := l.store.Token(ctx, subjAlice)
	must(t, err)
	openai, _ := ModelService("openai")
	must(t, l.store.SetOwn(ctx, subjAlice, openai, "sk-ALICE-OPENAI-0123456789"))
	must(t, l.store.SetOwn(ctx, subjAlice, Search, "ALICE-SEARCH-KEY-0123456789"))
	c := l.client(true)
	asked := l.calls[0].Load()
	status, _, _, err := l.do(c, "POST", "https://api.openai.com/v1/responses", "Authorization", "Bearer "+token)
	must(t, err)
	if got := n.take(); status != 200 || len(got) != 1 || got[0].authorization != "Bearer sk-ALICE-OPENAI-0123456789" || l.calls[0].Load() == asked {
		t.Fatalf("model call on a shared host: %d %+v", status, got)
	}
	asked = l.calls[0].Load()
	status, _, _, err = l.do(c, "GET", "https://"+SearchHost+"/res/v1/web/search?q=x", SearchHeader, token)
	must(t, err)
	if got := n.take(); status != 200 || len(got) != 1 || got[0].token != "ALICE-SEARCH-KEY-0123456789" || l.calls[0].Load() != asked {
		t.Fatalf("search call: %d %+v, asked %d", status, got, l.calls[0].Load()-asked)
	}
	// Alice's own "model key" is her site placeholder: her model token becomes
	// the placeholder in iron, after the decision service saw no placeholder.
	// The site swap has already run by then, so the site key is not used.
	must(t, l.store.SetOwn(ctx, subjAlice, openai, siteAPIPlaceholder(token, saved.ID)))
	status, _, _, err = l.do(c, "POST", "https://api.openai.com/v1/responses", "Authorization", "Bearer "+token)
	must(t, err)
	if got := n.take(); status != 200 || len(got) != 1 || strings.Contains(got[0].authorization, siteKey) {
		t.Fatalf("a site key was swapped in without a charge: %d %+v", status, got)
	}
	var sum int64
	must(t, l.decider.ledger.db.QueryRow(`SELECT COUNT(*) FROM usage`).Scan(&sum))
	if sum != 0 {
		t.Fatal("a call without a placeholder was counted")
	}
}

// What the files say binds at once, whatever configuration iron still runs:
// a limit of 0, a suspension and a removed service all refuse a placeholder
// that iron's unreloaded rules would still swap.
func TestRealIronStaleRulesGiveNoFreeRoute(t *testing.T) {
	n := newInternet(t)
	l := startLab(t, n, nil)
	ctx := context.Background()
	saved, err := l.store.SaveSiteAPI(ctx, demoSiteAPIDraft())
	must(t, err)
	alice, bob := l.placeholder(subjAlice, 0), l.placeholder(subjBob, 0)
	c := l.client(true)
	call := func(what, placeholder string, want int, reason string) {
		t.Helper()
		status, _, h, err := l.do(c, "POST", labURL, "X-Api-Key", placeholder)
		must(t, err)
		if got := n.take(); status != want || h.Get("X-Open-Habitat-Refusal") != reason || (want == 200) != (len(got) == 1) {
			t.Fatalf("%s: status %d (%s), upstream %+v", what, status, h.Get("X-Open-Habitat-Refusal"), got)
		}
	}
	call("no limit", alice, 200, "")
	l.limits(SiteAPILimits{Defaults: map[string]int64{saved.ID: 5}, People: map[string]map[string]int64{subjAlice: {saved.ID: 0}}})
	call("limit 0 before any reload", alice, 403, refusalRemoved)
	call("the default still serves the others", bob, 200, "")
	l.limits(SiteAPILimits{})
	call("back to no limit", alice, 200, "")
	must(t, l.dir.writeSuspended(map[string]bool{subjBob: true}))
	call("suspended before any reload", bob, 403, refusalRemoved)
	// The service's record goes, as a delete whose reload never reached iron.
	must(t, l.dir.writeFile(l.dir.siteAPIs(), []byte(`{"services":[]}`)))
	call("removed service before any reload", alice, 403, refusalCredential)
	// Unreadable state refuses, and says it is not the provider.
	must(t, l.dir.writeFile(l.dir.siteAPILimits(), []byte(`{`)))
	call("unreadable limits", alice, 503, refusalUnavailable)
}

// What a decision service that fails does to a call, in each of iron's two
// calls to it. Before forwarding, every failure leaves the upstream untouched.
// After the upstream has answered, a failure costs the client the answer of a
// call that was carried out: the reason the supervisor watches iron's record
// of exactly that and holds the host's site key calls (see the supervisor's
// own test), and the reason the production service never parses, waits or
// writes in the response call.
func TestRealIronDecisionServiceFailures(t *testing.T) {
	var odd atomic.Bool
	var during atomic.Pointer[func()]
	n := newInternetWithReply(t, func(w http.ResponseWriter, _ *http.Request) {
		if f := during.Load(); f != nil {
			(*f)()
		}
		if odd.Load() {
			w.Header()["X-Odd"] = []string{"caf\xe9"} // Latin-1, not UTF-8
		}
		w.Write([]byte(`{}`))
	})
	l := startLab(t, n, nil)
	ctx := context.Background()
	_, err := l.store.SaveSiteAPI(ctx, demoSiteAPIDraft())
	must(t, err)
	alice := l.placeholder(subjAlice, 0)
	quick := l.client(true)
	quick.Timeout = 2 * time.Second
	call := func(what string, wantStatus, wantUpstream int, headers ...string) time.Duration {
		t.Helper()
		start := time.Now()
		status, _, _, err := l.do(quick, "POST", labURL, append([]string{"X-Api-Key", alice}, headers...)...)
		took := time.Since(start)
		if wantStatus == 0 && err == nil {
			t.Fatalf("%s: answered %d, want a client timeout", what, status)
		}
		if got := n.take(); (wantStatus != 0 && (err != nil || status != wantStatus)) || len(got) != wantUpstream {
			t.Fatalf("%s: status %d (%v), upstream saw %d", what, status, err, len(got))
		}
		return took
	}
	hang := func(release chan struct{}) func(http.ResponseWriter, *http.Request) bool {
		return func(http.ResponseWriter, *http.Request) bool { <-release; return false }
	}
	slow := func(http.ResponseWriter, *http.Request) bool { time.Sleep(300 * time.Millisecond); return false }
	abort := func(http.ResponseWriter, *http.Request) bool { panic(http.ErrAbortHandler) }
	recovered := func() {
		t.Helper()
		for i := 0; ; i++ {
			status, _, _, err := l.do(quick, "POST", labURL, "X-Api-Key", alice)
			if err == nil && status == 200 {
				n.take()
				return
			}
			if i > 40 {
				t.Fatalf("the service did not recover: %d %v", status, err)
			}
			time.Sleep(250 * time.Millisecond)
		}
	}
	call("healthy", 200, 1)

	// Before forwarding.
	release := make(chan struct{})
	l.setFault(0, hang(release))
	call("hung before forwarding", 0, 0)
	close(release)
	l.setFault(0, slow)
	if took := call("slow before forwarding", 200, 1); took < 300*time.Millisecond {
		t.Fatal("the slow answer was not waited for")
	}
	l.setFault(0, abort)
	call("call broken off before forwarding", 502, 0)
	l.setFault(0, nil)
	l.stop()
	call("service gone before forwarding", 502, 0)
	call("a repeat while it is gone", 502, 0)
	l.restart()
	recovered()
	call("a request header that is not UTF-8", 502, 0, "X-Odd", "caf\xe9")

	// After the upstream has answered.
	l.setFault(1, slow)
	call("slow after the answer", 200, 1)
	l.setFault(1, abort)
	call("call broken off after the answer", 502, 1)
	release = make(chan struct{})
	l.setFault(1, hang(release))
	call("hung after the answer", 0, 1)
	close(release)
	l.setFault(1, nil)
	recovered()
	stop := func() { l.stop() }
	during.Store(&stop)
	call("service gone while the upstream worked", 502, 1)
	during.Store(nil)
	call("the client's repeat finds it still gone", 502, 0)
	l.restart()
	recovered()
	// Iron closes its connection to the service when it reloads, also for
	// the calls already forwarded: any reload does this to them.
	reload := func() { must(t, l.store.Apply(ctx)) }
	during.Store(&reload)
	call("iron reloaded while the upstream worked", 502, 1)
	during.Store(nil)
	recovered()
	odd.Store(true)
	call("a response header that is not UTF-8", 502, 1)
	call("and again: nothing in iron stops the repeat", 502, 1)
}

// The hook does not buffer: an event stream arrives as it is written, and
// large bodies pass in both directions unchanged.
func TestRealIronStreamsPastTheDecisionService(t *testing.T) {
	second := make(chan struct{})
	var uploaded atomic.Pointer[string]
	big := make([]byte, 24<<20)
	for i := range big {
		big[i] = byte(i * 31)
	}
	sum := func(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }
	n := newInternetWithReply(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/events":
			w.Header().Set("Content-Type", "text/event-stream")
			fmt.Fprint(w, "data: one\n\n")
			w.(http.Flusher).Flush()
			<-second
			fmt.Fprint(w, "data: two\n\n")
		case "/download":
			w.Write(big)
		case "/upload":
			b, _ := io.ReadAll(r.Body)
			s := sum(b)
			uploaded.Store(&s)
		}
	})
	l := startLab(t, n, nil)
	_, err := l.store.SaveSiteAPI(context.Background(), demoSiteAPIDraft())
	must(t, err)
	alice := l.placeholder(subjAlice, 0)
	for _, h2 := range []bool{true, false} {
		c := l.client(h2)
		c.Timeout = 60 * time.Second
		req, _ := http.NewRequest("GET", "https://images.example/events", nil)
		req.Header.Set("X-Api-Key", alice)
		res, err := c.Do(req)
		must(t, err)
		br := bufio.NewReader(res.Body)
		line, err := br.ReadString('\n')
		if err != nil || line != "data: one\n" {
			t.Fatalf("first event: %q %v", line, err)
		}
		// The first event is here while the upstream still holds the second.
		second <- struct{}{}
		rest, _ := io.ReadAll(br)
		res.Body.Close()
		if !strings.Contains(string(rest), "data: two") {
			t.Fatalf("second event: %q", rest)
		}
		req, _ = http.NewRequest("GET", "https://images.example/download", nil)
		req.Header.Set("X-Api-Key", alice)
		res, err = c.Do(req)
		must(t, err)
		b, err := io.ReadAll(res.Body)
		res.Body.Close()
		if err != nil || sum(b) != sum(big) {
			t.Fatalf("download: %d bytes, %v", len(b), err)
		}
		req, _ = http.NewRequest("POST", "https://images.example/upload", strings.NewReader(string(big)))
		req.Header.Set("X-Api-Key", alice)
		res, err = c.Do(req)
		must(t, err)
		res.Body.Close()
		if got := uploaded.Load(); got == nil || *got != sum(big) {
			t.Fatal("upload arrived changed")
		}
	}
	for _, g := range n.take() {
		if g.apiKey != demoSiteAPIDraft().Secret {
			t.Fatal("a streamed call went without the key")
		}
	}
}

// Canaries in every place a request and an answer have: iron's log, its
// rendered configuration and the projection hold neither the key nor a
// placeholder, wherever a call succeeded, was refused or failed.
func TestRealIronLogsAndStateCarryNoCredential(t *testing.T) {
	const answer = "CANARY-ANSWER-BODY-4444"
	n := newInternetWithReply(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Canary", "CANARY-ANSWER-HEADER-5555")
		// A service that echoes the credential it was sent.
		w.Write([]byte(answer + r.Header.Get("X-Api-Key")))
	})
	l := startLab(t, n, nil)
	ctx := context.Background()
	draft := demoSiteAPIDraft()
	saved, err := l.store.SaveSiteAPI(ctx, draft)
	must(t, err)
	l.limits(SiteAPILimits{Defaults: map[string]int64{saved.ID: 2}})
	alice := l.placeholder(subjAlice, 0)
	c := l.client(true)
	for range 3 { // two admitted, one refused at the limit
		l.do(c, "POST", labURL+"?q=CANARY-QUERY-6666", "X-Api-Key", alice, "X-Canary", "CANARY-REQUEST-HEADER-7777")
	}
	l.do(c, "POST", labURL, "X-Api-Key", alice+"x")                 // refused as unrecognized
	l.do(c, "POST", labURL, "X-Api-Key", alice, "X-Odd", "caf\xe9") // fails in iron
	time.Sleep(1500 * time.Millisecond)
	config, err := os.ReadFile(l.dir.config())
	must(t, err)
	usage, err := os.ReadFile(l.dir.UsagePath())
	must(t, err)
	for name, text := range map[string]string{"log": l.logs(), "configuration": string(config), "projection": string(usage)} {
		for _, secret := range []string{draft.Secret, answer, "CANARY-ANSWER-HEADER", "CANARY-REQUEST-HEADER", "CANARY-QUERY"} {
			if strings.Contains(text, secret) {
				t.Errorf("%s holds %s", name, secret)
			}
		}
		if name != "configuration" && strings.Contains(text, "ohs_") {
			t.Errorf("%s holds a placeholder", name)
		}
	}
}

// Not a pass or fail: with OH_IRON_LATENCY naming a file, the time a call
// takes with and without the decision service is written there.
func TestRealIronDecisionLatency(t *testing.T) {
	out := os.Getenv("OH_IRON_LATENCY")
	if out == "" {
		t.Skip("OH_IRON_LATENCY names the file to write measurements to")
	}
	n := newInternet(t)
	l := startLab(t, n, nil)
	_, err := l.store.SaveSiteAPI(context.Background(), demoSiteAPIDraft())
	must(t, err)
	alice := l.placeholder(subjAlice, 0)
	measure := func(c *http.Client, target string, parallel, count int) (p50, p95 time.Duration) {
		times := make([]time.Duration, count)
		var wg sync.WaitGroup
		var next atomic.Int64
		for range parallel {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for {
					i := int(next.Add(1)) - 1
					if i >= count {
						return
					}
					start := time.Now()
					if status, _, _, err := l.do(c, "POST", target, "X-Api-Key", alice); err != nil || status != 200 {
						t.Errorf("%s: %d %v", target, status, err)
					}
					times[i] = time.Since(start)
				}
			}()
		}
		wg.Wait()
		slices.Sort(times)
		return times[count/2], times[count*95/100]
	}
	var report strings.Builder
	for _, parallel := range []int{1, 16} {
		c := l.client(true)
		measure(c, labURL, parallel, 50) // warm the connections
		measure(c, "https://other.example/v1/generate", parallel, 50)
		with50, with95 := measure(c, labURL, parallel, 400)
		without50, without95 := measure(c, "https://other.example/v1/generate", parallel, 400)
		fmt.Fprintf(&report, "parallel=%d with decision p50=%s p95=%s; without p50=%s p95=%s\n", parallel, with50, with95, without50, without95)
	}
	must(t, os.WriteFile(out, []byte(report.String()), 0600))
}

// The real `iron exec`: the supervisor answers iron itself, a limit set
// through the store binds and hides the service, and after iron fails to pass
// on an answer the host's site key calls are refused before forwarding, so a
// client's repeat of the failed call is not carried out again.
func TestRealIronSupervisorLimitsAndHoldsAfterAnUnrelayedAnswer(t *testing.T) {
	var odd atomic.Bool
	n := newInternetWithReply(t, func(w http.ResponseWriter, _ *http.Request) {
		if odd.Load() {
			w.Header()["X-Odd"] = []string{"caf\xe9"}
		}
		w.Write([]byte(`{}`))
	})
	dir, store, run, logs := startIronLogs(t, n)
	ctx := context.Background()
	draft := demoSiteAPIDraft()
	saved, err := store.SaveSiteAPI(ctx, draft)
	must(t, err)
	list, err := store.SiteAPIsFor(ctx, subjAlice)
	must(t, err)
	alice := list[0].Placeholder
	list, err = store.SiteAPIsFor(ctx, subjBob)
	must(t, err)
	bob := list[0].Placeholder
	proxy, err := os.ReadFile(filepath.Join(run, "proxy"))
	must(t, err)
	ca, err := os.ReadFile(filepath.Join(run, "ca.crt"))
	must(t, err)
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM(ca)
	u, _ := url.Parse("http://" + strings.TrimSpace(string(proxy)))
	c := &http.Client{Timeout: 10 * time.Second, Transport: &http.Transport{Proxy: http.ProxyURL(u), TLSClientConfig: &tls.Config{RootCAs: pool}, ForceAttemptHTTP2: true}}
	call := func(what, host, placeholder string, want int, reason string) {
		t.Helper()
		req, _ := http.NewRequest("POST", "https://"+host+"/v1/generate", nil)
		req.Header.Set("X-Api-Key", placeholder)
		res, err := c.Do(req)
		must(t, err)
		res.Body.Close()
		got := n.take()
		if res.StatusCode != want || res.Header.Get("X-Open-Habitat-Refusal") != reason || (reason == "") != (len(got) == 1) || (want == 200 && got[0].apiKey != draft.Secret) {
			t.Fatalf("%s: status %d (%s), upstream %+v", what, res.StatusCode, res.Header.Get("X-Open-Habitat-Refusal"), got)
		}
	}
	two, zero := int64(2), int64(0)
	must(t, store.SetSiteAPILimit(ctx, saved.ID, "", &two))
	call("first of two", "images.example", alice, 200, "")
	call("second of two", "video.example", alice, 200, "")
	call("third", "images.example", alice, 429, refusalLimit)
	// The person's own limit replaces the default; removing it restores it.
	five := int64(5)
	must(t, store.SetSiteAPILimit(ctx, saved.ID, subjAlice, &five))
	call("own limit", "images.example", alice, 200, "")
	must(t, store.SetSiteAPILimit(ctx, saved.ID, subjAlice, nil))
	call("default again", "images.example", alice, 429, refusalLimit)
	// 0 removes the service: no discovery, no route, and a refusal.
	must(t, store.SetSiteAPILimit(ctx, saved.ID, subjBob, &zero))
	if list, err := store.SiteAPIsFor(ctx, subjBob); err != nil || len(list) != 0 {
		t.Fatalf("a removed service is still offered: %v %v", list, err)
	}
	config, err := os.ReadFile(dir.config())
	must(t, err)
	if strings.Contains(string(config), bob) || !strings.Contains(string(config), alice) {
		t.Fatal("limit 0 did not remove exactly that person's route")
	}
	call("removed", "images.example", bob, 403, refusalRemoved)
	must(t, store.SetSiteAPILimit(ctx, saved.ID, subjBob, nil))
	call("restored", "images.example", bob, 200, "")
	limits, err := store.SiteAPILimits()
	if err != nil || len(limits.People) != 0 || limits.Defaults[saved.ID] != 2 {
		t.Fatalf("limits on file: %+v %v", limits, err)
	}
	usage, err := store.SiteAPIUsage(time.Now())
	for i := 0; err == nil && len(usage.Rows) < 2 && i < 30; i++ {
		time.Sleep(200 * time.Millisecond)
		usage, err = store.SiteAPIUsage(time.Now())
	}
	if err != nil || len(usage.Rows) != 2 || usage.Rows[0] != (SiteAPIUseRow{usage.Today, subjAlice, saved.ID, 3, 2}) {
		t.Fatalf("usage: %+v %v", usage, err)
	}

	// An answer iron cannot pass on: the call is carried out once and fails.
	must(t, store.SetSiteAPILimit(ctx, saved.ID, "", nil))
	odd.Store(true)
	req, _ := http.NewRequest("POST", "https://images.example/v1/generate", nil)
	req.Header.Set("X-Api-Key", alice)
	res, err := c.Do(req)
	must(t, err)
	res.Body.Close()
	if got := n.take(); res.StatusCode != 502 || len(got) != 1 {
		t.Fatalf("unrelayed answer: %d, upstream %d", res.StatusCode, len(got))
	}
	// A repeat after the shortest pause a retrying client makes is refused
	// before forwarding, for both people, on that host only. (A repeat sent
	// within the moment the supervisor needs to read iron's record can still
	// be carried out; that window is the bound's known edge.)
	time.Sleep(500 * time.Millisecond)
	req, _ = http.NewRequest("POST", "https://images.example/v1/generate", nil)
	req.Header.Set("X-Api-Key", alice)
	res, err = c.Do(req)
	must(t, err)
	res.Body.Close()
	if got := n.take(); res.StatusCode != 503 || res.Header.Get("X-Open-Habitat-Refusal") != refusalUnrelayable || res.Header.Get("Retry-After") == "" || len(got) != 0 {
		t.Fatalf("the repeat: status %d, upstream %d", res.StatusCode, len(got))
	}
	call("another person on the held host", "images.example", bob, 503, refusalUnrelayable)
	odd.Store(false)
	call("the service's other host", "video.example", alice, 200, "")
	if text := logs(); strings.Contains(text, draft.Secret) || strings.Contains(text, "ohs_") || !strings.Contains(text, `"msg":"request"`) {
		t.Fatal("iron's log did not pass through the supervisor unchanged and free of credentials")
	}
}
