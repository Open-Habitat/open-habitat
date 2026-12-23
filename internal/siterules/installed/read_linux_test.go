//go:build linux

package installed

import (
	"encoding/json"
	"errors"
	"os"
	"os/user"
	"path/filepath"
	"syscall"
	"testing"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestMissingSnapshotFallsBackOnlyBeforeRulesAreRequired(t *testing.T) {
	for _, tc := range []struct {
		name      string
		markerErr error
		legacy    bool
	}{
		{"older installation", core.ErrOperatorFileMissing, true},
		{"initialized installation", nil, false},
		{"marker cannot be trusted", syscall.EACCES, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, err := readWith(siterules.Path, func(path string, _ int64) ([]byte, error) {
				if path == siterules.Path {
					return nil, core.ErrOperatorFileMissing
				}
				if path != filepath.Join(filepath.Dir(siterules.Path), siterules.RequiredName) {
					t.Fatal(path)
				}
				return nil, tc.markerErr
			})
			if !errors.Is(err, siterules.ErrUnavailable) || errors.Is(err, core.ErrOperatorFileMissing) != tc.legacy {
				t.Fatal(err)
			}
		})
	}
}

func TestRuntimeSnapshotBeforeFileOfferRule(t *testing.T) {
	const predecessor = `{"version":1,"revision":7,"entries":[
		{"for":"everyone","id":"editor.extensions","value":"gallery","source":"default"},
		{"for":"everyone","id":"public_links","value":0,"source":"default"},
		{"for":"everyone","id":"scheduled_runs","value":3,"source":"declared"}
	]}`
	snapshot, err := parseRuntimeSnapshot([]byte(predecessor))
	if err != nil || snapshot.Revision != 7 || len(snapshot.Entries) != 3 || string(snapshot.Entries[2].Value) != "3" || snapshot.Entries[2].Source != siterules.Declared {
		t.Fatalf("predecessor facts: %+v %v", snapshot, err)
	}
	if limit, err := snapshot.FileOfferLimit(); err != nil || limit != 512<<20 {
		t.Fatalf("predecessor offer limit: %d %v", limit, err)
	}

	// A same-sized catalog missing a different fact does not qualify as a
	// predecessor, even if its offer limit is valid.
	snapshot.Entries[1] = siterules.Fact{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.FileOfferMaxBytes}, Value: json.RawMessage(`1073741824`)}, Source: siterules.Declared}
	data, err := json.Marshal(snapshot)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := parseRuntimeSnapshot(data); !errors.Is(err, siterules.ErrUnavailable) {
		t.Fatalf("accepted a snapshot missing public_links: %v", err)
	}
	snapshot.Entries = append(snapshot.Entries, siterules.Fact{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.PublicLinks}, Value: json.RawMessage(`0`)}, Source: siterules.Default})
	data, err = json.Marshal(snapshot)
	if err != nil {
		t.Fatal(err)
	}
	snapshot, err = parseRuntimeSnapshot(data)
	if err != nil {
		t.Fatal(err)
	}
	if limit, err := snapshot.FileOfferLimit(); err != nil || limit != 1<<30 {
		t.Fatalf("published offer limit: %d %v", limit, err)
	}
}

func TestReadRejectsUntrustedOrUnavailableFacts(t *testing.T) {
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	dir, err := os.MkdirTemp(u.HomeDir, "site-rules-reader-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(dir) })
	path := filepath.Join(dir, "site-rules.json")
	rows, _ := siterules.Resolve(siterules.EmptyDeclarations(), siterules.EmptyBrowser())
	snapshot := siterules.Snapshot{Version: siterules.Version, Revision: 1, Entries: rows}
	valid, _ := json.Marshal(snapshot)
	deny := func(path string) error {
		t.Helper()
		if result, err := read(path); result.Revision != 0 || !errors.Is(err, siterules.ErrUnavailable) {
			t.Fatalf("%s: %+v %v", path, result, err)
		} else {
			return err
		}
		return nil
	}
	missing := deny(path)
	if err := os.WriteFile(path, valid, 0600); err != nil {
		t.Fatal(err)
	}
	if os.Geteuid() != 0 {
		deny(path) // a gateway/daemon-owned file, however well formed, is not policy
		return
	}
	if !errors.Is(missing, core.ErrOperatorFileMissing) {
		t.Fatal(missing)
	}
	if s, err := read(path); err != nil || s.Revision != 1 {
		t.Fatalf("%+v %v", s, err)
	}
	stage := filepath.Join(dir, ".next")
	write := func(b []byte) {
		t.Helper()
		if err := os.WriteFile(stage, b, 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Rename(stage, path); err != nil {
			t.Fatal(err)
		}
	}
	snapshot.Revision++
	newer, _ := json.Marshal(snapshot)
	write(newer)
	if s, err := read(path); err != nil || s.Revision != 2 {
		t.Fatalf("%+v %v", s, err)
	}
	snapshot.Version++
	skew, _ := json.Marshal(snapshot)
	write(skew)
	if err := deny(path); !errors.Is(err, siterules.ErrVersion) {
		t.Fatal(err)
	}
	write([]byte("{"))
	deny(path)
	write(valid)
	if err := os.Chmod(path, 0666); err != nil {
		t.Fatal(err)
	}
	deny(path)
	write(valid)
	t.Run("non-root leaf under trusted parents", func(t *testing.T) {
		if err := os.Chmod(path, 0644); err != nil {
			t.Fatal(err)
		}
		if err := os.Chown(path, 1, -1); err != nil {
			if errors.Is(err, syscall.EPERM) || errors.Is(err, syscall.EINVAL) {
				t.Skip("requires CHOWN and a second mapped UID")
			}
			t.Fatal(err)
		}
		deny(path)
	})
	write(valid)
	if err := os.Link(path, stage); err != nil {
		t.Fatal(err)
	}
	deny(path)
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(stage, path); err != nil {
		t.Fatal(err)
	}
	deny(path)
	if err := os.Symlink(dir, filepath.Join(dir, "alias")); err != nil {
		t.Fatal(err)
	}
	deny(filepath.Join(dir, "alias", ".next"))
}
