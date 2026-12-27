package gateway

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

type adminRuleBroker struct {
	*adminBroker
	state siterules.AdminState
	err   error
	edits int
	actor string
}

func (b *adminRuleBroker) ReadSiteRules(context.Context) (siterules.AdminState, error) {
	return b.state, b.err
}

func (b *adminRuleBroker) EditSiteRule(_ context.Context, e siterules.Edit, actor string) (siterules.AdminState, error) {
	b.edits++
	b.actor = actor
	if _, _, err := b.state.Preview(e); err != nil {
		return siterules.AdminState{}, err
	}
	b.state.Revision++
	return b.state, nil
}

func TestAdminSiteRuleRoutes(t *testing.T) {
	h, a, _, _, _ := fixture(t)
	facts, err := siterules.Resolve(siterules.EmptyDeclarations(), siterules.EmptyBrowser())
	if err != nil {
		t.Fatal(err)
	}
	b := &adminRuleBroker{adminBroker: &adminBroker{Broker: a.broker}, state: siterules.AdminState{Revision: 7}}
	for _, f := range facts {
		b.state.Rows = append(b.state.Rows, siterules.AdminFact{Fact: f})
	}
	a.broker = b
	_, cookie := login(t, h)
	if cookie == nil {
		t.Fatal("login")
	}
	if w := request(h, "GET", adminSiteRulesPath, cookie); w.Code != 403 {
		t.Fatalf("non-admin list: %d", w.Code)
	}
	var session struct {
		CSRF string `json:"csrf"`
	}
	if err := json.Unmarshal(request(h, "GET", "/auth/session", cookie).Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	mutate := func(method, path, body, csrf string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
		r.AddCookie(cookie)
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	const payload = `{"revision":"7","for":"everyone","id":"scheduled_runs","value":0}`
	if w := mutate("PUT", adminSiteRulesPath, payload, session.CSRF); w.Code != 403 {
		t.Fatalf("non-admin write: %d", w.Code)
	}
	if err := a.changeRole(context.Background(), "42", true); err != nil {
		t.Fatal(err)
	}
	if w := request(h, "GET", adminSiteRulesPath, cookie); w.Code != 200 || !strings.Contains(w.Body.String(), `"revision":"7"`) {
		t.Fatalf("list: %d %s", w.Code, w.Body)
	}
	for _, c := range []struct {
		err  error
		code string
	}{{siterules.ErrApplyRequired, "site_rules_apply_required"}, {siterules.ErrUnavailable, "site_rules_unavailable"}} {
		b.err = c.err
		if w := request(h, "GET", adminSiteRulesPath, cookie); !strings.Contains(w.Body.String(), `"`+c.code+`"`) {
			t.Fatalf("%v: %d %s", c.err, w.Code, w.Body)
		}
	}
	b.err = nil
	if w := mutate("PUT", adminSiteRulesPath, payload, "incorrect"); w.Code != 403 {
		t.Fatalf("CSRF: %d", w.Code)
	}
	if w := mutate("PUT", adminSiteRulesPath, strings.Replace(payload, `"value":0`, `"value":0,"actor":"62"`, 1), session.CSRF); w.Code != 400 {
		t.Fatalf("metadata: %d", w.Code)
	}
	if w := mutate("POST", adminSiteRulesPreview, payload, session.CSRF); w.Code != 200 || !strings.Contains(w.Body.String(), `"affected":null`) || !strings.Contains(w.Body.String(), `"narrowing":true`) {
		t.Fatalf("preview: %d %s", w.Code, w.Body)
	}
	if b.edits != 0 {
		t.Fatal("preview or refused request wrote")
	}
	b.state.Revision++
	if w := mutate("POST", adminSiteRulesPreview, payload, session.CSRF); w.Code != 409 {
		t.Fatalf("stale preview: %d", w.Code)
	}
	if w := mutate("PUT", adminSiteRulesPath, payload, session.CSRF); w.Code != 409 {
		t.Fatalf("stale write: %d", w.Code)
	}
	current := strings.Replace(payload, `"7"`, `"8"`, 1)
	if w := mutate("PUT", adminSiteRulesPath, current, session.CSRF); w.Code != 200 || b.actor != "42" {
		t.Fatalf("write: %d %s, actor %s", w.Code, w.Body, b.actor)
	}
	if err := a.changeRole(context.Background(), "42", false); err != nil {
		t.Fatal(err)
	}
	if w := mutate("DELETE", adminSiteRulesPath, `{"revision":"9","for":"everyone","id":"scheduled_runs"}`, session.CSRF); w.Code != 403 || b.edits != 2 {
		t.Fatalf("removed role: %d, edits %d", w.Code, b.edits)
	}
}

// The browser cannot choose a shared_conversations rule until the operator
// has configured the multiplayer key it needs.
func TestSharedConversationRuleUnavailableWithoutConfiguredMultiplayer(t *testing.T) {
	h, a, _, _, _ := fixture(t)
	facts, err := siterules.Resolve(siterules.EmptyDeclarations(), siterules.EmptyBrowser())
	if err != nil {
		t.Fatal(err)
	}
	b := &adminRuleBroker{adminBroker: &adminBroker{Broker: a.broker}, state: siterules.AdminState{Revision: 7}}
	for _, f := range facts {
		b.state.Rows = append(b.state.Rows, siterules.AdminFact{Fact: f})
	}
	a.broker = b
	_, cookie := login(t, h)
	if cookie == nil {
		t.Fatal("login")
	}
	var session struct {
		CSRF string `json:"csrf"`
	}
	if err := json.Unmarshal(request(h, "GET", "/auth/session", cookie).Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	if w := request(h, "GET", adminSiteRulesPath, cookie); w.Code != 403 {
		t.Fatalf("non-admin list: %d", w.Code)
	}
	if err := a.changeRole(context.Background(), "42", true); err != nil {
		t.Fatal(err)
	}
	w := request(h, "GET", adminSiteRulesPath, cookie)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"id":"shared_conversations"`) || !strings.Contains(w.Body.String(), `"available":false`) {
		t.Fatalf("row without the key: %d %s", w.Code, w.Body)
	}
	mutate := func(method, path, body, csrf string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
		r.AddCookie(cookie)
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	const payload = `{"revision":"7","for":"everyone","id":"shared_conversations","value":"off"}`
	if w := mutate("PUT", adminSiteRulesPath, payload, session.CSRF); w.Code != 409 || !strings.Contains(w.Body.String(), "site_rule_prerequisite_missing") || b.edits != 0 {
		t.Fatalf("write without the key: %d %s, edits %d", w.Code, w.Body, b.edits)
	}
	a.multiplayer = true
	w = request(h, "GET", adminSiteRulesPath, cookie)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"available":true`) {
		t.Fatalf("row with the key: %d %s", w.Code, w.Body)
	}
	if w := mutate("PUT", adminSiteRulesPath, payload, session.CSRF); w.Code != 200 || b.edits != 1 {
		t.Fatalf("write with the key: %d %s, edits %d", w.Code, w.Body, b.edits)
	}
}
