//go:build linux

package daemon

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestMultiplayerHistoryIsOutsideNativePiResumeAndCannotFallBack(t *testing.T) {
	home := t.TempDir()
	boot := t.TempDir()
	cwd := filepath.Join(home, "work")
	_, args, err := prepareMultiplayerPi(boot, home, cwd, "gpt-example")
	if err != nil {
		t.Fatal(err)
	}
	sessionDirIndex := slices.Index(args, "--session-dir")
	if sessionDirIndex < 0 || sessionDirIndex+1 >= len(args) {
		t.Fatalf("no explicit session directory: %v", args)
	}
	path := filepath.Join(args[sessionDirIndex+1], "native.jsonl")
	if strings.HasPrefix(path, filepath.Join(home, historyRoot)+string(filepath.Separator)) {
		t.Fatal("Pi would discover multiplayer history during an ordinary resume")
	}
	if err := os.WriteFile(path, []byte(`{"type":"session","version":3,"id":"`+memberConv+`","cwd":"`+cwd+`"}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	sessions, err := nativeSessions(transport.Config{Home: home, UID: os.Geteuid()})
	if err != nil || len(sessions) != 1 || sessions[0].id != memberConv {
		t.Fatalf("Habitat could not find the isolated Pi session: %v, %v", sessions, err)
	}
	owner, err := acquirePiOwnership(home, memberConv)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	_, err = launchPiRPCSession("/bin/false", nil, home, cwd, nil, owner, nil, path, "ws_example123")
	if err == nil || !strings.Contains(err.Error(), "does not match its inference binding") {
		t.Fatalf("lost binding did not refuse before launching a child: %v", err)
	}
}
