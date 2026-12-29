package host

import (
	"strings"
	"testing"
)

func TestCensusReaderUIDMustBeDedicated(t *testing.T) {
	const account = "open-habitat-procreader:x:997:997::/nonexistent:/usr/sbin/nologin\n"
	const other = "other:x:998:998::/nonexistent:/usr/sbin/nologin\n"
	if !uniqueReaderAccountID([]byte(other+account), []byte(account), "997") {
		t.Fatal("unique account refused")
	}
	if uniqueReaderAccountID([]byte(account+strings.Replace(other, "998:", "997:", 1)), []byte(account), "997") {
		t.Fatal("duplicate native UID trusted")
	}
}

func TestCensusPredecessorTemplatesAreOptionalButExact(t *testing.T) {
	s := Site{}
	base := append(preparePolicies(s), applyUnitPolicies(s)...)
	if _, err := predecessorPoliciesForSite(s, base); err != nil {
		t.Fatalf("pre-census predecessor rejected: %v", err)
	}
	archived := censusPolicies("997")
	archived[1].Content = strings.Replace(archived[1].Content, "CPUQuota=50%", "CPUQuota=30%", 1)
	saved := append(append([]policyFile{}, base...), archived...)
	if projected, err := predecessorPoliciesForSite(s, append([]policyFile{}, saved...)); err != nil || len(projected) != len(base) {
		t.Fatalf("dormant templates became a serving prerequisite: %v", err)
	}
	s.ServerCensus = true
	if _, err := predecessorPoliciesForSite(s, base); err == nil {
		t.Fatal("enabled predecessor omitted its actual reader policy")
	}
	approved, err := predecessorPoliciesForSite(s, saved)
	if err != nil {
		t.Fatal(err)
	}
	want := censusPolicies("997")[1]
	if !recognizedCensusBytes(want, archived[1].Content, approved) || recognizedCensusBytes(want, archived[1].Content, nil) || recognizedCensusBytes(want, archived[1].Content+"User=root\n", approved) {
		t.Fatal("upgrade did not distinguish archived reader bytes from foreign policy")
	}
}
