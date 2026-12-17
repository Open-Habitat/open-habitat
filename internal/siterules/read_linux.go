//go:build linux

package siterules

import (
	"errors"

	"github.com/open-habitat/open-habitat/internal/core"
)

// Read opens the current root-published snapshot on each observation. Callers
// can compare Revision to their last observed revision to reconcile work, but
// must not fall back to a cached allowance or defaults on error. Keep removal
// and repair independent of this read.
func Read() (Snapshot, error) { return read(Path) }

func read(path string) (Snapshot, error) {
	data, err := core.ReadOperatorFile(path, MaxBytes)
	if err != nil {
		return Snapshot{}, errors.Join(ErrUnavailable, err)
	}
	snapshot, err := ParseSnapshot(data)
	if err != nil {
		return Snapshot{}, errors.Join(ErrUnavailable, err)
	}
	return snapshot, nil
}
