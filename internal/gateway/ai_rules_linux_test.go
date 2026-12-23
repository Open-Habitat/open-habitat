//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

// aiRuleBroker publishes what the test declares or an administrator edits.
type aiRuleBroker struct {
	Broker
	declared siterules.Declarations
	browser  siterules.Browser
	bad      bool
	revision uint64
}

func (b *aiRuleBroker) declare(id siterules.ID, value string) {
	b.revision++
	b.declared.Entries = append(b.declared.Entries, siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: id}, Value: json.RawMessage(value)})
}

func (b *aiRuleBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) {
	if b.bad {
		return siterules.Snapshot{}, siterules.ErrUnavailable
	}
	facts, err := siterules.Resolve(b.declared, b.browser)
	return siterules.Snapshot{Version: siterules.Version, Revision: b.revision, Entries: facts}, err
}

func (b *aiRuleBroker) ReadSiteRules(context.Context) (siterules.AdminState, error) {
	s, err := b.ReadSiteRulesSnapshot()
	state := siterules.AdminState{Revision: b.revision}
	for _, f := range s.Entries {
		state.Rows = append(state.Rows, siterules.AdminFact{Fact: f})
	}
	return state, err
}

func (b *aiRuleBroker) EditSiteRule(context.Context, siterules.Edit, string) (siterules.AdminState, error) {
	return siterules.AdminState{}, errors.New("not used")
}

func aiRuleDesk(t *testing.T) (*accessHarness, map[string]*fakePi, *aiRuleBroker) {
	x, daemons := siteKeyDesk(t)
	b := &aiRuleBroker{Broker: x.auth.broker, declared: siterules.EmptyDeclarations(), browser: siterules.EmptyBrowser(), revision: 1}
	x.auth.broker = b
	return x, daemons, b
}

func reasonOf(err error) string {
	var e *OnboardingError
	if errors.As(err, &e) {
		return e.Reason
	}
	return ""
}

func TestAIRulesAndSiteKeyRefuseToStrandEachOther(t *testing.T) {
	x, _, b := aiRuleDesk(t)
	a, ctx := x.auth, context.Background()
	key := "sk-" + strings.Repeat("d", 40)
	if _, _, err := a.setSiteKey("", "deepseek", key, false); err != nil {
		t.Fatal(err)
	}
	conflict := func(id siterules.ID, value string) string {
		t.Helper()
		got, err := a.checkAIRuleEdit(ctx, b, siterules.Edit{Revision: b.revision, Key: siterules.Key{For: siterules.Everyone, ID: id}, Value: json.RawMessage(value)})
		if err != nil {
			t.Fatal(err)
		}
		return got
	}
	if conflict(siterules.AIProviders, `["openai"]`) != "site_key" || conflict(siterules.AIProviders, `["deepseek"]`) != "" || conflict(siterules.AIOwnKeys, `false`) != "" {
		t.Fatal("a rule edit against the stored site key")
	}
	if _, _, err := a.deleteSiteKey("", "openai", false); err != nil {
		t.Fatal(err)
	}
	// Suggesting an API-key route asks for a personal key.
	if conflict(siterules.AIProviders, `["deepseek"]`) != "offer" || conflict(siterules.AIOwnKeys, `false`) != "offer" || conflict(siterules.AIProviders, `["openai"]`) != "" {
		t.Fatal("a rule edit against the suggested route")
	}

	b.declare(siterules.AIProviders, `["openai"]`)
	if _, _, err := a.setSiteKey("", "deepseek", key, false); reasonOf(err) != errAIRuleConflict.Reason || a.siteKeyView() != nil {
		t.Fatalf("stored an excluded site key: %v", err)
	}
	c, _ := a.onboardingView()
	c.AIAccount.Offer = "deepseek"
	if _, err := a.updateOnboardingFor("", c.Version, c.onboardingDocument); reasonOf(err) != errAIRuleConflict.Reason {
		t.Fatalf("suggested an excluded route: %v", err)
	}
	b.bad = true
	if _, _, err := a.setSiteKey("", "openai", key, false); reasonOf(err) != errSiteRulesUnavailable.Reason {
		t.Fatalf("unreadable rules: %v", err)
	}
}

// site.json wins over what the administrator stored before: nothing is given
// out, the conflict is reported, and every repair stays possible.
func TestDeclaredAIRuleSuspendsTheSiteKeyUntilRepaired(t *testing.T) {
	x, daemons, b := aiRuleDesk(t)
	a, ctx := x.auth, context.Background()
	if _, _, err := a.setSiteKey("", "deepseek", "sk-"+strings.Repeat("d", 40), false); err != nil {
		t.Fatal(err)
	}
	if a.siteKeySeed() == nil || a.aiConflict() != "" {
		t.Fatal("no rule, but the key is suspended")
	}
	b.declare(siterules.AIProviders, `["openai"]`)
	if a.siteKeySeed() != nil || a.aiConflict() != "site_key" {
		t.Fatal("an excluded key is still seeded")
	}
	if _, err := a.giveSiteKeyTo(ctx, "", "43", nil); reasonOf(err) != errAIRuleConflict.Reason || daemons["43"].holds() != "" {
		t.Fatalf("gave an excluded key: %v", err)
	}
	if _, _, err := a.deleteSiteKey("", "all", false); err != nil || a.aiConflict() != "" {
		t.Fatalf("repair: %v", err)
	}
	b.declared = siterules.EmptyDeclarations()
	b.declare(siterules.AIOwnKeys, `false`)
	if _, _, err := a.setSiteKey("", "deepseek", "sk-"+strings.Repeat("d", 40), false); err != nil || a.siteKeySeed() == nil {
		t.Fatalf("personal keys off also stopped the site key: %v", err)
	}
}

func TestPersonSeesOnlyAllowedOnboardingRoutes(t *testing.T) {
	c := defaultOnboarding()
	c.AIAccount.Offer = "openai"
	d := siterules.EmptyDeclarations()
	d.Entries = append(d.Entries, siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.AIOwnKeys}, Value: json.RawMessage(`false`)})
	facts, _ := siterules.Resolve(d, siterules.EmptyBrowser())
	limits := siterules.AILimits(siterules.Snapshot{Entries: facts}, nil)
	if got := personOnboarding(c, nil, limits).AIAccount.Offer; got != "all" {
		t.Fatalf("suggested %s without personal keys", got)
	}
	if got := personOnboarding(c, nil, siterules.Unlimited()).AIAccount.Offer; got != "openai" {
		t.Fatalf("changed the suggestion without a rule: %s", got)
	}
}

// site.json, not only the browser, has existing copies marked, once.
func TestDeclaredOwnKeysOffMarksExistingCopies(t *testing.T) {
	x, daemons, b := aiRuleDesk(t)
	a := x.auth
	if _, _, err := a.setSiteKey("", "deepseek", "sk-"+strings.Repeat("d", 40), false); err != nil {
		t.Fatal(err)
	}
	if got, err := a.giveSiteKeyTo(context.Background(), "", "43", nil); err != nil || got != "seeded" {
		t.Fatalf("give: %s %v", got, err)
	}
	marks := func() int {
		daemons["43"].mu.Lock()
		defer daemons["43"].mu.Unlock()
		n := 0
		for _, r := range daemons["43"].requests {
			if r["action"] == "mark" {
				if _, sent := r["key"]; sent {
					t.Error("marking sent the key")
				}
				n++
			}
		}
		return n
	}
	b.declare(siterules.AIOwnKeys, `false`)
	for deadline := time.Now().Add(10 * time.Second); marks() == 0; time.Sleep(10 * time.Millisecond) {
		a.aiLimits()
		if time.Now().After(deadline) {
			t.Fatal("nobody asked for the copy to be marked")
		}
	}
	a.aiLimits()
	time.Sleep(50 * time.Millisecond)
	if marks() != 1 {
		t.Fatalf("asked %d times", marks())
	}
}
