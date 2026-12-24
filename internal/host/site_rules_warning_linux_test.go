//go:build linux

package host

import (
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestSiteRulesWarningNamesApplyForThisSiteOnly(t *testing.T) {
	got := siteRulesWarnings("/srv/example/site.json", siterules.ErrApplyRequired)
	if len(got) != 1 || !strings.Contains(got[0].FixSuggestion, "host apply --site /srv/example/site.json --dry-run") {
		t.Fatalf("%+v", got)
	}
	// Apply is not the known repair of a record that does not verify.
	for _, err := range []error{nil, siterules.ErrUnavailable} {
		if got := siteRulesWarnings("/srv/example/site.json", err); len(got) != 0 {
			t.Fatalf("%v: %+v", err, got)
		}
	}
}
