//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

// trashFixture is one synthetic home with ~/src, a controller without Pi
// children and an empty synthetic /proc unless a test supplies processes.
type trashFixture struct {
	t       *testing.T
	cfg     transport.Config
	c       *ConversationController
	handler http.Handler
	proc    string
}

func newTrashFixture(t *testing.T) *trashFixture {
	t.Helper()
	cfg, _ := cloneFixture(t)
	cfg.Home = t.TempDir()
	// Another visible workspace, so that the one a test deletes is not the
	// person's last (TestWorkspaceDeleteKeepsTheLastVisibleWorkspace).
	if e := os.MkdirAll(filepath.Join(cfg.Home, "src", "toinen"), 0700); e != nil {
		t.Fatal(e)
	}
	f := &trashFixture{t: t, cfg: cfg, proc: t.TempDir()}
	f.c = &ConversationController{cfg: cfg, home: cfg.Home, sessions: map[string]*conversation{}}
	f.handler = WorkspaceHandlerWithArchive(cfg, func(*http.Request) bool { return true }, f.c)
	oldProc, oldHook, oldRename, oldGrace, oldDevice := deletionProcRoot, trashHook, renameNoReplace, trashIntentGrace, trashDevice
	deletionProcRoot = f.proc
	t.Cleanup(func() {
		deletionProcRoot, trashHook, renameNoReplace, trashIntentGrace, trashDevice = oldProc, oldHook, oldRename, oldGrace, oldDevice
	})
	return f
}

func (f *trashFixture) src(name string) string { return filepath.Join(f.cfg.Home, "src", name) }
func (f *trashFixture) trash(part, name string) string {
	return filepath.Join(f.cfg.Home, ".local", "share", "Trash", part, name)
}

func (f *trashFixture) request(input map[string]any) (int, map[string]any) {
	f.t.Helper()
	b, _ := json.Marshal(input)
	r := httptest.NewRequest("POST", "http://unix"+WorkspacePath, bytes.NewReader(b))
	r.RequestURI = WorkspacePath
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	f.handler.ServeHTTP(w, r)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func errorCode(body map[string]any) string {
	if e, ok := body["error"].(map[string]any); ok {
		s, _ := e["code"].(string)
		return s
	}
	return ""
}

// target observes name afresh and returns its ID and observation token.
func (f *trashFixture) target(name string) (string, string) {
	f.t.Helper()
	for _, w := range Discover(f.cfg).Entries {
		if w.Name == name {
			id := w.WorkspaceID
			if id == "" {
				id = opaque("ws_", f.cfg.Provider+":"+f.cfg.Subject+":"+w.Name)
			}
			return id, workspaceToken(f.cfg, w)
		}
	}
	f.t.Fatalf("workspace %s not discovered", name)
	return "", ""
}

func (f *trashFixture) check(name string) map[string]any {
	f.t.Helper()
	id, token := f.target(name)
	code, body := f.request(map[string]any{"action": "delete_check", "workspace_id": id, "observation_token": token})
	if code != 200 {
		f.t.Fatalf("check %s: %d %v", name, code, body)
	}
	return body
}

func (f *trashFixture) remove(name, disposal string) (int, map[string]any) {
	f.t.Helper()
	id, token := f.target(name)
	return f.request(map[string]any{"action": "delete", "workspace_id": id, "observation_token": token, "disposal": disposal})
}

func (f *trashFixture) list() []map[string]any {
	f.t.Helper()
	code, body := f.request(map[string]any{"action": "trash_list"})
	if code != 200 {
		f.t.Fatalf("list: %d %v", code, body)
	}
	var out []map[string]any
	for _, e := range body["entries"].([]any) {
		out = append(out, e.(map[string]any))
	}
	return out
}

func (f *trashFixture) git(dir string, args ...string) string {
	f.t.Helper()
	cmd := exec.Command("/usr/bin/git", append([]string{"-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "init.defaultBranch=main", "-c", "protocol.file.allow=always"}, args...)...)
	cmd.Dir = dir
	cmd.Env = []string{"HOME=" + f.cfg.Home, "PATH=/usr/bin:/bin", "GIT_CONFIG_NOSYSTEM=1"}
	out, err := cmd.CombinedOutput()
	if err != nil {
		f.t.Fatalf("git %v: %v %s", args, err, out)
	}
	return strings.TrimSpace(string(out))
}

// pushedClone makes ~/src/<name> a clone of a bare remote with one pushed commit.
func (f *trashFixture) pushedClone(name string) string {
	f.t.Helper()
	remote := filepath.Join(f.t.TempDir(), "remote.git")
	f.git(f.cfg.Home, "init", "-q", "--bare", remote)
	f.git(f.cfg.Home, "clone", "-q", remote, f.src(name))
	write(f.t, filepath.Join(f.src(name), "README"), "hello\n")
	f.git(f.src(name), "add", "README")
	f.git(f.src(name), "commit", "-q", "-m", "first")
	f.git(f.src(name), "push", "-q", "origin", "main")
	return remote
}

func write(t *testing.T, path, body string) {
	t.Helper()
	if e := os.MkdirAll(filepath.Dir(path), 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(path, []byte(body), 0600); e != nil {
		t.Fatal(e)
	}
}

func inode(t *testing.T, path string) uint64 {
	t.Helper()
	var s unix.Stat_t
	if e := unix.Lstat(path, &s); e != nil {
		t.Fatal(e)
	}
	return s.Ino
}

func exists(path string) bool {
	_, err := os.Lstat(path)
	return err == nil
}

func blockerKinds(body map[string]any) []string {
	var kinds []string
	for _, b := range body["blockers"].([]any) {
		m := b.(map[string]any)
		kind := m["kind"].(string)
		if check, ok := m["check"].(string); ok {
			kind += ":" + check
		}
		kinds = append(kinds, kind)
	}
	return kinds
}

func (f *trashFixture) listingToken() string {
	f.t.Helper()
	code, body := f.request(map[string]any{"action": "trash_list"})
	if code != 200 {
		f.t.Fatalf("listing: %d %v", code, body)
	}
	return body["listing_token"].(string)
}

func TestTrashDeleteRefusesReusedEntryIdentity(t *testing.T) {
	f := newTrashFixture(t)
	write(t, f.src("notes")+"/original", "kept")
	if code, body := f.remove("notes", "trash"); code != 200 {
		t.Fatalf("trash: %d %v", code, body)
	}
	token := f.listingToken()
	// Reuse the same name and metadata, but not the directory the person saw.
	if err := os.Rename(f.trash("files", "notes"), f.src("saved")); err != nil {
		t.Fatal(err)
	}
	write(t, f.trash("files", "notes")+"/replacement", "keep this too")
	if code, body := f.request(map[string]any{"action": "trash_delete", "entry": "notes", "listing_token": token}); code != 409 || errorCode(body) != "trash_changed" {
		t.Fatalf("changed identity: %d %v", code, body)
	}
	if !exists(f.trash("files", "notes")+"/replacement") || !exists(f.src("saved")+"/original") {
		t.Fatal("stale confirmation deleted data")
	}
	if code, body := f.request(map[string]any{"action": "trash_delete", "entry": "notes", "listing_token": f.listingToken()}); code != 200 || body["state"] != "deleted" {
		t.Fatalf("fresh confirmation: %d %v", code, body)
	}
}

func TestWorkspaceTrashMoveRestoreAndPermanentDelete(t *testing.T) {
	f := newTrashFixture(t)
	write(t, f.src("notes")+"/a/b.txt", "kept\n")
	original := inode(t, f.src("notes"))
	check := f.check("notes")
	if check["outcome"] != "trash" || len(check["blockers"].([]any)) != 0 || check["facts"].(map[string]any)["kind"] != "directory" {
		t.Fatalf("plain directory check: %v", check)
	}
	code, body := f.remove("notes", "trash")
	if code != 200 || body["state"] != "trashed" || body["entry"] != "notes" {
		t.Fatalf("delete: %d %v", code, body)
	}
	if exists(f.src("notes")) || inode(t, f.trash("files", "notes")) != original {
		t.Fatal("the observed directory was not moved whole into the Trash")
	}
	info, err := os.ReadFile(f.trash("info", "notes.trashinfo"))
	if err != nil || !strings.HasPrefix(string(info), "[Trash Info]\nPath="+trashURLPath(f.src("notes"))+"\nDeletionDate=") {
		t.Fatalf("info file: %q %v", info, err)
	}
	entries := f.list()
	if len(entries) != 1 || entries[0]["name"] != "notes" || entries[0]["restore"] != "available" || entries[0]["kind"] != "workspace" {
		t.Fatalf("listing: %v", entries)
	}
	// A second workspace of the same name gets the next free entry name.
	write(t, f.src("notes")+"/other", "second\n")
	if code, body = f.remove("notes", "trash"); code != 200 || body["entry"] != "notes.2" {
		t.Fatalf("second delete: %d %v", code, body)
	}
	if code, body = f.request(map[string]any{"action": "trash_delete", "entry": "notes.2", "listing_token": strings.Repeat("0", 64)}); code != 409 || errorCode(body) != "trash_changed" {
		t.Fatalf("mismatched confirmation: %d %v", code, body)
	}
	if code, body = f.request(map[string]any{"action": "trash_delete", "entry": "notes.2", "listing_token": f.listingToken()}); code != 200 || body["state"] != "deleted" {
		t.Fatalf("permanent delete: %d %v", code, body)
	}
	if exists(f.trash("files", "notes.2")) || exists(f.trash("info", "notes.2.trashinfo")) {
		t.Fatal("permanently deleted entry remains")
	}
	if code, body = f.request(map[string]any{"action": "trash_restore", "entry": "notes"}); code != 200 || body["state"] != "restored" || body["name"] != "notes" {
		t.Fatalf("restore: %d %v", code, body)
	}
	if inode(t, f.src("notes")) != original || exists(f.trash("info", "notes.trashinfo")) || len(f.list()) != 0 {
		t.Fatal("restore did not return the same directory")
	}
	if b, _ := os.ReadFile(f.src("notes") + "/a/b.txt"); string(b) != "kept\n" {
		t.Fatal("restored content changed")
	}
}

func (f *trashFixture) hide(name string, hidden bool) {
	f.t.Helper()
	id, _ := f.target(name)
	state, e := loadVisibility(f.cfg.Home)
	if e != nil {
		f.t.Fatal(e)
	}
	state.Workspaces[id] = struct {
		Hidden    bool   `json:"hidden"`
		UpdatedAt string `json:"updated_at"`
	}{hidden, "2026-10-18T00:00:00Z"}
	if e := saveVisibility(f.cfg.Home, state); e != nil {
		f.t.Fatal(e)
	}
}

// The only visible workspace is never deleted, whatever the browser offers;
// a hidden one does not count, and is itself never the last.
func TestWorkspaceDeleteKeepsTheLastVisibleWorkspace(t *testing.T) {
	f := newTrashFixture(t)
	write(t, f.src("notes")+"/a.txt", "kept\n")
	f.hide("toinen", true)
	check := f.check("notes")
	if check["outcome"] != "blocked" || strings.Join(blockerKinds(check), ",") != "last_workspace" {
		t.Fatalf("last visible workspace check: %v", check)
	}
	for _, disposal := range []string{"trash", "permanent"} {
		code, body := f.remove("notes", disposal)
		if code != 200 || body["state"] != "blocked" || strings.Join(blockerKinds(body), ",") != "last_workspace" || !exists(f.src("notes")) {
			t.Fatalf("%s of the last visible workspace: %d %v", disposal, code, body)
		}
	}
	// The hidden one may go: the visible count does not change.
	if check = f.check("toinen"); check["outcome"] != "trash" {
		t.Fatalf("hidden workspace check: %v", check)
	}
	// A second visible workspace makes either deletable, until one is gone.
	f.hide("toinen", false)
	if check = f.check("notes"); check["outcome"] != "trash" {
		t.Fatalf("one of two visible: %v", check)
	}
	if code, body := f.remove("toinen", "trash"); code != 200 || body["state"] != "trashed" {
		t.Fatalf("delete one of two: %d %v", code, body)
	}
	if check = f.check("notes"); strings.Join(blockerKinds(check), ",") != "last_workspace" {
		t.Fatalf("after the other went to the Trash: %v", check)
	}
	// A visibility file that cannot be read leaves the count unknown.
	if e := os.WriteFile(filepath.Join(f.cfg.Home, ".local", "state", "open-habitat", "user-state.json"), []byte("{"), 0600); e != nil {
		t.Fatal(e)
	}
	if check = f.check("notes"); strings.Join(blockerKinds(check), ",") != "unknown:workspaces" {
		t.Fatalf("unreadable visibility: %v", check)
	}
}

func TestWorkspaceDeleteCleanPushedCloneOutright(t *testing.T) {
	f := newTrashFixture(t)
	remote := f.pushedClone("clone")
	// Ignored files are not on the remote; they do not prevent outright
	// deletion but are reported.
	write(t, f.src("clone")+"/.gitignore", ".env\n")
	f.git(f.src("clone"), "add", ".gitignore")
	f.git(f.src("clone"), "commit", "-q", "-m", "ignore")
	f.git(f.src("clone"), "push", "-q", "origin", "main")
	write(t, f.src("clone")+"/.env", "SECRET=1\n")
	check := f.check("clone")
	git := check["facts"].(map[string]any)["git"].(map[string]any)
	if check["outcome"] != "permanent" || git["ignored"] != float64(1) || git["ignored_paths"].([]any)[0] != ".env" {
		t.Fatalf("clean pushed check: %v", check)
	}
	code, body := f.remove("clone", "permanent")
	if code != 200 || body["state"] != "deleted" {
		t.Fatalf("outright delete: %d %v", code, body)
	}
	if exists(f.src("clone")) || exists(f.trash("files", "clone")) || exists(f.trash("info", "clone.trashinfo")) || !exists(remote) {
		t.Fatal("outright deletion left the clone or touched the remote")
	}

	// Each fact Jari named keeps a repository from outright deletion: the
	// check says Trash and a permanent request is refused with nothing moved.
	cases := map[string]func(dir string){
		"untracked": func(dir string) { write(t, dir+"/new.txt", "x\n") },
		"changed":   func(dir string) { write(t, dir+"/README", "changed\n") },
		"unpushed": func(dir string) {
			write(t, dir+"/more", "x\n")
			f.git(dir, "add", "more")
			f.git(dir, "commit", "-q", "-m", "local")
		},
		"stash": func(dir string) {
			write(t, dir+"/README", "stashed\n")
			f.git(dir, "stash", "-q")
		},
		"unpushed-branch": func(dir string) {
			f.git(dir, "switch", "-q", "-c", "side")
			write(t, dir+"/side", "x\n")
			f.git(dir, "add", "side")
			f.git(dir, "commit", "-q", "-m", "side")
			f.git(dir, "switch", "-q", "main")
		},
	}
	for name, dirty := range cases {
		f.pushedClone(name)
		dirty(f.src(name))
		if check := f.check(name); check["outcome"] != "trash" {
			t.Fatalf("%s: outcome %v", name, check)
		}
		if code, body := f.remove(name, "permanent"); code != 409 || errorCode(body) != "workspace_not_clean" || !exists(f.src(name)) {
			t.Fatalf("%s: permanent request %d %v", name, code, body)
		}
	}
	// A repository with no remote at all has nowhere that holds its commits.
	if e := os.Mkdir(f.src("local"), 0700); e != nil {
		t.Fatal(e)
	}
	f.git(f.src("local"), "init", "-q")
	write(t, f.src("local")+"/f", "x\n")
	f.git(f.src("local"), "add", "f")
	f.git(f.src("local"), "commit", "-q", "-m", "only here")
	if check := f.check("local"); check["outcome"] != "trash" {
		t.Fatalf("no remote: %v", check)
	}
}

// Release tags often retain history that is no longer on a remote branch.
// The clone is disposable only while that history still exists remotely.
func TestWorkspaceDeleteRemoteTagHistory(t *testing.T) {
	f := newTrashFixture(t)
	remote := f.pushedClone("seed")
	seed := f.src("seed")
	f.git(seed, "switch", "-q", "--orphan", "releases")
	for i := 0; i < 24; i++ {
		f.git(seed, "commit", "-q", "--allow-empty", "-m", fmt.Sprintf("release %d", i))
		name := fmt.Sprintf("v%d", i)
		if i%2 == 0 {
			f.git(seed, "tag", "-a", name, "-m", name)
		} else {
			f.git(seed, "tag", name)
		}
	}
	f.git(seed, "push", "-q", "origin", "--tags")
	f.git(seed, "switch", "-q", "main")
	f.git(seed, "branch", "-D", "releases")
	clone := func(name string) string {
		dir := f.src(name)
		f.git(f.cfg.Home, "clone", "-q", remote, dir)
		return dir
	}
	assertFacts := func(name, state, outcome string, unpushed, stash int) {
		t.Helper()
		check := f.check(name)
		git := check["facts"].(map[string]any)["git"].(map[string]any)
		if git["state"] != state || check["outcome"] != outcome || state == "observed" && (git["unpushed"] != float64(unpushed) || git["stash"] != float64(stash)) {
			t.Fatalf("%s: %v", name, check)
		}
	}
	dir := clone("fresh")
	if count := f.git(dir, "rev-list", "--count", "HEAD", "--all", "--not", "--remotes"); count != "24" {
		t.Fatalf("fixture must reproduce fetched-tag history: %s", count)
	}
	assertFacts("fresh", "observed", "permanent", 0, 0)
	if code, body := f.remove("fresh", "permanent"); code != 200 || body["state"] != "deleted" {
		t.Fatalf("fresh tagged clone: %d %v", code, body)
	}
	for _, name := range []string{"local-commit", "local-branch", "local-tag", "moved-tag", "detached", "replaced-tag"} {
		dir := clone(name)
		f.git(dir, "switch", "-q", "-c", "local")
		f.git(dir, "commit", "-q", "--allow-empty", "-m", "only here")
		switch name {
		case "local-tag", "moved-tag":
			tag := "private"
			if name == "moved-tag" {
				tag = "v0"
			}
			f.git(dir, "tag", "-f", tag)
			f.git(dir, "switch", "-q", "main")
			f.git(dir, "branch", "-D", "local")
		case "replaced-tag":
			f.git(dir, "tag", "-a", "local-review", "-m", "local review")
			f.git(dir, "replace", "refs/tags/v0", "refs/tags/local-review")
			f.git(dir, "switch", "-q", "main")
		case "local-branch":
			f.git(dir, "switch", "-q", "main")
		case "detached":
			f.git(dir, "switch", "-q", "--detach")
			f.git(dir, "branch", "-D", "local")
		}
		assertFacts(name, "observed", "trash", 1, 0)
	}
	dir = clone("stashed")
	write(t, dir+"/README", "local stash\n")
	f.git(dir, "stash", "-q")
	assertFacts("stashed", "observed", "trash", 2, 1)
	clone("remote-tag-removed")
	clone("tag-changed-after-check")
	// Removing the last tag after the initial check must keep the moved
	// clone in the Trash, just like a remote branch deleted during removal.
	oldHook := trashHook
	trashHook = func(stage string) error {
		if stage == "checked" {
			f.git(seed, "push", "-q", "origin", ":refs/tags/v23")
		}
		return nil
	}
	code, body := f.remove("tag-changed-after-check", "permanent")
	trashHook = oldHook
	if code != 200 || body["state"] != "trashed" || body["kept_reason"] != "changed_after_check" || !exists(f.trash("files", "tag-changed-after-check")) {
		t.Fatalf("remote tag removed during deletion: %d %v", code, body)
	}
	assertFacts("remote-tag-removed", "observed", "trash", 1, 0)
	dir = clone("offline")
	f.git(dir, "remote", "set-url", "origin", filepath.Join(t.TempDir(), "missing.git"))
	assertFacts("offline", "unknown", "trash", 0, 0)
}

func TestWorkspaceDeleteRechecksTheMovedInode(t *testing.T) {
	f := newTrashFixture(t)
	f.pushedClone("clone")
	// A write that lands between the check and the move is in the moved
	// directory; outright deletion then keeps it in the Trash.
	trashHook = func(stage string) error {
		if stage == "info_written" {
			write(t, f.src("clone")+"/late.txt", "late\n")
		}
		return nil
	}
	code, body := f.remove("clone", "permanent")
	if code != 200 || body["state"] != "trashed" || body["kept_reason"] != "changed_after_check" || !exists(f.trash("files", "clone")+"/late.txt") {
		t.Fatalf("late write: %d %v", code, body)
	}
	// A process that entered the directory meanwhile is reported and keeps it.
	trashHook = func(string) error { return nil }
	f.pushedClone("busy")
	pid := filepath.Join(f.proc, "4242")
	write(t, pid+"/cmdline", "vim\x00")
	write(t, pid+"/comm", "vim\n")
	trashHook = func(stage string) error {
		if stage == "checked" {
			if e := os.Symlink(f.trash("files", "busy"), pid+"/cwd"); e != nil {
				t.Fatal(e)
			}
		}
		return nil
	}
	code, body = f.remove("busy", "permanent")
	inside, _ := body["processes_inside"].([]any)
	if code != 200 || body["state"] != "trashed" || body["kept_reason"] != "process_inside" || len(inside) != 1 || inside[0].(map[string]any)["pid"] != float64(4242) {
		t.Fatalf("process after move: %d %v", code, body)
	}
}

func TestWorkspaceDeleteBlockers(t *testing.T) {
	f := newTrashFixture(t)
	mustMkdir := func(p string) {
		if e := os.MkdirAll(p, 0700); e != nil {
			t.Fatal(e)
		}
	}
	expectBlocked := func(name string, want ...string) map[string]any {
		t.Helper()
		check := f.check(name)
		kinds := blockerKinds(check)
		for _, w := range want {
			found := false
			for _, k := range kinds {
				found = found || k == w
			}
			if !found {
				t.Fatalf("%s: want blocker %s, got %v", name, w, kinds)
			}
		}
		code, body := f.remove(name, "trash")
		if code != 200 || body["state"] != "blocked" || !exists(f.src(name)) || exists(f.trash("files", name)) {
			t.Fatalf("%s: delete was not blocked: %d %v", name, code, body)
		}
		return check
	}

	// 1. A live managed Pi child in the workspace.
	mustMkdir(f.src("pi"))
	f.c.sessions["11111111-1111-4111-8111-111111111111"] = &conversation{id: "11111111-1111-4111-8111-111111111111", cwd: f.src("pi"), rpc: &piRPC{exited: make(chan struct{})}}
	check := expectBlocked("pi", "pi_session")
	if check["blockers"].([]any)[0].(map[string]any)["agent_id"] != "pi:11111111-1111-4111-8111-111111111111" {
		t.Fatalf("pi blocker does not name the conversation: %v", check)
	}
	// A settled conversation whose child has exited never blocks.
	exited := make(chan struct{})
	close(exited)
	f.c.sessions["11111111-1111-4111-8111-111111111111"].rpc.exited = exited
	if check := f.check("pi"); check["outcome"] != "trash" {
		t.Fatalf("settled conversation blocked: %v", check)
	}

	// 2. A real process of the person with its cwd inside, read from /proc.
	mustMkdir(f.src("shell"))
	sleeper := exec.Command("/bin/sleep", "30")
	sleeper.Dir = f.src("shell")
	if e := sleeper.Start(); e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() { _ = sleeper.Process.Kill(); _ = sleeper.Wait() })
	deletionProcRoot = "/proc"
	check = f.check("shell")
	found := false
	for _, b := range check["blockers"].([]any) {
		m := b.(map[string]any)
		found = found || m["kind"] == "process" && m["pid"] == float64(sleeper.Process.Pid) && m["comm"] == "sleep"
	}
	if !found {
		t.Fatalf("live process not named: %v", check)
	}
	deletionProcRoot = f.proc
	// A same-UID process whose details cannot be read is unknown and blocks.
	if err := os.MkdirAll(f.src("opaque"), 0700); err != nil {
		t.Fatal(err)
	}
	write(t, f.proc+"/777/cmdline", "secret\x00")
	write(t, f.proc+"/777/cwd", "not a link")
	expectBlocked("opaque", "unknown:processes")
	// A process that finished exiting by the second look does not block.
	oldWait := settleWait
	settleWait = func() { _ = os.RemoveAll(f.proc + "/777") }
	if check := f.check("opaque"); check["outcome"] != "trash" {
		t.Fatalf("exited process blocked: %v", check)
	}
	settleWait = oldWait
	write(t, f.proc+"/777/cmdline", "secret\x00")
	write(t, f.proc+"/777/cwd", "not a link")
	// The same unreadable details on a zombie are not a reason to block.
	write(t, f.proc+"/777/stat", "777 (sh (x)) Z 1 777 777 0 -1")
	if check := f.check("opaque"); check["outcome"] != "trash" {
		t.Fatalf("zombie blocked: %v", check)
	}
	if e := os.RemoveAll(f.proc + "/777"); e != nil {
		t.Fatal(e)
	}

	// 3. A Taskfleet run of the repository that is still live.
	f.pushedClone("fleet")
	script := filepath.Join(f.cfg.Home, ".local", "bin", "taskfleet")
	write(t, script, "#!/bin/sh\necho '{\"schema_version\":1,\"data\":{\"runs\":[{\"run_id\":\"01m53433zdhmcc9q1spepb30gz\",\"status\":\"running\",\"worktree_path\":\"/nonexistent/wt\"},{\"run_id\":\"01m53433zdhmcc9q1spepb30ga\",\"status\":\"done\",\"worktree_path\":\"/nonexistent/merged\"}]}}'\n")
	if e := os.Chmod(script, 0700); e != nil {
		t.Fatal(e)
	}
	check = expectBlocked("fleet", "taskfleet_run")
	if len(check["blockers"].([]any)) != 1 || check["blockers"].([]any)[0].(map[string]any)["run_id"] != "01m53433zdhmcc9q1spepb30gz" {
		t.Fatalf("only the live run blocks: %v", check)
	}
	write(t, script, "#!/bin/sh\nexit 3\n")
	expectBlocked("fleet", "unknown:taskfleet")
	if e := os.Remove(script); e != nil {
		t.Fatal(e)
	}
	if check := f.check("fleet"); check["outcome"] != "permanent" {
		t.Fatalf("no Taskfleet installed means no runs: %v", check)
	}

	// 4. Linked worktrees of this repository, wherever they are.
	f.pushedClone("main")
	elsewhere := filepath.Join(t.TempDir(), "wt")
	f.git(f.src("main"), "worktree", "add", "-q", elsewhere)
	check = expectBlocked("main", "linked_worktree")
	if check["blockers"].([]any)[0].(map[string]any)["path"] != elsewhere {
		t.Fatalf("worktree blocker path: %v", check)
	}
	f.git(f.src("main"), "worktree", "lock", elsewhere)
	expectBlocked("main", "locked_worktree")
	f.git(f.src("main"), "worktree", "unlock", elsewhere)
	if e := os.RemoveAll(elsewhere); e != nil {
		t.Fatal(e)
	}
	if check := f.check("main"); check["outcome"] == "blocked" || check["facts"].(map[string]any)["stale_worktrees"] != float64(1) {
		t.Fatalf("a stale worktree must be shown, not block: %v", check)
	}

	// 5. A formerly ordinary workspace becomes a linked checkout: its old
	// workspace identity must no longer authorize workspace deletion.
	f.pushedClone("base")
	mustMkdir(f.src("linked"))
	linkedID, linkedToken := f.target("linked")
	if err := os.Remove(f.src("linked")); err != nil {
		t.Fatal(err)
	}
	f.git(f.src("base"), "worktree", "add", "-q", f.src("linked"))
	if code, body := f.request(map[string]any{"action": "delete_check", "workspace_id": linkedID, "observation_token": linkedToken}); code != 409 || errorCode(body) != "workspace_missing" {
		t.Fatalf("linked checkout still a workspace: %d %v", code, body)
	}
	// A mixed-use directory remains a workspace, unlike a worktree-only container.
	mustMkdir(f.src("mixed-checkouts"))
	write(t, filepath.Join(f.src("mixed-checkouts"), "notes.txt"), "keep\n")
	f.git(f.src("base"), "worktree", "add", "-q", f.src("mixed-checkouts")+"/wt1")
	expectBlocked("mixed-checkouts", "contains_linked_worktree")

	// 6. A mount below the workspace, and an unreadable mount table.
	mustMkdir(f.src("mounted/data"))
	table := filepath.Join(t.TempDir(), "mountinfo")
	write(t, table, "1 0 8:1 / / rw - ext4 /dev/sda1 rw\n2 1 0:5 / "+strings.ReplaceAll(f.src("mounted/data"), " ", `\040`)+" rw - tmpfs tmpfs rw\n")
	oldTable := deletionMountInfo
	deletionMountInfo = table
	t.Cleanup(func() { deletionMountInfo = oldTable })
	expectBlocked("mounted", "mount")
	write(t, table, "garbage\n")
	expectBlocked("mounted", "unknown:mounts")
	deletionMountInfo = oldTable

	// 7. The Trash on another filesystem than ~/src.
	trashDevice = func(string) (uint64, bool) { return 1<<62 + 7, true }
	expectBlocked("mounted", "different_filesystem")
}

func TestWorkspaceDeleteRacesAndCrashes(t *testing.T) {
	f := newTrashFixture(t)
	if e := os.Mkdir(f.src("work"), 0700); e != nil {
		t.Fatal(e)
	}
	original := inode(t, f.src("work"))

	// A same-UID process swaps the directory after the checks: the swapped
	// one is moved, found to be different and put back. Nothing is lost.
	trashHook = func(stage string) error {
		if stage == "info_written" {
			if e := os.Rename(f.src("work"), f.src("work-original")); e != nil {
				return e
			}
			return os.Mkdir(f.src("work"), 0700)
		}
		return nil
	}
	if code, body := f.remove("work", "trash"); code != 409 || errorCode(body) != "workspace_changed" {
		t.Fatalf("swap: %d %v", code, body)
	}
	if !exists(f.src("work")) || inode(t, f.src("work-original")) != original || exists(f.trash("files", "work")) || exists(f.trash("info", "work.trashinfo")) {
		t.Fatal("swapped directory was not put back")
	}
	// If putting it back fails too, the swapped directory stays whole in
	// the Trash and the reply names the entry.
	if e := os.RemoveAll(f.src("work")); e != nil {
		t.Fatal(e)
	}
	if e := os.Rename(f.src("work-original"), f.src("work")); e != nil {
		t.Fatal(e)
	}
	real := renameNoReplace
	trashHook = func(stage string) error {
		if stage == "info_written" {
			os.Rename(f.src("work"), f.src("work-original"))
			os.Mkdir(f.src("work"), 0700)
			calls := 0
			renameNoReplace = func(a int, an string, b int, bn string) error {
				if calls++; calls > 1 {
					return unix.EEXIST
				}
				return real(a, an, b, bn)
			}
		}
		return nil
	}
	code, body := f.remove("work", "trash")
	renameNoReplace = real
	if code != 200 || body["state"] != "replaced" || body["entry"] != "work" || !exists(f.trash("files", "work")) || inode(t, f.src("work-original")) != original {
		t.Fatalf("unrestorable swap: %d %v", code, body)
	}
	trashHook = func(string) error { return nil }
	if e := os.RemoveAll(f.trash("files", "work")); e != nil {
		t.Fatal(e)
	}
	os.Remove(f.trash("info", "work.trashinfo"))
	if e := os.Rename(f.src("work-original"), f.src("work")); e != nil {
		t.Fatal(e)
	}

	// EXDEV from rename leaves no intent behind and nothing moved.
	renameNoReplace = func(int, string, int, string) error { return unix.EXDEV }
	if code, body := f.remove("work", "trash"); code != 409 || errorCode(body) != "trash_unavailable" {
		t.Fatalf("EXDEV: %d %v", code, body)
	}
	renameNoReplace = real
	if !exists(f.src("work")) || exists(f.trash("info", "work.trashinfo")) {
		t.Fatal("EXDEV left a trace")
	}

	// A crash after the info file and before the move leaves an intent
	// without an entry. Listing removes it only after the grace period, so
	// another tool's move in progress is left alone.
	trashHook = func(stage string) error {
		if stage == "info_written" {
			return errTrashAbandon
		}
		return nil
	}
	f.remove("work", "trash")
	trashHook = func(string) error { return nil }
	if !exists(f.trash("info", "work.trashinfo")) || !exists(f.src("work")) {
		t.Fatal("crash fixture did not leave the intent")
	}
	if len(f.list()) != 0 || !exists(f.trash("info", "work.trashinfo")) {
		t.Fatal("a fresh intent was removed or listed")
	}
	trashIntentGrace = 0
	if len(f.list()) != 0 || exists(f.trash("info", "work.trashinfo")) {
		t.Fatal("an aborted intent was not cleaned up")
	}

	// A crash during restore, after the rename: the workspace is back and
	// the leftover info file is cleaned up by the next listing.
	if code, _ := f.remove("work", "trash"); code != 200 {
		t.Fatal(code)
	}
	trashHook = func(stage string) error {
		if stage == "restored" {
			return errTrashAbandon
		}
		return nil
	}
	f.request(map[string]any{"action": "trash_restore", "entry": "work"})
	trashHook = func(string) error { return nil }
	if inode(t, f.src("work")) != original || len(f.list()) != 0 || exists(f.trash("info", "work.trashinfo")) {
		t.Fatal("interrupted restore was not recovered")
	}

	// A permanent deletion interrupted midway leaves the entry listed; a
	// second request finishes it.
	for i := range 5 {
		write(t, fmt.Sprintf("%s/d%d/f", f.src("work"), i), "x\n")
	}
	if code, _ := f.remove("work", "trash"); code != 200 {
		t.Fatal(code)
	}
	walks := 0
	trashHook = func(stage string) error {
		if stage == "walk" {
			if walks++; walks == 3 {
				return errors.New("interrupted")
			}
		}
		return nil
	}
	code, body = f.request(map[string]any{"action": "trash_delete", "entry": "work", "listing_token": f.listingToken()})
	trashHook = func(string) error { return nil }
	if code != 200 || body["state"] != "partial" || len(f.list()) != 1 {
		t.Fatalf("interrupted permanent deletion: %d %v", code, body)
	}
	if code, body = f.request(map[string]any{"action": "trash_delete", "entry": "work", "listing_token": f.listingToken()}); code != 200 || body["state"] != "deleted" || len(f.list()) != 0 {
		t.Fatalf("second permanent deletion: %d %v", code, body)
	}
}

func TestWorkspaceFenceRefusesStartsDuringAndAfterTheMove(t *testing.T) {
	f := newTrashFixture(t)
	if e := os.Mkdir(f.src("work"), 0700); e != nil {
		t.Fatal(e)
	}
	f.c.discover = Discover
	id, _ := f.target("work")
	ws, cwd, err := f.c.workspaceFD(id)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	admits := func() bool {
		f.c.mu.Lock()
		defer f.c.mu.Unlock()
		return f.c.admits(ws, cwd)
	}
	s, _ := stat(int(ws.Fd()))
	live, release := f.c.fenceWorkspace(context.Background(), cwd, inodeOf(s))
	if live != nil || release == nil {
		t.Fatal("fence refused without a live session")
	}
	if admits() {
		t.Fatal("a start resolved before the fence was admitted while it is held")
	}
	if _, _, err := f.c.workspaceFD(id); err == nil {
		t.Fatal("workspaceFD resolved a fenced workspace")
	}
	// The move happens, then the fence is released: the descriptor resolved
	// before the move must still not host a Pi child.
	if e := os.Rename(f.src("work"), filepath.Join(f.cfg.Home, "moved")); e != nil {
		t.Fatal(e)
	}
	release()
	if admits() {
		t.Fatal("a moved workspace was admitted after the fence")
	}
	// Restored by a native tool, not by the daemon: admitted again.
	if e := os.Rename(filepath.Join(f.cfg.Home, "moved"), f.src("work")); e != nil {
		t.Fatal(e)
	}
	if !admits() {
		t.Fatal("a natively restored workspace stays refused")
	}
	// A different directory under the same name is not the resolved one.
	if e := os.Rename(f.src("work"), filepath.Join(f.cfg.Home, "moved")); e != nil {
		t.Fatal(e)
	}
	if e := os.Mkdir(f.src("work"), 0700); e != nil {
		t.Fatal(e)
	}
	if admits() {
		t.Fatal("a replaced workspace admitted the old descriptor")
	}
	if fd, _, err := f.c.workspaceFD(id); err != nil {
		t.Fatalf("the new directory is refused: %v", err)
	} else {
		fd.Close()
	}
}

func TestWorkspaceDeleteKeepsNestedHistoryAndLongNames(t *testing.T) {
	f := newTrashFixture(t)
	// A submodule whose commit exists only locally: the superproject is
	// clean and pushed, the submodule's commit is not.
	f.pushedClone("super")
	subRemote := filepath.Join(t.TempDir(), "sub.git")
	subWork := filepath.Join(t.TempDir(), "sub")
	f.git(f.cfg.Home, "init", "-q", "--bare", subRemote)
	f.git(f.cfg.Home, "clone", "-q", subRemote, subWork)
	f.git(subWork, "commit", "-q", "--allow-empty", "-m", "first")
	f.git(subWork, "push", "-q", "origin", "main")
	f.git(f.src("super"), "submodule", "add", "-q", subRemote, "sub")
	write(t, f.src("super")+"/sub/local", "only here\n")
	f.git(f.src("super")+"/sub", "add", "local")
	f.git(f.src("super")+"/sub", "commit", "-q", "-m", "unpushed")
	f.git(f.src("super"), "add", "sub")
	f.git(f.src("super"), "commit", "-q", "-m", "bump")
	f.git(f.src("super"), "push", "-q", "origin", "main")
	check := f.check("super")
	if check["outcome"] != "trash" || check["facts"].(map[string]any)["git"].(map[string]any)["nested_repositories"] != float64(1) {
		t.Fatalf("submodule: %v", check)
	}
	// An ignored clone with its own history.
	f.pushedClone("vendor")
	write(t, f.src("vendor")+"/.gitignore", "lib/\n")
	f.git(f.src("vendor"), "add", ".gitignore")
	f.git(f.src("vendor"), "commit", "-q", "-m", "ignore")
	f.git(f.src("vendor"), "push", "-q", "origin", "main")
	if e := os.Mkdir(f.src("vendor")+"/lib", 0700); e != nil {
		t.Fatal(e)
	}
	f.git(f.src("vendor")+"/lib", "init", "-q")
	if check := f.check("vendor"); check["outcome"] != "trash" {
		t.Fatalf("ignored nested clone: %v", check)
	}
	// Notes and other refs count as unpushed too.
	f.pushedClone("notes")
	f.git(f.src("notes"), "notes", "add", "-m", "local note")
	if check := f.check("notes"); check["outcome"] != "trash" {
		t.Fatalf("local notes ref: %v", check)
	}

	// A 250-byte name is valid for a workspace; its Trash entry is shortened
	// and the info file still records the full name for restore.
	long := strings.Repeat("ä", 125)
	if e := os.Mkdir(f.src(long), 0700); e != nil {
		t.Fatal(e)
	}
	code, body := f.remove(long, "trash")
	entry, _ := body["entry"].(string)
	if code != 200 || body["state"] != "trashed" || len(entry) > 230 || !strings.HasPrefix(long, entry) {
		t.Fatalf("long name: %d %v", code, body)
	}
	if code, body := f.request(map[string]any{"action": "trash_restore", "entry": entry}); code != 200 || body["name"] != long || !exists(f.src(long)) {
		t.Fatalf("long name restore: %d %v", code, body)
	}

	// A mount that appears inside a Trash entry stops its permanent deletion.
	if e := os.Mkdir(f.src("m"), 0700); e != nil {
		t.Fatal(e)
	}
	write(t, f.src("m")+"/data/f", "x\n")
	if code, _ := f.remove("m", "trash"); code != 200 {
		t.Fatal(code)
	}
	table := filepath.Join(t.TempDir(), "mountinfo")
	write(t, table, "1 0 8:1 / / rw - ext4 /dev/sda1 rw\n2 1 8:1 /x "+f.trash("files", "m")+"/data rw - ext4 /dev/sda1 rw\n")
	oldTable := deletionMountInfo
	deletionMountInfo = table
	defer func() { deletionMountInfo = oldTable }()
	if code, body := f.request(map[string]any{"action": "trash_delete", "entry": "m", "listing_token": f.listingToken()}); code != 200 || body["state"] != "blocked" || !exists(f.trash("files", "m")+"/data/f") {
		t.Fatalf("mount in entry: %d %v", code, body)
	}
}

func TestTrashTreatsOtherToolsEntriesAsData(t *testing.T) {
	f := newTrashFixture(t)
	outside := filepath.Join(t.TempDir(), "outside")
	write(t, outside+"/precious", "keep\n")
	if e := os.Mkdir(f.src("w"), 0700); e != nil {
		t.Fatal(e)
	}
	// Permanent deletion never follows a symlink out of the entry and
	// empties read-only directories it owns.
	if e := os.Symlink(outside, f.src("w")+"/link"); e != nil {
		t.Fatal(e)
	}
	write(t, f.src("w")+"/ro/file", "x\n")
	if e := os.Chmod(f.src("w")+"/ro", 0500); e != nil {
		t.Fatal(e)
	}
	if code, _ := f.remove("w", "trash"); code != 200 {
		t.Fatal(code)
	}
	if code, body := f.request(map[string]any{"action": "trash_delete", "entry": "w", "listing_token": f.listingToken()}); code != 200 || body["state"] != "deleted" {
		t.Fatalf("delete: %d %v", code, body)
	}
	if b, err := os.ReadFile(outside + "/precious"); err != nil || string(b) != "keep\n" {
		t.Fatal("permanent deletion followed a symlink out of the entry")
	}

	// Unsafe destinations remain visible for deletion, but malformed metadata
	// is not trusted. A missing destination parent cannot be restored.
	write(t, f.trash("files", "photo")+"/a.jpg", "x")
	write(t, f.trash("info", "photo.trashinfo"), "[Trash Info]\nPath=/home/someone/photo\nDeletionDate=2026-10-01T10:00:00\n")
	write(t, f.trash("files", "forged")+"/x", "x")
	write(t, f.trash("info", "forged.trashinfo"), "[Trash Info]\nPath="+trashURLPath(f.src("forged"))+"\nPath=/etc\nDeletionDate=2026-10-01T10:00:00\n")
	write(t, f.trash("files", "escape")+"/x", "x")
	write(t, f.trash("info", "escape.trashinfo"), "[Trash Info]\nPath="+trashURLPath(f.cfg.Home+"/src/../escape")+"\nDeletionDate=2026-10-01T10:00:00\n")
	write(t, f.trash("files", "nested")+"/x", "x")
	write(t, f.trash("info", "nested.trashinfo"), "[Trash Info]\nPath="+trashURLPath(f.cfg.Home+"/src/a/nested")+"\nDeletionDate=2026-10-01T10:00:00\n")
	write(t, f.trash("files", "lost")+"/x", "x")
	entries := f.list()
	if len(entries) != 4 {
		t.Fatalf("listing: %v", entries)
	}
	for _, row := range entries {
		if row["restore"] != "unavailable" && row["restore"] != "parent_missing" {
			t.Fatalf("unsafe restore: %v", row)
		}
	}
	for _, entry := range []string{"photo", "escape", "nested"} {
		if code, _ := f.request(map[string]any{"action": "trash_restore", "entry": entry}); code != 409 {
			t.Fatalf("%s restore: %d", entry, code)
		}
		if code, body := f.request(map[string]any{"action": "trash_delete", "entry": entry, "listing_token": f.listingToken()}); code != 200 || body["state"] != "deleted" {
			t.Fatalf("%s delete: %d %v", entry, code, body)
		}
	}
	if code, _ := f.request(map[string]any{"action": "trash_delete", "entry": "forged", "listing_token": f.listingToken()}); code != 409 {
		t.Fatal(code)
	}
	if code, _ := f.request(map[string]any{"action": "trash_restore", "entry": "lost"}); code != 409 {
		t.Fatal("an entry without a recorded path was restored")
	}
	if code, body := f.request(map[string]any{"action": "trash_delete", "entry": "lost", "listing_token": f.listingToken()}); code != 200 || body["state"] != "deleted" {
		t.Fatalf("unlabelled delete: %d %v", code, body)
	}

	// Restore never replaces or shadows an existing name.
	if e := os.Mkdir(f.src("dup"), 0700); e != nil {
		t.Fatal(e)
	}
	if code, _ := f.remove("dup", "trash"); code != 200 {
		t.Fatal(code)
	}
	if e := os.Mkdir(f.src("DUP"), 0700); e != nil {
		t.Fatal(e)
	}
	entries = f.list()
	if len(entries) != 1 || entries[0]["restore"] != "name_taken" {
		t.Fatalf("taken name: %v", entries)
	}
	if code, body := f.request(map[string]any{"action": "trash_restore", "entry": "dup"}); code != 409 || errorCode(body) != "workspace_exists" || !exists(f.trash("files", "dup")) {
		t.Fatalf("restore over a taken name: %d %v", code, body)
	}
	code, body := f.request(map[string]any{"action": "trash_inspect", "entry": "dup"})
	if code != 200 || body["entry"].(map[string]any)["name"] != "dup" || body["facts"].(map[string]any)["kind"] != "directory" {
		t.Fatalf("inspect: %d %v", code, body)
	}
}

func TestWorkspaceDeletionRequestGrammar(t *testing.T) {
	f := newTrashFixture(t)
	if e := os.Mkdir(f.src("w"), 0700); e != nil {
		t.Fatal(e)
	}
	id, token := f.target("w")
	for _, bad := range []map[string]any{
		{"action": "delete", "workspace_id": id, "observation_token": token},
		{"action": "delete", "workspace_id": id, "observation_token": token, "disposal": "shred"},
		{"action": "delete_check", "workspace_id": id, "observation_token": token, "disposal": "trash"},
		{"action": "delete", "workspace_id": id, "observation_token": token, "disposal": "trash", "entry": "w"},
		{"action": "trash_list", "entry": "w"},
		{"action": "trash_restore", "entry": "../w"},
		{"action": "trash_restore", "entry": ".."},
		{"action": "trash_restore", "entry": "w", "workspace_id": id},
		{"action": "trash_delete", "entry": "w"},
		{"action": "trash_restore", "entry": "w", "confirmation": "w"},
		{"action": "settings", "workspace_id": id, "observation_token": token, "display_name": "x", "entry": "w"},
		{"action": "delete", "workspace_id": id, "observation_token": token, "disposal": "trash", "name": "w"},
		{"action": "trash_empty"},
		{"action": "trash_empty", "listing_token": "short"},
		{"action": "trash_empty", "listing_token": strings.Repeat("a", 64), "entry": "w"},
		{"action": "trash_list", "listing_token": strings.Repeat("a", 64)},
		{"action": "settings", "workspace_id": id, "observation_token": token, "display_name": "x", "listing_token": strings.Repeat("a", 64)},
	} {
		if code, _ := f.request(bad); code != 400 {
			t.Fatalf("%v: %d", bad, code)
		}
	}
	if code, body := f.request(map[string]any{"action": "delete", "workspace_id": id, "observation_token": "obs_stale123", "disposal": "trash"}); code != 409 || errorCode(body) != "workspace_changed" || !exists(f.src("w")) {
		t.Fatalf("stale token: %d %v", code, body)
	}
	nocontroller := WorkspaceHandler(f.cfg, func(*http.Request) bool { return true })
	b, _ := json.Marshal(map[string]any{"action": "delete", "workspace_id": id, "observation_token": token, "disposal": "trash"})
	r := httptest.NewRequest("POST", "http://unix"+WorkspacePath, bytes.NewReader(b))
	r.RequestURI = WorkspacePath
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	nocontroller.ServeHTTP(w, r)
	if w.Code != 503 || !exists(f.src("w")) {
		t.Fatalf("deletion without the controller: %d", w.Code)
	}
}

func TestTrashInfoFormat(t *testing.T) {
	path := "/home/a b/src/ä%x"
	encoded := trashURLPath(path)
	if encoded != "/home/a%20b/src/%C3%A4%25x" {
		t.Fatalf("encoding: %s", encoded)
	}
	info, ok := parseTrashInfo([]byte("[Trash Info]\nPath=" + encoded + "\nDeletionDate=2026-10-16T21:05:09\n"))
	if !ok || info.path != path || info.deleted.Format("2006-01-02T15:04:05") != "2026-10-16T21:05:09" {
		t.Fatalf("parse: %+v %v", info, ok)
	}
	for _, bad := range []string{
		"Path=/x\nDeletionDate=2026-10-16T21:05:09\n",
		"[Trash Info]\nPath=/x%zz\nDeletionDate=2026-10-16T21:05:09\n",
		"[Trash Info]\nPath=/x%0\nDeletionDate=2026-10-16T21:05:09\n",
		"[Trash Info]\nPath=relative\nDeletionDate=2026-10-16T21:05:09\n",
		"[Trash Info]\nPath=/x%00y\nDeletionDate=2026-10-16T21:05:09\n",
		"[Trash Info]\nPath=/x\nDeletionDate=yesterday\n",
		"[Trash Info]\nPath=/x\nDeletionDate=2026-10-16T21:05:09\nExtra=1\n",
	} {
		if _, ok := parseTrashInfo([]byte(bad)); ok {
			t.Fatalf("accepted %q", bad)
		}
	}
	if p, ok := unescapeMount(`/a\040b\134c`); !ok || p != `/a b\c` {
		t.Fatalf("mount unescape: %q", p)
	}
	if _, ok := unescapeMount(`/a\04`); ok {
		t.Fatal("truncated mount escape accepted")
	}
}

// A permanent request fetches first (Jari, 2026-10-17): a remote rewritten
// since the last fetch, or a remote that cannot be reached, keeps the
// workspace in the Trash even though the check said permanent.
func TestWorkspaceDeleteFetchesBeforeOutrightDeletion(t *testing.T) {
	f := newTrashFixture(t)
	remote := f.pushedClone("rewritten")
	other := filepath.Join(t.TempDir(), "other")
	f.git(f.cfg.Home, "clone", "-q", remote, other)
	write(t, other+"/README", "rewritten\n")
	f.git(other, "commit", "-q", "-a", "--amend", "-m", "rewritten")
	f.git(other, "push", "-q", "--force", "origin", "main")
	if check := f.check("rewritten"); check["outcome"] != "permanent" {
		t.Fatalf("before the fetch the stale ref holds the commit: %v", check)
	}
	code, body := f.remove("rewritten", "permanent")
	if code != 200 || body["state"] != "trashed" || body["kept_reason"] != "changed_after_check" || !exists(f.trash("files", "rewritten")+"/README") {
		t.Fatalf("rewritten remote: %d %v", code, body)
	}

	// A side branch deleted on the remote: its commits are only here once
	// the fetch prunes the stale remote-tracking ref.
	remote = f.pushedClone("pruned")
	f.git(f.src("pruned"), "switch", "-q", "-c", "side")
	write(t, f.src("pruned")+"/side", "x\n")
	f.git(f.src("pruned"), "add", "side")
	f.git(f.src("pruned"), "commit", "-q", "-m", "side")
	f.git(f.src("pruned"), "push", "-q", "origin", "side")
	f.git(f.src("pruned"), "switch", "-q", "main")
	f.git(f.cfg.Home, "--git-dir="+remote, "branch", "-q", "-D", "side")
	if check := f.check("pruned"); check["outcome"] != "permanent" {
		t.Fatalf("deleted remote branch check: %v", check)
	}
	if code, body = f.remove("pruned", "permanent"); code != 200 || body["kept_reason"] != "changed_after_check" {
		t.Fatalf("deleted remote branch: %d %v", code, body)
	}

	// A refspec that writes a local branch: a force-moved remote branch
	// overwrites it during the fetch, and its commit is then on no ref at
	// all. The moved ref keeps the workspace in the Trash.
	remote = f.pushedClone("mirrored")
	f.git(f.src("mirrored"), "switch", "-q", "-c", "feature")
	write(t, f.src("mirrored")+"/feature", "x\n")
	f.git(f.src("mirrored"), "add", "feature")
	f.git(f.src("mirrored"), "commit", "-q", "-m", "only on feature")
	f.git(f.src("mirrored"), "push", "-q", "origin", "feature")
	f.git(f.src("mirrored"), "switch", "-q", "main")
	f.git(f.src("mirrored"), "config", "--add", "remote.origin.fetch", "+refs/heads/feature:refs/heads/feature")
	f.git(f.cfg.Home, "--git-dir="+remote, "update-ref", "refs/heads/feature", "refs/heads/main")
	if check := f.check("mirrored"); check["outcome"] != "permanent" {
		t.Fatalf("mirrored refspec check: %v", check)
	}
	if code, body = f.remove("mirrored", "permanent"); code != 200 || body["kept_reason"] != "changed_after_check" || !exists(f.trash("files", "mirrored")+"/.git") {
		t.Fatalf("mirrored refspec: %d %v", code, body)
	}

	gone := f.pushedClone("unreachable")
	if e := os.RemoveAll(gone); e != nil {
		t.Fatal(e)
	}
	if check := f.check("unreachable"); check["outcome"] != "permanent" {
		t.Fatalf("unreachable remote check: %v", check)
	}
	code, body = f.remove("unreachable", "permanent")
	if code != 200 || body["state"] != "trashed" || body["kept_reason"] != "fetch_failed" || !exists(f.trash("files", "unreachable")+"/README") {
		t.Fatalf("unreachable remote: %d %v", code, body)
	}

	// A remote that answers and still holds everything: deleted outright,
	// and the fetch did run (FETCH_HEAD is written by it, not by clone).
	f.pushedClone("fresh")
	fetched := false
	oldFetch := deletionFetch
	t.Cleanup(func() { deletionFetch = oldFetch })
	deletionFetch = func(home string, fd int) string {
		kept := oldFetch(home, fd)
		fetched = kept == ""
		return kept
	}
	if code, body = f.remove("fresh", "permanent"); code != 200 || body["state"] != "deleted" || !fetched {
		t.Fatalf("fresh remote: %d %v fetched=%v", code, body, fetched)
	}
}

func TestTrashListSizesAndEmptiesOnlyTheListedSet(t *testing.T) {
	f := newTrashFixture(t)
	for _, name := range []string{"a", "b"} {
		write(t, f.src(name)+"/data", strings.Repeat("x", 64<<10))
		if code, body := f.remove(name, "trash"); code != 200 {
			t.Fatalf("trash %s: %d %v", name, code, body)
		}
	}
	code, listing := f.request(map[string]any{"action": "trash_list"})
	token, _ := listing["listing_token"].(string)
	if code != 200 || len(token) != 64 {
		t.Fatalf("listing: %d %v", code, listing)
	}
	for _, e := range listing["entries"].([]any) {
		m := e.(map[string]any)
		if size, _ := m["size_bytes"].(float64); size < 64<<10 || m["size_complete"] != true {
			t.Fatalf("entry size: %v", m)
		}
	}
	// An entry that arrives after the person looked changes the set: the
	// whole request is refused and nothing is removed.
	write(t, f.src("late")+"/data", "late\n")
	if code, body := f.remove("late", "trash"); code != 200 {
		t.Fatalf("trash late: %d %v", code, body)
	}
	if code, body := f.request(map[string]any{"action": "trash_empty", "listing_token": token}); code != 409 || errorCode(body) != "trash_changed" || len(f.list()) != 3 {
		t.Fatalf("stale listing: %d %v", code, body)
	}
	// A same-named entry that replaced a listed one also changes the set.
	_, listing = f.request(map[string]any{"action": "trash_list"})
	token = listing["listing_token"].(string)
	if code, body := f.request(map[string]any{"action": "trash_restore", "entry": "late"}); code != 200 {
		t.Fatalf("restore late: %d %v", code, body)
	}
	write(t, f.src("late")+"/other", "other\n")
	if e := os.RemoveAll(f.src("late") + "/data"); e != nil {
		t.Fatal(e)
	}
	if e := os.Rename(f.src("late"), f.src("late-moved")); e != nil {
		t.Fatal(e)
	}
	if e := os.Mkdir(f.src("late"), 0700); e != nil {
		t.Fatal(e)
	}
	if code, body := f.remove("late", "trash"); code != 200 || body["entry"] != "late" {
		t.Fatalf("trash replacement: %d %v", code, body)
	}
	if code, body := f.request(map[string]any{"action": "trash_empty", "listing_token": token}); code != 409 || errorCode(body) != "trash_changed" {
		t.Fatalf("replaced entry: %d %v", code, body)
	}
	// A process inside one entry keeps that entry; the rest go.
	pid := filepath.Join(f.proc, "4343")
	write(t, pid+"/cmdline", "less\x00")
	write(t, pid+"/comm", "less\n")
	if e := os.Symlink(f.trash("files", "b"), pid+"/cwd"); e != nil {
		t.Fatal(e)
	}
	_, listing = f.request(map[string]any{"action": "trash_list"})
	code, body := f.request(map[string]any{"action": "trash_empty", "listing_token": listing["listing_token"].(string)})
	kept, _ := body["kept"].([]any)
	if code != 200 || body["state"] != "emptied" || body["deleted"] != float64(2) || len(kept) != 1 || kept[0].(map[string]any)["entry"] != "b" || kept[0].(map[string]any)["state"] != "blocked" {
		t.Fatalf("empty: %d %v", code, body)
	}
	if left := f.list(); len(left) != 1 || left[0]["entry"] != "b" || !exists(f.src("late-moved")) {
		t.Fatalf("after empty: %v", left)
	}
	// An empty Trash that never existed has the empty listing's token.
	g := newTrashFixture(t)
	_, listing = g.request(map[string]any{"action": "trash_list"})
	if code, body := g.request(map[string]any{"action": "trash_empty", "listing_token": listing["listing_token"].(string)}); code != 200 || body["deleted"] != float64(0) {
		t.Fatalf("empty never-created Trash: %d %v", code, body)
	}
}

// Hold the snapshot's real git status in configuration loading, so the
// inspection/deletion overlap is deterministic rather than a polling race.
func TestWorkspaceDeleteDuringSnapshotGitInspection(t *testing.T) {
	f := newTrashFixture(t)
	f.pushedClone("idle")
	if err := os.Chmod(f.cfg.Home, 0700); err != nil {
		t.Fatal(err)
	}
	deletionProcRoot = f.proc
	fifo := filepath.Join(f.cfg.Home, ".gitconfig")
	if err := unix.Mkfifo(fifo, 0600); err != nil {
		t.Fatal(err)
	}
	var entry Workspace
	for _, w := range Discover(f.cfg).Entries {
		if w.Name == "idle" {
			entry = w
		}
	}
	done := make(chan struct{})
	go func() {
		defer close(done)
		workspaceGitSummary(context.Background(), f.cfg.Home, entry)
	}()
	t.Cleanup(func() { <-done })
	deadline := time.Now().Add(time.Second)
	for {
		inside, _, _ := scanWorkspaceProcesses("/proc", f.src("idle"), f.cfg.UID, nil)
		if len(inside) > 0 {
			if len(inside) != 1 || inside[0].Comm != "git" {
				t.Fatalf("unexpected inspection process: %+v", inside)
			}
			exposeTestProcess(t, f.proc, inside[0].PID)
			t.Logf("snapshot blocker: pid=%d comm=%s (git status reading synthetic HOME/.gitconfig FIFO)", inside[0].PID, inside[0].Comm)
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("snapshot git did not start")
		}
		time.Sleep(time.Millisecond)
	}
	inside, unreadable, complete := settledProcessScan(f.proc, f.src("idle"), f.cfg.UID, nil)
	if len(inside) != 0 || len(unreadable) != 0 || !complete {
		t.Fatalf("idle workspace blocked by snapshot: inside=%+v unreadable=%+v complete=%v", inside, unreadable, complete)
	}
	// A real Git started as the person is still a blocker, even though it is
	// also a child of this process and runs the same status command.
	// Give this Git its own FIFO. Hold it open without data so Git blocks in
	// config reading; IN_OPEN proves Git reached that read after exec, unlike
	// Start returning or the child merely appearing in /proc.
	personConfig := filepath.Join(f.cfg.Home, "person.gitconfig")
	if err := unix.Mkfifo(personConfig, 0600); err != nil {
		t.Fatal(err)
	}
	configHold, err := os.OpenFile(personConfig, os.O_RDWR, 0)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = configHold.Close() })
	fd, err := unix.InotifyInit1(unix.IN_CLOEXEC | unix.IN_NONBLOCK)
	if err != nil {
		t.Fatal(err)
	}
	opened := os.NewFile(uintptr(fd), "person-git-config-open")
	t.Cleanup(func() { _ = opened.Close() })
	if _, err := unix.InotifyAddWatch(fd, personConfig, unix.IN_OPEN); err != nil {
		t.Fatal(err)
	}
	personGit := exec.Command("/usr/bin/git", "status", "--porcelain=v2", "--branch")
	personGit.Dir = f.src("idle")
	personGit.Env = []string{"HOME=" + f.cfg.Home, "PATH=/usr/bin:/bin", "GIT_CONFIG_NOSYSTEM=1", "GIT_CONFIG_GLOBAL=" + personConfig}
	if err := personGit.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = personGit.Process.Kill(); _ = personGit.Wait() })
	if err := opened.SetReadDeadline(time.Now().Add(time.Second)); err != nil {
		t.Fatal(err)
	}
	var event [unix.SizeofInotifyEvent]byte
	if _, err := opened.Read(event[:]); err != nil {
		t.Fatalf("person's git did not open its config: %v", err)
	}
	exposeTestProcess(t, f.proc, personGit.Process.Pid)
	inside, _, complete = settledProcessScan(f.proc, f.src("idle"), f.cfg.UID, nil)
	if !complete || len(inside) != 1 || inside[0].PID != personGit.Process.Pid || inside[0].Comm != "git" {
		t.Fatalf("person's git must remain named: %+v complete=%v", inside, complete)
	}
	_ = personGit.Process.Kill()
	_ = personGit.Wait()
	if err := os.Remove(fifo); err != nil {
		t.Fatal(err)
	}
	code, body := f.remove("idle", "trash")
	if code != 200 || body["state"] != "trashed" {
		t.Fatalf("idle workspace deletion: %d %v", code, body)
	}
}

func TestProductBlockersUseNativeAncestryNotComm(t *testing.T) {
	proc := t.TempDir()
	makeProcess := func(pid, parent int, comm, args string) {
		t.Helper()
		dir := filepath.Join(proc, fmt.Sprint(pid))
		if err := os.Mkdir(dir, 0700); err != nil {
			t.Fatal(err)
		}
		for name, value := range map[string]string{"stat": fmt.Sprintf("%d (%s) S %d", pid, comm, parent), "cmdline": args} {
			if err := os.WriteFile(filepath.Join(dir, name), []byte(value), 0600); err != nil {
				t.Fatal(err)
			}
		}
	}
	makeProcess(20, 1, "bash", "bash\x00")
	makeProcess(21, 20, "sleep", "sleep\x0010\x00")
	makeProcess(30, 1, "node", "node\x00code-server\x00--socket\x00/private/editor.sock\x00")
	makeProcess(31, 30, "MainThread", "node\x00extension-host\x00")
	makeProcess(40, 1, "MainThread", "node\x00unrelated\x00--socket\x00/another/editor.sock\x00")
	makeProcess(41, 1, "bash", "bash\x00")
	processes := []workspaceProcess{{PID: 21}, {PID: 31}, {PID: 40}, {PID: 41}, {PID: 99}}
	got := identifyProductProcesses(proc, os.Geteuid(), processes, map[int]string{20: "2"}, []string{"/private/editor.sock"})
	if len(got) != 2 || got[21].Product != "terminal" || got[21].Shell != "2" || got[31].Product != "editor" {
		t.Fatalf("products: %+v", got)
	}
	if got := identifyProductProcesses(proc, os.Geteuid()+1, processes, map[int]string{20: "2"}, []string{"/private/editor.sock"}); len(got) != 0 {
		t.Fatalf("cross-UID products: %+v", got)
	}
}

// Both native producers feed the same reader and mutation surface. The account
// folder's original parent exists after removing its integration configuration.
func TestTrashBothProducers(t *testing.T) {
	for _, producer := range []string{"workspace", "integration"} {
		t.Run(producer, func(t *testing.T) {
			f := newTrashFixture(t)
			rel := "src/notes"
			if producer == "integration" {
				rel = "cloud/microsoft/person@example.test"
			}
			original := filepath.Join(f.cfg.Home, rel)
			write(t, original+"/kept.txt", "precious")
			trash := func() {
				t.Helper()
				if producer == "integration" {
					if e := TrashCloudDirectory(f.cfg.Home, rel); e != nil {
						t.Fatal(e)
					}
				} else if code, body := f.remove("notes", "trash"); code != 200 {
					t.Fatalf("trash: %d %v", code, body)
				}
			}
			trash()
			rows := f.list()
			if len(rows) != 1 || rows[0]["original_path"] != "~/"+rel || rows[0]["restore"] != "available" {
				t.Fatalf("listing: %v", rows)
			}
			entry := rows[0]["entry"]
			// Existing destinations (including a symlink) are never overwritten.
			if e := os.Symlink(t.TempDir(), original); e != nil {
				t.Fatal(e)
			}
			if rows = f.list(); rows[0]["restore"] != "name_taken" {
				t.Fatal(rows)
			}
			if code, _ := f.request(map[string]any{"action": "trash_restore", "entry": entry}); code != 409 {
				t.Fatal(code)
			}
			os.Remove(original)
			if code, body := f.request(map[string]any{"action": "trash_restore", "entry": entry}); code != 200 || body["state"] != "restored" {
				t.Fatalf("restore: %d %v", code, body)
			}
			if b, e := os.ReadFile(original + "/kept.txt"); e != nil || string(b) != "precious" {
				t.Fatalf("lost data: %v", e)
			}
			trash()
			rows = f.list()
			if code, body := f.request(map[string]any{"action": "trash_delete", "entry": rows[0]["entry"], "listing_token": f.listingToken()}); code != 200 || body["state"] != "deleted" {
				t.Fatalf("purge: %d %v", code, body)
			}
			if len(f.list()) != 0 {
				t.Fatal("purge left entry")
			}
		})
	}
}

func TestTrashRestoreRefusesSymlinkParent(t *testing.T) {
	f := newTrashFixture(t)
	rel := "cloud/microsoft/person@example.test"
	original := filepath.Join(f.cfg.Home, rel)
	write(t, original+"/kept", "precious")
	if e := TrashCloudDirectory(f.cfg.Home, rel); e != nil {
		t.Fatal(e)
	}
	os.Remove(filepath.Dir(original))
	outside := t.TempDir()
	if e := os.Symlink(outside, filepath.Dir(original)); e != nil {
		t.Fatal(e)
	}
	rows := f.list()
	if len(rows) != 1 || rows[0]["restore"] != "unavailable" {
		t.Fatal(rows)
	}
	if code, _ := f.request(map[string]any{"action": "trash_restore", "entry": rows[0]["entry"]}); code != 409 {
		t.Fatal(code)
	}
	if exists(filepath.Join(outside, filepath.Base(rel))) {
		t.Fatal("restore escaped through symlink")
	}
}

func TestTrashDirectoryRestoreRechecksMovedInode(t *testing.T) {
	f := newTrashFixture(t)
	rel := "cloud/microsoft/person@example.test"
	original := filepath.Join(f.cfg.Home, rel)
	write(t, original+"/kept", "precious")
	if e := TrashCloudDirectory(f.cfg.Home, rel); e != nil {
		t.Fatal(e)
	}
	trashHook = func(stage string) error {
		if stage == "restored" {
			if e := os.Rename(original, original+"-moved"); e != nil {
				t.Fatal(e)
			}
			if e := os.Mkdir(original, 0700); e != nil {
				t.Fatal(e)
			}
		}
		return nil
	}
	if code, body := f.request(map[string]any{"action": "trash_restore", "entry": "person@example.test"}); code != 200 || body["state"] != "partial" {
		t.Fatalf("restore: %d %v", code, body)
	}
	if !exists(original + "-moved/kept") {
		t.Fatal("lost original directory")
	}
}

func TestTrashDestinationNames(t *testing.T) {
	home := "/home/synthetic"
	long := strings.Repeat("x", 255)
	for _, rel := range []string{"src/" + long, "cloud/provider/person@example.test", ".config/notes"} {
		if got, ok := trashHomePath(home, trashInfo{path: home + "/" + rel}); !ok || got != rel {
			t.Fatalf("rejected valid path %q", rel)
		}
	}
	for _, path := range []string{home + "/src/../escape", home + "//notes", home + "/.local/share/Trash/files/x", home + "/src/" + long + "x", "/home/other/notes"} {
		if _, ok := trashHomePath(home, trashInfo{path: path}); ok {
			t.Fatalf("unsafe path %q", path)
		}
	}
}

func TestTrashDirectoryRestoreDestinationAvailability(t *testing.T) {
	f := newTrashFixture(t)
	rel := "cloud/microsoft/person@example.test"
	original := filepath.Join(f.cfg.Home, rel)
	parent := filepath.Dir(original)
	write(t, original+"/kept", "precious")
	if e := TrashCloudDirectory(f.cfg.Home, rel); e != nil {
		t.Fatal(e)
	}
	for _, path := range []string{f.cfg.Home, parent} {
		if e := os.Chmod(path, 0770); e != nil {
			t.Fatal(e)
		}
		rows := f.list()
		if len(rows) != 1 || rows[0]["restore"] != "unavailable" {
			t.Fatal(rows)
		}
		if code, body := f.request(map[string]any{"action": "trash_restore", "entry": "person@example.test"}); code != 409 || errorCode(body) != "trash_destination_unavailable" {
			t.Fatalf("unsafe destination: %d %v", code, body)
		}
		if e := os.Chmod(path, 0700); e != nil {
			t.Fatal(e)
		}
	}
	if e := os.Remove(parent); e != nil {
		t.Fatal(e)
	}
	rows := f.list()
	if len(rows) != 1 || rows[0]["restore"] != "parent_missing" {
		t.Fatal(rows)
	}
	if code, body := f.request(map[string]any{"action": "trash_restore", "entry": "person@example.test"}); code != 409 || errorCode(body) != "trash_parent_missing" {
		t.Fatalf("missing parent: %d %v", code, body)
	}
	if e := os.Mkdir(parent, 0700); e != nil {
		t.Fatal(e)
	}
	if code, body := f.request(map[string]any{"action": "trash_restore", "entry": "person@example.test"}); code != 200 || body["state"] != "restored" {
		t.Fatalf("recreated parent: %d %v", code, body)
	}
}

func TestTrashHiddenDirectoryRestoreWithMetadataCleanupFailure(t *testing.T) {
	f := newTrashFixture(t)
	rel := "cloud/microsoft/.notes"
	original := filepath.Join(f.cfg.Home, rel)
	write(t, original+"/kept", "precious")
	if e := TrashCloudDirectory(f.cfg.Home, rel); e != nil {
		t.Fatal(e)
	}
	trashHook = func(stage string) error {
		if stage == "restored" {
			return errors.New("synthetic metadata cleanup failure")
		}
		return nil
	}
	if code, body := f.request(map[string]any{"action": "trash_restore", "entry": ".notes"}); code != 200 || body["state"] != "restored" {
		t.Fatalf("completed hidden-directory restore: %d %v", code, body)
	}
	if !exists(original + "/kept") {
		t.Fatal("lost restored directory")
	}
}

func TestWorkspaceProcessPinnedExitedProcess(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("daemon census runs as nonroot")
	}
	cmd := exec.Command("sleep", "60")
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = cmd.Process.Kill(); _ = cmd.Wait() })
	pinned, err := os.Open(filepath.Join("/proc", strconv.Itoa(cmd.Process.Pid)))
	if err != nil {
		t.Fatal(err)
	}
	defer pinned.Close()
	if err := cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	_ = cmd.Wait()
	base := filepath.Join("/proc/self/fd", strconv.Itoa(int(pinned.Fd())))
	if got := inspectWorkspaceProcess(base, t.TempDir()); got != "gone" {
		t.Fatalf("workspace inspection after pinned process exit: %s, want gone", got)
	}
}

func TestWorkspaceDeleteRetriesSamePendingProcessNotAFreshScan(t *testing.T) {
	f := newTrashFixture(t)
	if err := os.MkdirAll(f.src("opaque"), 0700); err != nil {
		t.Fatal(err)
	}
	unreadable := func(name string) string {
		t.Helper()
		dir := filepath.Join(f.proc, name)
		if err := os.MkdirAll(filepath.Join(dir, "fd"), 0700); err != nil {
			t.Fatal(err)
		}
		write(t, filepath.Join(dir, "cmdline"), "taskfleet\x00")
		write(t, filepath.Join(dir, "stat"), "123 (taskfleet) R 1")
		if err := os.Symlink(f.cfg.Home, filepath.Join(dir, "cwd")); err != nil {
			t.Fatal(err)
		}
		if err := os.Chmod(filepath.Join(dir, "fd"), 0000); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = os.Chmod(filepath.Join(dir, "fd"), 0700) })
		return dir
	}
	first := unreadable("777")
	oldWait := settleWait
	t.Cleanup(func() { settleWait = oldWait })
	waits := 0
	settleWait = func() {
		waits++
		if err := os.RemoveAll(first); err != nil {
			t.Fatal(err)
		}
		// Another unrelated process is exiting when the settling look happens.
		unreadable("778")
	}
	inside, unreadableList, complete := settledProcessScan(f.proc, f.src("opaque"), f.cfg.UID, nil)
	if len(inside) != 0 || len(unreadableList) != 0 || !complete || waits != 1 {
		t.Fatalf("deletion scan after one process exited while another exits: inside=%+v unreadable=%+v complete=%v waits=%d", inside, unreadableList, complete, waits)
	}
}
