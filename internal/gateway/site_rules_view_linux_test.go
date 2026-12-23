//go:build linux

package gateway

import (
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

type viewRuleBroker struct {
	Broker
	facts siterules.Snapshot
	err   error
}

func (b *viewRuleBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) { return b.facts, b.err }

func hostOf(t *testing.T, link string) string {
	t.Helper()
	u, err := url.Parse(link)
	if err != nil {
		t.Fatal(err)
	}
	return u.Host
}

func pathOf(t *testing.T, link string) string {
	t.Helper()
	u, err := url.Parse(link)
	if err != nil {
		t.Fatal(err)
	}
	return u.Path
}

func TestSiteRulePublicLinksPauseAndClampExistingPublications(t *testing.T) {
	start := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	row := viewAddress{Created: start.Add(-5 * 24 * time.Hour), PublishedAt: start, PublicUntil: start.Add(10 * 24 * time.Hour), Frozen: "fixture"}
	now := start.Add(3 * 24 * time.Hour)
	b := &viewRuleBroker{}
	a := &Auth{cfg: OAuthConfig{ViewOrigin: "https://view-*.example.test", ViewLinkMaxDays: 10}, broker: b, now: func() time.Time { return now }}
	assert := func(expectedDays int, allowed bool) {
		t.Helper()
		days, clamp := a.viewLinkRule()
		if days != expectedDays || row.withinLinkRule(now, days, clamp) != allowed {
			t.Fatalf("days=%d clamp=%v want days=%d allowed=%v", days, clamp, expectedDays, allowed)
		}
	}
	assert(10, true) // installed configuration remains the pre-snapshot fallback
	b.facts = siterules.Snapshot{Revision: 2, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.PublicLinks}, Value: json.RawMessage(`2`)}, Source: siterules.FromBrowser}}}
	assert(2, false)
	if got := a.viewAddressReply(row); got.State != "paused" || got.PublicUntil != row.PublicUntil.Format(time.RFC3339) {
		t.Fatalf("owner did not see the pause and the end it keeps: %+v", got)
	}
	b.facts.Entries[0].Value = json.RawMessage(`4`)
	assert(4, true) // publication time, not address creation
	if got := a.viewAddressReply(row); got.State != "public" || got.PublicUntil != start.Add(96*time.Hour).Format(time.RFC3339) {
		t.Fatalf("owner did not see the effective deadline: %+v", got)
	}
	row.PublishedAt = time.Time{}
	assert(4, false) // conservative bound for an old publication
	b.facts.Entries[0].Value = json.RawMessage(`30`)
	assert(30, true)
	now = row.PublicUntil
	assert(30, false) // a wider rule cannot extend the original expiry
	now = start
	b.facts.Entries[0].Value = json.RawMessage(`0`)
	assert(0, false)
	b.facts.Entries[0].Value = json.RawMessage(`30`)
	b.err = siterules.ErrUnavailable
	assert(0, false)
}

func publicLinkFacts(days string) siterules.Snapshot {
	return siterules.Snapshot{Revision: 2, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.PublicLinks}, Value: json.RawMessage(days)}, Source: siterules.FromBrowser}}}
}

// Turning public links off closes the ones already sent at once and says so.
// The owner still sees, opens and withdraws them, and a named share of the
// same output goes on: it is another permission.
func TestSiteRulePausesASentLinkAndNothingElse(t *testing.T) {
	d := newFollowDesk(t)
	id := d.share("github:43")
	received := d.open(id, shareBrowser("43"))
	b := &viewRuleBroker{Broker: d.a.broker, facts: publicLinkFacts("30")}
	d.a.broker = b
	public := d.publish(id, 7)
	content := func(method string) (int, string) {
		t.Helper()
		res := d.do(method, hostOf(t, public.ContentURL), pathOf(t, public.ContentURL)+"site/app.js", "", nil)
		body, _ := io.ReadAll(res.Body)
		if res.Header.Get("Cache-Control") != "no-store" || res.Header.Get("Set-Cookie") != "" {
			t.Fatalf("%s: %v", method, res.Header)
		}
		return res.StatusCode, string(body)
	}
	if status, _ := content("GET"); status != 200 {
		t.Fatalf("before the rule: %d", status)
	}
	b.facts = publicLinkFacts("0")
	d.drain()
	for _, method := range []string{"GET", "HEAD"} {
		if status, body := content(method); status != 403 || method == "GET" && body != viewLinkPaused.en+"\n" {
			t.Fatalf("paused %s: %d %q", method, status, body)
		}
	}
	for name, edit := range map[string]func(*http.Request){"anonymous": nil, "another person": shareBrowser("43")} {
		if res := d.do("GET", "host.test", pathOf(t, public.URL), "", edit); res.StatusCode != 403 {
			t.Fatalf("paused entry for %s: %d", name, res.StatusCode)
		}
	}
	if res := d.do("GET", "host.test", pathOf(t, public.URL), "", appCookie); res.StatusCode == 403 || res.StatusCode == 302 {
		t.Fatalf("the owner's own entry: %d", res.StatusCode)
	}
	if d.drain() != 0 {
		t.Fatal("a paused link reached the owner's daemon")
	}
	d.read(received, "/site/app.js", 200, "")
	d.offer(followV2, "second")
	d.sync(id)
	if got, _ := d.shows(id); got != followV2 {
		t.Fatalf("the named share stopped with public links: %q", got)
	}
	paused := d.addressCall(viewAddressesPath, `{"view_id":"`+followV1+`"}`, 200)
	if paused.State != "paused" || paused.PublicUntil != public.PublicUntil {
		t.Fatalf("the owner's view: %+v", paused)
	}
	d.addressCall(viewAddressPublishPath, `{"address_id":"`+id+`","days":1}`, 409)
	d.addressCall(viewAddressDurationPath, `{"address_id":"`+id+`","days":1}`, 409)

	b.facts = publicLinkFacts("30")
	if status, _ := content("GET"); status != 200 {
		t.Fatalf("after the rule: %d", status)
	}
	if again := d.addressCall(viewAddressesPath, `{"view_id":"`+followV1+`"}`, 200); again.State != "public" || again.PublicUntil != public.PublicUntil {
		t.Fatalf("the rule changed the link: %+v", again)
	}

	// Withdrawn while paused stays withdrawn, and says nothing of the rule.
	b.facts = publicLinkFacts("0")
	if got := d.addressCall(viewAddressPrivatePath, `{"address_id":"`+id+`"}`, 200); got.State != "private" {
		t.Fatalf("withdrawn: %+v", got)
	}
	for _, days := range []string{"0", "30"} {
		b.facts = publicLinkFacts(days)
		if status, body := content("GET"); status != 404 || body != viewLinkInvalid.en+"\n" {
			t.Fatalf("withdrawn under %s: %d %q", days, status, body)
		}
	}
}

func TestSiteRulePausedLinkKeepsItsOriginalEnd(t *testing.T) {
	d := newLinkDesk(t)
	b := &viewRuleBroker{Broker: d.a.broker, facts: publicLinkFacts("30")}
	d.a.broker = b
	public := d.publish(d.ensure(viewTestA).AddressID, 7)
	start := d.a.now()
	status := func() int {
		return d.do("GET", hostOf(t, public.ContentURL), pathOf(t, public.ContentURL)+"site/app.js", "", nil).StatusCode
	}
	b.facts = publicLinkFacts("0")
	d.a.now = func() time.Time { return start.Add(8 * 24 * time.Hour) }
	if got := status(); got != 404 {
		t.Fatalf("a link that ended while paused: %d", got)
	}
	b.facts = publicLinkFacts("365")
	if got := status(); got != 404 {
		t.Fatalf("lifting the rule revived an ended link: %d", got)
	}
}
