//go:build linux

package integrations

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

// heldFixture is a named, syncing legacy connection (testName) in a
// catalog whose companion probe the test answers.
func heldFixture(t *testing.T) (Env, *Catalog, *[]string, *error) {
	t.Helper()
	env := microsoftEnv(t)
	installedBeforeNames(t, env)
	m := &microsoft{}
	var probed []string
	var probeErr error
	c := New(env, []Entry{m}, nil, WithQuota(func() Room { return Room{Free: 1 << 30, OK: true} }), WithHeldProbe(func(_ context.Context, name, area string) error {
		probed = append(probed, name+" "+area)
		return probeErr
	}))
	c.write.Lock()
	m.migrateNames(context.Background(), env, c.log)
	c.write.Unlock()
	if a, _ := m.Accounts(env); !slices.Equal(a, []string{testName}) {
		t.Fatal("fixture", a)
	}
	return env, c, &probed, &probeErr
}

func holdBody(action string) map[string]any {
	return map[string]any{"action": action, "provider": "microsoft", "address": "person@example.test", "tenant_id": testTenant}
}

// A connection the companion does not answer for is never cut over:
// entries, caches and sync stay exactly as they were.
func TestHoldRefusedByTheCompanionChangesNothing(t *testing.T) {
	env, c, probed, probeErr := heldFixture(t)
	*probeErr = errors.New("not held")
	before := snapshotHome(t, env)
	code, v, _ := call(t, c.Handler(allow), "POST", AccountsPath, ownerA, holdBody("hold"))
	if code != 409 || v["error"] == nil {
		t.Fatal(code, v)
	}
	if !slices.Equal(*probed, []string{testName + " files"}) {
		t.Fatal("probe", *probed)
	}
	after := snapshotHome(t, env)
	for rel, data := range before {
		if after[rel] != data && !strings.HasSuffix(rel, ".lck") {
			t.Errorf("%s changed", rel)
		}
	}
}

// A cut-over connection's entries keep their names and reach only the
// companion; the legacy grant, its copies and its sync are gone, the synced
// files stay, and nothing in the home names a cache any more.
func TestHoldCutsTheConnectionOverAndRetiresTheLegacyCopies(t *testing.T) {
	env, c, _, _ := heldFixture(t)
	h := c.Handler(allow)
	_, beforeServers := readPiMCP(t, env)
	code, v, raw := call(t, h, "POST", AccountsPath, ownerA, holdBody("hold"))
	if code != 200 || v["held"] != true {
		t.Fatal(code, raw)
	}
	removed, _ := v["removed"].(map[string]any)
	if removed["address"] != "person@example.test" || removed["tenant_id"] != testTenant {
		t.Fatal(raw)
	}
	if kept, _ := v["kept_directories"].([]any); len(kept) != 1 || kept[0] != "~/cloud/onedrive/person@example.test" {
		t.Fatal("synced folder", raw)
	}
	_, servers := readPiMCP(t, env)
	for name := range beforeServers {
		account, area, ok := microsoftHeldOf(servers[name])
		if !ok || account != testName || !strings.HasSuffix(name, "-"+area) {
			t.Fatalf("%s is not held: %s", name, servers[name])
		}
		if strings.Contains(string(servers[name]), "TOKEN_CACHE") || strings.Contains(string(servers[name]), "CLIENT_ID") {
			t.Fatalf("%s carries native configuration: %s", name, servers[name])
		}
	}
	if len(servers) != len(beforeServers) {
		t.Fatal("entries added or lost", servers)
	}
	for _, rel := range []string{microsoftMCPDir + "/" + testName, microsoftMCPDir + "/.pending/" + testName, microsoftMCPDir + "/.previous/" + testName, microsoftDir + "/" + testName + ".conf"} {
		if _, err := os.Lstat(filepath.Join(env.Home, rel)); !errors.Is(err, os.ErrNotExist) {
			t.Errorf("legacy %s remains: %v", rel, err)
		}
	}
	// The listings go as in a removal; the emptied directory may stay.
	if names, _ := os.ReadDir(filepath.Join(env.Home, microsoftWork(testName, "onedrive"))); len(names) != 0 {
		t.Errorf("sync listings remain: %v", names)
	}
	if st, err := os.Stat(filepath.Join(env.Home, "cloud/onedrive/person@example.test")); err != nil || !st.IsDir() {
		t.Fatal("synced files removed", err)
	}
	if c.sync.supervised(key{Microsoft, testName}) {
		t.Fatal("legacy sync still runs")
	}
	// The daemon's own Microsoft endpoint refuses the connection now.
	if _, err := microsoftBinding(env, testName); err == nil {
		t.Fatal("the daemon still binds the held connection")
	}
	_, list, _ := call(t, h, "GET", ListPath, ownerA, nil)
	if held, _ := list["microsoft_held"].([]any); len(held) != 1 || held[0] != testName {
		t.Fatal("list", list["microsoft_held"])
	}
	if accounts, _ := list["accounts"].([]any); len(accounts) != 0 {
		t.Fatal("legacy connection still listed", accounts)
	}
	// A repeat finds the entries held and changes nothing more.
	if code, _, raw := call(t, h, "POST", AccountsPath, ownerA, holdBody("hold")); code != 200 {
		t.Fatal("repeat", code, raw)
	}
	// Unhold removes the held entries and nothing else; a second finds none.
	if code, v, raw := call(t, h, "POST", AccountsPath, ownerA, holdBody("unhold")); code != 200 || v["held"] != nil {
		t.Fatal("unhold", code, raw)
	}
	if _, servers := readPiMCP(t, env); len(servers) != 0 {
		t.Fatal("held entries remain", servers)
	}
	if code, _, _ := call(t, h, "POST", AccountsPath, ownerA, holdBody("unhold")); code != 409 {
		t.Fatal("unhold of nothing", code)
	}
}

// A legacy entry under the held entries' names is never written back: a
// registration of the same address treats held entries as someone else's.
func TestHeldEntriesAreNeverTheLegacyConnections(t *testing.T) {
	env, c, _, _ := heldFixture(t)
	if code, _, raw := call(t, c.Handler(allow), "POST", AccountsPath, ownerA, holdBody("hold")); code != 200 {
		t.Fatal(code, raw)
	}
	_, servers := readPiMCP(t, env)
	for name, raw := range servers {
		if microsoftOwnsServer(env, raw, testName) {
			t.Fatalf("legacy code owns held %s", name)
		}
	}
	if s := microsoftServerIn(env, servers, testName); s.configured() || s.index == 1 {
		t.Fatalf("a new registration would take the held prefix: %+v", s)
	}
}

func TestHoldRequestsAreExact(t *testing.T) {
	_, c, probed, _ := heldFixture(t)
	h := c.Handler(allow)
	for name, body := range map[string]map[string]any{
		"no organisation":  {"action": "hold", "provider": "microsoft", "address": "person@example.test"},
		"directories":      {"action": "hold", "provider": "microsoft", "address": "person@example.test", "tenant_id": testTenant, "delete_directories": true},
		"another provider": {"action": "hold", "provider": "google", "address": "person@example.test", "tenant_id": testTenant},
		"a password":       {"action": "hold", "provider": "microsoft", "address": "person@example.test", "tenant_id": testTenant, "password": "x"},
		"malformed tenant": {"action": "hold", "provider": "microsoft", "address": "person@example.test", "tenant_id": "x"},
		"unknown address":  {"action": "hold", "provider": "microsoft", "address": "other@example.test", "tenant_id": testTenant},
	} {
		code, _, raw := call(t, h, "POST", AccountsPath, ownerA, body)
		if code != 400 && code != 409 {
			t.Errorf("%s: %d %s", name, code, raw)
		}
	}
	if code, _, _ := call(t, h, "DELETE", AccountsPath, ownerA, holdBody("hold")); code != 400 {
		t.Error("DELETE hold", code)
	}
	if len(*probed) != 0 {
		t.Fatal("a refused request asked the companion", *probed)
	}
}

// A cutover whose legacy removal fails stays held: the reconciliation that
// follows never restarts the legacy sync from the stores still there, and a
// repeated hold finishes the removal.
func TestHalfFinishedHoldNeverSyncsTheLegacyStores(t *testing.T) {
	env, c, _, _ := heldFixture(t)
	h := c.Handler(allow)
	c.write.Lock()
	c.reconcile()
	c.write.Unlock()
	if !c.sync.supervised(key{Microsoft, testName}) {
		t.Fatal("fixture: the legacy connection does not sync")
	}
	// A directory among the cache files makes the removal fail.
	blocker := filepath.Join(env.Home, microsoftMCPDir, testName, "blocker")
	if err := os.Mkdir(blocker, 0700); err != nil {
		t.Fatal(err)
	}
	if code, _, raw := call(t, h, "POST", AccountsPath, ownerA, holdBody("hold")); code != 503 {
		t.Fatal("hold with a failing removal", code, raw)
	}
	_, list, _ := call(t, h, "GET", ListPath, ownerA, nil)
	if held, _ := list["microsoft_held"].([]any); len(held) != 1 {
		t.Fatal("entries not held", list["microsoft_held"])
	}
	if _, err := os.Stat(filepath.Join(env.Home, microsoftDir, testName+".conf")); err != nil {
		t.Fatal("fixture: the removal did not stop before the rclone configuration", err)
	}
	c.write.Lock()
	c.reconcile()
	c.write.Unlock()
	if c.sync.supervised(key{Microsoft, testName}) {
		t.Fatal("legacy sync restarted for a held connection")
	}
	os.Remove(blocker)
	if code, v, raw := call(t, h, "POST", AccountsPath, ownerA, holdBody("hold")); code != 200 || v["held"] != true {
		t.Fatal("repeated hold", code, raw)
	}
	if _, err := os.Stat(filepath.Join(env.Home, microsoftDir, testName+".conf")); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("legacy configuration remains", err)
	}
}

// A held connection's legacy account is gone, so the personal-data skill
// describes it from its held entries: the areas that reach it, that its
// sends wait for the browser, the bounded file fetch, and where its sign-in
// is renewed. Unholding it takes it out of the skill.
func TestHeldConnectionIsInThePersonalDataSkill(t *testing.T) {
	env, c, _, _ := heldFixture(t)
	h := c.Handler(allow)
	if code, _, raw := call(t, h, "POST", AccountsPath, ownerA, holdBody("hold")); code != 200 {
		t.Fatal(code, raw)
	}
	skill, err := os.ReadFile(filepath.Join(env.Home, SkillDir, "SKILL.md"))
	if err != nil {
		t.Fatal(err)
	}
	text := string(skill)
	_, servers := readPiMCP(t, env)
	for name := range servers {
		if !strings.Contains(text, "`"+name+"`") {
			t.Errorf("skill does not name %s", name)
		}
	}
	for _, want := range []string{
		"### person@example.test — Microsoft",
		"protected storage",
		"waits until the person answers in the browser conversation",
		"`download-bytes-to-file`",
		"~/cloud/microsoft-fetched/person@example.test/",
		"at most 32 MiB",
		"under protected storage",
	} {
		if !strings.Contains(text, want) {
			t.Errorf("skill lacks %q:\n%s", want, text)
		}
	}
	if strings.Contains(text, "~/.local/share/rclone/microsoft-backups") || strings.Contains(text, "Synced directories:") {
		t.Errorf("skill describes the retired legacy stores:\n%s", text)
	}
	if code, _, raw := call(t, h, "POST", AccountsPath, ownerA, holdBody("unhold")); code != 200 {
		t.Fatal(code, raw)
	}
	if b, err := os.ReadFile(filepath.Join(env.Home, SkillDir, "SKILL.md")); err == nil && strings.Contains(string(b), "person@example.test") {
		t.Fatal("unheld connection still in the skill")
	}
}
