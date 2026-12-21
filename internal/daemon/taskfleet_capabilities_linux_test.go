//go:build linux

package daemon

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
)

func TestTaskfleetCapabilitiesReleasedReplies(t *testing.T) {
	// Captured from the released 0.32.0 binary, using the tagged real Pi smoke
	// with a disposable loopback store. Only the fixture UID and fs ID differ.
	for _, tc := range []struct{ name, status string }{{"qualified", "present"}, {"unqualified", "unknown"}, {"unknown", "unknown"}} {
		b, err := os.ReadFile("testdata/taskfleet-0320-capabilities-" + tc.name + ".json")
		if err != nil {
			t.Fatal(err)
		}
		got, err := decodeTaskfleetCapabilities(b, "chat")
		if err != nil || got.NativeSignIn != tc.status || got.Probe.Qualification != tc.name {
			t.Fatalf("reply: %+v, %v", got, err)
		}
		if got.piSettingsStatus(t.TempDir(), uint32(os.Geteuid())) != "unavailable" {
			t.Fatal("fixture store attested a different Settings directory")
		}
		if _, err := decodeTaskfleetCapabilities(b, "other"); err == nil {
			t.Fatal("accepted the wrong profile")
		}
		for _, bad := range []string{
			strings.Replace(string(b), `"qualification":`, `"extra":true,"qualification":`, 1),
			strings.Replace(string(b), `"qualification":`, `"qualification":"qualified","qualification":`, 1),
			strings.Replace(string(b), `"native_sign_in":`, `"Native_Sign_In":`, 1),
			string(b) + "{}",
		} {
			if _, err := decodeTaskfleetCapabilities([]byte(bad), "chat"); err == nil {
				t.Fatalf("accepted malformed reply: %s", bad)
			}
		}
	}
}

func TestTaskfleetPiSettingsStoreIdentity(t *testing.T) {
	b, err := os.ReadFile("testdata/taskfleet-0320-capabilities-qualified.json")
	if err != nil {
		t.Fatal(err)
	}
	c, err := decodeTaskfleetCapabilities(b, "chat")
	if err != nil {
		t.Fatal(err)
	}
	home := t.TempDir()
	path := filepath.Join(home, ".pi", "agent")
	if err := os.MkdirAll(path, 0700); err != nil {
		t.Fatal(err)
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	st := info.Sys().(*syscall.Stat_t)
	relative := ".pi/agent"
	c.Probe.Store = &taskfleetNativeStore{"pi_agent_dir", &st.Uid, fmt.Sprintf("fs-v1:%d:%d", st.Dev, st.Ino), &relative}
	if got := c.piSettingsStatus(home, st.Uid); got != "present" {
		t.Fatalf("matching native store -> %s", got)
	}
	if got := c.piSettingsStatus(home, st.Uid+1); got != "unavailable" {
		t.Fatalf("different UID -> %s", got)
	}
	for _, harness := range []string{"claude", "codex"} {
		c.Harness = &harness
		if got := c.piSettingsStatus(home, st.Uid); got != "unavailable" {
			t.Fatalf("%s probe routed to Pi Settings: %s", harness, got)
		}
	}
	pi := "pi"
	c.Harness = &pi
	if err := os.Rename(path, path+"-old"); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(path, 0700); err != nil {
		t.Fatal(err)
	}
	if got := c.piSettingsStatus(home, st.Uid); got != "unavailable" {
		t.Fatalf("different inode at the same path -> %s", got)
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(path+"-old", path); err != nil {
		t.Fatal(err)
	}
	if got := c.piSettingsStatus(home, st.Uid); got != "unavailable" {
		t.Fatalf("moved store behind a symlink -> %s", got)
	}
}
