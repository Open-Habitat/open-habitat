//go:build linux

// Package installed reads the root-owned projection without making the policy
// types depend on the host runtime (which also configures the gateway).
package installed

import (
	"errors"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// Read opens the current root-published snapshot on each observation. Callers
// can compare Revision to their last observed revision to reconcile work, but
// must not fall back to cached allowances or defaults on an invalid or
// untrusted snapshot. Keep removal and repair independent of this read.
func Read() (siterules.Snapshot, error) { return read(siterules.Path) }

func read(path string) (siterules.Snapshot, error) {
	data, err := core.ReadOperatorFile(path, siterules.MaxBytes)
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
	// attests to its original facts; only the new offer limit uses a default.
	if old, oldErr := siterules.ParsePreFileOfferSnapshot(data); oldErr == nil {
		return old, nil
	}
	return siterules.Snapshot{}, errors.Join(siterules.ErrUnavailable, err)
}
