//go:build linux

package siterules

import (
	"errors"

	"github.com/open-habitat/open-habitat/internal/core"
)

// Read opens the current root-published snapshot on each observation. Callers
// can compare Revision to their last observed revision to reconcile work, but
// must not fall back to cached allowances or defaults on an invalid or
// untrusted snapshot. Keep removal and repair independent of this read.
func Read() (Snapshot, error) { return read(Path) }

func read(path string) (Snapshot, error) {
	data, err := core.ReadOperatorFile(path, MaxBytes)
	if err != nil {
		return Snapshot{}, errors.Join(ErrUnavailable, err)
	}
	return parseRuntimeSnapshot(data)
}

func parseRuntimeSnapshot(data []byte) (Snapshot, error) {
	snapshot, err := ParseSnapshot(data)
	if err == nil {
		return snapshot, nil
	}
	// Upgrade does not publish rules. An intact predecessor catalog still
	// attests to its original facts; only the new offer limit uses a default.
	if old, oldErr := ParsePreFileOfferSnapshot(data); oldErr == nil {
		return old, nil
	}
	return Snapshot{}, errors.Join(ErrUnavailable, err)
}
