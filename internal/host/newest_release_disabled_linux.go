//go:build linux && !newest_release_trial

package host

import (
	"errors"
	"os"
	"strings"
)

// A build that cannot interpret trial receipts must not remove their payloads.
func trialPayloadPaths(prefix string, owner uint32) ([]string, error) {
	if prefix != installPrefix || owner != 0 {
		return nil, nil
	}
	entries, err := os.ReadDir(operationDir)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	for _, e := range entries {
		if strings.HasSuffix(e.Name(), "-trial-switch.json") || strings.HasSuffix(e.Name(), "-trial-switch.json.next") {
			return nil, ErrRecovery
		}
	}
	return nil, err
}
