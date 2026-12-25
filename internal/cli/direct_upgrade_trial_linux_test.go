//go:build linux && newest_release_trial

package cli

import (
	"bytes"
	"strings"
	"testing"
	"time"
)

func TestDirectUpgradeTrialFlagsAndHelp(t *testing.T) {
	if !directUpgradeAvailable {
		t.Fatal("tagged build did not enable the direct trial route")
	}
	base := []string{"--direct", "--site", "/etc/open-habitat/site.json", "--dry-run"}
	o, err := parseHostUpgrade(base, true)
	if err != nil || !o.direct || o.metadataDir != "" || !o.selectedAt.IsZero() {
		t.Fatalf("dry-run direct parse: %+v %v", o, err)
	}
	at := "2026-01-02T03:04:05Z"
	o, err = parseHostUpgrade(append(append([]string{}, base...), "--metadata-dir", "/root/release-inputs/metadata", "--asset-dir", "/var/lib/open-habitat-install/download.X/assets", "--selected-at", at), true)
	if err != nil || o.metadataDir != "/root/release-inputs/metadata" || o.assetDir != "/var/lib/open-habitat-install/download.X/assets" || o.selectedAt.Format(time.RFC3339) != at {
		t.Fatalf("offline direct parse: %+v %v", o, err)
	}
	for _, bad := range [][]string{
		{"--metadata-dir", "relative"},
		{"--asset-dir", "/"},
		{"--metadata-dir", "/root/meta"},
		{"--selected-at", at},
		{"--metadata-dir", "/root/meta", "--selected-at", "2026-01-02T03:04:05+02:00"},
		{"--metadata-dir", "/root/meta", "--selected-at"},
	} {
		if _, err := parseHostUpgrade(append(append([]string{}, base...), bad...), true); err == nil {
			t.Fatal("invalid direct handoff flag accepted", bad)
		}
	}
	if _, err := parseHostUpgrade([]string{"--site", "/etc/open-habitat/site.json", "--dry-run", "--metadata-dir", "/root/meta", "--selected-at", at}, true); err == nil {
		t.Fatal("offline handoff flags accepted without --direct")
	}
	// Direct live still requires the same explicit approvals, and --direct
	// cannot bypass a stale/missing plan.
	live := []string{"--direct", "--site", "/etc/open-habitat/site.json", "--approved-plan", strings.Repeat("a", 64), "--output=jsonl"}
	if _, err := parseHostUpgrade(live, false); err == nil {
		t.Fatal("direct live accepted without --approve-maintenance")
	}
	if o, err := parseHostUpgrade(append(live, "--approve-maintenance"), false); err != nil || !o.direct || !o.approveDisruption {
		t.Fatalf("approved direct live parse: %+v %v", o, err)
	}
	var out, stderr bytes.Buffer
	if code := Run([]string{"host", "upgrade", "--help", "--json"}, &out, &stderr); code != 0 {
		t.Fatalf("help failed: %s", &stderr)
	}
	if text := out.String(); !strings.Contains(text, `"--direct"`) || !strings.Contains(text, `"--metadata-dir"`) || !strings.Contains(text, `"--selected-at"`) {
		t.Fatalf("tagged help lacks direct flags: %s", text)
	}
}
