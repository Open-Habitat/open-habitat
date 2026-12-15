package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"golang.org/x/sys/unix"
)

func TestMicrosoftPinDownloadHandoff(t *testing.T) {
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
	n, err := microsoftReadNative(env, key)
	if err != nil {
		t.Fatal(err)
	}
	app, level, reason, ok := microsoftAccountApp(env, key, n)
	if !ok || reason != "" {
		t.Fatal("synthetic registration is not ready")
	}
	b := microsoftPinBinding{app: app, level: level, home: testHome, local: testObjectID, drive: "drive", folder: "folder"}
	size := uint64(3)
	item := microsoftPinItem{id: "file", parentID: "folder", kind: microsoftPinFile, size: &size, etag: `"version"`}
	adapter := filepath.Join(env.Home, "pin-download")
	env.Config.Tools["microsoft-native"] = adapter
	put := func(body string) {
		t.Helper()
		if err := os.WriteFile(adapter, []byte(`#!/bin/sh
set -eu
[ "$*" = pin-download ]
[ -f "$MS365_MCP_TOKEN_CACHE_PATH" ]
IFS= read -r request
case "$request" in *'"item_id":"file"'*'"size":"3"'*) ;; *) exit 1 ;; esac
`+body), 0700); err != nil {
			t.Fatal(err)
		}
	}
	const accepted = `printf 'READY\n'
IFS= read -r go
[ "$go" = GO ]
if IFS= read -r extra; then exit 1; fi
`
	put(accepted + `printf 'DATA\nxyzOK\n'`)
	if _, err := m.microsoftPinDownload(t.Context(), env, key, b, item, io.Discard); !errors.Is(err, errMicrosoftPinBinding) {
		t.Fatal("download without slot ownership", err)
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
		if !m.native.TryLock() {
			t.Fatal("native mutex still held")
		}
		m.native.Unlock()
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		resume, err := slot.Pause(ctx)
		if err != nil {
			t.Fatal("MCP slot still paused", err)
		}
		resume()
	}
	var stage strings.Builder
	digest, err := m.microsoftPinDownload(t.Context(), env, key, b, item, microsoftPinTestWriter(func(p []byte) (int, error) {
		assertResume()
		return stage.Write(p)
	}))
	if want := sha256.Sum256([]byte("xyz")); err != nil || digest != want || stage.String() != "xyz" {
		t.Fatalf("stage %q, digest %x, error %v", stage.String(), digest, err)
	}
	for _, tc := range []struct{ child, staged string }{
		{`printf 'DATA\nxyzOK\n'`, ""},
		{accepted + `printf 'DATA\nxy'`, "xy"},
		{accepted + `printf 'DATA\nxyz'`, "xyz"},
		{accepted + `printf 'DATA\nxyzOK\nextra'`, "xyz"},
		{accepted + `printf 'DATA\nxyzOK\n'; exit 1`, "xyz"},
	} {
		put(tc.child)
		stage.Reset()
		digest, err := m.microsoftPinDownload(t.Context(), env, key, b, item, &stage)
		if digest != ([sha256.Size]byte{}) || !errors.Is(err, errMicrosoftPinIncomplete) || stage.String() != tc.staged {
			t.Fatalf("failed batch staged %q, %x, %v", stage.String(), digest, err)
		}
		assertResume()
	}
	put(accepted + `printf 'DATA\nxyzOK\n'`)
	for _, written := range []int{0, 3} {
		if digest, err := m.microsoftPinDownload(t.Context(), env, key, b, item, microsoftPinTestWriter(func(p []byte) (int, error) {
			return min(written, len(p)), unix.EDQUOT
		})); digest != ([sha256.Size]byte{}) || !errors.Is(err, unix.EDQUOT) {
			t.Fatalf("quota failure after %d bytes: %x, %v", written, digest, err)
		}
	}
	put(accepted + `printf 'DATA\nxyz'; exec sleep 60`)
	transfer, stopTransfer := context.WithCancel(t.Context())
	defer stopTransfer()
	if digest, err := m.microsoftPinDownload(transfer, env, key, b, item, microsoftPinTestWriter(func(p []byte) (int, error) {
		stopTransfer()
		return len(p), nil
	})); digest != ([sha256.Size]byte{}) || !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled transfer %x, %v", digest, err)
	}
	assertResume()
	const fetchPrelude = `#!/bin/sh
set -eu
[ "$*" = pin-fetch ]
IFS= read -r request
case "$request" in *'"item_id":"file"'*) ;; *) exit 1 ;; esac
` + accepted + `printf '%s\nDATA\nxyz' '{"local_account_id":"` + testObjectID + `","etag":"v1","size":3}'
`
	catalog := &Catalog{env: env, pinPolicy: microsoftPinSharedDisk}
	binding, err := microsoftBinding(env, key)
	if err != nil {
		t.Fatal(err)
	}
	parent := filepath.Join(env.Home, microsoftFetchRoot(key), "site")
	if err := os.MkdirAll(parent, 0755); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(parent, "alternate.txt")
	args, _ := json.Marshal(map[string]string{"target": "/drives/drive/items/file/content", "outputPath": file})
	if err := os.WriteFile(adapter, []byte(fetchPrelude), 0700); err != nil {
		t.Fatal(err)
	}
	if got := catalog.microsoftFetch(m, t.Context(), binding, args); got != nil {
		t.Fatal("incomplete fetch produced a result", got)
	}
	if _, err := os.Lstat(file); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("incomplete fetch published a name", err)
	}
	if err := os.WriteFile(adapter, []byte(fetchPrelude+`printf 'OK\n'`), 0700); err != nil {
		t.Fatal(err)
	}
	if got := catalog.microsoftFetch(m, t.Context(), binding, args); got == nil || got.(map[string]any)["isError"] != false {
		t.Fatal("verified fetch failed", got)
	}
	fd, err := unix.Open(parent, unix.O_DIRECTORY|unix.O_RDONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(fd)
	receipt, err := microsoftReadFetchReceipt(fd, "alternate.txt", true)
	digest = sha256.Sum256([]byte("xyz"))
	if err != nil || receipt.Digest != hex.EncodeToString(digest[:]) || receipt.ETag != "v1" || receipt.Item != "file" ||
		receipt.Identity != microsoftFetchIdentity(key, b) || receipt.Path != microsoftFetchRoot(key)+"/site/alternate.txt" {
		t.Fatal("incorrect fetch receipt", receipt, err)
	}
	assertResume()
	const createPrelude = `#!/bin/sh
set -eu
[ "$*" = pin-create ]
IFS= read -r request
case "$request" in *'"name":"New.txt"'*'"size":"3"'*) ;; *) exit 1 ;; esac
printf 'READY\n'
IFS= read -r go
[ "$go" = GO ]
printf 'INPUT\n'
[ "$(dd bs=1 count=3 2>/dev/null)" = xyz ]
`
	for _, tc := range []struct {
		child     string
		committed bool
		failure   error
	}{
		{"exit 1\n", false, errMicrosoftPinIncomplete},
		{`printf 'COMMIT\n'
IFS= read -r ack
[ "$ack" = GO ]
printf '%s\nOK\n' '{"id":"new","etag":"v1"}'`, true, nil},
	} {
		if err := os.WriteFile(adapter, []byte(createPrelude+tc.child), 0o700); err != nil {
			t.Fatal(err)
		}
		marked := false
		entry, err := m.microsoftPinSendCreate(t.Context(), env, key, b, microsoftPinCreation{Path: "New.txt", Parent: "folder", File: microsoftPinLocalFile{3, strings.Repeat("a", 64)}}, strings.NewReader("xyz"), func() error {
			assertResume()
			marked = true
			return nil
		})
		if marked != tc.committed || !errors.Is(err, tc.failure) || (err == nil && (entry.ID != "new" || entry.Version != "v1")) {
			t.Fatal(marked, entry, err)
		}
	}
}

type microsoftPinTestWriter func([]byte) (int, error)

func (w microsoftPinTestWriter) Write(p []byte) (int, error) { return w(p) }
