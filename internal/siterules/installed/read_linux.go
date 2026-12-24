//go:build linux

// Package installed reads the root-owned projection without making the policy
// types depend on the host runtime (which also configures the gateway).
package installed

import (
	"errors"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// Read opens the current root-published snapshot on each observation. Callers
// can compare Revision to their last observed revision to reconcile work, but
// must not fall back to cached allowances or defaults on an invalid or
// untrusted snapshot. Keep removal and repair independent of this read.
func Read() (siterules.Snapshot, error) { return read(siterules.Path) }

// ToolRules applies the catalog defaults only for a predecessor snapshot or
// an installation that has never required a rule publication.
func ToolRules() (siterules.BrowserMode, bool, bool, bool) {
	facts, err := Read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		err = nil
	}
	return siterules.ToolRules(facts, err)
}

func read(path string) (siterules.Snapshot, error) {
	return readWith(path, core.ReadOperatorFile)
}

func readWith(path string, open func(string, int64) ([]byte, error)) (siterules.Snapshot, error) {
	data, err := open(path, siterules.MaxBytes)
	if errors.Is(err, core.ErrOperatorFileMissing) {
		// Only absence of both files permits an older installation's
		// fallback. An unreadable marker does not establish absence.
		_, requiredErr := open(filepath.Join(filepath.Dir(path), siterules.RequiredName), 16)
		if !errors.Is(requiredErr, core.ErrOperatorFileMissing) {
			return siterules.Snapshot{}, siterules.ErrUnavailable
		}
	}
	if err != nil {
		return siterules.Snapshot{}, errors.Join(siterules.ErrUnavailable, err)
	}
	return parseRuntimeSnapshot(data)
}

func parseRuntimeSnapshot(data []byte) (siterules.Snapshot, error) {
	snapshot, err := siterules.ParseSnapshot(data)
	if err == nil {
		return snapshot, nil
	}
	// Upgrade does not publish rules. An intact predecessor catalog still
	// attests to its original facts; only rules it predates use a default.
	if old, oldErr := siterules.ParseEarlierSnapshot(data); oldErr == nil {
		return old, nil
	}
	return siterules.Snapshot{}, errors.Join(siterules.ErrUnavailable, err)
}
