//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestLocalConfiguredSessionAndAdmissionRecheck(t *testing.T) {
	x := newLocalHarness(t)
	x.a.idleDays, x.a.absoluteTTL = 1, 2*sessionDay
	b, d := x.browser(), newDevice(t, true)
	w := b.setup(d, x.broker.mint(), "owner", "Example Owner")
	if w.Code != 200 || !b.signedIn() {
		t.Fatalf("setup failed: %d", w.Code)
	}
	key := x.a.cookieKey(b.cookies[cookieName])
	s := x.a.sessions[key]
	if s.idleDays != 1 || !s.idle.Equal(x.now.Add(sessionDay)) || !s.absolute.Equal(x.now.Add(2*sessionDay)) {
		t.Fatal("local session did not use configured lifetimes")
	}
	x.broker.mu.Lock()
	delete(x.broker.routes, s.identity.Subject)
	x.broker.mu.Unlock()
	x.a.recheckAdmission(context.Background(), func() bool { return true })
	if b.signedIn() {
		t.Fatal("local session outlived a definite broker denial")
	}
}

// ownerState is what the gateway holds about the one local person.
func (x *localHarness) ownerState() (id string, person localPerson, role *roleEntry, admin bool) {
	x.t.Helper()
	x.a.mu.Lock()
	defer x.a.mu.Unlock()
	for id, person = range x.a.people {
	}
	if id == "" {
		for _, d := range x.a.settings.Designated {
			id = d.ID
		}
	}
	return id, person, roleFor(x.a.settings, id), id != "" && x.a.isAdministratorLocked(id)
}

// The broker commits the owner and its reply never arrives. The gateway
// wrote the passkey and the role first, so the owner is neither without a
// passkey nor without the role: the ledger settles it, at once when it can
// be asked and at the owner's next sign-in when it cannot.
func TestSetupSurvivesALostBrokerReply(t *testing.T) {
	t.Run("the ledger answers at once", func(t *testing.T) {
		x := newLocalHarness(t)
		b, d := x.browser(), newDevice(t, true)
		x.broker.redeemLost = true
		w := b.setup(d, x.broker.mint(), "aino", "Aino Virtanen")
		if w.Code != 200 || string(decode(t, w)["signed_in"]) != "true" || !b.signedIn() {
			t.Fatalf("setup with a lost reply: %d %s", w.Code, w.Body.String())
		}
		if _, person, role, admin := x.ownerState(); len(person.Passkeys) != 1 || person.Passkeys[0].Pending != "" || !admin || role.State != "granted" {
			t.Fatalf("owner: %+v %+v admin=%v", person, role, admin)
		}
	})
	t.Run("the gateway stops before it learns", func(t *testing.T) {
		x := newLocalHarness(t)
		b, d := x.browser(), newDevice(t, true)
		x.broker.redeemLost, x.broker.lookupDown = true, true
		w := b.setup(d, x.broker.mint(), "aino", "Aino Virtanen")
		if w.Code != 503 || codeOf(w) != "temporarily_unavailable" || b.signedIn() {
			t.Fatalf("setup: %d %s", w.Code, w.Body.String())
		}
		// The account exists; the passkey and the role wait.
		id, person, role, admin := x.ownerState()
		if len(person.Passkeys) != 1 || person.Passkeys[0].Pending != pendingSetup || !person.FirstLoginOwed || admin || role == nil || role.Source != "operator" || role.State != "pending" {
			t.Fatalf("pending owner: %+v %+v admin=%v", person, role, admin)
		}
		if got := x.lastReason("sign_in_link"); got != "setup_unsettled" {
			t.Fatalf("journal: %s", got)
		}
		// While the ledger cannot be asked the pending passkey signs
		// nobody in, and nothing is dropped.
		if w := b.signIn(d, tamper{}); w.Code != 503 || b.signedIn() {
			t.Fatalf("sign-in while unsettled: %d %s", w.Code, w.Body.String())
		}
		// The gateway restarts on what it wrote.
		x.broker.lookupDown = false
		x.start()
		if _, person, _, admin := x.ownerState(); person.Passkeys[0].Pending != pendingSetup || admin {
			t.Fatalf("after restart: %+v admin=%v", person, admin)
		}
		// The owner's next sign-in grants the role and gives the first login.
		if w := b.signIn(d, tamper{}); w.Code != 204 || !b.signedIn() {
			t.Fatalf("next sign-in: %d %s", w.Code, w.Body.String())
		}
		_, person, role, admin = x.ownerState()
		x.a.mu.Lock()
		_, receipt := x.a.settings.OnboardingReceipts[id]
		x.a.mu.Unlock()
		if person.Passkeys[0].Pending != "" || person.FirstLoginOwed || !admin || role.State != "granted" || role.Source != "operator" || !receipt {
			t.Fatalf("owner after the next sign-in: %+v %+v admin=%v receipt=%v", person, role, admin, receipt)
		}
		if w := decode(t, b.get("/api/v1/server")); string(w["administrator"]) != "true" {
			t.Fatalf("server read: %v", w)
		}
	})
}

// A redemption the broker never committed leaves nothing behind: the
// pending passkey signs nobody in, and it and the role recorded for it are
// dropped as soon as the ledger says the subject has no account. The link
// is still good.
func TestSetupThatNeverCommittedLeavesNothing(t *testing.T) {
	x := newLocalHarness(t)
	secret := x.broker.mint()
	b, d := x.browser(), newDevice(t, true)
	// The broker is not reached, and neither is its ledger.
	x.broker.redeemDown, x.broker.lookupDown = true, true
	if w := b.setup(d, secret, "aino", "Aino Virtanen"); w.Code != 503 {
		t.Fatalf("setup: %d %s", w.Code, w.Body.String())
	}
	if _, person, role, _ := x.ownerState(); len(person.Passkeys) != 1 || role == nil {
		t.Fatalf("nothing pending: %+v %+v", person, role)
	}
	x.broker.lookupDown = false
	// The redemption may still be waiting in the broker, also for a
	// gateway that restarted meanwhile: until it cannot be, "no account
	// yet" drops nothing, and the pending passkey signs nobody in.
	x.start()
	x.advance(SetupGrace - time.Second)
	// The first link has run out by now; root makes another.
	secret = x.broker.mint()
	if w := b.signIn(d, tamper{}); w.Code != 503 || b.signedIn() || x.lastReason("passkey_sign_in") != "setup_unsettled" {
		t.Fatalf("sign-in while the redemption may be waiting: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/setup/describe", map[string]any{"secret": secret}); w.Code != 200 {
		t.Fatalf("describe: %d", w.Code)
	}
	if _, person, role, _ := x.ownerState(); len(person.Passkeys) != 1 || role == nil {
		t.Fatalf("dropped while the redemption may be waiting: %+v %+v", person, role)
	}
	x.advance(time.Second)
	if w := b.signIn(d, tamper{}); w.Code != 403 || codeOf(w) != "passkey_rejected" || b.signedIn() || x.lastReason("passkey_sign_in") != "setup_not_committed" {
		t.Fatalf("sign-in with a passkey whose setup never committed: %d %s", w.Code, w.Body.String())
	}
	if id, person, role, admin := x.ownerState(); id != "" || len(person.Passkeys) != 0 || role != nil || admin {
		t.Fatalf("left behind: %q %+v %+v", id, person, role)
	}
	// A definite refusal drops at once: the name was taken meanwhile.
	x.broker.mu.Lock()
	x.broker.taken["aino"] = true
	x.broker.mu.Unlock()
	id, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret, "account": "aino-habitat", "display_name": "Aino Virtanen"})
	x.broker.mu.Lock()
	x.broker.taken["aino-habitat"] = true
	x.broker.mu.Unlock()
	w := b.post("/auth/setup/finish", map[string]any{"ceremony": id, "credential": d.create(t, options, tamper{})})
	if w.Code != 409 || codeOf(w) != "account_name_unavailable" || x.lastReason("sign_in_link") != "broker_name_collision" {
		t.Fatalf("setup with a name taken meanwhile: %d %s (%s)", w.Code, w.Body.String(), x.lastReason("sign_in_link"))
	}
	if id, person, role, _ := x.ownerState(); id != "" || len(person.Passkeys) != 0 || role != nil {
		t.Fatalf("left behind after a refusal: %q %+v %+v", id, person, role)
	}
	// The link was not used up by any of it.
	if w := b.setup(d, secret, "aino-web", "Aino Virtanen"); w.Code != 200 || !b.signedIn() {
		t.Fatalf("setup after the refusals: %d %s", w.Code, w.Body.String())
	}
	if _, person, _, admin := x.ownerState(); len(person.Passkeys) != 1 || !admin {
		t.Fatalf("owner: %+v admin=%v", person, admin)
	}
}

// A role recorded for an owner whose setup stopped before the passkey was
// stored names a subject with no account, and is dropped when the next
// link is opened. A role whose subject does have an account stays.
func TestOwnerRoleWithoutAnAccountIsDropped(t *testing.T) {
	x := newLocalHarness(t)
	ghost := localSubjectOf([]byte("0123456789abcdef"))
	kept := localSubjectOf([]byte("fedcba9876543210"))
	x.a.mu.Lock()
	next := x.a.settings
	next.Designated = []designation{{ghost, rootActor, "2026-12-04T09:00:00Z"}, {kept, rootActor, "2026-12-04T09:00:00Z"}}
	if err := x.a.commitAdministration(next); err != nil {
		t.Fatal(err)
	}
	x.a.mu.Unlock()
	x.broker.mu.Lock()
	x.broker.routes[kept] = BrokerRoute{UID: 2500, Username: "kept", Socket: "/run/open-habitat/users/kept/daemon.sock"}
	x.broker.mu.Unlock()
	// A link the broker does not know settles nothing.
	if w := x.browser().post("/auth/setup/describe", map[string]any{"secret": strings.Repeat("A", 43)}); w.Code != 403 || codeOf(w) != "sign_in_link_invalid" {
		t.Fatalf("describe with no link: %d %s", w.Code, w.Body.String())
	}
	x.a.mu.Lock()
	count := len(x.a.settings.Designated)
	x.a.mu.Unlock()
	if count != 2 {
		t.Fatalf("an unknown link changed the roles: %d", count)
	}
	if w := x.browser().post("/auth/setup/describe", map[string]any{"secret": x.broker.mint()}); w.Code != 200 {
		t.Fatalf("describe: %d %s", w.Code, w.Body.String())
	}
	x.a.mu.Lock()
	defer x.a.mu.Unlock()
	if len(x.a.settings.Designated) != 1 || x.a.settings.Designated[0].ID != kept {
		t.Fatalf("roles after settling: %+v", x.a.settings.Designated)
	}
}

// Root's link for an owner who lost every passkey adds a passkey to the
// account it names. The page offers to remove the old ones; a removed
// passkey's sessions end, and the recovering browser is signed in.
func TestRecoveryThroughRootsLink(t *testing.T) {
	x := newLocalHarness(t)
	old, lost, id := x.owner(true)
	x.advance(time.Minute)
	kept := newDevice(t, true)
	if w := old.add(kept, "Tablet"); w.Code != 200 {
		t.Fatalf("add: %d", w.Code)
	}
	tablet := x.browser()
	if w := tablet.signIn(kept, tamper{}); w.Code != 204 || !tablet.signedIn() {
		t.Fatalf("tablet sign-in: %d", w.Code)
	}
	secret := x.broker.mint()
	b, d := x.browser(), newDevice(t, true)
	w := b.post("/auth/setup/describe", map[string]any{"secret": secret})
	m := decode(t, w)
	var listed []listedPasskey
	if json.Unmarshal(m["passkeys"], &listed) != nil || w.Code != 200 || text(m["kind"]) != "recovery" || text(m["account"]) != "aino" || text(m["display_name"]) != "Aino Virtanen" || len(listed) != 2 {
		t.Fatalf("describe: %d %s", w.Code, w.Body.String())
	}
	// A recovery chooses no account and renames nobody.
	if w := b.post("/auth/setup/begin", map[string]any{"secret": secret, "account": "other"}); w.Code != 400 {
		t.Fatalf("recovery with an account name: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/setup/begin", map[string]any{"secret": secret, "display_name": "Someone Else"}); w.Code != 400 || codeOf(w) != "display_name_mismatch" {
		t.Fatalf("recovery with a new display name: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/setup/name", map[string]any{"secret": secret, "account": "root"}); w.Code != 400 {
		t.Fatalf("name check with a recovery link: %d %s", w.Code, w.Body.String())
	}
	x.advance(time.Minute)
	ceremony, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret})
	// A passkey that is not the person's cannot be named for removal.
	if w := b.post("/auth/setup/finish", map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{}), "remove": []string{"ZZZZZZZZZZZZZZZZZZZZZZ"}}); w.Code != 400 {
		t.Fatalf("recovery removing an unknown passkey: %d %s", w.Code, w.Body.String())
	}
	if _, person, _, _ := x.ownerState(); len(person.Passkeys) != 2 {
		t.Fatalf("a refused recovery changed the passkeys: %+v", person.Passkeys)
	}
	ceremony, options = b.begin("/auth/setup/begin", map[string]any{"secret": secret})
	w = b.post("/auth/setup/finish", map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{}), "name": "New laptop", "remove": []string{listed[0].ID}})
	if w.Code != 200 || text(decode(t, w)["kind"]) != "recovery" || string(decode(t, w)["signed_in"]) != "true" || !b.signedIn() {
		t.Fatalf("recovery: %d %s", w.Code, w.Body.String())
	}
	list, change := b.passkeys()
	if len(list) != 2 || list[0].Name != "Tablet" || list[1].Name != "New laptop" || !list[1].Current || change != "allowed" {
		t.Fatalf("passkeys after recovery: %+v %s", list, change)
	}
	// The removed passkey's session ended; the kept one's did not.
	if old.signedIn() || !tablet.signedIn() {
		t.Fatal("recovery ended the wrong sessions")
	}
	if w := x.browser().signIn(lost, tamper{}); w.Code != 403 {
		t.Fatalf("sign-in with the removed passkey: %d", w.Code)
	}
	// Recovery created and renamed nothing, and the role is as it was.
	x.broker.mu.Lock()
	routes := len(x.broker.routes)
	x.broker.mu.Unlock()
	if got, _, role, admin := x.ownerState(); got != id || routes != 1 || !admin || role.Source != "operator" {
		t.Fatalf("after recovery: %s routes=%d %+v", got, routes, role)
	}
	if w := b.post("/auth/setup/describe", map[string]any{"secret": secret}); w.Code != 403 || codeOf(w) != "sign_in_link_used" {
		t.Fatalf("describe after use: %d %s", w.Code, w.Body.String())
	}
}

// The gateway may hold no record of the owner: its file was lost, or a
// setup stopped half way. Root's recovery link names the account and its
// subject, and the record starts again from them.
func TestRecoveryOfAnOwnerTheGatewayHasNoRecordOf(t *testing.T) {
	x := newLocalHarness(t)
	old, lost, id := x.owner(true)
	if err := os.Remove(x.file("local-identities.json")); err != nil {
		t.Fatal(err)
	}
	x.start()
	// Without the passkey record no session of the owner is honoured.
	if old.signedIn() {
		t.Fatal("a session outlived the passkey record")
	}
	if w := x.browser().signIn(lost, tamper{}); w.Code != 403 {
		t.Fatalf("sign-in without a record: %d", w.Code)
	}
	secret := x.broker.mint()
	b, d := x.browser(), newDevice(t, true)
	w := b.post("/auth/setup/describe", map[string]any{"secret": secret})
	if m := decode(t, w); w.Code != 200 || text(m["kind"]) != "recovery" || text(m["account"]) != "aino" || text(m["display_name"]) != "" || string(m["passkeys"]) != "[]" {
		t.Fatalf("describe: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/setup/begin", map[string]any{"secret": secret}); w.Code != 400 || codeOf(w) != "display_name_mismatch" {
		t.Fatalf("recovery without a name for a record that has none: %d %s", w.Code, w.Body.String())
	}
	ceremony, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret, "display_name": "Aino V."})
	if w := b.post("/auth/setup/finish", map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{})}); w.Code != 200 || !b.signedIn() {
		t.Fatalf("recovery: %d %s", w.Code, w.Body.String())
	}
	got, person, role, admin := x.ownerState()
	if got != id || person.Name != "Aino V." || len(person.Passkeys) != 1 || person.FirstLoginOwed || !admin || role.State != "granted" {
		t.Fatalf("owner after recovery: %s %+v %+v admin=%v", got, person, role, admin)
	}
}

// A recovery passkey becomes the person's only on the broker's own word
// that this request used the link. Refused, unanswered or expired, it
// signs nobody in and is not kept.
func TestRecoveryThatIsNotConfirmedAddsNoPasskey(t *testing.T) {
	x := newLocalHarness(t)
	owner, first, subject := x.owner(true)
	for name, fault := range map[string]func(){
		"the reply is lost":    func() { x.broker.redeemLost = true },
		"the broker is down":   func() { x.broker.redeemDown = true },
		"the broker refuses":   func() { x.broker.redeemRefuse = GrantInvalid },
		"the link ran out":     func() { x.advance(31 * time.Minute) },
		"another link was cut": func() { x.broker.mint() },
	} {
		t.Run(name, func(t *testing.T) {
			secret := x.broker.mint()
			b, d := x.browser(), newDevice(t, true)
			ceremony, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret})
			answer := map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{}), "remove": []string{}}
			x.advance(time.Minute)
			if name == "the link ran out" {
				// The ceremony is five minutes, the link thirty: begin late.
				x.advance(26 * time.Minute)
				ceremony, options = b.begin("/auth/setup/begin", map[string]any{"secret": secret})
				answer = map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{})}
				x.advance(4 * time.Minute)
			} else {
				fault()
			}
			w := b.post("/auth/setup/finish", answer)
			if w.Code == 200 || b.signedIn() {
				t.Fatalf("recovery: %d %s", w.Code, w.Body.String())
			}
			if _, person, _, _ := x.ownerState(); len(person.Passkeys) != 1 || person.Passkeys[0].Credential != b64(first.id) {
				t.Fatalf("passkeys after an unconfirmed recovery: %+v", person.Passkeys)
			}
			d.handle = first.handle
			if w := x.browser().signIn(d, tamper{}); w.Code != 403 {
				t.Fatalf("sign-in with the unconfirmed passkey: %d", w.Code)
			}
		})
	}
	for _, duringRedeem := range []bool{false, true} {
		secret := x.broker.mint()
		b, d := x.browser(), newDevice(t, true)
		ceremony, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret})
		deny := func() {
			x.a.mu.Lock()
			defer x.a.mu.Unlock()
			if err := x.a.setDenyLocked(subject, true); err != nil {
				t.Fatal(err)
			}
		}
		if duringRedeem {
			x.broker.hook = func(op, _ string) {
				if op == "grant_redeem" {
					deny()
				}
			}
		} else {
			deny()
			for _, path := range []string{"/auth/setup/describe", "/auth/setup/begin"} {
				if w := b.post(path, map[string]any{"secret": secret}); w.Code != 403 || codeOf(w) != "sign_in_link_invalid" {
					t.Fatalf("%s during withdrawal: %d %s", path, w.Code, w.Body.String())
				}
			}
		}
		if w := b.post("/auth/setup/finish", map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{})}); w.Code != 403 || codeOf(w) != "sign_in_link_invalid" {
			t.Fatalf("finish during withdrawal: %d %s", w.Code, w.Body.String())
		}
		x.broker.hook = nil
		if err := x.a.clearDeny(subject); err != nil {
			t.Fatal(err)
		}
		if _, person, _, _ := x.ownerState(); len(person.Passkeys) != 1 || person.Passkeys[0].Credential != b64(first.id) {
			t.Fatal("recovery changed the passkeys during gateway withdrawal")
		}
	}
	if !owner.signedIn() {
		t.Fatal("the owner's own session ended")
	}
	if w := x.browser().signIn(first, tamper{}); w.Code != 204 {
		t.Fatalf("the owner's passkey: %d", w.Code)
	}
}

// What the page is told about a link that cannot be used, and that none of
// the link routes says anything without one.
func TestSignInLinkRefusals(t *testing.T) {
	x := newLocalHarness(t)
	b := x.browser()
	secret := x.broker.mint()
	for _, path := range []string{"/auth/setup/describe", "/auth/setup/begin", "/auth/setup/name"} {
		body := map[string]any{"secret": strings.Repeat("A", 42) + "E", "account": "aino", "display_name": "Aino"}
		if path == "/auth/setup/describe" {
			delete(body, "account")
			delete(body, "display_name")
		}
		if path == "/auth/setup/name" {
			delete(body, "display_name")
		}
		if w := b.post(path, body); w.Code != 403 || codeOf(w) != "sign_in_link_invalid" {
			t.Fatalf("%s with a secret that is no link's: %d %s", path, w.Code, w.Body.String())
		}
		// The last is 43 characters of the alphabet that no 32 bytes encode to.
		for _, bad := range []string{"", "short", strings.Repeat("A", 44), strings.Repeat("A", 42) + "=", strings.Repeat("A", 42) + "/", strings.Repeat("B", 43)} {
			body["secret"] = bad
			if w := b.post(path, body); w.Code != 400 {
				t.Fatalf("%s with secret %q: %d", path, bad, w.Code)
			}
		}
	}
	x.advance(30 * time.Minute)
	if w := b.post("/auth/setup/describe", map[string]any{"secret": secret}); w.Code != 403 || codeOf(w) != "sign_in_link_expired" {
		t.Fatalf("expired link: %d %s", w.Code, w.Body.String())
	}
	// A new link ends the earlier one.
	first := x.broker.mint()
	second := x.broker.mint()
	if w := b.post("/auth/setup/describe", map[string]any{"secret": first}); w.Code != 403 || codeOf(w) != "sign_in_link_invalid" {
		t.Fatalf("replaced link: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/setup/describe", map[string]any{"secret": second}); w.Code != 200 {
		t.Fatalf("live link: %d %s", w.Code, w.Body.String())
	}
	// Guessing secrets is rate-limited like sign-in starts; the holder of a
	// live link is not slowed by checking names.
	guesser := x.browser()
	limited := false
	for range 20 {
		if w := guesser.post("/auth/setup/describe", map[string]any{"secret": strings.Repeat("A", 42) + "I"}); w.Code == 429 {
			limited = true
		}
	}
	if !limited {
		t.Fatal("guessing was never limited")
	}
	holder := x.browser()
	for i := range 40 {
		if w := holder.post("/auth/setup/name", map[string]any{"secret": second, "account": "aino"}); w.Code != 200 {
			t.Fatalf("name check %d by the link's holder: %d", i, w.Code)
		}
	}
	// Another page's request is refused before the broker is asked.
	x.broker.mu.Lock()
	x.broker.ops = nil
	x.broker.mu.Unlock()
	for _, origin := range []string{"https://evil.test", "https://code.host.test", ""} {
		r := httptest.NewRequest("POST", localOrigin+"/auth/setup/describe", strings.NewReader(`{"secret":"`+second+`"}`))
		r.Header.Set("Content-Type", "application/json")
		if origin != "" {
			r.Header.Set("Origin", origin)
		}
		w := httptest.NewRecorder()
		x.h.ServeHTTP(w, r)
		if w.Code != 403 {
			t.Fatalf("describe from origin %q: %d", origin, w.Code)
		}
	}
	x.broker.mu.Lock()
	asked := len(x.broker.ops)
	x.broker.mu.Unlock()
	if asked != 0 {
		t.Fatalf("the broker was asked %d times for another origin", asked)
	}
}

// An installation has one sign-in source, and a session the other source
// made is not honoured: not a GitHub session left in the store of an
// installation that now signs people in locally, and not the reverse.
func TestSessionsOfTheOtherSourceAreNotHonoured(t *testing.T) {
	now := time.Date(2026, 12, 4, 9, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	dir := t.TempDir()
	store := dir + "/sessions.json"
	github, err := NewAuth(OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: localOrigin, CallbackURL: localOrigin + "/auth/github/callback"}, AuthOptions{Provider: &fakeProvider{}, Sink: &fakeSink{}, Broker: newFakeBroker(), Now: clock, SessionFile: store})
	if err != nil {
		t.Fatal(err)
	}
	secret := func(c string) string { return strings.Repeat(c, 43) }
	base := session{csrf: "csrf", idle: now.Add(time.Hour), absolute: now.Add(2 * time.Hour), created: now, authAt: now}
	alice, owner := base, base
	alice.identity, alice.id, alice.method = Identity{Provider: "github", Subject: "42", UID: 1001, Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}, "AAAAAAAAAAAAAAAAAAAAAA", "github"
	ownerID := localSubjectOf([]byte("0123456789abcdef"))
	owner.identity, owner.id, owner.method, owner.credential, owner.passkeyAt = Identity{Provider: "local", Subject: ownerID, UID: 1002, Username: "owner", Socket: "/run/open-habitat/users/owner/daemon.sock"}, "BBBBBBBBBBBBBBBBBBBBBB", "passkey", "Y3JlZGVudGlhbA", now
	github.mu.Lock()
	if err := github.changedSessions(func(next map[string]session) {
		next[github.sessionKey(secret("G"))] = alice
		next[github.sessionKey(secret("L"))] = owner
	}); err != nil {
		t.Fatal(err)
	}
	github.mu.Unlock()
	read := func(a *Auth, cookie string) int {
		r := httptest.NewRequest("GET", localOrigin+"/auth/session", nil)
		r.AddCookie(&http.Cookie{Name: cookieName, Value: cookie})
		w := httptest.NewRecorder()
		NewWithAuth("", a).ServeHTTP(w, r)
		return w.Code
	}
	if got := read(github, secret("G")); got != 200 {
		t.Fatalf("GitHub session on a GitHub installation: %d", got)
	}
	if got := read(github, secret("L")); got != 401 {
		t.Fatalf("local session on a GitHub installation: %d", got)
	}
	// The same store under an installation that signs people in locally,
	// whose record has the owner's passkey.
	local, err := NewAuth(OAuthConfig{SignIn: "local", Origin: localOrigin}, AuthOptions{Sink: &fakeSink{}, Broker: newFakeBroker(), Now: clock, SessionFile: store})
	if err != nil {
		t.Fatal(err)
	}
	if got := read(local, secret("L")); got != 401 {
		t.Fatalf("local session whose passkey nobody has: %d", got)
	}
	local.mu.Lock()
	err = local.changedLocal(func(next map[string]localPerson) {
		next[ownerID] = localPerson{Name: "Owner", Created: "2026-12-04T09:00:00Z", Passkeys: []passkeyRecord{{ID: "CCCCCCCCCCCCCCCCCCCCCC", Credential: "Y3JlZGVudGlhbA", PublicKey: "a2V5", Name: "Key", Created: "2026-12-04T09:00:00Z"}}}
	})
	local.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	if got := read(local, secret("L")); got != 200 {
		t.Fatalf("local session on a local installation: %d", got)
	}
	if got := read(local, secret("G")); got != 401 {
		t.Fatalf("GitHub session on a local installation: %d", got)
	}
	// A GitHub session cannot hand itself on by a device link there either.
	r := httptest.NewRequest("POST", localOrigin+"/auth/link", nil)
	r.AddCookie(&http.Cookie{Name: cookieName, Value: secret("G")})
	r.Header.Set("Origin", localOrigin)
	r.Header.Set("X-Agent-Host-CSRF", "csrf")
	w := httptest.NewRecorder()
	NewWithAuth("", local).ServeHTTP(w, r)
	if w.Code != 401 {
		t.Fatalf("device link from a GitHub session on a local installation: %d", w.Code)
	}
}

// The passkey record is the gateway's own private file. One that cannot be
// trusted stops a local installation, as the administration record does; a
// GitHub installation never reads it.
func TestLocalIdentityRecordIsCheckedAtStart(t *testing.T) {
	x := newLocalHarness(t)
	x.owner(true)
	path := x.file("local-identities.json")
	good, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	start := func(source string) error {
		cfg := OAuthConfig{SignIn: "local", Origin: localOrigin}
		opts := AuthOptions{Sink: &fakeSink{}, Broker: x.broker, LocalFile: path}
		if source == "github" {
			cfg = OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: localOrigin, CallbackURL: localOrigin + "/auth/github/callback"}
			opts.Provider = &fakeProvider{}
		}
		_, err := NewAuth(cfg, opts)
		return err
	}
	if err := start("local"); err != nil {
		t.Fatalf("the record the gateway wrote: %v", err)
	}
	var whole map[string]any
	if json.Unmarshal(good, &whole) != nil {
		t.Fatal("record is not JSON")
	}
	edit := func(change func(person map[string]any, key map[string]any)) []byte {
		var m map[string]any
		_ = json.Unmarshal(good, &m)
		for _, p := range m["people"].(map[string]any) {
			person := p.(map[string]any)
			change(person, person["passkeys"].([]any)[0].(map[string]any))
		}
		out, _ := json.Marshal(m)
		return out
	}
	for name, content := range map[string][]byte{
		"not JSON":                   []byte("{"),
		"another version":            bytes.Replace(good, []byte(`"version":1`), []byte(`"version":2`), 1),
		"an unknown field":           bytes.Replace(good, []byte(`"version":1`), []byte(`"version":1,"extra":true`), 1),
		"trailing data":              append(append([]byte{}, good...), []byte("{}")...),
		"no people":                  []byte(`{"version":1}`),
		"a nameless person":          edit(func(p, _ map[string]any) { p["name"] = "" }),
		"a padded credential":        edit(func(_, k map[string]any) { k["credential"] = k["credential"].(string) + "=" }),
		"no public key":              edit(func(_, k map[string]any) { k["public_key"] = "" }),
		"an unknown pending":         edit(func(_, k map[string]any) { k["pending"] = "later" }),
		"an unknown transport":       edit(func(_, k map[string]any) { k["transports"] = []string{"telepathy"} }),
		"a bad time":                 edit(func(_, k map[string]any) { k["created"] = "yesterday" }),
		"a bad list id":              edit(func(_, k map[string]any) { k["id"] = "short" }),
		"a subject that is nobody's": bytes.Replace(good, []byte(`"local:`), []byte(`"42`), 1),
		"one credential twice": edit(func(p, k map[string]any) {
			second := map[string]any{}
			for field, v := range k {
				second[field] = v
			}
			second["id"] = "DDDDDDDDDDDDDDDDDDDDDD"
			p["passkeys"] = []any{k, second}
		}),
	} {
		if err := os.WriteFile(path, content, 0600); err != nil {
			t.Fatal(err)
		}
		if err := start("local"); !errors.Is(err, ErrLocalIdentityState) {
			t.Errorf("%s: started with %v", name, err)
		}
		if err := start("github"); err != nil {
			t.Errorf("%s: a GitHub installation read the record: %v", name, err)
		}
	}
	if err := os.WriteFile(path, good, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, 0644); err != nil {
		t.Fatal(err)
	}
	if err := start("local"); !errors.Is(err, ErrLocalIdentityState) {
		t.Errorf("a record others can read: started with %v", err)
	}
	// A running gateway whose record stops being its private file writes
	// nothing over it.
	x.a.mu.Lock()
	err = x.a.changedLocal(func(map[string]localPerson) {})
	x.a.mu.Unlock()
	if !errors.Is(err, ErrLocalIdentityState) {
		t.Fatalf("a write to a record others can read: %v", err)
	}
}

// While a redemption is on its way to the broker nothing settles its
// subject: the ledger's "no account yet" is not an answer, and dropping the
// pending passkey then would leave the new owner without one.
func TestSettlingLeavesARedemptionInProgressAlone(t *testing.T) {
	x := newLocalHarness(t)
	b, d := x.browser(), newDevice(t, true)
	asked := 0
	x.broker.hook = func(op, id string) {
		if op != "grant_redeem" {
			return
		}
		asked++
		// The hook runs inside the broker; a lookup from here would wait
		// for it forever, which is the point: neither call makes one.
		x.a.settleLocal(context.Background())
		if bound, err := x.a.settleSetup(context.Background(), id, true); err == nil || bound {
			t.Errorf("a subject in redemption was settled: %v %v", bound, err)
		}
	}
	if w := b.setup(d, x.broker.mint(), "aino", "Aino Virtanen"); w.Code != 200 || !b.signedIn() {
		t.Fatalf("setup: %d %s", w.Code, w.Body.String())
	}
	if _, person, _, admin := x.ownerState(); asked != 1 || len(person.Passkeys) != 1 || person.Passkeys[0].Pending != "" || !admin {
		t.Fatalf("owner: asked=%d %+v admin=%v", asked, person, admin)
	}
}

// The owner's role came with root's link. It is root's: a browser
// administrator cannot revoke it, host apply's convergence leaves it
// alone, root can end it, and a site.json declaration takes it over.
func TestOwnerRoleIsRoots(t *testing.T) {
	x := newLocalHarness(t)
	_, _, id := x.owner(true)
	x.broker.mu.Lock()
	route := x.broker.routes[id]
	x.broker.mu.Unlock()
	access := &ownerAccess{localBroker: x.broker, row: AccessRow{ID: id, Source: "operator", State: "joined", Username: route.Username}}
	x.a.broker = access
	if _, err := x.a.revokeDesignation(context.Background(), id, id); !errors.Is(err, ErrOperatorOwned) {
		t.Fatalf("a browser administrator's revocation of the owner's role: %v", err)
	}
	if !x.a.isAdministrator(id) {
		t.Fatal("the owner lost the role")
	}
	// What root's `admin settings show` and host apply read: the role is
	// listed as a designation, which apply neither removes nor requires.
	raw, err := x.a.AdminControl(context.Background(), []byte(`{"operation":"show"}`))
	if err != nil || !strings.Contains(string(raw), `"actor":"root"`) || !strings.Contains(string(raw), id) {
		t.Fatalf("show: %s %v", raw, err)
	}
	// The access list shows it as the server's, with no actor to name.
	view, err := x.a.accessList(context.Background())
	if err != nil || len(view.Entries) != 1 || view.Entries[0].AdministratorRole == nil || *view.Entries[0].AdministratorRole != (roleEntry{Source: "operator", State: "granted"}) {
		t.Fatalf("access list: %+v %v", view.Entries, err)
	}
	// A site.json declaration of the same subject takes it over.
	if _, err := x.a.AdminControl(context.Background(), []byte(`{"operation":"role","subject":"`+id+`","administrator":true}`)); err != nil {
		t.Fatal(err)
	}
	x.a.mu.Lock()
	designated, admin := x.a.designatedLocked(id), x.a.isAdministratorLocked(id)
	x.a.mu.Unlock()
	if designated || !admin {
		t.Fatalf("after root's declaration: designated=%v admin=%v", designated, admin)
	}
	// And root can end it.
	if _, err := x.a.AdminControl(context.Background(), []byte(`{"operation":"role","subject":"`+id+`","administrator":false}`)); err != nil {
		t.Fatal(err)
	}
	if x.a.isAdministrator(id) {
		t.Fatal("root could not end the owner's role")
	}
}

// ownerAccess adds the broker's access read to the local broker, with the
// owner's row as the broker reports it: root's.
type ownerAccess struct {
	*localBroker
	AccessBroker
	row AccessRow
}

func (o *ownerAccess) AccessRead(context.Context, string) (AccessPage, error) {
	return AccessPage{Mode: "list", Rows: []AccessRow{o.row}}, nil
}
func (o *ownerAccess) AccessList(context.Context) (AccessPage, error) {
	return AccessPage{Mode: "list", Rows: []AccessRow{o.row}}, nil
}
func (o *ownerAccess) Teams(context.Context) ([]TeamSource, error) { return nil, nil }

// The passkey routes exist only where the installation signs people in
// locally. On a GitHub installation each answers as a path the gateway
// never had: nothing there attaches a passkey to a GitHub person.
func TestPasskeyRoutesFollowTheSource(t *testing.T) {
	paths := []string{"/auth/passkey/sign-in/begin", "/auth/passkey/sign-in/finish", "/auth/passkey/verify/begin", "/auth/passkey/verify/finish", "/auth/passkeys/add/begin", "/auth/passkeys/add/finish", "/auth/passkeys/rename", "/auth/passkeys/revoke", "/auth/setup/describe", "/auth/setup/name", "/auth/setup/begin", "/auth/setup/finish"}
	post := func(h http.Handler, path string, c *http.Cookie) int {
		r := httptest.NewRequest("POST", localOrigin+path, strings.NewReader("{}"))
		r.Header.Set("Origin", localOrigin)
		r.Header.Set("Content-Type", "application/json")
		if c != nil {
			r.AddCookie(c)
			r.Header.Set("X-Agent-Host-CSRF", "csrf")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	github, a, _, _, now := fixture(t)
	a.mu.Lock()
	a.sessions[a.cookieKey("alice")] = session{identity: Identity{Provider: "github", Subject: "42", UID: 1001, Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}, csrf: "csrf", method: "github", idle: now.Add(time.Hour), absolute: now.Add(time.Hour)}
	a.mu.Unlock()
	alice := &http.Cookie{Name: cookieName, Value: "alice"}
	never := post(github, "/auth/no-such-route", alice)
	for _, path := range paths {
		for _, c := range []*http.Cookie{nil, alice} {
			if got := post(github, path, c); got != never {
				t.Errorf("GitHub installation, %s: %d, want %d as for an unknown path", path, got, never)
			}
		}
	}
	r := httptest.NewRequest("GET", localOrigin+"/auth/passkeys", nil)
	r.AddCookie(alice)
	w := httptest.NewRecorder()
	github.ServeHTTP(w, r)
	if w.Code != never {
		t.Errorf("GitHub installation, passkey list: %d", w.Code)
	}
	x := newLocalHarness(t)
	for _, path := range paths {
		if got := post(x.h, path, nil); got == never {
			t.Errorf("local installation has no %s", path)
		}
	}
	// And the GitHub sign-in is not there.
	if w := x.browser().get("/auth/github/start"); w.Code != never {
		t.Errorf("local installation, GitHub start: %d", w.Code)
	}
}

// The editor and view origins may be subdomains of the site, which WebAuthn
// lets name the site as their relying party. The gateway accepts a passkey
// only from the site origin, and those origins also switch the browser's
// passkey API off.
func TestSiblingOriginsSwitchThePasskeyAPIOff(t *testing.T) {
	a, err := NewAuth(OAuthConfig{SignIn: "local", Origin: "https://host.test", EditorOrigin: "https://code-*.host.test", ViewOrigin: "https://oh-view-*.host.test"}, AuthOptions{Sink: &fakeSink{}, Broker: newFakeBroker()})
	if err != nil {
		t.Fatal(err)
	}
	h := NewWithAuth("", a)
	editor := strings.TrimPrefix(a.editorPersonOrigin(Identity{Provider: "local", Subject: localSubjectOf([]byte("0123456789abcdef"))}), "https://")
	view := "oh-view-" + strings.Repeat("a", viewLabelLength) + ".host.test"
	if !a.isEditorHost(editor) || !a.isViewHost(view) {
		t.Fatalf("hosts: %s %s", editor, view)
	}
	for _, host := range []string{editor, view} {
		r := httptest.NewRequest("GET", "https://"+host+"/", nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		policy := w.Header().Get("Permissions-Policy")
		if !strings.Contains(policy, "publickey-credentials-get=()") || !strings.Contains(policy, "publickey-credentials-create=()") {
			t.Errorf("%s: Permissions-Policy %q (status %d)", host, policy, w.Code)
		}
	}
}

// What the new events may say (the journal's policy: fixed words, the
// account name the broker gave and a credential's fingerprint). Nothing a
// person typed, no subject, no challenge, no credential id and no part of
// root's link reaches the journal.
func TestPasskeyEventsCarryOnlyFixedFields(t *testing.T) {
	x := newLocalHarness(t)
	secret := x.broker.mint()
	b, d := x.browser(), newDevice(t, false)
	ceremony, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret, "account": "aino", "display_name": "Aino Salainen"})
	flow := b.cookies[passkeyFlowCookie]
	var challenge struct {
		Challenge string `json:"challenge"`
	}
	_ = json.Unmarshal(options, &challenge)
	if w := b.post("/auth/setup/finish", map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{}), "name": "Avainnippu"}); w.Code != 200 || !b.signedIn() {
		t.Fatalf("setup: %d %s", w.Code, w.Body.String())
	}
	id, _, _, _ := x.ownerState()
	// One of everything: sign-ins accepted and refused in each way, a
	// verification, an added and a revoked passkey, a recovery, a refused
	// link, a broker that denies.
	second := newDevice(t, true)
	x.advance(time.Minute)
	b.add(second, "Toinen avain")
	b.verify(d, tamper{})
	b.verify(d, tamper{badSig: true})
	other := x.browser()
	other.signIn(second, tamper{})
	other.signIn(second, tamper{origin: "https://evil.test"})
	other.signIn(second, tamper{handle: []byte("0123456789abcdef")})
	stranger := newDevice(t, true)
	stranger.handle = []byte("0123456789abcdef")
	other.signIn(stranger, tamper{})
	other.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": strings.Repeat("A", 43), "credential": map[string]any{}})
	d.counter = 0
	other.signIn(d, tamper{})
	d.counter = 50
	list, _ := b.passkeys()
	b.post("/auth/passkeys/revoke", map[string]any{"id": list[1].ID})
	x.broker.ensureDown = true
	other.signIn(d, tamper{})
	x.broker.ensureDown = false
	recovery := x.broker.mint()
	third := newDevice(t, true)
	rc, ro := other.begin("/auth/setup/begin", map[string]any{"secret": recovery})
	other.post("/auth/setup/finish", map[string]any{"ceremony": rc, "credential": third.create(t, ro, tamper{}), "name": "Kolmas", "remove": []string{list[0].ID}})
	x.broker.redeemRefuse = GrantInvalid
	again := x.broker.mint()
	rc, ro = other.begin("/auth/setup/begin", map[string]any{"secret": again})
	other.post("/auth/setup/finish", map[string]any{"ceremony": rc, "credential": newDevice(t, true).create(t, ro, tamper{})})

	allowed := map[string]bool{"time": true, "level": true, "event": true, "schema_version": true, "component": true, "outcome": true, "reason": true, "attempt_id": true, "user": true, "credential": true, "broker_operation": true, "broker_reason": true}
	seen := map[string]int{}
	for _, event := range []string{"passkey_sign_in", "passkey_verify", "passkey_register", "passkey_revoke", "sign_in_link"} {
		for _, line := range x.events(event) {
			seen[event]++
			for key, value := range line {
				if !allowed[key] {
					t.Errorf("%s carries field %s", event, key)
				}
				if (key == "broker_operation" || key == "broker_reason") && event != "passkey_sign_in" {
					t.Errorf("%s carries %s", event, key)
				}
				if text, ok := value.(string); key != "time" && ok && (len(text) > 40 || strings.ContainsAny(text, " :/")) {
					t.Errorf("%s field %s is not a fixed word: %q", event, key, text)
				}
			}
			if user, ok := line["user"]; ok && user != "aino" {
				t.Errorf("%s names user %v", event, user)
			}
			if c, ok := line["credential"].(string); ok && len(c) != 12 {
				t.Errorf("%s credential field %q is not a fingerprint", event, c)
			}
		}
		if seen[event] == 0 {
			t.Errorf("the scenario wrote no %s", event)
		}
	}
	for _, reason := range []string{"origin_mismatch", "unknown_credential", "counter_regression", "challenge_missing", "broker_denied", "verification_failed"} {
		if !strings.Contains(x.log.String(), `"reason":"`+reason+`"`) {
			t.Errorf("the scenario wrote no %s", reason)
		}
	}
	handle, _ := subjectHandle(id)
	for name, secretText := range map[string]string{
		"the setup link's secret": secret, "the recovery link's secret": recovery, "a refused link's secret": again,
		"a ceremony id": ceremony, "a flow cookie": flow, "a challenge": challenge.Challenge,
		"the subject": id, "the subject's id": strings.TrimPrefix(id, "local:"), "the user handle": b64(handle),
		"a credential id": b64(d.id), "another credential id": b64(second.id), "a public key": b64(d.coseKey()),
		"the display name": "Salainen", "a passkey's name": "Avainnippu", "another passkey's name": "Kolmas",
		"a session cookie": b.cookies[cookieName], "a CSRF token": b.csrf,
	} {
		if secretText == "" {
			t.Fatalf("the scenario has no value for %s", name)
		}
		if strings.Contains(x.log.String(), secretText) {
			t.Errorf("the journal carries %s", name)
		}
	}
}

// A redemption can commit after the gateway gave up waiting for it: the
// broker had not got to it yet when its ledger was asked. The pending
// passkey and role are still there when it does, and the owner's sign-in
// finds them.
func TestSetupCommittedAfterTheLedgerWasAsked(t *testing.T) {
	x := newLocalHarness(t)
	b, d := x.browser(), newDevice(t, true)
	var late func()
	x.broker.hook = func(op, id string) {
		if op == "grant_redeem" && late == nil {
			// The broker takes the request and commits it only later.
			late = func() {
				x.broker.routes[id] = BrokerRoute{UID: 2100, Username: "aino", Socket: "/run/open-habitat/users/aino/daemon.sock"}
				x.broker.grant.used = true
			}
		}
	}
	x.broker.redeemDown = true
	if w := b.setup(d, x.broker.mint(), "aino", "Aino Virtanen"); w.Code != 503 || x.lastReason("sign_in_link") != "setup_unsettled" {
		t.Fatalf("setup: %d %s (%s)", w.Code, w.Body.String(), x.lastReason("sign_in_link"))
	}
	x.start()
	if w := b.signIn(d, tamper{}); w.Code != 503 {
		t.Fatalf("sign-in before the broker committed: %d", w.Code)
	}
	x.broker.mu.Lock()
	late()
	x.broker.mu.Unlock()
	if w := b.signIn(d, tamper{}); w.Code != 204 || !b.signedIn() {
		t.Fatalf("sign-in after the broker committed: %d %s", w.Code, w.Body.String())
	}
	if _, person, role, admin := x.ownerState(); len(person.Passkeys) != 1 || person.Passkeys[0].Pending != "" || !admin || role.State != "granted" {
		t.Fatalf("owner: %+v %+v admin=%v", person, role, admin)
	}
}

// An owner at the bound of passkeys can still be recovered: the bound is
// on what they are left with, and the new passkey waits beside the old ones
// until the broker confirms.
func TestRecoveryAtThePasskeyBound(t *testing.T) {
	x := newLocalHarness(t)
	owner, _, id := x.owner(true)
	x.a.mu.Lock()
	err := x.a.changedLocal(func(next map[string]localPerson) {
		p := next[id]
		for len(p.Passkeys) < maxPasskeys {
			extra := newDevice(t, true)
			p.Passkeys = append(p.Passkeys, passkeyRecord{ID: b64(extra.id[:16]), Credential: b64(extra.id), PublicKey: b64(extra.coseKey()), Flags: extra.flags, Name: "Extra", Created: "2026-12-04T09:00:00Z"})
		}
		next[id] = p
	})
	x.a.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	if w := owner.post("/auth/passkeys/add/begin", nil); w.Code != 409 || codeOf(w) != "passkey_limit" {
		t.Fatalf("add at the bound: %d %s", w.Code, w.Body.String())
	}
	secret := x.broker.mint()
	b := x.browser()
	var listed []listedPasskey
	_ = json.Unmarshal(decode(t, b.post("/auth/setup/describe", map[string]any{"secret": secret}))["passkeys"], &listed)
	if len(listed) != maxPasskeys {
		t.Fatalf("listed %d passkeys", len(listed))
	}
	// Keeping all of them leaves no room for the new one.
	ceremony, options := b.begin("/auth/setup/begin", map[string]any{"secret": secret})
	if w := b.post("/auth/setup/finish", map[string]any{"ceremony": ceremony, "credential": newDevice(t, true).create(t, options, tamper{}), "remove": []string{}}); w.Code != 409 || codeOf(w) != "passkey_limit" {
		t.Fatalf("recovery keeping every passkey at the bound: %d %s", w.Code, w.Body.String())
	}
	// Removing one does, and removing all is what the page ticks by default.
	var all []string
	for _, k := range listed {
		all = append(all, k.ID)
	}
	d := newDevice(t, true)
	ceremony, options = b.begin("/auth/setup/begin", map[string]any{"secret": secret})
	if w := b.post("/auth/setup/finish", map[string]any{"ceremony": ceremony, "credential": d.create(t, options, tamper{}), "remove": all}); w.Code != 200 || !b.signedIn() {
		t.Fatalf("recovery at the bound: %d %s", w.Code, w.Body.String())
	}
	if list, _ := b.passkeys(); len(list) != 1 || !list[0].Current {
		t.Fatalf("passkeys after recovery: %+v", list)
	}
	if owner.signedIn() {
		t.Fatal("a removed passkey's session is still honoured")
	}
}
