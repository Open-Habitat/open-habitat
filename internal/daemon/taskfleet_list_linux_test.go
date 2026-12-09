//go:build linux

package daemon

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDecodeTaskfleetRunList(t *testing.T) {
	const valid = `{"data":{"runs":[{"run_id":"first"},{"run_id":"last"}]},"warnings":["one"],"schema_version":1}`
	runs, warned, ok := decodeTaskfleetRunList(strings.NewReader(valid))
	if !ok || !warned || len(runs) != 2 || runs[0].ID != "first" || runs[1].ID != "last" {
		t.Fatalf("valid list: %v %v %v", runs, warned, ok)
	}
	if rows, _, ok := decodeTaskfleetRunList(strings.NewReader(`{"schema_version":1,"data":{"runs":[]}}`)); !ok || rows == nil || len(rows) != 0 {
		t.Fatal("an empty array is a complete inventory")
	}
	for name, raw := range map[string]string{
		"truncated":      valid[:len(valid)-1],
		"extra value":    valid + ` {}`,
		"wrong schema":   strings.Replace(valid, `"schema_version":1`, `"schema_version":2`, 1),
		"missing runs":   `{"schema_version":1,"data":{}}`,
		"null runs":      `{"schema_version":1,"data":{"runs":null}}`,
		"duplicate":      `{"schema_version":1,"data":{"runs":[],"runs":[]}}`,
		"oversized row":  `{"schema_version":1,"data":{"runs":[{"title":"` + strings.Repeat("a", taskfleetReadLimit) + `"}]}}`,
		"oversized tail": valid + strings.Repeat(" ", taskfleetReadLimit) + `{}`,
	} {
		t.Run(name, func(t *testing.T) {
			if runs, warned, ok := decodeTaskfleetRunList(strings.NewReader(raw)); ok || warned || runs != nil {
				t.Fatal("invalid list must not publish even its valid prefix")
			}
		})
	}
}

func TestTaskfleetRunListRequiresSuccessfulExit(t *testing.T) {
	home := t.TempDir()
	bin := filepath.Join(home, ".local", "bin", "taskfleet")
	if err := os.MkdirAll(filepath.Dir(bin), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(bin, []byte("#!/bin/sh\nprintf '%s' '{\"schema_version\":1,\"data\":{\"runs\":[]}}'\nexit 1\n"), 0700); err != nil {
		t.Fatal(err)
	}
	if runs, ok := listTaskfleetRuns(t.Context(), home); ok || runs != nil {
		t.Fatal("failed command must not be interpreted as a known-empty inventory")
	}
}
