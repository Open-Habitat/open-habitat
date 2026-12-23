//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const (
	msTenant  = "11111111-2222-4333-8444-555555555555"
	msTenant2 = "11111111-2222-4333-8444-666666666666"
	msClient  = "22222222-2222-4333-8444-555555555555"
	msClient2 = "22222222-2222-4333-8444-666666666666"
	msObject  = "33333333-2222-4333-8444-555555555555"
	msSite    = "contoso.example.test,44444444-2222-4333-8444-555555555555,55555555-2222-4333-8444-555555555555"
	msSession = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	msReturn  = "https://habitat.example.test/auth/microsoft/callback"
)

// msWorld is a synthetic gateway, Entra and Graph around the real host.
type msWorld struct {
	t     *testing.T
	state string
	h     *MicrosoftHost
	dials *atomic.Int32

	mu      sync.Mutex
	apps    map[string]string // tenant → approved client
	object  string
	scopes  []string
	ttl     time.Duration
	refresh func(context.Context, microsoftMSALRequest) string // a reason, or "" to answer
	issued  int
	seen    []microsoftMSALRequest
	graph   http.HandlerFunc // before the ordinary answer, may block
}

func (w *msWorld) App(_ context.Context, tenant string) (string, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if c := w.apps[tenant]; c != "" {
		return c, nil
	}
	return "", ErrRefused
}

func (w *msWorld) Assertion(ctx context.Context, tenant, client string) (string, error) {
	if c, err := w.App(ctx, tenant); err != nil || c != client {
		return "", ErrRefused
	}
	return "aa.bb.cc", nil
}

func (w *msWorld) msal(ctx context.Context, r microsoftMSALRequest) (microsoftMSALResult, string) {
	w.mu.Lock()
	refresh := w.refresh
	w.seen = append(w.seen, r)
	w.mu.Unlock()
	if r.Op == "refresh" && refresh != nil {
		if reason := refresh(ctx, r); reason != "" {
			return microsoftMSALResult{}, reason
		}
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	w.issued++
	return microsoftMSALResult{Home: "home." + msTenant2, Object: w.object, Scopes: w.scopes, Expires: time.Now().Add(w.ttl).Unix(),
		Access: fmt.Sprintf("synthetic-access-%d", w.issued), Cache: fmt.Sprintf("synthetic-cache-%d", w.issued)}, ""
}

func newMSWorld(t *testing.T) *msWorld {
	w := &msWorld{t: t, state: t.TempDir(), apps: map[string]string{msTenant: msClient}, object: msObject, scopes: []string{"Files.Read.All", "Sites.Read.All", "User.Read"}, ttl: time.Hour}
	w.start()
	return w
}

// start is a companion start over the same state directory.
func (w *msWorld) start() {
	w.t.Helper()
	h, err := newMicrosoftHost(w.t.Context(), w.state, w)
	if err != nil {
		w.t.Fatal(err)
	}
	h.msal = w.msal
	h.graph, w.dials = syntheticMicrosoftGraph(w.t, func(rw http.ResponseWriter, r *http.Request) {
		w.mu.Lock()
		hook, object := w.graph, w.object
		w.mu.Unlock()
		if hook != nil {
			hook(rw, r)
		}
		switch r.URL.Path {
		case "/v1.0/me":
			fmt.Fprintf(rw, `{"id":%q,"mail":null,"userPrincipalName":"aino@example.test"}`, object)
		case "/v1.0/sites":
			fmt.Fprintf(rw, `{"value":[{"id":%q,"displayName":"Projects / North"},{"id":"root/../me","displayName":"Bad"}]}`, msSite)
		case "/v1.0/sites/" + msSite + "/drives":
			fmt.Fprintf(rw, `{"value":[{"id":%q,"name":"Documents","driveType":"documentLibrary"}]}`, syntheticDrive)
		case "/v1.0/drives/" + syntheticDrive + "/root/children":
			fmt.Fprint(rw, `{"value":[{"name":"Plan.docx","file":{}}]}`)
		default:
			if hook != nil {
				return // the test answered
			}
			w.t.Errorf("unexpected Graph request %s", r.URL)
		}
	})
	w.h = h
}

func (w *msWorld) signIn() error {
	w.t.Helper()
	w.mu.Lock()
	client := w.apps[msTenant]
	w.mu.Unlock()
	flow, _, _, err := w.h.begin(msSession, msTenant, client, msReturn)
	if err != nil {
		w.t.Fatal(err)
	}
	return w.h.complete(w.t.Context(), msSession, flow, "synthetic-code")
}

func (w *msWorld) view() MicrosoftConnectionView {
	w.t.Helper()
	v := w.h.views()
	if len(v) != 1 {
		w.t.Fatalf("want one connection, got %+v", v)
	}
	return v[0]
}

func (w *msWorld) allow(switches ...string) {
	w.t.Helper()
	v := w.view()
	if err := w.h.allow(v.ID, v.Generation, append([]string{}, switches...)); err != nil {
		w.t.Fatal(err)
	}
}

func (w *msWorld) connect(switches ...string) string {
	w.t.Helper()
	if err := w.signIn(); err != nil {
		w.t.Fatal(err)
	}
	w.allow(switches...)
	return w.view().ID
}

// use answers like the handler, without a socket.
func (w *msWorld) use(h *MicrosoftHost, ctx context.Context, r microsoftUseRequest) (microsoftUseReply, error) {
	reply, lease, err := h.use(ctx, r)
	if lease != nil {
		lease.release()
	}
	return reply, err
}

func (w *msWorld) sites(id string) (microsoftUseReply, error) {
	return w.use(w.h, w.t.Context(), microsoftUseRequest{Operation: "find_sites", Connection: id, Search: "north"})
}

// library walks from a search to a library reference as an agent does.
func (w *msWorld) library(id string) string {
	w.t.Helper()
	sites, err := w.sites(id)
	if err != nil || len(*sites.Sites) != 1 || !sites.Omitted {
		w.t.Fatalf("sites: %+v %v", sites, err)
	}
	libs, err := w.use(w.h, w.t.Context(), microsoftUseRequest{Operation: "list_libraries", Connection: id, Reference: (*sites.Sites)[0].Reference})
	if err != nil || len(*libs.Libraries) != 1 {
		w.t.Fatalf("libraries: %+v %v", libs, err)
	}
	return (*libs.Libraries)[0].Reference
}

func (w *msWorld) list(id, ref string) (microsoftUseReply, error) {
	return w.use(w.h, w.t.Context(), microsoftUseRequest{Operation: "list_library", Connection: id, Reference: ref})
}

// expire makes the next call refresh.
func (w *msWorld) expire(id string) {
	c := w.h.connection(id)
	c.mu.Lock()
	c.token.expires = time.Now()
	c.mu.Unlock()
}

func TestMicrosoftReadsOnlyWhileThePersonAllowsIt(t *testing.T) {
	w := newMSWorld(t)
	if err := w.signIn(); err != nil {
		t.Fatal(err)
	}
	v := w.view()
	if len(v.Allowed) != 0 || !slices.Equal(v.Granted, []string{MicrosoftFilesRead, MicrosoftFilesContent}) || len(v.New) != 0 || v.Address != "aino@example.test" {
		t.Fatalf("a new connection is not off: %+v", v)
	}
	before := w.dials.Load()
	if _, err := w.sites(v.ID); !errors.Is(err, errMicrosoftNotAllowed) || w.dials.Load() != before {
		t.Fatalf("read before it was allowed: %v", err)
	}
	w.allow(MicrosoftFilesRead)
	ref := w.library(v.ID)
	page, err := w.list(v.ID, ref)
	if err != nil || len(*page.Entries) != 1 || (*page.Entries)[0].Name != "Plan.docx" {
		t.Fatalf("list: %+v %v", page, err)
	}
	wire, _ := json.Marshal(page)
	if strings.Contains(string(wire), syntheticDrive) {
		t.Fatal("a provider identifier reached the agent")
	}
	// A site reference is not a library reference.
	if _, err := w.use(w.h, t.Context(), microsoftUseRequest{Operation: "list_libraries", Connection: v.ID, Reference: ref}); !errors.Is(err, errMicrosoftUnknown) {
		t.Fatalf("a reference worked for another operation: %v", err)
	}

	w.allow()
	before = w.dials.Load()
	for range 2 {
		if _, err := w.list(v.ID, ref); !errors.Is(err, errMicrosoftNotAllowed) {
			t.Fatalf("read after it was turned off: %v", err)
		}
		w.start() // the same after a restart
		before = 0
	}
	if w.dials.Load() != before {
		t.Fatal("a refused read dialled")
	}
	w.allow(MicrosoftFilesRead)
	if _, err := w.list(v.ID, ref); !errors.Is(err, errMicrosoftUnknown) {
		t.Fatalf("a reference outlived the policy it was given under: %v", err)
	}
}

func TestMicrosoftPolicyChangeStopsWhatIsInFlight(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	arrived, release := make(chan struct{}), make(chan struct{})
	w.mu.Lock()
	w.graph = func(_ http.ResponseWriter, r *http.Request) {
		close(arrived)
		select {
		case <-r.Context().Done():
		case <-release:
		}
	}
	w.mu.Unlock()
	result := make(chan error, 1)
	go func() {
		_, err := w.sites(id)
		result <- err
	}()
	<-arrived
	began := time.Now()
	w.allow() // returns only once the call has ended, and ends it itself
	if took := time.Since(began); took > 5*time.Second {
		t.Fatalf("the change waited %v for Microsoft", took)
	}
	select {
	case err := <-result:
		if !errors.Is(err, errMicrosoftNotAllowed) {
			t.Fatalf("in-flight read: %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the change was acknowledged with a call still in flight")
	}
	close(release)
}

func TestMicrosoftPolicyChangeDuringARefreshStopsTheCallThatNeededIt(t *testing.T) {
	t.Run("off", func(t *testing.T) { policyChangeDuringRefresh(t, false) })
	// Turning it on again allows new calls, not the one from before.
	t.Run("off and on", func(t *testing.T) { policyChangeDuringRefresh(t, true) })
}

func policyChangeDuringRefresh(t *testing.T, again bool) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	w.expire(id)
	inside, release := make(chan struct{}), make(chan struct{})
	w.mu.Lock()
	w.refresh = func(context.Context, microsoftMSALRequest) string { close(inside); <-release; return "" }
	w.mu.Unlock()
	before := w.dials.Load()
	result := make(chan error, 1)
	go func() {
		_, err := w.sites(id)
		result <- err
	}()
	<-inside
	w.allow() // does not wait for the refresh
	if again {
		w.allow(MicrosoftFilesRead)
	}
	close(release)
	if err := <-result; !errors.Is(err, errMicrosoftNotAllowed) || w.dials.Load() != before {
		t.Fatalf("a call admitted before the change went out after it: %v", err)
	}
	if rec, ok := w.h.store.read(id); !ok || (len(rec.Allowed) != 0) != again || rec.Cache != "synthetic-cache-2" || rec.Rotating {
		t.Fatalf("the policy and the rotation overwrote each other: %+v", rec)
	}
}

// slowWriter is an agent's connection whose answer is caught mid-write.
type slowWriter struct {
	*httptest.ResponseRecorder
	writing, release chan struct{}
}

func (s *slowWriter) Write(b []byte) (int, error) {
	close(s.writing)
	<-s.release
	return s.ResponseRecorder.Write(b)
}

func TestMicrosoftChangeIsAcknowledgedOnlyAfterAnswersAreOut(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	out := &slowWriter{httptest.NewRecorder(), make(chan struct{}), make(chan struct{})}
	served, changed := make(chan struct{}), make(chan struct{})
	go func() {
		defer close(served)
		w.h.useHandler().ServeHTTP(out, httptest.NewRequest("POST", microsoftUsePath, strings.NewReader(`{"operation":"find_sites","connection":"`+id+`","search":"north"}`)))
	}()
	<-out.writing
	go func() { defer close(changed); w.allow() }()
	select {
	case <-changed:
		t.Fatal("the change was acknowledged while an answer was being written")
	case <-time.After(100 * time.Millisecond):
	}
	close(out.release)
	<-changed
	<-served

	// A change that comes between Microsoft's answer and the writing wins.
	w.allow(MicrosoftFilesRead)
	_, lease, err := w.h.use(t.Context(), microsoftUseRequest{Operation: "find_sites", Connection: id, Search: "north"})
	if err != nil {
		t.Fatal(err)
	}
	done := make(chan error, 1)
	go func() { done <- w.h.disconnect(id) }()
	for lease.valid() {
		time.Sleep(time.Millisecond)
	}
	select {
	case <-done:
		t.Fatal("disconnected with an unanswered call still holding its result")
	case <-time.After(50 * time.Millisecond):
	}
	lease.release()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

func TestMicrosoftDisconnectOutlivesASignInAlreadyOnItsWay(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	flow, _, _, err := w.h.begin(msSession, msTenant, msClient, msReturn)
	if err != nil {
		t.Fatal(err)
	}
	asked, release := make(chan struct{}), make(chan struct{})
	w.mu.Lock()
	w.graph = func(_ http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/v1.0/me" {
			close(asked)
			<-release
		}
	}
	w.mu.Unlock()
	done := make(chan error, 1)
	go func() { done <- w.h.complete(t.Context(), msSession, flow, "code") }()
	<-asked
	if err := w.h.disconnect(id); err != nil {
		t.Fatal(err)
	}
	close(release)
	if err := <-done; err == nil || len(w.h.views()) != 0 {
		t.Fatalf("a sign-in begun before the disconnect brought the login back: %v", err)
	}
	if entries, _ := os.ReadDir(filepath.Join(w.state, microsoftStoreDir)); len(entries) != 0 {
		t.Fatal("a login on disk after disconnect", entries)
	}
	w.mu.Lock()
	w.graph = nil
	w.mu.Unlock()
	if err := w.signIn(); err != nil || len(w.view().Allowed) != 0 {
		t.Fatalf("a new sign-in after the disconnect: %v", err)
	}
}

func TestMicrosoftPolicyChangeRefusesAStaleOrUngrantedChoice(t *testing.T) {
	w := newMSWorld(t)
	w.scopes = []string{"User.Read", "Files.Read.All"} // no site discovery granted
	if err := w.signIn(); err != nil {
		t.Fatal(err)
	}
	v := w.view()
	if err := w.h.allow(v.ID, v.Generation, []string{MicrosoftFilesRead}); err == nil {
		t.Fatal("allowed what Microsoft did not grant")
	}
	if err := w.h.allow(v.ID, randomMicrosoftID(), []string{}); err == nil {
		t.Fatal("applied a change made from another view")
	}
	if err := w.h.allow(v.ID, v.Generation, []string{"mail_send"}); err == nil {
		t.Fatal("stored a switch this release cannot enforce")
	}
}

func TestMicrosoftUnstoredPolicyClosesTheGate(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root ignores directory permissions")
	}
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	dir := filepath.Join(w.state, microsoftStoreDir)
	os.Chmod(dir, 0500)
	t.Cleanup(func() { os.Chmod(dir, 0700) })
	v := w.view()
	if err := w.h.allow(v.ID, v.Generation, []string{}); !errors.Is(err, errMicrosoftUnavailable) {
		t.Fatalf("unstored change: %v", err)
	}
	before := w.dials.Load()
	if _, err := w.sites(id); !errors.Is(err, errMicrosoftNotAllowed) || w.dials.Load() != before || w.view().State != MicrosoftBlocked {
		t.Fatalf("the old policy still served: %v", err)
	}
	os.Chmod(dir, 0700)
	// Signing in again is not agreeing to the choice that failed to go.
	if err := w.signIn(); err != nil || len(w.view().Allowed) != 0 {
		t.Fatalf("a fresh sign-in restored a choice behind a closed gate: %v %+v", err, w.view())
	}
	v = w.view()
	if err := w.h.allow(v.ID, v.Generation, []string{MicrosoftFilesRead}); err != nil {
		t.Fatal(err)
	}
	if _, err := w.sites(id); err != nil {
		t.Fatalf("a later stored change did not reopen it: %v", err)
	}
}

func TestMicrosoftRotationIsStoredBeforeItsTokenIsUsed(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	record := func() microsoftRecord {
		r, ok := w.h.store.read(id)
		if !ok {
			t.Fatal("unreadable record")
		}
		return r
	}
	w.expire(id)
	w.mu.Lock()
	w.refresh = func(_ context.Context, r microsoftMSALRequest) string {
		if !record().Rotating || r.Cache != "synthetic-cache-1" {
			t.Error("a refresh token was presented before the record said so")
		}
		return ""
	}
	w.graph = func(_ http.ResponseWriter, r *http.Request) {
		if rec := record(); rec.Rotating || rec.Cache != "synthetic-cache-2" || r.Header.Get("Authorization") != "Bearer synthetic-access-2" {
			t.Error("the new token was used before its cache was stored")
		}
	}
	w.mu.Unlock()
	if _, err := w.sites(id); err != nil {
		t.Fatal(err)
	}

	// An outage before Microsoft redeemed anything keeps the login.
	w.expire(id)
	w.mu.Lock()
	w.refresh, w.graph = func(context.Context, microsoftMSALRequest) string { return msalTemporary }, nil
	w.mu.Unlock()
	if _, err := w.sites(id); !errors.Is(err, errMicrosoftUnavailable) || w.view().State != MicrosoftReady {
		t.Fatalf("outage: %v %+v", err, w.view())
	}

	for _, reason := range []string{msalUncertain, msalInteraction, msalMismatch} {
		w.mu.Lock()
		w.refresh = func(context.Context, microsoftMSALRequest) string { return reason }
		w.mu.Unlock()
		w.expire(id)
		if _, err := w.sites(id); !errors.Is(err, errMicrosoftSignIn) {
			t.Fatalf("%s: %v", reason, err)
		}
		w.start()
		before := len(w.seen)
		if _, err := w.sites(id); !errors.Is(err, errMicrosoftSignIn) || w.dials.Load() != 0 || len(w.seen) != before || record().Cache != "" {
			t.Fatalf("%s: the old login was tried again after a restart: %v", reason, err)
		}
		if err := w.signIn(); err != nil {
			t.Fatal(err)
		}
		if !slices.Equal(w.view().Allowed, []string{MicrosoftFilesRead}) {
			t.Fatal("a fresh sign-in of the same account lost the person's choice")
		}
	}
}

func TestMicrosoftCompanionDeathDuringRotationNeedsSignIn(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	w.expire(id)
	inside, release := make(chan struct{}), make(chan struct{})
	w.mu.Lock()
	w.refresh = func(context.Context, microsoftMSALRequest) string { close(inside); <-release; return "" }
	w.mu.Unlock()
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan struct{})
	old := w.h
	go func() {
		defer close(done)
		_, _ = w.use(old, ctx, microsoftUseRequest{Operation: "find_sites", Connection: id, Search: "north"})
	}()
	<-inside
	// What a killed companion leaves is the marked record on disk.
	copyDir := t.TempDir()
	if err := os.CopyFS(copyDir, os.DirFS(w.state)); err != nil {
		t.Fatal(err)
	}
	// The caller leaving does not end the exchange; a clean stop waits for it.
	cancel()
	<-done
	close(release)
	old.wait()
	if rec, ok := old.store.read(id); !ok || rec.Rotating || rec.Cache != "synthetic-cache-2" {
		t.Fatalf("a clean stop lost the rotation: %+v", rec)
	}
	os.Chmod(filepath.Join(copyDir, microsoftStoreDir), 0700)
	os.Chmod(filepath.Join(copyDir, microsoftStoreDir, id+".json"), 0600)
	w.state = copyDir
	w.start()
	if w.view().State != MicrosoftSignInRequired {
		t.Fatalf("an interrupted rotation is %+v", w.view())
	}
	if _, err := w.sites(id); !errors.Is(err, errMicrosoftSignIn) || w.dials.Load() != 0 {
		t.Fatalf("interrupted rotation: %v", err)
	}
}

func TestMicrosoftDisconnectErasesTheLogin(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	w.expire(id)
	inside := make(chan struct{})
	w.mu.Lock()
	// Only the disconnect ends this refresh; its late answer must not
	// write the login back.
	w.refresh = func(ctx context.Context, _ microsoftMSALRequest) string { close(inside); <-ctx.Done(); return "" }
	w.mu.Unlock()
	go func() { _, _ = w.sites(id) }()
	<-inside
	if err := w.h.disconnect(id); err != nil {
		t.Fatal(err)
	}
	entries, err := os.ReadDir(filepath.Join(w.state, microsoftStoreDir))
	if err != nil || len(entries) != 0 || len(w.h.views()) != 0 {
		t.Fatalf("left behind: %v %v", entries, err)
	}
	before := w.dials.Load()
	if _, err := w.sites(id); !errors.Is(err, errMicrosoftUnknown) || w.dials.Load() != before {
		t.Fatalf("after disconnect: %v", err)
	}
}

func TestMicrosoftOperatorAndIdentityChanges(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	set := func(client string) {
		w.mu.Lock()
		defer w.mu.Unlock()
		w.apps[msTenant] = client
	}
	for name, client := range map[string]string{"tenant removed": "", "application replaced": msClient2} {
		set(client)
		before := w.dials.Load()
		if _, err := w.sites(id); err == nil || w.dials.Load() != before {
			t.Fatalf("%s: still dispatched (%v)", name, err)
		}
	}
	// The same account through another application starts from nothing.
	set(msClient2)
	if err := w.signIn(); err != nil {
		t.Fatal(err)
	}
	if v := w.view(); v.ID != id || len(v.Allowed) != 0 || v.Client != msClient2 {
		t.Fatalf("a choice crossed applications: %+v", v)
	}
	// An equal address in another organisation is another connection.
	w.mu.Lock()
	w.apps[msTenant2], w.object = msClient2, "33333333-2222-4333-8444-777777777777"
	w.mu.Unlock()
	flow, _, _, err := w.h.begin(msSession, msTenant2, msClient2, msReturn)
	if err != nil || w.h.complete(t.Context(), msSession, flow, "code") != nil {
		t.Fatal("second organisation", err)
	}
	views := w.h.views()
	if len(views) != 2 || views[0].Address != views[1].Address || views[0].ID == views[1].ID {
		t.Fatalf("connections: %+v", views)
	}
}

func TestMicrosoftSignInFlowIsBoundAndSingleUse(t *testing.T) {
	w := newMSWorld(t)
	other := strings.Repeat("b", 64)
	flow, challenge, nonce, err := w.h.begin(msSession, msTenant, msClient, msReturn)
	if err != nil || !microsoftSecret.MatchString(challenge) || !microsoftSecret.MatchString(nonce) {
		t.Fatal(err)
	}
	if w.h.complete(t.Context(), other, flow, "code") == nil {
		t.Fatal("another session completed the sign-in")
	}
	if err := w.h.complete(t.Context(), msSession, flow, "code"); err != nil {
		t.Fatal(err)
	}
	if w.h.complete(t.Context(), msSession, flow, "code") == nil {
		t.Fatal("a flow was used twice")
	}
	if len(w.seen) != 1 || w.seen[0].Redirect != msReturn || w.seen[0].Verifier == "" {
		t.Fatalf("exchanges: %+v", w.seen)
	}
	first, _, _, _ := w.h.begin(msSession, msTenant, msClient, msReturn)
	if _, _, _, err := w.h.begin(msSession, msTenant, msClient, msReturn); err != nil {
		t.Fatal(err)
	}
	if w.h.complete(t.Context(), msSession, first, "code") == nil {
		t.Fatal("a replaced flow was completed")
	}
	// /me answering for someone else installs nothing.
	w2 := newMSWorld(t)
	w2.h.graph, _ = syntheticMicrosoftGraph(t, func(rw http.ResponseWriter, _ *http.Request) {
		fmt.Fprintf(rw, `{"id":%q,"userPrincipalName":"other@example.test"}`, msClient)
	})
	if err := w2.signIn(); err == nil || len(w2.h.views()) != 0 {
		t.Fatalf("installed an account /me did not confirm: %v", err)
	}
}

func TestMicrosoftRoutesAreClosed(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect()
	control, use := Handler(Config{}, nil, w.h), w.h.useHandler()
	for name, tc := range map[string]struct {
		h          http.Handler
		path, body string
	}{
		"use of control":            {use, "/v1/microsoft/allow", `{"connection":"` + id + `"}`},
		"control of use":            {control, microsoftUsePath, `{"operation":"list_connections"}`},
		"unknown operation":         {use, microsoftUsePath, `{"operation":"graph","connection":"` + id + `"}`},
		"a raw path":                {use, microsoftUsePath, `{"operation":"list_library","connection":"` + id + `","reference":"/me/messages"}`},
		"an extra field":            {use, microsoftUsePath, `{"operation":"list_connections","url":"https://graph.microsoft.com"}`},
		"a credential read":         {control, "/v1/microsoft/token", `{"connection":"` + id + `"}`},
		"fields of another request": {control, "/v1/microsoft/status", `{"code":"x"}`},
	} {
		rec := httptest.NewRecorder()
		tc.h.ServeHTTP(rec, httptest.NewRequest("POST", tc.path, strings.NewReader(tc.body)))
		if rec.Code != 400 && rec.Code != 404 {
			t.Errorf("%s: %d %s", name, rec.Code, rec.Body)
		}
	}
	rec := httptest.NewRecorder()
	control.ServeHTTP(rec, httptest.NewRequest("POST", "/v1/microsoft/status", strings.NewReader(`{}`)))
	if rec.Code != 200 || strings.Contains(rec.Body.String(), "synthetic-") || strings.Contains(rec.Body.String(), msObject) {
		t.Fatalf("status: %d %s", rec.Code, rec.Body)
	}
	if _, err := decodeMicrosoftReply(rec.Body, "status"); err != nil {
		t.Fatal("the gateway refuses the companion's own answer")
	}
}
