//go:build linux

package ironproxy

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/open-habitat/open-habitat/internal/slackgrant"
	"github.com/open-habitat/open-habitat/internal/slackread"
)

func TestSlackStoreGenerationAndRetryCutoff(t *testing.T) {
	ctx := context.Background()
	dir := Dir(t.TempDir())
	var fail atomic.Bool
	management := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if fail.Load() {
			w.WriteHeader(http.StatusServiceUnavailable)
		}
	}))
	defer management.Close()
	must(t, dir.writeFile(dir.listen(), []byte(`{"tunnel":"127.0.0.1:42","management":"`+strings.TrimPrefix(management.URL, "http://")+`"}`)))
	must(t, dir.writeFile(dir.mgmtToken(), []byte(testMgmtToken)))
	store := NewStore(string(dir))
	workspace := slackgrant.Identity{TeamID: "TDEMO", UserID: "UDEMO"}
	const token, replacement = "xoxp-SYNTHETIC-DEMO", "xoxp-SYNTHETIC-REPLACE"
	var a, b string
	must(t, store.SetSlack(ctx, subjAlice, workspace, token, func(s string) error { a = s; return nil }))
	must(t, store.SetSlack(ctx, subjBob, workspace, replacement, func(s string) error { b = s; return nil }))
	if !slackread.ValidSentinel(a) || !slackread.ValidSentinel(b) || a == b {
		t.Fatal("not a distinct workspace capability per subject")
	}
	path := filepath.Join(dir.slackPerson(subjAlice), "TDEMO.json")
	for name, mode := range map[string]os.FileMode{dir.slackPerson(subjAlice): 0770, path: 0660} {
		st, err := os.Stat(name)
		must(t, err)
		if st.Mode().Perm() != mode || st.Mode()&os.ModeSetgid != 0 != st.IsDir() {
			t.Fatal("Slack storage is not private")
		}
	}
	cfg, err := dir.Render()
	must(t, err)
	if strings.Contains(string(cfg), token) || strings.Contains(string(cfg), replacement) || strings.Contains(string(cfg), "auth.revoke") || !strings.Contains(string(cfg), `json_key: "`+a+`"`) {
		t.Fatal("unsafe Slack route rendering")
	}
	for _, route := range slackread.Routes() {
		if !strings.Contains(string(cfg), `methods: ["`+route.Method+`"]`+"\n"+`              paths: ["`+route.Path+`"]`) {
			t.Fatal("missing precise read route")
		}
	}
	refused := workspace
	refused.UserID = "UOTHER"
	if err := store.SetSlack(ctx, subjAlice, refused, replacement, func(string) error { t.Error("replacement reached daemon"); return nil }); !errors.Is(err, ErrSlackDifferentUser) {
		t.Fatal(err)
	}
	var next string
	must(t, store.SetSlack(ctx, subjAlice, workspace, replacement, func(s string) error { next = s; return nil }))
	record, err := os.ReadFile(path)
	must(t, err)
	if next == a || strings.Contains(string(record), a) || strings.Contains(string(record), token) {
		t.Fatal("old generation can see new key")
	}
	fail.Store(true)
	if err := store.RemoveSlack(ctx, subjAlice, "TDEMO", func() error { t.Error("cutoff wasn't confirmed"); return nil }); err == nil {
		t.Fatal("claimed cutoff despite failed reload")
	}
	rows, err := store.SlackWorkspaces(subjAlice)
	must(t, err)
	if len(rows) != 1 || !rows[0].DisconnectPending {
		t.Fatal("failed removal cannot be retried after restart")
	}
	record, err = os.ReadFile(path)
	must(t, err)
	if strings.Contains(string(record), replacement) || strings.Contains(string(record), next) {
		t.Fatal("cutoff retained credential")
	}
	cfg, err = dir.Render()
	must(t, err)
	if strings.Contains(string(cfg), next) || !strings.Contains(string(cfg), b) {
		t.Fatal("a restart would restore the withdrawn route or lose another user's")
	}
	fail.Store(false)
	must(t, store.RemoveSlack(ctx, subjAlice, "TDEMO", func() error { return nil }))
	rows, err = store.SlackWorkspaces(subjAlice)
	must(t, err)
	if len(rows) != 0 {
		t.Fatal("removal left state")
	}
	must(t, store.Revoke(ctx, subjBob))
	rows, err = store.SlackWorkspaces(subjBob)
	must(t, err)
	if len(rows) != 0 {
		t.Fatal("subject removal left a Slack binding")
	}
}
