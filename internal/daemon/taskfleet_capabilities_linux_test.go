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
		if got.ExpectedLaunchSupported || got.ExpectedLaunch != nil {
			t.Fatal("an old reply must not imply launch binding support")
		}
		if got.piSettingsProbeStatus(t.TempDir(), uint32(os.Geteuid())) != "unavailable" {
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

func TestTaskfleetLaunchCapability(t *testing.T) {
	// Captured through the guarded 0.33.0 router using standalone Pi and a
	// loopback model. Only paths and filesystem identity were normalized.
	read := func(name string) []byte {
		t.Helper()
		b, err := os.ReadFile("testdata/taskfleet-0330-capabilities-" + name + ".json")
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	b := read("qualified")
	got, err := decodeTaskfleetCapabilities(b, "chat")
	if err != nil || !got.ExpectedLaunchSupported || got.ExpectedLaunch == nil {
		t.Fatalf("qualified launch: %+v, %v", got, err)
	}
	tuple := got.ExpectedLaunch
	if tuple.Harness != "pi" || tuple.Profile != "chat" || tuple.ExecutablePath != "/opt/pi/pi" ||
		tuple.ExecutableSHA256 != "751cbf0ae60a3783a90c9490798cfdd79fa2e49fda1125ea8a87658af6a1b4f2" ||
		tuple.Provider != "smoke" || tuple.Model != "local-smoke" || tuple.NativeStorePath != "/home/alice/.pi/agent" ||
		tuple.ExtensionLaunchIdentity == nil || *tuple.ExtensionLaunchIdentity != "open-habitat" || len(tuple.Extensions) != 3 {
		t.Fatalf("wrong tuple: %+v", tuple)
	}
	for i, name := range []string{"dialog.mjs", "process-extension.mjs", "microsoft-permission.mjs"} {
		if tuple.Extensions[i].Path != "/home/alice/private/"+name || len(tuple.Extensions[i].SHA256) != 64 {
			t.Fatalf("wrong ordered extension at %d: %+v", i, tuple.Extensions[i])
		}
	}
	// The upstream contract also permits a null extension launch identity.
	withoutIdentity := strings.Replace(string(b), `"extension_launch_identity": "open-habitat"`, `"extension_launch_identity": null`, 1)
	got, err = decodeTaskfleetCapabilities([]byte(withoutIdentity), "chat")
	if err != nil || got.ExpectedLaunch == nil || got.ExpectedLaunch.ExtensionLaunchIdentity != nil {
		t.Fatalf("null launch identity: %+v, %v", got, err)
	}
	got, err = decodeTaskfleetCapabilities(read("unqualified"), "chat")
	if err != nil || !got.ExpectedLaunchSupported || got.ExpectedLaunch != nil || got.NativeSignIn != "unknown" {
		t.Fatalf("supported but unqualified launch: %+v, %v", got, err)
	}
	for _, bad := range []string{
		strings.Replace(string(b), `"executable_path":`, `"extra":true,"executable_path":`, 1),
		strings.Replace(string(b), `"path":`, `"extra":true,"path":`, 1),
		strings.Replace(string(b), `"expected_launch_supported": true`, `"expected_launch_supported": "true"`, 1),
	} {
		if bad == string(b) {
			t.Fatal("fixture did not exercise the mutation")
		}
		if _, err := decodeTaskfleetCapabilities([]byte(bad), "chat"); err == nil {
			t.Fatal("accepted an invalid launch capability")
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
	if got := c.piSettingsProbeStatus(home, st.Uid); got != "present" {
		t.Fatalf("matching native store -> %s", got)
	}
	if got := c.piSettingsProbeStatus(home, st.Uid+1); got != "unavailable" {
		t.Fatalf("different UID -> %s", got)
	}
	c.Probe.Store.Kind = "codex_home"
	if got := c.piSettingsProbeStatus(home, st.Uid); got != "unavailable" {
		t.Fatalf("Pi profile with a foreign store kind -> %s", got)
	}
	c.Probe.Store.Kind = "pi_agent_dir"
	for _, harness := range []string{"claude", "codex"} {
		c.Harness = &harness
		if got := c.piSettingsProbeStatus(home, st.Uid); got != "unavailable" {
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
	if got := c.piSettingsProbeStatus(home, st.Uid); got != "unavailable" {
		t.Fatalf("different inode at the same path -> %s", got)
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(path+"-old", path); err != nil {
		t.Fatal(err)
	}
	if got := c.piSettingsProbeStatus(home, st.Uid); got != "unavailable" {
		t.Fatalf("moved store behind a symlink -> %s", got)
	}
}

// A real smoke can hand off the verbatim reply while its disposable native
// directory still exists. Do not configure this against an account's real home.
func TestTaskfleetPiSettingsRealProbe(t *testing.T) {
	if os.Getenv("OH_TEST_TASKFLEET_PROBE") == "" {
		t.Skip("requires the real Pi smoke reply and its live disposable fixture home")
	}
	b, err := os.ReadFile(os.Getenv("OH_TEST_TASKFLEET_PROBE"))
	if err != nil {
		t.Fatal(err)
	}
	got, err := decodeTaskfleetCapabilities(b, "chat")
	if err != nil {
		t.Fatal(err)
	}
	if status := got.piSettingsProbeStatus(os.Getenv("OH_TEST_TASKFLEET_PROBE_HOME"), uint32(os.Geteuid())); status != "present" {
		t.Fatalf("live disposable Pi probe -> %s", status)
	}
}
