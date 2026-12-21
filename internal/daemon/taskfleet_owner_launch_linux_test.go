//go:build linux

package daemon

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestTaskfleetOwnerProfileUsesGuardedHome(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires an unprivileged daemon account")
	}
	home := t.TempDir()
	guard := filepath.Join(home, "guard")
	b, err := os.ReadFile("testdata/taskfleet-0330-capabilities-qualified.json")
	if err != nil {
		t.Fatal(err)
	}
	fixture := filepath.Join(home, "reply.json")
	if err := os.WriteFile(fixture, b, 0600); err != nil {
		t.Fatal(err)
	}
	program := `#!/bin/sh
set -eu
[ "$#" = 4 ] && [ "$1" = run ] && [ "$2" = capabilities ] && [ "$3" = --profile=chat ] && [ "$4" = --json ]
[ "$HOME" = "$PWD" ] && [ "$TASKFLEET_HOME" = "$HOME/.taskfleet" ]
[ -z "${PI_CODING_AGENT_DIR:-}${NODE_OPTIONS:-}" ]
exec /bin/cat "$HOME/reply.json"
`
	if err := os.WriteFile(guard, []byte(program), 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("TASKFLEET_HOME", "/not/the/daemon/home")
	t.Setenv("HOME", "/not/the/daemon/home")
	t.Setenv("PI_CODING_AGENT_DIR", "/other/pi")
	t.Setenv("NODE_OPTIONS", "unexpected")
	got, err := runTaskfleetOwnerPreview(t.Context(), guard, home, os.Geteuid(), "chat")
	if err != nil || got.ExpectedLaunch == nil {
		t.Fatalf("guarded profile: %+v, %v", got, err)
	}
	if _, err := runTaskfleetOwnerPreview(t.Context(), "guard", home, os.Geteuid(), "chat"); !errors.Is(err, errTaskfleetOwnerUnavailable) {
		t.Fatalf("non-absolute guard did not fail closed: %v", err)
	}
	alias := filepath.Join(t.TempDir(), "other-home")
	if err := os.Symlink(home, alias); err != nil {
		t.Fatal(err)
	}
	if _, err := runTaskfleetOwnerPreview(t.Context(), guard, alias, os.Geteuid(), "chat"); !errors.Is(err, errTaskfleetOwnerUnavailable) {
		t.Fatalf("symlink home did not fail closed: %v", err)
	}
	extra := strings.Replace(string(b), `"automated_input":`, `"new_field":true,"automated_input":`, 1)
	if err := os.WriteFile(fixture, []byte(extra), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := runTaskfleetOwnerPreview(t.Context(), guard, home, os.Geteuid(), "chat"); !errors.Is(err, errTaskfleetOwnerUnavailable) {
		t.Fatalf("unsupported preview did not map to unavailable: %v", err)
	}
	if err := os.WriteFile(fixture, make([]byte, (64<<10)+1), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := runTaskfleetOwnerPreview(t.Context(), guard, home, os.Geteuid(), "chat"); !errors.Is(err, errTaskfleetOwnerUnavailable) {
		t.Fatalf("oversized profile reply did not fail closed: %v", err)
	}
}

// The opt-in conversation smoke can run this while its synthetic Pi profile
// and native directory still exist, without any real account settings.
func TestTaskfleetOwnerGuardedRealProbe(t *testing.T) {
	guard := os.Getenv("OH_TEST_TASKFLEET_PROBE_GUARD")
	if guard == "" {
		t.Skip("requires the real guarded router and live loopback fixture home")
	}
	home := os.Getenv("OH_TEST_TASKFLEET_PROBE_HOME")
	got, err := runTaskfleetOwnerPreview(t.Context(), guard, home, os.Geteuid(), "chat")
	if err != nil || !got.ExpectedLaunchSupported || got.ExpectedLaunch == nil || got.piSettingsProbeStatus(home, uint32(os.Geteuid())) != "present" {
		t.Fatalf("real TLS-free loopback fixture probe: %+v, %v", got, err)
	}
}

const ownerTrialPolicy = `{
  "schema_version":1,
  "architecture":"amd64",
  "profile":"habitat-owner",
  "executable_path":"/opt/pi/pi",
  "executable_sha256":"751cbf0ae60a3783a90c9490798cfdd79fa2e49fda1125ea8a87658af6a1b4f2",
  "provider":"smoke",
  "model":"local-smoke"
}`

func TestTaskfleetOwnerPolicy(t *testing.T) {
	good, err := decodeTaskfleetOwnerPolicy([]byte(ownerTrialPolicy), "amd64")
	if err != nil || good.Profile != "habitat-owner" || good.ExecutablePath != "/opt/pi/pi" || good.Model != "local-smoke" {
		t.Fatalf("policy: %+v, %v", good, err)
	}
	if _, err := decodeTaskfleetOwnerPolicy([]byte(ownerTrialPolicy), "arm64"); err == nil {
		t.Fatal("an amd64 approval qualified a different architecture")
	}
	for _, source := range []string{
		strings.Replace(ownerTrialPolicy, `"architecture":`, `"extra":true,"architecture":`, 1),
		strings.Replace(ownerTrialPolicy, `"model":`, `"model":"other","model":`, 1),
		strings.Replace(ownerTrialPolicy, `"/opt/pi/pi"`, `"pi"`, 1),
		strings.Replace(ownerTrialPolicy, `"/opt/pi/pi"`, `"/opt/pi/../pi"`, 1),
		strings.Replace(ownerTrialPolicy, `"local-smoke"`, `"smoke/other"`, 1),
		strings.Replace(ownerTrialPolicy, `"amd64"`, `null`, 1),
		ownerTrialPolicy + `{}`,
	} {
		if _, err := decodeTaskfleetOwnerPolicy([]byte(source), "amd64"); err == nil {
			t.Fatalf("accepted invalid policy: %s", source)
		}
	}
}

func TestTaskfleetOwnerLaunchIsIndependentOfProfile(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires an unprivileged daemon account")
	}
	p, err := decodeTaskfleetOwnerPolicy([]byte(ownerTrialPolicy), "amd64")
	if err != nil {
		t.Fatal(err)
	}
	home := t.TempDir()
	store := filepath.Join(home, ".pi", "agent")
	if err := os.MkdirAll(store, 0700); err != nil {
		t.Fatal(err)
	}
	owner := os.Geteuid()
	if err := os.Chmod(filepath.Dir(store), 0770); err != nil {
		t.Fatal(err)
	}
	if _, err := p.expectedLaunch(home, owner); !errors.Is(err, errTaskfleetOwnerUnavailable) {
		t.Fatalf("writable store parent did not fail closed: %v", err)
	}
	if err := os.Chmod(filepath.Dir(store), 0700); err != nil {
		t.Fatal(err)
	}
	expected, err := p.expectedLaunch(home, owner)
	if err != nil {
		t.Fatal(err)
	}
	if expected.NativeStorePath != store || expected.Profile != p.Profile || expected.Model != p.Model || expected.ExecutableSHA256 != p.ExecutableSHA256 || len(expected.Extensions) != 2 {
		t.Fatalf("unexpected preparation: %+v", expected)
	}
	for i, embedded := range [][]byte{processExtension, microsoftPermission} {
		e := expected.Extensions[i]
		b, err := os.ReadFile(e.Path)
		fi, statErr := os.Stat(e.Path)
		if err != nil || statErr != nil || !slices.Equal(b, embedded) || e.SHA256 != fmt.Sprintf("%x", sha256.Sum256(embedded)) || fi.Mode().Perm() != 0600 {
			t.Fatalf("bad embedded hook: %+v, %v, %v", e, err, statErr)
		}
	}
	replay, err := p.expectedLaunch(home, owner)
	if err != nil || !slices.Equal(expected.Extensions, replay.Extensions) {
		t.Fatalf("prepared paths not stable: %+v, %v", replay, err)
	}
	pi := "pi"
	view := taskfleetCapabilities{Profile: p.Profile, Harness: &pi, Interactive: true, ConversationPolicy: "manual_only", ExpectedLaunchSupported: true, ExpectedLaunch: replay}
	if !view.matchesExpectedLaunch(expected) {
		t.Fatal("matching preview refused")
	}
	replay.Model = "wrong"
	if view.matchesExpectedLaunch(expected) || expected.Model != p.Model {
		t.Fatal("preview replaced the independently approved model")
	}
	replay.Model = expected.Model
	slices.Reverse(replay.Extensions)
	if view.matchesExpectedLaunch(expected) {
		t.Fatal("accepted the right hooks in the wrong order")
	}
	slices.Reverse(replay.Extensions)
	view.AutomatedInput = true
	if view.matchesExpectedLaunch(expected) {
		t.Fatal("an automated input profile qualified the manual route")
	}
	view.AutomatedInput = false
	view.ExpectedLaunch = nil
	if view.matchesExpectedLaunch(expected) {
		t.Fatal("supported but unqualified preview accepted")
	}

	changed := expected.Extensions[0].Path
	if err := os.WriteFile(changed, []byte("different bytes"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := p.expectedLaunch(home, owner); err == nil {
		t.Fatal("changed hook accepted")
	}
	if b, err := os.ReadFile(changed); err != nil || string(b) != "different bytes" {
		t.Fatal("changed hook was overwritten")
	}
	if err := os.Remove(changed); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(expected.Extensions[1].Path, changed); err != nil {
		t.Fatal(err)
	}
	if _, err := p.expectedLaunch(home, owner); err == nil {
		t.Fatal("symlink in hook slot accepted")
	}
	if err := os.Remove(changed); err != nil {
		t.Fatal(err)
	}
	if _, err := p.expectedLaunch(home, owner); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(store, store+"-old"); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(store+"-old", store); err != nil {
		t.Fatal(err)
	}
	if _, err := p.expectedLaunch(home, owner); err == nil {
		t.Fatal("symlink store accepted")
	}
}
