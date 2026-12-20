//go:build linux

package provision

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"golang.org/x/sys/unix"
)

func TestSiteTextTypedBrokerFrame(t *testing.T) {
	r := Request{Version: 1, Operation: OpSiteTextSet, Provider: "github", ID: "0", Actor: "42", SiteText: &SiteTextEdit{5, strings.Repeat("<", siterules.MaxTextBytes)}}
	if _, err := EncodeRequest(r); err != nil {
		t.Fatal(err)
	}
	for _, data := range []string{
		`{"version":1,"operation":"site_text_set","provider":"github","id":"0","actor":"42","site_text":{"revision":2}}`,
		`{"version":1,"operation":"site_text_set","provider":"github","id":"0","actor":"42","site_text":{"revision":2,"text":null}}`,
		`{"version":1,"operation":"site_text_set","provider":"github","id":"0","actor":"42","site_text":{"revision":2,"text":"a","text":"b"}}`,
		`{"version":1,"operation":"ensure","provider":"github","id":"42","candidate":"fixture","site_text":{"revision":2,"text":""}}`,
	} {
		if _, err := ParseRequest([]byte(data)); err == nil {
			t.Fatalf("accepted invalid broker frame: %s", data)
		}
	}
	r.Actor = "root"
	if _, err := EncodeRequest(r); err == nil {
		t.Fatal("accepted an actor which could not be a browser subject")
	}
	if _, err := EncodeReply(Reply{Version: 1, SiteTextRevision: 4, Failure: SiteTextConflict}); err == nil {
		t.Fatal("accepted both a committed revision and a refusal")
	}
}

func TestSiteTextPublishesAndSurvivesOperatorApply(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	ctx := t.Context()
	if err := s.publish(ctx, scheduleRules(12)); err != nil {
		t.Fatal(err)
	}
	stamp := time.Date(2026, 12, 20, 10, 0, 0, 0, time.UTC)
	const text = "Only use synthetic fixtures.\n- Review shared output."
	if got, err := s.editText(ctx, SiteTextEdit{1, text}, "42", stamp); got != 2 || err != nil {
		t.Fatalf("edit: %d %v", got, err)
	}
	if _, err := s.editText(ctx, SiteTextEdit{1, "stale draft"}, "43", stamp); !errors.Is(err, errSiteTextConflict) {
		t.Fatalf("stale edit: %v", err)
	}
	if err := s.publish(ctx, scheduleRules(8)); err != nil {
		t.Fatal(err)
	}
	b := readRuleSnapshot(t, s, 3)
	snapshot, _ := siterules.ParseSnapshot(b)
	if snapshot.SiteText != text || bytes.Contains(b, []byte(`"by"`)) || bytes.Contains(b, []byte(`"at"`)) {
		t.Fatal("published facts lost the text or leaked edit attribution")
	}
	private, public, err := s.open(false)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(private)
	defer unix.Close(public)
	observed, err := s.observe(private, public)
	if err != nil || observed.committed.siteText.By != "42" || observed.committed.siteText.At != stamp.Format(time.RFC3339) {
		t.Fatalf("private attribution was not preserved: %v", err)
	}
	if got, err := s.editText(context.Background(), SiteTextEdit{3, ""}, "43", stamp); got != 4 || err != nil {
		t.Fatalf("clear: %d %v", got, err)
	}
	if b := readRuleSnapshot(t, s, 4); bytes.Contains(b, []byte("site_text")) {
		t.Fatal("clearing did not deactivate publication")
	}
}
