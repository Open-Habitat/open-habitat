package sitekeys

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

func openTestSite(t *testing.T) (*Manager, Config) {
	t.Helper()
	cfg := Config{ModelFile: filepath.Join(t.TempDir(), "site-ai-key.json"), ModelOffered: true}
	return reopenTestSite(t, cfg), cfg
}

func reopenTestSite(t *testing.T, cfg Config) *Manager {
	t.Helper()
	keys, err := Open(cfg)
	if err != nil {
		t.Fatal(err)
	}
	return keys
}

func setTestModel(t *testing.T, keys *Manager, provider, key string) {
	t.Helper()
	keys.mu.Lock()
	defer keys.mu.Unlock()
	if _, err := keys.SetModelLocked(provider, key, func() error { return nil }); err != nil {
		t.Fatal(err)
	}
}

const syntheticModel = "sk-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"

func allow() error { return nil }

func TestUnreachedOldModelHolderSurvivesRotationAndDelete(t *testing.T) {
	keys, cfg := openTestSite(t)
	ctx := context.Background()
	const who = "43"
	setTestModel(t, keys, "openai", syntheticModel)
	seed := keys.ModelSeedLocked()
	if err := keys.RecordFirstCopy(who, seed); err != nil {
		t.Fatal(err)
	}

	rotation, err := keys.RotateModel(ctx, "", allow, func(context.Context, string) (Person, bool, error) {
		return Person{}, false, ErrNotSent
	}, func() error {
		setTestModel(t, keys, "openai", syntheticModel+"BBBB")
		return nil
	})
	if err != nil || !slices.Equal(rotation, []Rotation{{Subject: who, Outcome: "not_reached"}}) {
		t.Fatalf("rotation = %v, %v", rotation, err)
	}

	keys = reopenTestSite(t, cfg)
	if copy := keys.CopyView(who); copy == nil || copy.Current || copy.Suffix != "AAAA" {
		t.Fatalf("old copy = %+v", copy)
	}
	if got := keys.ReplacedBy("openai", syntheticModel+"CCCC"); !slices.Equal(got, []string{who}) {
		t.Fatalf("next rotation would reach %v", got)
	}
	route := func(_ context.Context, subject string) (Person, bool, error) {
		return Person{Subject: subject, Post: func(_ context.Context, path string, body []byte, _ int64) ([]byte, error) {
			var req siteKeyDaemonRequest
			if err := json.Unmarshal(body, &req); err != nil {
				t.Fatal(err)
			}
			if path != ModelCopyPath || req.Action != "check" || req.Key != "" || !slices.Contains(req.Earlier, siteKeyFingerprint(req.Salt, syntheticModel)) {
				t.Fatal("check did not include the earlier fingerprint without sending a key")
			}
			return []byte(`{"schema_version":1,"state":"earlier"}`), nil
		}}, true, nil
	}
	if state, err := keys.CheckModelFor(ctx, "", who, allow, route); err != nil || state != "earlier" {
		t.Fatalf("check = %s, %v", state, err)
	}
	keys.mu.Lock()
	keys.DeleteModelLocked()
	keys.mu.Unlock()
	keys = reopenTestSite(t, cfg)
	if keys.ModelView() != nil || !slices.Equal(keys.CopyHolders(), []string{who}) {
		t.Fatal("deleting the site record lost old-copy tracking")
	}
}

func TestFailedOfferCommitDoesNotPublishModelKey(t *testing.T) {
	keys, cfg := openTestSite(t)
	refused := errors.New("offer commit refused")
	keys.mu.Lock()
	view, err := keys.SetModelLocked("openai", syntheticModel, func() error { return refused })
	keys.mu.Unlock()
	if view != nil || !errors.Is(err, refused) || keys.ModelView() != nil {
		t.Fatalf("failed offer commit published a model key: %v, %v", view, err)
	}
	if _, err := os.Stat(cfg.ModelFile); !os.IsNotExist(err) {
		t.Fatalf("unfinished key record was not removed: %v", err)
	}
	if holders := keys.CopyHolders(); len(holders) != 0 {
		t.Fatalf("unfinished key was recorded as given: %v", holders)
	}
}

func TestAnotherRouteRefusalKeepsEarlierSiteCopy(t *testing.T) {
	keys, cfg := openTestSite(t)
	// The same literal in two regional accounts must be bound to the route
	// from which it was given; refusing the second one observes only that route.
	setTestModel(t, keys, "moonshotai", syntheticModel)
	if err := keys.RecordFirstCopy("43", keys.ModelSeedLocked()); err != nil {
		t.Fatal(err)
	}
	setTestModel(t, keys, "moonshotai-cn", syntheticModel)
	route := func(_ context.Context, subject string) (Person, bool, error) {
		return Person{Subject: subject, Post: func(context.Context, string, []byte, int64) ([]byte, error) {
			return []byte(`{"schema_version":1,"outcome":"kept"}`), nil
		}}, true, nil
	}
	if got, err := keys.GiveModelTo(context.Background(), "", "43", allow, route, nil); got != "kept" || err != nil {
		t.Fatalf("give = %s, %v", got, err)
	}
	keys = reopenTestSite(t, cfg)
	if c := keys.CopyView("43"); c == nil || c.Provider != "moonshotai" || c.Current {
		t.Fatalf("earlier copy = %+v", c)
	}
	if got := keys.ReplacedBy("moonshotai", syntheticModel+"new"); !slices.Equal(got, []string{"43"}) {
		t.Fatalf("original route's rotation lost its recipient: %v", got)
	}
}

func testIron(t *testing.T, dir string, status *atomic.Int32) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(int(status.Load()))
	}))
	t.Cleanup(srv.Close)
	if err := os.MkdirAll(filepath.Join(dir, "keys"), 0700); err != nil {
		t.Fatal(err)
	}
	listen, _ := json.Marshal(map[string]string{"tunnel": "127.0.0.1:2", "management": strings.TrimPrefix(srv.URL, "http://")})
	for name, body := range map[string][]byte{"listen.json": listen, "management-token": []byte(strings.Repeat("ab", 32))} {
		if err := os.WriteFile(filepath.Join(dir, name), body, 0600); err != nil {
			t.Fatal(err)
		}
	}
	return srv
}

// signInLock signals the point after sign-in observed a suspended subject
// but before it can recheck admission. The withdrawal holds the real lock.
type signInLock struct {
	sync.Mutex
	waiting chan struct{}
}

func (l *signInLock) Lock() { close(l.waiting); l.Mutex.Lock() }

func TestWithdrawalWinsDuringSignInResume(t *testing.T) {
	keys, _ := openTestSite(t)
	ctx := context.Background()
	var status atomic.Int32
	status.Store(http.StatusOK)
	testIron(t, filepath.Join(filepath.Dir(keys.siteKeyFile), "iron"), &status)
	token, err := keys.iron.Token(ctx, "43")
	if err != nil || !ironproxy.IsToken(token) {
		t.Fatalf("mint: %v", err)
	}
	if err := keys.Suspend(ctx, "43"); err != nil {
		t.Fatal(err)
	}
	admission := &signInLock{waiting: make(chan struct{})}
	admission.Mutex.Lock()
	denied := false
	done := make(chan struct{})
	go func() { defer close(done); keys.ResumeAtSignIn(ctx, "43", admission, func() bool { return denied }) }()
	select {
	case <-admission.waiting:
	case <-done:
		admission.Unlock()
		t.Fatal("sign-in did not serialize its resume with admission")
	}
	denied = true
	suspendErr := keys.Suspend(ctx, "43")
	admission.Unlock()
	<-done
	if suspendErr != nil || !keys.WasSuspended("43") {
		t.Fatalf("withdrawal lost to earlier sign-in: %v", suspendErr)
	}
}

func TestIronRuleRejectionLeavesSuspensionPending(t *testing.T) {
	keys, _ := openTestSite(t)
	ctx := context.Background()
	var status atomic.Int32
	status.Store(http.StatusOK)
	testIron(t, filepath.Join(filepath.Dir(keys.siteKeyFile), "iron"), &status)
	if _, err := keys.iron.Token(ctx, "43"); err != nil {
		t.Fatal(err)
	}
	status.Store(http.StatusServiceUnavailable)
	if err := keys.Suspend(ctx, "43"); err == nil || !keys.WasSuspended("43") {
		t.Fatalf("a rejected live rule change was silently accepted or lost on disk: %v", err)
	}
	if err := keys.Resume(ctx, "43"); err == nil || !keys.WasSuspended("43") {
		t.Fatalf("a rejected resume allowed a restart to restore the route: %v", err)
	}
	status.Store(http.StatusOK)
	if err := keys.Suspend(ctx, "43"); err != nil {
		t.Fatalf("retry suspension: %v", err)
	}
	if err := keys.Resume(ctx, "43"); err != nil || keys.WasSuspended("43") {
		t.Fatalf("resume after reload recovery: %v", err)
	}
}

func TestSearchGiftNeverFallsBackWhenIronStops(t *testing.T) {
	keys, _ := openTestSite(t)
	ctx := context.Background()
	var status atomic.Int32
	status.Store(http.StatusOK)
	iron := testIron(t, filepath.Join(filepath.Dir(keys.siteKeyFile), "iron"), &status)
	if behind, down := keys.IronMode(); !behind || down {
		t.Fatal("iron not ready")
	}
	if _, err := keys.setSearch("42", "brave", "BRAVE-SYNTHETIC-01234", allow); err != nil {
		t.Fatal(err)
	}
	iron.Close()
	who := "43"
	counts, err := keys.giveSearchToJoined(ctx, true, func(context.Context) ([]string, error) { return []string{who}, nil }, func(_ context.Context, subject string) (Person, bool, error) {
		return Person{Subject: subject, Post: func(context.Context, string, []byte, int64) ([]byte, error) {
			t.Error("daemon was called after iron stopped")
			return nil, ErrNotSent
		}}, true, nil
	})
	if err != nil || counts["unknown"] != 1 {
		t.Fatalf("stopped relay gift: %v, %v", counts, err)
	}
}
