package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
)

func TestMicrosoftPinNativeInventory(t *testing.T) {
	env := microsoftEnv(t)
	m := syntheticMicrosoft(t, "person@example.test", "")
	login := msLogin(t, m, env, "")
	key, err := login.Wait(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := login.Commit(t.Context(), key); err != nil {
		t.Fatal(err)
	}
	put := func(relative, text string) {
		t.Helper()
		file := filepath.Join(env.Home, relative)
		if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(text), 0700); err != nil {
			t.Fatal(err)
		}
	}
	put("pin-adapter", `#!/bin/sh
set -eu
[ "$*" = pin-inventory ]
[ -f "$MS365_MCP_TOKEN_CACHE_PATH" ]
[ "$MS365_MCP_EXPECTED_HOME_ACCOUNT_ID" = '`+testHome+`' ]
cat > "$HOME/pin-request"
cat "$HOME/pin-answer"
`)
	env.Config.Tools["microsoft-native"] = filepath.Join(env.Home, "pin-adapter")
	const drive, folder = "drive-0", "selected"
	read := func(ctx context.Context, b *microsoftPinBinding) (microsoftPinBinding, map[string]microsoftPinItem, error) {
		t.Helper()
		return m.microsoftPinInventory(ctx, env, key, drive, folder, b)
	}
	if _, got, err := read(t.Context(), nil); got != nil || err == nil {
		t.Fatalf("inventory without an owned MCP slot: %v, %v", got, err)
	}
	slot := msmcp.NewServer(nil, msmcp.Options{})
	m.mux = slot
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- slot.Serve(ctx, env.Home) }()
	t.Cleanup(func() { cancel(); <-done })
	select {
	case <-slot.Serving():
	case <-time.After(5 * time.Second):
		t.Fatal("MCP slot did not start")
	}
	assertResume := func() {
		t.Helper()
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		resume, err := slot.Pause(ctx)
		if err != nil {
			t.Fatal("native reader did not resume MCP", err)
		}
		resume()
	}
	legacy := "legacy@example.test"
	// This merely discovered alias in another connection is not a writer.
	put(microsoftDir+"/"+legacy+".conf", testMicrosoftRoots("onedrive", "cloud/onedrive/"+legacy))
	const records = `[{"id":"root","kind":2}, {"id":"selected","parent_id":"root","kind":2},
{"id":"outside","parent_id":"root","kind":2}, {"id":"outside-file","parent_id":"outside","kind":1},
{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"old","size":3},
{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"new","size":0}]`
	const answer = `{"state":"ok","local_account_id":"` + testObjectID + `","root_id":"root","records":` + records + `}`
	put("pin-answer", answer)
	binding, members, err := read(t.Context(), nil)
	file := members["file"]
	if err != nil || binding.home != testHome || binding.local != testObjectID || binding.app.TenantID != testTenant ||
		len(members) != 2 || file.name != "File.txt" || file.etag != "new" || file.size == nil || *file.size != 0 {
		t.Fatalf("inventory (%+v, %+v): %v", binding, members, err)
	}
	assertResume()
	if again, _, err := read(t.Context(), &binding); err != nil || again != binding {
		t.Fatal("cannot reuse the immutable binding", err)
	}
	data, err := os.ReadFile(filepath.Join(env.Home, "pin-request"))
	var input map[string]string
	if err != nil || json.Unmarshal(data, &input) != nil || len(input) != 5 || input["home_account_id"] != testHome ||
		input["local_account_id"] != testObjectID || input["tenant_id"] != testTenant || input["drive_id"] != drive ||
		input["client_id"] != binding.app.ClientID {
		t.Fatal("unexpected private selector")
	}
	changed := binding
	changed.app.TenantID = "00000000-0000-4000-8000-0000000000bb"
	if _, got, err := read(t.Context(), &changed); got != nil || !errors.Is(err, errMicrosoftPinBinding) {
		t.Fatalf("tenant rebind: %v, %v", got, err)
	}
	for _, tc := range []struct {
		answer string
		want   error
	}{
		{`{"state":"read_only"}`, errMicrosoftPinBinding},
		{`{"state":"expired"}`, errMicrosoftPinIncomplete},
		{`{"state":"ok","access_token":"must_not_pass"}`, errMicrosoftPinIncomplete},
		{answer + ` {}`, errMicrosoftPinIncomplete},
		{strings.Replace(answer, testObjectID, changed.app.TenantID, 1), errMicrosoftPinBinding},
	} {
		put("pin-answer", tc.answer)
		if result, got, err := read(t.Context(), &binding); result != (microsoftPinBinding{}) || got != nil || !errors.Is(err, tc.want) {
			t.Fatalf("failed batch returned a result or wrong error: %v, %v", got, err)
		}
		assertResume()
	}
	put("pin-answer", answer)
	// The scan cannot prove legacy exclusion when it reaches its read limit.
	initial, err := os.ReadDir(filepath.Join(env.Home, microsoftDir))
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i <= microsoftPinLegacyScanLimit-len(initial); i++ {
		put(filepath.Join(microsoftDir, fmt.Sprintf("extra-%04d", i)), "fixture")
	}
	if _, got, err := read(t.Context(), &binding); got != nil || !errors.Is(err, errMicrosoftPinScanLimit) {
		t.Fatalf("truncated legacy inventory: %v, %v", got, err)
	}
	if err := os.Remove(filepath.Join(env.Home, microsoftDir, "extra-0000")); err != nil {
		t.Fatal(err)
	}
	if _, _, err := read(t.Context(), &binding); err != nil {
		t.Fatal("an exactly-full but complete enumeration must be usable", err)
	}
	if err := os.Remove(filepath.Join(env.Home, microsoftDir, "extra-0001")); err != nil {
		t.Fatal(err)
	}
	// A first pass with just one file (not ready) must already exclude the drive.
	put(microsoftWork(legacy, "onedrive")+"/unfinished.path1.lst", "not finished")
	if _, got, err := read(t.Context(), &binding); got != nil || !errors.Is(err, errMicrosoftPinLegacy) {
		t.Fatalf("legacy overlap: %v, %v", got, err)
	}
}

func TestMicrosoftPinInitialCopyNativeHandoff(t *testing.T) {
	for _, change := range []bool{false, true} {
		name := "stable"
		if change {
			name = "changed-after-transfer"
		}
		t.Run(name, func(t *testing.T) {
			env := microsoftEnv(t)
			m := syntheticMicrosoft(t, "person@example.test", "")
			login := msLogin(t, m, env, "")
			key, err := login.Wait(t.Context())
			if err != nil {
				t.Fatal(err)
			}
			if err := login.Commit(t.Context(), key); err != nil {
				t.Fatal(err)
			}
			slot := msmcp.NewServer(nil, msmcp.Options{})
			m.mux = slot
			ctx, cancel := context.WithCancel(t.Context())
			done := make(chan error, 1)
			go func() { done <- slot.Serve(ctx, env.Home) }()
			t.Cleanup(func() { cancel(); <-done })
			select {
			case <-slot.Serving():
			case <-time.After(5 * time.Second):
				t.Fatal("MCP slot did not start")
			}
			adapter := filepath.Join(env.Home, "pin-adapter")
			mutate := ":"
			if change {
				mutate = `touch "$HOME/changed"`
			}
			script := `#!/bin/sh
set -eu
[ -f "$MS365_MCP_TOKEN_CACHE_PATH" ]
case "$1" in
pin-inventory)
  cat >/dev/null
  version=v1
  if [ -e "$HOME/changed" ]; then version=v2; fi
  printf '{"state":"ok","local_account_id":"` + testObjectID + `","root_id":"root","records":[{"id":"root","kind":2},{"id":"selected","parent_id":"root","kind":2},{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"%s","size":3}]}\n' "$version" ;;
pin-download)
  IFS= read -r request
  case "$request" in *'"item_id":"file"'*'"size":"3"'*) ;; *) exit 1 ;; esac
  printf 'READY\n'
  IFS= read -r go
  [ "$go" = GO ]
  ` + mutate + `
  printf 'DATA\nxyzOK\n' ;;
*) exit 1 ;;
esac
`
			if err := os.WriteFile(adapter, []byte(script), 0700); err != nil {
				t.Fatal(err)
			}
			env.Config.Tools["microsoft-native"] = adapter
			q, err := m.microsoftPinQuote(ctx, env, key, "drive", "selected", nil, microsoftPinSharedDisk)
			if err != nil || q.plan.files != 1 || q.plan.bytes != 3 || q.additional < q.plan.bytes || q.room < q.additional {
				t.Fatalf("bad quote: %+v, %v", q, err)
			}
			err = m.microsoftPinInitialCopy(ctx, env, q, microsoftPinSharedDisk)
			dest := filepath.Join(env.Home, "cloud", q.destination)
			if change {
				if !errors.Is(err, errMicrosoftPinChanged) {
					t.Fatal("metadata changed but copy did not fail", err)
				}
				if _, err := os.Lstat(dest); !errors.Is(err, os.ErrNotExist) {
					t.Fatal("stale snapshot published", err)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if got, err := os.ReadFile(filepath.Join(dest, "File.txt")); err != nil || string(got) != "xyz" {
				t.Fatalf("published bytes: %q, %v", got, err)
			}
		})
	}
}

func TestMicrosoftPinInventoryDoesNotWaitBehindNativeWriter(t *testing.T) {
	m := &microsoft{}
	m.native.Lock()
	defer m.native.Unlock()
	result := make(chan error, 1)
	go func() {
		_, _, err := m.microsoftPinInventory(t.Context(), Env{}, testName, "drive", "folder", nil)
		result <- err
	}()
	select {
	case err := <-result:
		if !errors.Is(err, errMicrosoftPinIncomplete) {
			t.Fatal("busy inventory error", err)
		}
	case <-time.After(time.Second):
		t.Fatal("inventory blocked behind the native writer")
	}
}
