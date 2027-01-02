//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestWorkspaceBirthSnapshot(t *testing.T) {
	home := t.TempDir()
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Provider: "github", Subject: "42"}
	const name = "recent"
	const id = "11111111-1111-4111-8111-111111111111"
	workspace := filepath.Join(home, "src", name)
	if err := os.MkdirAll(workspace, 0700); err != nil {
		t.Fatal(err)
	}
	previous := time.Now().AddDate(-1, 0, 0)
	if err := os.Chtimes(workspace, previous, previous); err != nil {
		t.Fatal(err)
	}
	if entry := DiscoverListing(cfg).Entries[0]; entry.createdAt.IsZero() {
		t.Skip("filesystem does not report birth time")
	} else if !entry.createdAt.After(previous.AddDate(0, 11, 0)) {
		t.Fatal("discovery used the directory's modified time, not its birth time")
	}
	h := SnapshotHandlerWithNativeRoot(cfg, func(*http.Request) bool { return true }, DiscoverListing, home)
	request := func(header string) (string, int) {
		t.Helper()
		r := httptest.NewRequest("GET", "http://unix/api/v1/snapshot", nil)
		r.RequestURI = SnapshotPath
		r.Header.Set(wireAdditionsHeader, "1") // also sent by pre-upgrade pages
		if header != "" {
			r.Header.Set(workspaceBirthHeader, header)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		var doc struct {
			Workspaces []struct {
				CreatedAt string `json:"directory_created_at"`
			} `json:"workspaces"`
			Agents []json.RawMessage `json:"agents"`
		}
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &doc) != nil || len(doc.Workspaces) != 1 || !strings.Contains(strings.Join(w.Header().Values("Vary"), ","), workspaceBirthHeader) {
			t.Fatalf("snapshot %d: %s", w.Code, w.Body.String())
		}
		return doc.Workspaces[0].CreatedAt, len(doc.Agents)
	}
	for _, header := range []string{"", "2"} {
		if birth, _ := request(header); birth != "" {
			t.Fatalf("unnegotiated field for header %q", header)
		}
	}
	if birth, _ := request("1"); birth == "" {
		t.Fatal("complete snapshot omitted negotiated birth time")
	}

	// A native clone before fetch and a git init with a remote look alike.
	// Discovery keeps the ordinary row without inviting work in it as new.
	git := func(args ...string) {
		t.Helper()
		cmd := exec.Command("git", args...)
		cmd.Dir = workspace
		cmd.Env = append(os.Environ(), "HOME="+home, "GIT_CONFIG_NOSYSTEM=1")
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("git fixture: %v: %s", err, out)
		}
	}
	git("init", "--quiet")
	git("remote", "add", "origin", "../origin")
	if birth, _ := request("1"); birth != "" {
		t.Fatal("an ambiguous native destination was marked new")
	}
	if err := os.RemoveAll(filepath.Join(workspace, ".git")); err != nil {
		t.Fatal(err)
	}

	removedWorktree := filepath.Join(home, "src", name+"__worktrees", "former-branch")
	path := writeSession(t, home, id, removedWorktree)
	if birth, agents := request("1"); birth != "" || agents != 0 {
		t.Fatal("the missing checkout's unlisted conversation must prevent the mark")
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	path = writeSession(t, home, id, workspace)
	if birth, agents := request("1"); birth == "" || agents != 1 {
		t.Fatal("the browser must receive both facts when it can account for the conversation")
	}
	if err := os.WriteFile(path, []byte("bad header\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if birth, _ := request("1"); birth != "" {
		t.Fatal("an unreadable header is not evidence that there is no history")
	}

	git("init", "--quiet", "-b", "main")
	if err := os.WriteFile(filepath.Join(workspace, "README"), []byte("Fixture\n"), 0600); err != nil {
		t.Fatal(err)
	}
	git("add", "README")
	git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "commit", "-qm", "Initial")
	customPlace := filepath.Join(home, "branches", "topic")
	git("worktree", "add", "-q", "-b", "topic", customPlace)
	writeSession(t, home, id, customPlace)
	if birth, agents := request("1"); birth == "" || agents != 1 {
		t.Fatal("a registered linked conversation should be accounted for")
	}
	if err := os.RemoveAll(customPlace); err != nil {
		t.Fatal(err)
	}
	if birth, agents := request("1"); birth != "" || agents != 0 {
		t.Fatal("an unavailable registered checkout cannot prove absence of history")
	}
}
