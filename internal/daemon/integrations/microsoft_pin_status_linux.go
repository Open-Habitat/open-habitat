package integrations

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"

	"golang.org/x/sys/unix"
)

// A transaction keeps the same private directory through keep, remove and
// archive. The next pin gets a new directory, even if it quotes the same
// folder and destination. The browser need not see its filesystem identity.
func microsoftPinTransaction(state int) (string, error) {
	var st unix.Stat_t
	if err := unix.Fstat(state, &st); err != nil {
		return "", err
	}
	sum := sha256.Sum256(fmt.Appendf(nil, "%d:%d", st.Dev, st.Ino))
	return hex.EncodeToString(sum[:16]), nil
}

func microsoftPinCheckTransaction(home, state int, key, expected string) error {
	if state < 0 {
		fd, err := microsoftPinStateDir(home, key, false)
		if err != nil {
			return errMicrosoftPinChanged
		}
		defer unix.Close(fd)
		state = fd
	}
	actual, err := microsoftPinTransaction(state)
	if err != nil || actual != expected {
		return errMicrosoftPinChanged
	}
	return nil
}

// Counts describe the inputs observed at the start of the last successful
// reconciliation, not a live scan or progress estimate. A pass that did work
// does not prove that the work is finished; a later quiet pass can do that.
type microsoftPinPassSummary struct {
	Pending  int `json:"pending"`
	Separate int `json:"separate"`
}

func microsoftPinSummarize(observed microsoftPinObservation, local microsoftPinLocalTree, common map[string]microsoftPinCommonFile, retained []microsoftPinRetained) microsoftPinPassSummary {
	var summary microsoftPinPassSummary
	matchedNames := 0
	for _, entry := range observed.Entries {
		file, isFile := local.Files[entry.Path]
		exists := local.Names[microsoftPinPathKey(entry.Path)] == entry.Path
		if exists {
			matchedNames++
		}
		if entry.Version == "" {
			if !exists || isFile {
				summary.Pending++
			}
			continue
		}
		baseline := common[entry.ID]
		if !isFile || entry != baseline.entry || file.Digest != baseline.digest || baseline.receiptOnly {
			summary.Pending++
		}
	}
	summary.Pending += len(local.Names) - matchedNames
	// Unsupported entries cannot establish convergence. Some also appear
	// in Names, so count them only if no other discrepancy was detected.
	if summary.Pending == 0 {
		summary.Pending = len(local.Blocked)
	}
	for _, copy := range retained {
		if copy.Changed {
			summary.Separate++
		}
	}
	return summary
}
