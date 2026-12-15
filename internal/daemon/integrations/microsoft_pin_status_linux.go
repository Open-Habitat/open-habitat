package integrations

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
