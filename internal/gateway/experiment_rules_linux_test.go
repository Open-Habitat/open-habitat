//go:build linux

package gateway

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// without is the rule with some experiments left out.
func without(ids ...string) siterules.Snapshot {
	kept := []string{}
	for _, f := range experimental.List() {
		if !strings.Contains(" "+strings.Join(ids, " ")+" ", " "+f.ID+" ") {
			kept = append(kept, f.ID)
		}
	}
	value, _ := json.Marshal(kept)
	return siterules.Snapshot{Revision: 1, Entries: []siterules.Fact{
		{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ExperimentSet}, Value: value}},
		{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.PublicLinks}, Value: json.RawMessage(`30`)}},
	}}
}

type peopleRuleBroker struct {
	*peopleBroker
	facts siterules.Snapshot
	err   error
}

func (b *peopleRuleBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) { return b.facts, b.err }

// Leaving following shares out keeps the version recipients see and lets the
// owner end the share; lifting it takes up the newest version. The owner's
// daemon still says the person has the experiment on, and is not believed.
func TestExperimentRuleHoldsFollowingShares(t *testing.T) {
	d := newFollowDesk(t)
	b := &peopleRuleBroker{peopleBroker: d.a.broker.(*peopleBroker), facts: without()}
	d.a.broker = b
	id := d.share("github:43")
	reader := d.open(id, shareBrowser("43"))

	b.facts = without(viewFollowExperiment)
	d.offer(followV2, "second")
	d.sync(id)
	if got, _ := d.shows(id); got != followV1 {
		t.Fatalf("a new version went out under the rule: %q", got)
	}
	d.a.mu.Lock()
	state, owners := d.a.ownedFollowLocked(d.a.viewAddresses[id]).State, len(d.a.followedSharesLocked())
	d.a.mu.Unlock()
	if state != "rule_paused" || owners != 0 {
		t.Fatalf("the owner sees %q, %d owners still waited for", state, owners)
	}
	d.read(reader, "/site/app.js", 200, "")

	b.facts = without()
	d.sync(id)
	if got, _ := d.shows(id); got != followV2 {
		t.Fatalf("lifting the rule did not take up the newest version: %q", got)
	}
}

// Named sharing left out: recipients' reads end, grants stay and can be
// withdrawn, no new ones are made, and a public link goes on.
func TestExperimentRulePausesNamedSharingAlone(t *testing.T) {
	d := newFollowDesk(t)
	b := &peopleRuleBroker{peopleBroker: d.a.broker.(*peopleBroker), facts: without()}
	d.a.broker = b
	id := d.share("github:43", "github:44")
	public := d.publish(id, 7)
	reader := d.open(id, shareBrowser("43"))
	link := func() int {
		return d.do("GET", hostOf(t, public.ContentURL), pathOf(t, public.ContentURL)+"site/app.js", "", nil).StatusCode
	}

	b.facts = without(viewShareExperiment)
	d.read(reader, "/site/app.js", 401, "")
	if got := d.received(shareBrowser("43")); len(got.Received) != 0 {
		t.Fatalf("still offered: %+v", got)
	}
	mintReceived(d.viewDesk, id, shareBrowser("43"), 404)
	if link() != 200 {
		t.Fatal("the public link stopped with named sharing")
	}
	if res := d.do("GET", "host.test", viewSharePeoplePath, "", appCookie); res.StatusCode != 403 {
		t.Fatalf("the picker under the rule: %d", res.StatusCode)
	}
	d.a.mu.Lock()
	revision := viewShareRevision(d.a.viewAddresses[id].Recipients)
	d.a.mu.Unlock()
	if got := updateNamedShare(d.viewDesk, id, revision, []string{"github:43"}, appWrite, 200); len(got.Recipients) != 1 {
		t.Fatalf("withdrawing under the rule: %+v", got)
	}

	b.facts = without()
	if got := d.received(shareBrowser("43")); len(got.Received) != 1 {
		t.Fatalf("the grant was not kept: %+v", got)
	}
	if got := d.received(shareBrowser("44")); len(got.Received) != 0 {
		t.Fatalf("a withdrawn grant came back: %+v", got)
	}
	b.err = siterules.ErrUnavailable
	if got := d.received(shareBrowser("43")); len(got.Received) != 0 {
		t.Fatal("unreadable rules left sharing open")
	}
}

func TestExperimentRuleAtTheGatewaysOwnWrites(t *testing.T) {
	d := newFollowDesk(t)
	d.files[accountPreferencesPath] = `{"schema_version":1,"experimental":{"site-text":true}}`
	b := &peopleRuleBroker{peopleBroker: d.a.broker.(*peopleBroker), facts: without("site-text")}
	d.a.broker = b
	owner := d.a.sessions["browser"].identity
	if on, err := d.a.accountExperimentEnabled(t.Context(), owner, "site-text"); on || err != nil {
		t.Fatalf("the daemon's word was taken over the rule: %v %v", on, err)
	}
	if services, status := d.a.AgentSiteAPIs(t.Context(), 0); status != http.StatusForbidden || services != nil {
		t.Fatalf("no peer: %v %d", services, status)
	}
	b.facts = without(siteAPIKeysExperiment)
	if services, status := d.a.AgentSiteAPIs(t.Context(), 32000); status != http.StatusOK || services == nil || len(services) != 0 {
		t.Fatalf("site API keys under the rule: %v %d", services, status)
	}
	b.facts = without()
	if on, err := d.a.accountExperimentEnabled(t.Context(), owner, "site-text"); !on || err != nil {
		t.Fatalf("after the rule: %v %v", on, err)
	}
}

type exchangeRuleBroker struct {
	Broker
	facts siterules.Snapshot
}

func (b *exchangeRuleBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) { return b.facts, nil }

// Protected Microsoft connections left out: no sign-in begins or is completed,
// and what there is can be seen and disconnected.
func TestExperimentRuleAndMicrosoftSignIn(t *testing.T) {
	d := newMSDesk(t)
	b := &exchangeRuleBroker{Broker: d.a.broker, facts: without()}
	d.a.broker = b
	state := d.connect().Get("state")
	b.facts = without(microsoftProtectedExperiment)
	if w := d.post("connect", `{"tenant_id":"`+msTenant+`"}`); w.Code != 409 || !strings.Contains(w.Body.String(), siterules.CapabilityOff) {
		t.Fatalf("connect: %d %s", w.Code, w.Body.String())
	}
	request(d.h, "GET", microsoftCallbackPath+"?code=synthetic-code&session_state=x&state="+state, d.cookie)
	if d.completes() != 0 {
		t.Fatal("a pending sign-in was completed under the rule")
	}
	if v := d.view(); len(v.Connections) != 1 {
		t.Fatalf("the connection is not shown: %+v", v)
	}
	if w := d.post("disconnect", `{"connection":"`+msID+`"}`); w.Code != 200 {
		t.Fatalf("disconnect: %d %s", w.Code, w.Body.String())
	}
}

// The owner's own press under the rule: an old tab cannot put a newer version
// out or start updates again, and a step back from a mistake is still possible.
func TestExperimentRuleRefusesANewVersionByHand(t *testing.T) {
	d := newFollowDesk(t)
	b := &peopleRuleBroker{peopleBroker: d.a.broker.(*peopleBroker), facts: without()}
	d.a.broker = b
	id := d.share("github:43")
	d.offer(followV2, "second")
	d.sync(id)
	d.offer(followV3, "third")
	for _, left := range []string{viewFollowExperiment, viewShareExperiment} {
		b.facts = without(left)
		d.choose(id, followV3, false, appWrite, 409)
		d.choose(id, followV2, true, appWrite, 409)
		if got, _ := d.shows(id); got != followV2 {
			t.Fatalf("without %s: %q", left, got)
		}
	}
	d.choose(id, followV1, false, appWrite, 200)
	if got, paused := d.shows(id); got != followV1 || !paused {
		t.Fatalf("stepping back under the rule: %q %v", got, paused)
	}
}
