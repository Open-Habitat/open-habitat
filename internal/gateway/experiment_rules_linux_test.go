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

// The experiments rule no longer reaches named sharing or shares that follow
// new versions: both keep working when every current experiment is left out.
func TestExperimentRuleDoesNotReachShares(t *testing.T) {
	d := newFollowDesk(t)
	b := &peopleRuleBroker{peopleBroker: d.a.broker.(*peopleBroker), facts: without()}
	b.facts.Entries[0].Value = json.RawMessage(`[]`)
	d.a.broker = b
	id := d.share("github:43")
	reader := d.open(id, shareBrowser("43"))
	d.offer(followV2, "second")
	d.sync(id)
	if got, _ := d.shows(id); got != followV2 {
		t.Fatalf("a following share stopped under the experiments rule: %q", got)
	}
	d.read(reader, "/site/app.js", 200, "")
	if got := d.received(shareBrowser("43")); len(got.Received) != 1 {
		t.Fatalf("named sharing stopped under the experiments rule: %+v", got)
	}
}
