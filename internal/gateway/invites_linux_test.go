//go:build linux

package gateway

import (
	"context"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/invitation"
)

type inviteAPIBroker struct {
	*localBroker
	called int
}

func (b *inviteAPIBroker) Invites(_ context.Context, actor, op string, req *invitation.Request) (invitation.Reply, error) {
	b.called++
	row := invitation.Row{ID: "0123456789abcdef0123456789abcdef", Actor: actor, State: "open", Expires: "2026-12-07T09:00:00Z"}
	out := invitation.Reply{Enabled: true, Rows: []invitation.Row{row}}
	if op == invitation.Mint {
		out.Rows[0].Administrator, out.Rows[0].Note = req.Administrator, req.Note
		out.Secret = b64(make([]byte, 32))
	}
	return out, nil
}

func giveTestInvite(x *localHarness, administrator bool) string {
	owner, _, _, _ := x.ownerState()
	secret := b64(make([]byte, 32))
	x.broker.grant = &testGrant{secret: secret, kind: GrantInvite, actor: owner, administrator: administrator, expires: x.now.Add(invitation.Lifetime)}
	return secret
}

func TestInviteManagementRequiresAdministratorAndCSRF(t *testing.T) {
	x := newLocalHarness(t)
	owner := x.browser()
	if w := owner.setup(newDevice(t, true), x.broker.mint(), "owner", "Example Owner"); w.Code != 200 || !owner.signedIn() {
		t.Fatal(w.Code, w.Body)
	}
	guest := x.browser()
	if w := guest.setup(newDevice(t, true), giveTestInvite(x, false), "guest", "Example Guest"); w.Code != 200 || !guest.signedIn() {
		t.Fatal(w.Code, w.Body)
	}
	spy := &inviteAPIBroker{localBroker: x.broker}
	x.a.broker = spy
	body := map[string]any{"note": "For a colleague", "administrator": true}
	if w := x.browser().get(invitesPath); w.Code != 401 {
		t.Fatal(w.Code)
	}
	if w := guest.get(invitesPath); w.Code != 403 || codeOf(w) != "admin_required" {
		t.Fatal(w.Code, w.Body)
	}
	if w := guest.post(invitesPath+"/mint", body); w.Code != 403 || codeOf(w) != "admin_required" {
		t.Fatal(w.Code, w.Body)
	}
	if w := guest.post(invitesPath+"/revoke", map[string]string{"id": "0123456789abcdef0123456789abcdef"}); w.Code != 403 {
		t.Fatal(w.Code, w.Body)
	}
	csrf := owner.csrf
	owner.csrf = ""
	if w := owner.post(invitesPath+"/mint", body); w.Code != 403 {
		t.Fatal(w.Code, w.Body)
	}
	if spy.called != 0 {
		t.Fatal("refused requests reached the broker")
	}
	owner.csrf = csrf
	w := owner.post(invitesPath+"/mint", body)
	if w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" || !strings.HasPrefix(text(decode(t, w)["link"]), localOrigin+"/setup#") {
		t.Fatal(w.Code, w.Body)
	}
	if w := owner.get(invitesPath); w.Code != 200 || strings.Contains(w.Body.String(), "setup#") || !strings.Contains(w.Body.String(), "Example Owner") {
		t.Fatal(w.Code, w.Body)
	}
}

func TestInvitedAdministratorSurvivesLostBrokerReplyAndRestart(t *testing.T) {
	x := newLocalHarness(t)
	owner := x.browser()
	if w := owner.setup(newDevice(t, true), x.broker.mint(), "owner", "Example Owner"); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	guest, device := x.browser(), newDevice(t, true)
	x.broker.redeemLost, x.broker.lookupDown = true, true
	if w := guest.setup(device, giveTestInvite(x, true), "guest", "Example Guest"); w.Code != 503 || guest.signedIn() {
		t.Fatal(w.Code, w.Body)
	}
	x.broker.lookupDown = false
	x.start()
	if w := guest.signIn(device, tamper{}); w.Code != 204 || !guest.signedIn() {
		t.Fatal(w.Code, w.Body)
	}
	for id, route := range x.broker.routes {
		if route.Username == "guest" {
			role := roleFor(x.a.settingsView(), id)
			if role == nil || role.Source != "site_admin" || role.State != "granted" || !x.a.isAdministrator(id) {
				t.Fatalf("invitee role: %+v", role)
			}
			return
		}
	}
	t.Fatal("invitee was not bound")
}

func TestInviteChecksAdministratorAgainAtFinish(t *testing.T) {
	x := newLocalHarness(t)
	owner := x.browser()
	if w := owner.setup(newDevice(t, true), x.broker.mint(), "owner", "Example Owner"); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	guest := x.browser()
	secret := giveTestInvite(x, true)
	id, options := guest.begin("/auth/setup/begin", map[string]string{"secret": secret, "account": "guest", "display_name": "Example Guest"})
	creator := x.broker.grant.actor
	x.a.mu.Lock()
	err := x.a.setDenyLocked(creator, true)
	x.a.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	if w := guest.post("/auth/setup/finish", map[string]any{"ceremony": id, "credential": newDevice(t, true).create(t, options, tamper{})}); w.Code != 403 || codeOf(w) != "sign_in_link_revoked" {
		t.Fatal(w.Code, w.Body)
	}
	if len(x.broker.routes) != 1 {
		t.Fatal("invite redeemed after its creator lost access")
	}
}
