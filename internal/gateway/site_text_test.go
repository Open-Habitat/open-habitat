package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

type firstLoginTextPolicy struct {
	Broker
	failure error
}

func (b *firstLoginTextPolicy) ReadSiteText() (siterules.Snapshot, error) {
	if b.failure != nil {
		return siterules.Snapshot{}, b.failure
	}
	return siterules.Snapshot{Revision: 7, SiteText: "Use synthetic material."}, nil
}

func (b *firstLoginTextPolicy) SetSiteText(context.Context, uint64, string, string) (uint64, error) {
	return 0, errors.New("not available in this fixture")
}

func TestSiteTextSnapshotOutageDoesNotEraseFirstLoginEligibilityOrPlan(t *testing.T) {
	h, a, p, _, _, _ := planFixture(t, "auto", "fixture/example")
	p.access["fixture/example"] = "readable"
	policy := &firstLoginTextPolicy{Broker: a.broker, failure: siterules.ErrUnavailable}
	a.broker = policy
	a.startAudit(t.TempDir())
	w, cookie := login(t, h)
	if w.Code != 303 || cookie == nil {
		t.Fatal(w.Code)
	}
	if receipt, ok := a.receiptFor("42"); !ok || !receipt.SiteTextOnRoute {
		t.Fatal("an unreadable snapshot permanently removed the step")
	}
	read := func() siteOnboarding {
		t.Helper()
		w := request(h, "GET", "/api/v1/onboarding/site", cookie)
		var view siteOnboarding
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &view) != nil || len(view.Repositories.Imports) != 1 || view.Repositories.Imports[0] != "fixture/example" {
			t.Fatalf("unrelated onboarding plan lost: %d %s", w.Code, w.Body)
		}
		return view
	}
	if read().SiteText != nil {
		t.Fatal("unreadable text was offered as current")
	}
	policy.failure = nil
	if result := read().SiteText; result == nil || result.Text != "Use synthetic material." {
		t.Fatalf("read did not retry after snapshot recovered: %+v", result)
	}
}
