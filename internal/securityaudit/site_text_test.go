package securityaudit

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestSiteTextAcknowledgementIsDurableAndOnePerSubject(t *testing.T) {
	s := Store{Dir: t.TempDir(), limit: 128}
	t1 := time.Date(2026, 12, 20, 10, 0, 0, 0, time.UTC)
	err := make(chan error, 2)
	for _, at := range []time.Time{t1, t1.Add(time.Minute)} {
		go func() { _, e := s.AcknowledgeSiteText("42", at); err <- e }()
	}
	for range 2 {
		if e := <-err; e != nil {
			t.Fatal(e)
		}
	}
	fresh := Store{Dir: s.Dir, limit: 128}
	first, errRead := fresh.SiteTextAcknowledged("42")
	if errRead != nil || !first.Equal(t1) && !first.Equal(t1.Add(time.Minute)) {
		t.Fatalf("read receipt: %v %v", first, errRead)
	}
	if next, err := fresh.AcknowledgeSiteText("42", t1.Add(time.Hour)); err != nil || !next.Equal(first) {
		t.Fatalf("retry did not preserve first receipt: %v %v", next, err)
	}
	if other, err := fresh.SiteTextAcknowledged("43"); err != nil || !other.IsZero() {
		t.Fatalf("receipt transferred across subjects: %v %v", other, err)
	}
	if err := os.WriteFile(filepath.Join(s.Dir, siteTextAckPrefix+"43"), []byte("partial record"), 0600); err != nil {
		t.Fatal(err)
	}
	report, errReport := fresh.Read()
	if errReport != nil || report.SkippedRecords != 1 || len(report.Events) != 1 || report.Events[0].Subject != "42" || !report.Events[0].Time.Equal(first) {
		t.Fatalf("audit report: %+v %v", report, errReport)
	}
}
