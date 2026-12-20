//go:build linux

package daemon

import "github.com/open-habitat/open-habitat/internal/siterules/installed"

func installedSiteText() string {
	snapshot, err := installed.Read()
	if err != nil {
		// This text guides agents; unlike a capability rule it is not an
		// enforcement check that can deny the person's work.
		return ""
	}
	return snapshot.SiteText
}
