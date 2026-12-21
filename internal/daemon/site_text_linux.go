//go:build linux

package daemon

import (
	"strings"

	"github.com/open-habitat/open-habitat/internal/siterules/installed"
)

func installedSiteText() string {
	snapshot, err := installed.Read()
	if err != nil {
		// This text guides agents; unlike a capability rule it is not an
		// enforcement check that can deny the person's work.
		return ""
	}
	return snapshot.SiteText
}

func sitePromptAddendum(guide, text string) string {
	return strings.TrimRight(guide, "\n") + "\n\n## Site text\n\nThe site administrator wrote this for people and agents in every workspace. If a request conflicts with it, tell the person before continuing.\n\n" + text + "\n\n"
}

// NativeSitePrompt is the shipped standalone Pi launcher's read-only hook.
// It has no workspace or person input: only the site-wide publication is
// shared. Pi discovers personal and workspace instructions as its own UID.
func NativeSitePrompt() string {
	text := installedSiteText()
	if text == "" {
		return ""
	}
	// The browser guide describes tools that require a browser-owned session.
	const guide = `# Open Habitat environment

You are running the Open Habitat release's Pi on a shared server as the person's own Linux user. This session is not controlled by the browser. Workspaces are ordinary directories; honor the instructions in the workspace you are working in.`
	return sitePromptAddendum(guide, text)
}
