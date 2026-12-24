package integrations

import (
	"bytes"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestMicrosoftCeilingChecksTheActualScopes(t *testing.T) {
	for _, tc := range []struct {
		limit  siterules.MicrosoftLevel
		scopes string
		allow  bool
	}{
		{siterules.MicrosoftRead, "User.Read Mail.Read.Shared Files.Read.All", true},
		{siterules.MicrosoftRead, "User.Read Mail.ReadWrite", false},
		{siterules.MicrosoftRead, "User.Read Mail.ReadWrite.Shared", false},
		{siterules.MicrosoftDrafts, "User.Read Mail.Read Mail.ReadWrite", true},
		{siterules.MicrosoftDrafts, "User.Read Files.ReadWrite.All", false},
		{siterules.MicrosoftNoSend, "User.Read Files.Read.All Files.ReadWrite.All", true},
		{siterules.MicrosoftNoSend, "User.Read ChatMessage.Send", false},
		{siterules.MicrosoftOff, "User.Read", false},
	} {
		if got := microsoftPermitsGrant(tc.limit, microsoftGranted(strings.Fields(tc.scopes))); got != tc.allow {
			t.Errorf("%s: %s allowed=%t", tc.limit, tc.scopes, got)
		}
	}
}

func TestMicrosoftSiteRuleIntersectsApplicationsByTenant(t *testing.T) {
	env := sharedEnv(t)
	env.Config.MicrosoftRead = &MicrosoftApp{ClientID: "00000000-0000-0000-0000-000000000002", TenantID: testTenant}
	env.Config.MicrosoftShared = &MicrosoftApp{ClientID: "00000000-0000-0000-0000-000000000004", TenantID: testTenant}
	env.Config.MicrosoftSharedRead = &MicrosoftApp{ClientID: sharedClient, TenantID: testTenant}
	limit := siterules.MicrosoftRead
	env.MicrosoftCeiling = func() siterules.MicrosoftLevel { return limit }
	var asked []string
	m := anyTenant(t, &asked)
	microsoftGrantToken(t, m, microsoftReadGrant, true)
	if got := m.Levels(env); !slices.Equal(got, []LevelOption{{LevelFull, false, LevelApplicationMissing}, {LevelNoSend, false, LevelApplicationMissing}, {LevelDrafts, false, LevelApplicationMissing}, {LevelRead, true, ""}}) {
		t.Fatal(got)
	}
	for _, tenant := range []string{testTenant, clientOne} {
		if _, err := signInAt(t, m, env, tenant, ""); err != nil {
			t.Fatal(tenant, err)
		}
	}
	if !slices.Equal(asked, []string{testTenant + " " + env.Config.MicrosoftRead.ClientID, clientOne + " " + env.Config.MicrosoftSharedRead.ClientID}) {
		t.Fatal(asked)
	}
	if _, err := m.StartOrganisationLogin(t.Context(), env, "", "00000000-0000-4000-8000-0000000000dd", LevelRead); err == nil {
		t.Fatal("offered the shared app to an unlisted tenant")
	}
	if _, err := m.StartOrganisationLogin(t.Context(), env, "", testTenant, LevelFull); !errors.Is(err, microsoftRuleFailure) {
		t.Fatalf("offered full: %v", err)
	}
	env.Config.Microsoft, env.Config.MicrosoftShared = nil, nil
	if !m.Available(env) {
		t.Fatal("read-only registration requires Full")
	}
	env.Config.MicrosoftRead, env.Config.MicrosoftSharedRead = nil, nil
	if m.Available(env) || len(m.Organisations(env)) != 0 || len(asked) != 2 {
		t.Fatal("no eligible app", m.Organisations(env), asked)
	}
}

func TestMicrosoftSiteRuleAtTokenExchangeAndCommit(t *testing.T) {
	for _, when := range []string{"pending device code", "actual grant above ceiling", "pending commit"} {
		t.Run(when, func(t *testing.T) {
			env := microsoftLevelEnv(t)
			limit := siterules.MicrosoftRead
			env.MicrosoftCeiling = func() siterules.MicrosoftLevel { return limit }
			m := syntheticMicrosoft(t, "person@example.test", "")
			if when != "actual grant above ceiling" {
				microsoftGrantToken(t, m, microsoftReadGrant, true)
			}
			base := m.client.Transport
			tokens, graph := 0, 0
			m.client.Transport = dropboxTransport(func(r *http.Request) (*http.Response, error) {
				if strings.HasSuffix(r.URL.Path, "/token") {
					tokens++
				}
				if r.URL.Host == "graph.microsoft.com" {
					graph++
				}
				return base.RoundTrip(r)
			})
			login, err := m.StartLevelLogin(t.Context(), env, "", LevelRead)
			if err != nil {
				t.Fatal(err)
			}
			l := login.(*microsoftLogin)
			l.interval = 1
			defer l.Cancel()
			if when == "pending device code" {
				limit = siterules.MicrosoftOff
			}
			key, err := l.WaitWithPrompt(t.Context(), func(Prompt) error { return nil })
			if when == "pending commit" {
				if err != nil {
					t.Fatal(err)
				}
				limit = siterules.MicrosoftOff
				err = l.Commit(t.Context(), key)
			} else if graph != 0 || when == "pending device code" && tokens != 0 {
				t.Fatal("refused login dispatched further requests", tokens, graph)
			}
			if !errors.Is(err, microsoftRuleFailure) {
				t.Fatalf("wanted rule refusal, got %v", err)
			}
			if keys, err := m.Accounts(env); err != nil || len(keys) != 0 {
				t.Fatal(keys, err)
			}
		})
	}
}

func TestMicrosoftSiteRulePausesAndRestoresWithoutFinalUpload(t *testing.T) {
	env := microsoftLevelEnv(t)
	limit := siterules.MicrosoftFull
	env.MicrosoftCeiling = func() siterules.MicrosoftLevel { return limit }
	m := syntheticMicrosoft(t, "person@example.test", "")
	key, err := signInAt(t, m, env, testTenant, LevelFull)
	if err != nil {
		t.Fatal(err)
	}
	earlierRoots(t, m, env, key, LevelFull, earlierFullGrant)
	if err = m.testChoose(t.Context(), env, key, []string{"onedrive"}); err != nil {
		t.Fatal(err)
	}
	c := New(env, []Entry{m}, nil)
	read := func(rel string) []byte {
		t.Helper()
		b, err := os.ReadFile(filepath.Join(env.Home, rel))
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	dirs := m.Directories(env, key)
	if len(dirs) == 0 {
		t.Fatal("fixture did not set up a sync root")
	}
	local := filepath.Join(dirs[0].Path, "local-only.txt")
	if err := os.WriteFile(filepath.Join(env.Home, local), []byte("not uploaded"), 0600); err != nil {
		t.Fatal(err)
	}
	files := []string{microsoftMCPDir + "/" + key + "/.token-cache.json", microsoftDir + "/" + key + ".conf", ".pi/agent/mcp.json", local}
	before := make([][]byte, len(files))
	for i, f := range files {
		before[i] = read(f)
	}
	if _, err := microsoftBinding(env, key); err != nil {
		t.Fatal(err)
	}
	for _, cap := range []siterules.MicrosoftLevel{siterules.MicrosoftRead, siterules.MicrosoftOff} {
		limit = cap
		if _, err := microsoftBinding(env, key); !errors.Is(err, errMicrosoftRule) {
			t.Fatal("a running relay would still resolve", err)
		}
		if _, ok := m.SyncCommand(env, key); ok {
			t.Fatal("sync still available")
		}
		account := c.check(t.Context(), m, key)
		if account.Services[0].State != StatePaused || account.Services[0].Failure != string(microsoftRuleFailure) || account.Services[0].Directory == "" {
			t.Fatal(account.Services[0])
		}
		if len(c.skillAccounts([]listed{{entry: m, address: key}})) != 0 {
			t.Fatal("paused account still advertised")
		}
		for i, f := range files {
			if !bytes.Equal(before[i], read(f)) {
				t.Fatal("pause changed", f)
			}
		}
	}
	limit = siterules.MicrosoftFull
	if _, err := microsoftBinding(env, key); err != nil {
		t.Fatal("old grant didn't resume", err)
	}
	if _, ok := m.SyncCommand(env, key); !ok {
		t.Fatal("old sync didn't resume")
	}
	limit = siterules.MicrosoftRead
	// Removing the Full registration must not make its still-valid native
	// rclone grant usable under the remaining Read registration.
	env.Config.Microsoft = nil
	if _, ok := m.SyncCommand(env, key); ok {
		t.Fatal("sync resumed when the application changed")
	}
	microsoftGrantToken(t, m, microsoftReadGrant, true)
	login, err := m.StartLevelLogin(t.Context(), env, key, LevelRead)
	if err != nil {
		t.Fatal(err)
	}
	l := login.(*microsoftLogin)
	l.interval = 1
	defer l.Cancel()
	name, err := l.WaitWithPrompt(t.Context(), func(Prompt) error { return nil })
	if err != nil {
		t.Fatal(err)
	}
	if err := l.Commit(t.Context(), name); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(env.Home, "passes")); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("a final old-grant pass was attempted", err)
	}
	// The new read-only mirror must request a backup for unsent differences.
	// The synthetic rclone records arguments; it does not simulate cloud data.
	rclone := env.Config.Tools["rclone"]
	wrapper := filepath.Join(env.Home, "rclone-args")
	if err := os.WriteFile(wrapper, []byte(fmt.Sprintf("#!/bin/sh\nprintf '%%s\\n' \"$@\" > \"$HOME/mirror-args\"\nexec %q \"$@\"\n", rclone)), 0700); err != nil {
		t.Fatal(err)
	}
	env.Config.Tools["rclone"] = wrapper
	if len(l.restart) == 0 {
		t.Fatal("an eligible mirror was not scheduled")
	}
	if err := m.restartPasses(t.Context(), env, name, l.restart); err != nil {
		t.Fatal(err)
	}
	backup := filepath.Join(env.Home, firstSyncBackupRoot, "cloud/onedrive", microsoftAddressOf(name))
	if !strings.Contains(string(read("mirror-args")), "\nsync\n") || !strings.Contains(string(read("mirror-args")), "\n--backup-dir\n"+backup+"/") {
		t.Fatal("the first mirror didn't back up differing local files")
	}
	if b, err := microsoftBinding(env, key); err != nil || !strings.Contains(b.Key, env.Config.MicrosoftRead.ClientID) {
		t.Fatal("explicit reauthorization didn't bind the new registration", err)
	}
	limit = siterules.MicrosoftOff
	if err := m.Remove(t.Context(), env, key); err != nil {
		t.Fatal("cannot remove a paused connection", err)
	}
}

func TestMicrosoftCeilingDoesNotTrustAnOldRootsUnrecordedGrant(t *testing.T) {
	env := microsoftEnv(t)
	limit := siterules.MicrosoftFull
	env.MicrosoftCeiling = func() siterules.MicrosoftLevel { return limit }
	m := syntheticMicrosoft(t, "person@example.test", "")
	microsoftGrantToken(t, m, microsoftReadGrant, true)
	key, err := signInAt(t, m, env, testTenant, LevelFull)
	if err != nil {
		t.Fatal(err)
	}
	earlierRoots(t, m, env, key, LevelFull, earlierFullGrant)
	file := filepath.Join(env.Home, microsoftDir, key+".conf")
	data, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(string(data), "\n")
	lines = slices.DeleteFunc(lines, func(s string) bool { return strings.HasPrefix(s, grantKey+" = ") })
	if err := os.WriteFile(file, []byte(strings.Join(lines, "\n")), 0600); err != nil {
		t.Fatal(err)
	}
	// The same app now occupies the Read slot; the old native config still
	// describes a writable root with no scope record, not a read-only mirror.
	env.Config.MicrosoftRead, env.Config.Microsoft = env.Config.Microsoft, nil
	limit = siterules.MicrosoftRead
	roots, err := microsoftRemotes(env, key)
	if err != nil || len(roots) == 0 || !roots[0].Writable {
		t.Fatal("fixture did not describe an old writable root", roots, err)
	}
	if !microsoftRulePauses(env, key) {
		t.Fatal("accepted old writable root as read-only")
	}
}
