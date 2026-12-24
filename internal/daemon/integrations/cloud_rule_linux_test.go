//go:build linux

package integrations

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func cloudFixtureRules(env *Env) *atomic.Value {
	var rules atomic.Value
	rules.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: siterules.CloudFull})
	env.CloudCeilings = func() siterules.CloudCeilings { return rules.Load().(siterules.CloudCeilings) }
	return &rules
}

func TestDropboxCeilingIntersectsReachScopesAndRegistrations(t *testing.T) {
	env := dropboxEnv(t)
	env.Config.DropboxAppFolder = &DropboxApp{ClientID: "folder-key", ClientSecret: "folder-secret"}
	rules := cloudFixtureRules(&env)
	full, folder := *env.Config.Dropbox, *env.Config.DropboxAppFolder
	native := func(app DropboxApp, directory, scope string) dropboxNative {
		return dropboxNative{slot: testDropboxID, clientID: app.ClientID, clientSecret: app.ClientSecret, directory: directory, hasGrant: scope != "", granted: strings.Fields(scope)}
	}
	whole := dropboxFullDir(testDropboxID)
	own := dropboxAppFolderDirOf(testDropboxID, folder.ClientID)
	for _, tc := range []struct {
		name            string
		grant           dropboxNative
		read, appFolder bool
	}{
		{"whole writable", native(full, whole, dropboxScopes), false, false},
		{"whole read", native(full, whole, dropboxReadScopes), true, false},
		{"folder writable", native(folder, own, dropboxScopes), false, true},
		{"folder read", native(folder, own, dropboxReadScopes), false, true},
		{"unknown permission", native(full, whole, dropboxReadScopes+" provider.unknown"), false, false},
		{"unrecorded grant", native(folder, own, ""), false, false},
		{"wrong issuing app", native(full, own, dropboxScopes), false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			for limit, allowed := range map[siterules.CloudLevel]bool{siterules.CloudFull: true, siterules.CloudRead: tc.read, siterules.CloudAppFolder: tc.appFolder, siterules.CloudOff: false} {
				if got := dropboxRuleAllows(limit, tc.grant, env.dropboxRuleApps(limit)[Level(limit)]); got != allowed {
					t.Errorf("%s: %t", limit, got)
				}
			}
		})
	}
	d := &dropbox{}
	env.Config.Dropbox = nil // a folder-only installation must never offer whole-account read
	rules.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: siterules.CloudAppFolder})
	if !levelAvailable(d.Levels(env), LevelAppFolder) || levelAvailable(d.Levels(env), LevelRead) {
		t.Fatal(d.Levels(env))
	}
	rules.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: siterules.CloudRead})
	if !cloudOffersPaused(siterules.CloudRead, d.Levels(env)) {
		t.Fatal(d.Levels(env))
	}
	env.Config.Dropbox = env.Config.DropboxAppFolder
	rules.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: siterules.CloudAppFolder})
	if levelAvailable(d.Levels(env), LevelAppFolder) {
		t.Fatal("same registration is not proof of folder-only reach")
	}
}

func TestGoogleCeilingPausesWholeAccountWithoutFinalUpload(t *testing.T) {
	ctx := context.Background()
	env := googleEnv(t)
	rule := cloudFixtureRules(&env)
	email := "reader@example.test"
	g := syntheticGoogle(t, &email, googleScopes)
	scope := googleScopes
	revokes := &googleRevokes{}
	levelGoogle(t, g, &scope, revokes)
	if _, err := googleSignIn(t, g, env, "", LevelFull); err != nil {
		t.Fatal(err)
	}
	if err := g.ChooseFolders(ctx, env, email, []string{"all"}); err != nil {
		t.Fatal(err)
	}
	k := key{Google, email}
	kept := filepath.Join(env.Home, "cloud/google-drive", email, "local-note.txt")
	if err := os.WriteFile(kept, []byte("not uploaded"), 0600); err != nil {
		t.Fatal(err)
	}
	c := New(env, []Entry{g}, nil)
	c.Start(ctx)
	defer c.Stop()
	waitFor(t, "initial steady pass", func() bool { return exists(filepath.Join(env.Home, "passes")) })
	before := googleConfig(t, env, email)
	rule.Store(siterules.CloudCeilings{Google: siterules.CloudRead, Dropbox: siterules.CloudFull})
	h := c.AgentHandler(allow, "/agent/integrations", "/agent/accounts", "/agent/login", "/agent/gitea", "/agent/gitlab")
	code, result, _ := call(t, h, "GET", "/agent/integrations", "", nil)
	if code != 200 {
		t.Fatal(code, result)
	}
	services := result["accounts"].([]any)[0].(map[string]any)["services"].([]any)
	for _, s := range services {
		row := s.(map[string]any)
		if row["state"] != string(StatePaused) || row["failure"] != string(cloudRuleFailure) {
			t.Fatal(row)
		}
	}
	if c.sync.supervised(k) || googleConfig(t, env, email) != before || !googleHasToken(env, email) || !exists(kept) || len(revokes.list()) != 0 {
		t.Fatal("pause did not retain the old connection untouched")
	}
	if _, err := g.StartLevelLogin(ctx, env, email, ""); !errors.Is(err, cloudRuleFailure) {
		t.Fatal("implicit reauthorization", err)
	}
	if _, err := g.MeasureFolders(ctx, env, email, []string{"all"}); !errors.Is(err, cloudRuleFailure) {
		t.Fatal("folder work not paused", err)
	}
	rule.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: siterules.CloudFull})
	c.followCloudRules()
	if !c.sync.supervised(k) || googleConfig(t, env, email) != before {
		t.Fatal("restore did not resume the same grant")
	}
	rule.Store(siterules.CloudCeilings{Google: siterules.CloudRead, Dropbox: siterules.CloudFull})
	c.followCloudRules()
	bisync := filepath.Join(env.Home, "bisync-args")
	args, _ := os.ReadFile(bisync)
	if err := g.endLevel(ctx, env, email, LevelRead); err != nil {
		t.Fatal(err)
	}
	if got, _ := os.ReadFile(bisync); string(got) != string(args) {
		t.Fatal("an explicit sign-in ran a last write pass under Read")
	}
	scope = googleReadScopes
	if _, err := googleSignIn(t, g, env, email, LevelRead); err != nil {
		t.Fatal(err)
	}
	if err := g.ChooseFolders(ctx, env, email, []string{"all"}); err != nil {
		t.Fatal(err)
	}
	if cloudRulePauses(ctx, env, Google, email) || !googleDriveMirror(env, email) || !exists(kept) {
		t.Fatal("read reauthorization did not keep a read-only mirror")
	}
	if got, _ := os.ReadFile(bisync); string(got) != string(args) {
		t.Fatal("Read ran bisync")
	}
	rule.Store(siterules.CloudCeilings{Google: siterules.CloudOff, Dropbox: siterules.CloudFull})
	if _, err := g.Folders(ctx, env, email); !errors.Is(err, cloudRuleFailure) {
		t.Fatal(err)
	}
}

func TestGoogleCeilingChecksExistingGogOnlyGrantAndApplication(t *testing.T) {
	ctx := t.Context()
	env := googleEnv(t)
	rules := cloudFixtureRules(&env)
	email, scope := "reader@example.test", "openid email "+googleScope+"gmail.readonly"
	g := syntheticGoogle(t, &email, googleScopes)
	levelGoogle(t, g, &scope, &googleRevokes{})
	if _, err := googleSignIn(t, g, env, "", LevelRead); err != nil {
		t.Fatal(err)
	}
	rules.Store(siterules.CloudCeilings{Google: siterules.CloudRead, Dropbox: siterules.CloudFull})
	if cloudRulePauses(ctx, env, Google, email) {
		t.Fatal("read-only grant without Drive is permitted")
	}
	original := env.Config.Google
	env.Config.Google = nil
	if !cloudRulePauses(ctx, env, Google, email) {
		t.Fatal("login with no registered application")
	}
	env.Config.Google = &GoogleApp{ClientID: "replacement.apps.googleusercontent.com", ClientSecret: "replacement-secret"}
	if !cloudRulePauses(ctx, env, Google, email) {
		t.Fatal("gog-only login used a replaced application")
	}
	login, err := g.StartLevelLogin(ctx, env, "", LevelRead)
	if err != nil {
		t.Fatal(err)
	}
	l := login.(*googleLogin)
	if err := l.Redirect(ctx, googleRedirect+"?"+url.Values{"state": {l.state}, "code": {"synthetic-code"}}.Encode()); err != nil {
		t.Fatal(err)
	}
	if _, err := l.Wait(ctx); !errors.Is(err, AlreadyConnected) {
		t.Fatal("a new connect replaced the paused account", err)
	}
	kept := email
	email = "other@example.test"
	if _, err := googleSignIn(t, g, env, "", LevelRead); err != nil {
		t.Fatal(err)
	}
	if !cloudRulePauses(ctx, env, Google, kept) || cloudRulePauses(ctx, env, Google, email) {
		t.Fatal("one account's sign-in changed the other account's application binding")
	}
	env.Config.Google = original
	files, err := filepath.Glob(filepath.Join(env.Home, googleGogHome, "data/imported-*"))
	if err != nil || len(files) != 2 {
		t.Fatal("fixture did not store both grants", err)
	}
	for _, f := range files {
		data, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(string(data), kept) {
			continue
		}
		patched := strings.Replace(string(data), googleScope+"gmail.readonly", "provider.unknown", 1)
		if err := os.WriteFile(f, []byte(patched), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if !cloudRulePauses(ctx, env, Google, kept) {
		t.Fatal("unclassified permission passed as a read grant")
	}
}

func TestCloudPausedInitialMirrorResumesTheApprovedChoice(t *testing.T) {
	for _, restart := range []bool{false, true} {
		t.Run(fmt.Sprintf("restart=%t", restart), func(t *testing.T) {
			ctx := t.Context()
			env := dropboxEnv(t)
			rules := cloudFixtureRules(&env)
			set := func(limit siterules.CloudLevel) {
				rules.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: limit})
			}
			set(siterules.CloudRead)
			email := "reader@example.test"
			var exchanges atomic.Int32
			d := syntheticDropbox(t, &email, &exchanges)
			start := func() *Catalog {
				c := New(env, []Entry{d}, nil, WithQuota(func() Room { return Room{Free: 2048, OK: true} }), WithResumeTiming(25*time.Millisecond, time.Second, time.Minute))
				c.Start(ctx)
				return c
			}
			c := start()
			defer func() { c.Stop() }()
			h := c.Handler(allow)
			call(t, h, "POST", LoginPath, ownerA, map[string]any{"action": "start", "provider": "dropbox", "level": "read"})
			view := waitState(t, h, ownerA, "open_url")
			id := view["attempt_id"].(string)
			call(t, h, "PUT", LoginPath, ownerA, map[string]any{"action": "redirect", "attempt_id": id, "redirect_url": dropboxPaste(t, view)})
			waitState(t, h, ownerA, "choose_folders")
			hold := filepath.Join(env.Home, "hold-mirror")
			if err := os.WriteFile(hold, nil, 0600); err != nil {
				t.Fatal(err)
			}
			call(t, h, "PUT", LoginPath, ownerA, map[string]any{"action": "folders", "attempt_id": id, "folders": []string{"all"}})
			args := filepath.Join(env.Home, "mirror-args")
			waitFor(t, "initial mirror", func() bool { return exists(args) })
			set(siterules.CloudOff)
			// The native mirror stops before success without losing consent.
			if result := waitState(t, h, ownerA, "failed"); result["failure"] != string(cloudRuleFailure) {
				t.Fatal(result)
			}
			waitLoginWorker(t, c)
			work := dropboxWork(testDropboxID)
			if !mirrorInterrupted(env, work) || mirrorReady(env.Home, work) {
				t.Fatal("lost the approved mirror choice")
			}
			if restart {
				c.Stop()
				c = start()
			}
			if err := os.Remove(hold); err != nil {
				t.Fatal(err)
			}
			set(siterules.CloudRead)
			waitFor(t, "resumed mirror", func() bool { return mirrorReady(env.Home, work) })
			data, _ := os.ReadFile(args)
			var paths []string
			for _, line := range strings.Split(string(data), "\n") {
				if _, after, ok := strings.Cut(line, " --backup-dir "); ok {
					path, _, _ := strings.Cut(after, " ")
					paths = append(paths, path)
				}
			}
			if len(paths) != 2 || paths[0] == paths[1] || filepath.Dir(paths[0]) != filepath.Dir(paths[1]) || exchanges.Load() != 1 || exists(filepath.Join(env.Home, "bisync-args")) {
				t.Fatal("resume did not use a fresh subfolder of the original backup, reauthorized, or ran an upload", paths)
			}
		})
	}
}

func TestCloudDecliningFoldersRetiresAnEarlierPausedMirror(t *testing.T) {
	ctx := t.Context()
	env := googleEnv(t)
	rules := cloudFixtureRules(&env)
	email, scope := "reader@example.test", googleReadScopes
	g := syntheticGoogle(t, &email, scope)
	levelGoogle(t, g, &scope, &googleRevokes{})
	if _, err := googleSignIn(t, g, env, "", LevelRead); err != nil {
		t.Fatal(err)
	}
	work := googleWork(email)
	// The previous test exercises producing this state during an actual pass.
	if err := os.MkdirAll(filepath.Join(env.Home, work), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(env.Home, work, mirrorPending), nil, 0600); err != nil {
		t.Fatal(err)
	}
	env.Config.Google = &GoogleApp{ClientID: "replacement.apps.googleusercontent.com", ClientSecret: "replacement-secret"}
	rules.Store(siterules.CloudCeilings{Google: siterules.CloudRead, Dropbox: siterules.CloudFull})
	c := New(env, []Entry{g}, nil, WithResumeTiming(25*time.Millisecond, time.Second, time.Minute))
	c.Start(ctx)
	defer c.Stop()
	h := c.Handler(allow)
	call(t, h, "POST", LoginPath, ownerA, map[string]any{"action": "start", "provider": "google", "address": email, "level": "read"})
	view := waitState(t, h, ownerA, "open_url")
	id := view["attempt_id"].(string)
	auth, err := url.Parse(view["authorization_url"].(string))
	if err != nil {
		t.Fatal(err)
	}
	paste := googleRedirect + "?" + url.Values{"state": {auth.Query().Get("state")}, "code": {"synthetic-code"}}.Encode()
	call(t, h, "PUT", LoginPath, ownerA, map[string]any{"action": "redirect", "attempt_id": id, "redirect_url": paste})
	waitState(t, h, ownerA, "choose_folders")
	if status, body, _ := call(t, h, "PUT", LoginPath, ownerA, map[string]any{"action": "skip_folders", "attempt_id": id}); status != 200 {
		t.Fatal(status, body)
	}
	waitState(t, h, ownerA, "completed")
	waitLoginWorker(t, c)
	if mirrorInterrupted(env, work) || c.tryResume(ctx, g, email) != resumeDone || exists(filepath.Join(env.Home, "mirror-args")) {
		t.Fatal("an explicitly declined folder choice was still resumable")
	}
}

func TestCloudPendingLoginRechecksLimitRegistrationAndActualGrant(t *testing.T) {
	ctx := context.Background()
	t.Run("Google", func(t *testing.T) {
		env := googleEnv(t)
		rules := cloudFixtureRules(&env)
		email, scope := "reader@example.test", googleReadScopes+" provider.unknown"
		g := syntheticGoogle(t, &email, googleScopes)
		levelGoogle(t, g, &scope, &googleRevokes{})
		attempt := func() *googleLogin {
			login, err := g.StartLevelLogin(ctx, env, "", LevelRead)
			if err != nil {
				t.Fatal(err)
			}
			l := login.(*googleLogin)
			if err := l.Redirect(ctx, googleRedirect+"?"+url.Values{"state": {l.state}, "code": {"synthetic-code"}}.Encode()); err != nil {
				t.Fatal(err)
			}
			t.Cleanup(l.Cancel)
			return l
		}
		rules.Store(siterules.CloudCeilings{Google: siterules.CloudRead, Dropbox: siterules.CloudFull})
		if _, err := attempt().Wait(ctx); !errors.Is(err, cloudRuleFailure) {
			t.Fatal("unknown grant", err)
		}
		scope = googleReadScopes
		l := attempt()
		address, err := l.Wait(ctx)
		if err != nil {
			t.Fatal(err)
		}
		rules.Store(siterules.CloudCeilings{Google: siterules.CloudOff, Dropbox: siterules.CloudFull})
		if err := l.Commit(ctx, address); !errors.Is(err, cloudRuleFailure) || googleHasToken(env, address) || exists(filepath.Join(env.Home, googleDir, address+".conf")) {
			t.Fatal("pending commit survived Off", err)
		}
	})
	t.Run("Dropbox", func(t *testing.T) {
		env := dropboxEnv(t)
		rules := cloudFixtureRules(&env)
		email := "reader@example.test"
		var exchanges atomic.Int32
		d := syntheticDropbox(t, &email, &exchanges)
		login, err := d.StartLevelLogin(ctx, env, "", LevelFull)
		if err != nil {
			t.Fatal(err)
		}
		l := login.(*dropboxLogin)
		rules.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: siterules.CloudRead})
		if err := l.Redirect(ctx, dropboxRedirect+"?"+url.Values{"state": {l.state}, "code": {"synthetic-code"}}.Encode()); err != nil {
			t.Fatal(err)
		}
		if _, err := l.Wait(ctx); !errors.Is(err, cloudRuleFailure) || exchanges.Load() != 0 {
			t.Fatal("disallowed pending exchange", err, exchanges.Load())
		}
		scope := dropboxReadScopes + " files.content.write"
		levelDropbox(t, d, &scope)
		login, err = d.StartLevelLogin(ctx, env, "", LevelRead)
		if err != nil {
			t.Fatal(err)
		}
		read := login.(*dropboxLogin)
		if err := read.Redirect(ctx, dropboxRedirect+"?"+url.Values{"state": {read.state}, "code": {"synthetic-code"}}.Encode()); err != nil {
			t.Fatal(err)
		}
		if _, err := read.Wait(ctx); !errors.Is(err, cloudRuleFailure) {
			t.Fatal("partial write grant accepted as read", err)
		}
	})
}

func TestDropboxCeilingStopsRunningPassAndKeepsRootsApart(t *testing.T) {
	ctx := context.Background()
	env := dropboxEnv(t)
	rules := cloudFixtureRules(&env)
	first := &DropboxApp{ClientID: "folder-first", ClientSecret: "folder-secret"}
	second := &DropboxApp{ClientID: "folder-second", ClientSecret: "folder-secret"}
	base := env.Config
	var apps atomic.Pointer[DropboxApp]
	apps.Store(first)
	env.LoadConfig = func() (Config, error) { cfg := base; cfg.DropboxAppFolder = apps.Load(); return cfg, nil }
	email := "folder@example.test"
	var exchanges atomic.Int32
	d := syntheticDropbox(t, &email, &exchanges)
	scope := ""
	levelDropbox(t, d, &scope)
	use := func(address string, level Level) {
		t.Helper()
		if _, err := dropboxSignIn(t, d, env, address, level); err != nil {
			t.Fatal(err)
		}
	}
	set := func(limit siterules.CloudLevel) {
		rules.Store(siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: limit})
	}
	set(siterules.CloudAppFolder)
	use("", LevelAppFolder)
	if err := d.ChooseFolders(ctx, env, testDropboxID, []string{"all"}); err != nil {
		t.Fatal(err)
	}
	old, _ := dropboxReadNative(env, testDropboxID)
	kept := filepath.Join(env.Home, old.directory, "local-note.txt")
	if err := os.WriteFile(kept, []byte("keep me"), 0600); err != nil {
		t.Fatal(err)
	}
	hold := filepath.Join(env.Home, "hold-pass")
	if err := os.WriteFile(hold, nil, 0600); err != nil {
		t.Fatal(err)
	}
	c := New(env, []Entry{d}, nil)
	c.Start(ctx)
	defer c.Stop()
	k := key{Dropbox, testDropboxID}
	waitFor(t, "held pass", func() bool { return c.sync.passes(k)[old.work()].Running })
	// The rule value has not changed. Its registered application has.
	apps.Store(second)
	waitFor(t, "replaced application's pass stopped", func() bool { return !c.sync.passes(k)[old.work()].Running })
	c.followCloudRules()
	if c.sync.supervised(k) || exists(filepath.Join(env.Home, "passes")) || !exists(kept) {
		t.Fatal("old application was not paused safely")
	}
	if err := os.Remove(hold); err != nil {
		t.Fatal(err)
	}
	if _, err := d.StartLogin(ctx, env, testDropboxID); !errors.Is(err, cloudRuleFailure) {
		t.Fatal("implicit app replacement", err)
	}
	args, _ := os.ReadFile(filepath.Join(env.Home, "bisync-args"))
	login, err := d.StartLevelLogin(ctx, env, testDropboxID, LevelAppFolder)
	if err != nil {
		t.Fatal(err)
	}
	l := login.(*dropboxLogin)
	// Consent started with the old app paused and no final upload offered.
	// Do not change that choice even if the administrator restores Full here.
	set(siterules.CloudFull)
	if err := l.Redirect(ctx, dropboxRedirect+"?"+url.Values{"state": {l.state}, "code": {"synthetic-code"}}.Encode()); err != nil {
		t.Fatal(err)
	}
	id, err := l.Wait(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err := l.Commit(ctx, id); err != nil {
		t.Fatal(err)
	}
	new, err := dropboxReadNative(env, testDropboxID)
	if err != nil || new.directory == old.directory || !new.appFolder() {
		t.Fatal("app replacement did not pick a separate root and backup location", err)
	}
	if _, ready := d.SyncCommand(env, testDropboxID); ready {
		t.Fatal("new root inherited old sync state")
	}
	after, _ := os.ReadFile(filepath.Join(env.Home, "bisync-args"))
	if string(after) != string(args) || !exists(kept) {
		t.Fatal("the replaced grant ran a last pass or lost local files")
	}
	set(siterules.CloudRead)
	use(testDropboxID, LevelRead)
	whole, _ := dropboxReadNative(env, testDropboxID)
	if whole.directory != dropboxFullDir(testDropboxID) || whole.directory == new.directory || whole.access() != AccessRead {
		t.Fatal("read is not a separate whole-account mirror")
	}
	set(siterules.CloudAppFolder)
	apps.Store(first)
	use(testDropboxID, LevelAppFolder)
	restored, _ := dropboxReadNative(env, testDropboxID)
	if restored.directory != old.directory || !exists(kept) {
		t.Fatal(fmt.Sprintf("return to the first application changed its root: %s", restored.directory))
	}
}
