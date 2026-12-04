//go:build linux

package gateway

import (
	"net/http"
	"os"
	"slices"
	"strings"
	"testing"
	"time"
)

// Root's setup link makes the owner (ADR 0041): the holder chooses an
// account name and a display name and makes a passkey, the broker creates
// the account, and the browser lands signed in as an administrator whose
// role no browser administrator can take away.
func TestOwnerSetupThroughRootsLink(t *testing.T) {
	x := newLocalHarness(t)
	secret := x.broker.mint()
	b, d := x.browser(), newDevice(t, true)

	w := b.post("/auth/setup/describe", map[string]any{"secret": secret})
	if m := decode(t, w); w.Code != 200 || text(m["kind"]) != "setup" || text(m["suggested_account"]) != "ops" {
		t.Fatalf("describe: %d %s", w.Code, w.Body.String())
	}
	// The suggested name is the SSH user's, which is always taken.
	w = b.post("/auth/setup/name", map[string]any{"secret": secret, "account": "ops"})
	if m := decode(t, w); w.Code != 200 || text(m["state"]) != "taken" || !strings.Contains(string(m["alternatives"]), "ops-habitat") {
		t.Fatalf("name check: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/setup/begin", map[string]any{"secret": secret, "account": "ops", "display_name": "Aino Virtanen"}); w.Code != 409 || codeOf(w) != "account_name_unavailable" {
		t.Fatalf("begin with a taken name: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/setup/begin", map[string]any{"secret": secret, "account": "Not A Name", "display_name": "Aino Virtanen"}); w.Code != 400 || codeOf(w) != "account_name_invalid" {
		t.Fatalf("begin with an invalid name: %d %s", w.Code, w.Body.String())
	}
	// Nothing so far used the link or wrote anything.
	if _, err := os.Stat(x.file("local-identities.json")); !os.IsNotExist(err) {
		t.Fatalf("a record was written before a passkey existed: %v", err)
	}
	w = b.setup(d, secret, "ops-habitat", "Aino Virtanen")
	if m := decode(t, w); w.Code != 200 || text(m["kind"]) != "setup" || string(m["signed_in"]) != "true" {
		t.Fatalf("finish: %d %s", w.Code, w.Body.String())
	}
	if !b.signedIn() {
		t.Fatal("the owner is not signed in")
	}
	session := decode(t, b.get("/auth/session"))
	if text(session["provider"]) != "local" || !strings.Contains(string(session["profile"]), "Aino Virtanen") {
		t.Fatalf("session: %v", session)
	}
	x.a.mu.Lock()
	if len(x.a.people) != 1 {
		t.Fatalf("people: %v", x.a.people)
	}
	var id string
	for id = range x.a.people {
	}
	person := x.a.people[id]
	role := roleFor(x.a.settings, id)
	admin := x.a.isAdministratorLocked(id)
	_, receipt := x.a.settings.OnboardingReceipts[id]
	x.a.mu.Unlock()
	if len(person.Passkeys) != 1 || person.Passkeys[0].Pending != "" || person.FirstLoginOwed || person.Name != "Aino Virtanen" {
		t.Fatalf("owner record: %+v", person)
	}
	// The role came with root's link: it reads as root's, and the browser
	// cannot revoke it.
	if !admin || role == nil || role.Source != "operator" || role.State != "granted" {
		t.Fatalf("owner role: admin=%v %+v", admin, role)
	}
	if !receipt {
		t.Fatal("the setup made no first login")
	}
	// The broker created the account before any sign-in step, the sign-in
	// was an ordinary ensure, and it was rechecked.
	if ops := x.broker.opsOf(id); !slices.Equal(ops, []string{"grant_redeem", "ensure", "authorize"}) {
		t.Fatalf("broker operations: %v", ops)
	}
	// The link is used.
	if w := b.post("/auth/setup/describe", map[string]any{"secret": secret}); w.Code != 403 || codeOf(w) != "sign_in_link_used" {
		t.Fatalf("describe after use: %d %s", w.Code, w.Body.String())
	}
	// The record is the gateway's private file and holds no secret.
	info, err := os.Stat(x.file("local-identities.json"))
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("record file: %v %v", info, err)
	}
	raw, _ := os.ReadFile(x.file("local-identities.json"))
	if strings.Contains(string(raw), secret) {
		t.Fatal("the record holds the link's secret")
	}

	// A restart keeps the owner, the session and the passkey.
	x.start()
	if !b.signedIn() {
		t.Fatal("the session did not survive a restart")
	}
	other := x.browser()
	if w := other.signIn(d, tamper{}); w.Code != 204 || !other.signedIn() {
		t.Fatalf("sign-in after restart: %d %s", w.Code, w.Body.String())
	}
	if list, change := other.passkeys(); len(list) != 1 || !list[0].Current || !list[0].Synced || list[0].Name != "First passkey" || change != "allowed" {
		t.Fatalf("passkey list: %+v %s", list, change)
	}
}

// Every way an assertion can be wrong is refused, makes no session, and
// leaves the passkey good for an honest sign-in afterwards (ADR 0041's
// rejection table).
func TestPasskeySignInRejections(t *testing.T) {
	x := newLocalHarness(t)
	_, d, id := x.owner(false)
	// A second local person, so a passkey and a user handle can disagree.
	handle, _ := subjectHandle(id)
	other := newDevice(t, true)
	otherHandle := append([]byte{}, handle...)
	otherHandle[0] ^= 0xff
	x.a.mu.Lock()
	if err := x.a.changedLocal(func(next map[string]localPerson) {
		next[localSubjectOf(otherHandle)] = localPerson{Name: "Bertta Example", Created: "2026-12-04T09:00:00Z", Passkeys: []passkeyRecord{{ID: "BBBBBBBBBBBBBBBBBBBBBB", Credential: b64(other.id), PublicKey: b64(other.coseKey()), Flags: other.flags, Name: "Other", Created: "2026-12-04T09:00:00Z"}}}
	}); err != nil {
		t.Fatal(err)
	}
	x.a.mu.Unlock()
	other.handle = otherHandle
	flags := func(f byte) *byte { return &f }
	stranger := newDevice(t, true)
	stranger.handle = handle
	for _, tt := range []struct {
		name   string
		device *passkeyDevice
		tw     tamper
		reason string
	}{
		{"another site's origin", d, tamper{origin: "https://evil.test"}, "origin_mismatch"},
		// A subdomain may name the site as its relying party; the origin
		// is what stops the editor or a view there.
		{"a subdomain's origin", d, tamper{origin: "https://code.host.test"}, "origin_mismatch"},
		{"the site on another port", d, tamper{origin: "https://host.test:8443"}, "origin_mismatch"},
		{"the site over http", d, tamper{origin: "http://host.test"}, "origin_mismatch"},
		{"the site's origin in other letters", d, tamper{origin: "https://HOST.test"}, "origin_mismatch"},
		{"another relying party", d, tamper{rpID: "evil.test"}, "verification_failed"},
		{"no user verification", d, tamper{flags: flags(flagUP)}, "verification_failed"},
		{"no user presence", d, tamper{flags: flags(flagUV)}, "verification_failed"},
		{"a registration's client data", d, tamper{clientType: "webauthn.create"}, "verification_failed"},
		{"another challenge", d, tamper{challenge: strings.Repeat("A", 43)}, "verification_failed"},
		{"a cross-origin frame", d, tamper{crossOrigin: true}, "verification_failed"},
		{"another key's signature", d, tamper{badSig: true}, "verification_failed"},
		{"an unknown credential", stranger, tamper{}, "unknown_credential"},
		{"a passkey under another person's handle", d, tamper{handle: otherHandle}, "user_handle_mismatch"},
		{"another person's passkey under this handle", other, tamper{handle: handle}, "user_handle_mismatch"},
		{"a handle that is nobody's", stranger, tamper{handle: []byte("0123456789abcdef")}, "unknown_credential"},
		{"a handle of the wrong size", d, tamper{handle: []byte("short")}, "user_handle_invalid"},
		{"no handle", d, tamper{noHandle: true}, "user_handle_invalid"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			b := x.browser()
			counter := tt.device.counter
			w := b.signIn(tt.device, tt.tw)
			tt.device.counter = counter // a refused signature moved no counter the gateway keeps
			if w.Code != 403 || codeOf(w) != "passkey_rejected" || b.signedIn() || b.cookies[cookieName] != "" {
				t.Fatalf("answer: %d %s", w.Code, w.Body.String())
			}
			if got := x.lastReason("passkey_sign_in"); got != tt.reason {
				t.Fatalf("journal reason %q, want %q", got, tt.reason)
			}
		})
	}
	// None of it cost the owner their passkey.
	b := x.browser()
	if w := b.signIn(d, tamper{}); w.Code != 204 || !b.signedIn() {
		t.Fatalf("honest sign-in after the refusals: %d %s", w.Code, w.Body.String())
	}
}

// A challenge is good once, for five minutes, for the purpose it was made
// for and in the browser that asked for it.
func TestPasskeyChallengeRules(t *testing.T) {
	x := newLocalHarness(t)
	owner, d, _ := x.owner(true)
	refused := func(t *testing.T, w interface {
		Result() *http.Response
	}, code int, body, reason, event string) {
		t.Helper()
		if code != 403 || body != "passkey_challenge_unavailable" {
			t.Fatalf("answer: %d %s", code, body)
		}
		if got := x.lastReason(event); got != reason {
			t.Fatalf("journal reason %q, want %q", got, reason)
		}
	}
	t.Run("used twice", func(t *testing.T) {
		b := x.browser()
		id, options := b.begin("/auth/passkey/sign-in/begin", nil)
		answer := map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})}
		flow := b.cookies[passkeyFlowCookie]
		if w := b.post("/auth/passkey/sign-in/finish", answer); w.Code != 204 {
			t.Fatalf("first use: %d %s", w.Code, w.Body.String())
		}
		again := x.browser()
		again.cookies[passkeyFlowCookie] = flow
		w := again.post("/auth/passkey/sign-in/finish", answer)
		refused(t, w, w.Code, codeOf(w), "challenge_missing", "passkey_sign_in")
		if again.signedIn() {
			t.Fatal("a replayed answer signed in")
		}
	})
	t.Run("used after a refused answer", func(t *testing.T) {
		b := x.browser()
		id, options := b.begin("/auth/passkey/sign-in/begin", nil)
		flow := b.cookies[passkeyFlowCookie]
		if w := b.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{badSig: true})}); w.Code != 403 {
			t.Fatalf("bad answer: %d", w.Code)
		}
		b.cookies[passkeyFlowCookie] = flow
		w := b.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "challenge_missing", "passkey_sign_in")
	})
	t.Run("expired", func(t *testing.T) {
		b := x.browser()
		id, options := b.begin("/auth/passkey/sign-in/begin", nil)
		x.advance(ceremonyLifetime)
		w := b.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "challenge_expired", "passkey_sign_in")
	})
	t.Run("in another browser", func(t *testing.T) {
		b := x.browser()
		id, options := b.begin("/auth/passkey/sign-in/begin", nil)
		thief := x.browser()
		w := thief.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "browser_mismatch", "passkey_sign_in")
		// A second ceremony's cookie is not this ceremony's either.
		id, options = b.begin("/auth/passkey/sign-in/begin", nil)
		thief.begin("/auth/passkey/sign-in/begin", nil)
		w = thief.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "browser_mismatch", "passkey_sign_in")
	})
	t.Run("for another purpose", func(t *testing.T) {
		// A sign-in challenge does not verify a session.
		id, options := owner.begin("/auth/passkey/sign-in/begin", nil)
		w := owner.post("/auth/passkey/verify/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "challenge_purpose", "passkey_verify")
		// A verification challenge does not sign in.
		id, options = owner.begin("/auth/passkey/verify/begin", nil)
		w = owner.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "challenge_purpose", "passkey_sign_in")
		// A challenge to add a passkey neither signs in nor sets anyone up.
		id, options = owner.begin("/auth/passkeys/add/begin", nil)
		w = owner.post("/auth/passkey/sign-in/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "challenge_purpose", "passkey_sign_in")
		id, options = owner.begin("/auth/passkeys/add/begin", nil)
		w = owner.post("/auth/setup/finish", map[string]any{"ceremony": id, "credential": newDevice(t, true).create(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "challenge_purpose", "passkey_register")
		// A sign-in challenge adds no passkey.
		id, _ = owner.begin("/auth/passkey/sign-in/begin", nil)
		_, options = owner.begin("/auth/passkeys/add/begin", nil)
		w = owner.post("/auth/passkeys/add/finish", map[string]any{"ceremony": id, "credential": newDevice(t, true).create(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "challenge_purpose", "passkey_register")
	})
	t.Run("in another session", func(t *testing.T) {
		// The owner's second browser cannot finish the first one's
		// verification, flow cookie and all.
		second := x.browser()
		if w := second.signIn(d, tamper{}); w.Code != 204 || !second.signedIn() {
			t.Fatalf("second sign-in: %d", w.Code)
		}
		id, options := owner.begin("/auth/passkey/verify/begin", nil)
		second.cookies[passkeyFlowCookie] = owner.cookies[passkeyFlowCookie]
		w := second.post("/auth/passkey/verify/finish", map[string]any{"ceremony": id, "credential": d.get(t, options, tamper{})})
		refused(t, w, w.Code, codeOf(w), "browser_mismatch", "passkey_verify")
	})
	if list, _ := owner.passkeys(); len(list) != 1 {
		t.Fatalf("a refused ceremony changed the passkeys: %+v", list)
	}
}

// A device-bound key counts its signatures, and one whose count did not
// move forward was copied or replayed: the sign-in is refused. A synced
// passkey reports no counter and is not held to one.
func TestPasskeyCounter(t *testing.T) {
	x := newLocalHarness(t)
	_, bound, id := x.owner(false)
	b := x.browser()
	if w := b.signIn(bound, tamper{}); w.Code != 204 {
		t.Fatalf("sign-in: %d", w.Code)
	}
	x.a.mu.Lock()
	stored := x.a.people[id].Passkeys[0].SignCount
	x.a.mu.Unlock()
	if stored != bound.counter || stored < 2 {
		t.Fatalf("stored counter %d, device %d", stored, bound.counter)
	}
	for name, back := range map[string]uint32{"backwards": 2, "standing still": 1} {
		// get moves the counter forward by one before it signs.
		bound.counter = stored - back
		c := x.browser()
		if w := c.signIn(bound, tamper{}); w.Code != 403 || codeOf(w) != "passkey_rejected" || c.signedIn() || x.lastReason("passkey_sign_in") != "counter_regression" {
			t.Fatalf("counter %s: %d %s (%s)", name, w.Code, w.Body.String(), x.lastReason("passkey_sign_in"))
		}
	}
	x.a.mu.Lock()
	after := x.a.people[id].Passkeys[0].SignCount
	x.a.mu.Unlock()
	if after != stored {
		t.Fatalf("a refused sign-in moved the stored counter to %d", after)
	}
	bound.counter = stored
	if w := x.browser().signIn(bound, tamper{}); w.Code != 204 {
		t.Fatalf("sign-in with the counter forward again: %d", w.Code)
	}

	y := newLocalHarness(t)
	_, synced, _ := y.owner(true)
	for range 3 {
		if w := y.browser().signIn(synced, tamper{}); w.Code != 204 {
			t.Fatalf("synced passkey: %d %s", w.Code, w.Body.String())
		}
	}
}

// A registration is held to the same checks as an assertion: the site's
// exact origin, its relying party, user verification, its own challenge.
func TestPasskeyRegistrationRejections(t *testing.T) {
	x := newLocalHarness(t)
	owner, first, _ := x.owner(true)
	flags := func(f byte) *byte { return &f }
	for _, tt := range []struct {
		name   string
		tw     tamper
		reason string
	}{
		{"another site's origin", tamper{origin: "https://evil.test"}, "origin_mismatch"},
		{"a subdomain's origin", tamper{origin: "https://code.host.test"}, "origin_mismatch"},
		{"another relying party", tamper{rpID: "evil.test"}, "verification_failed"},
		{"no user verification", tamper{flags: flags(flagUP | flagAT)}, "verification_failed"},
		{"no user presence", tamper{flags: flags(flagUV | flagAT)}, "verification_failed"},
		{"an assertion's client data", tamper{clientType: "webauthn.get"}, "verification_failed"},
		{"another challenge", tamper{challenge: strings.Repeat("A", 43)}, "verification_failed"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			id, options := owner.begin("/auth/passkeys/add/begin", nil)
			w := owner.post("/auth/passkeys/add/finish", map[string]any{"ceremony": id, "credential": newDevice(t, true).create(t, options, tt.tw), "name": "Refused"})
			if w.Code != 403 || codeOf(w) != "passkey_rejected" || x.lastReason("passkey_register") != tt.reason {
				t.Fatalf("answer: %d %s (%s)", w.Code, w.Body.String(), x.lastReason("passkey_register"))
			}
		})
	}
	// A credential someone already has is not registered a second time.
	id, options := owner.begin("/auth/passkeys/add/begin", nil)
	if w := owner.post("/auth/passkeys/add/finish", map[string]any{"ceremony": id, "credential": first.create(t, options, tamper{}), "name": "Again"}); w.Code != 403 || codeOf(w) != "passkey_rejected" {
		t.Fatalf("a known credential: %d %s", w.Code, w.Body.String())
	}
	if list, _ := owner.passkeys(); len(list) != 1 {
		t.Fatalf("a refused registration left a passkey: %+v", list)
	}
}

// Adding or revoking a passkey needs a passkey assertion made in the same
// session within the last ten minutes. A stale session is told to verify,
// a verification restores the window, and renaming needs none.
func TestPasskeyChangesNeedARecentPasskey(t *testing.T) {
	x := newLocalHarness(t)
	b, d, _ := x.owner(true)
	second := newDevice(t, false)
	// Right after a sign-in the window is open: this is what lets a
	// person save a passkey on the device they just signed in on.
	if w := b.add(second, "Security key"); w.Code != 200 {
		t.Fatalf("add in the window: %d %s", w.Code, w.Body.String())
	}
	list, change := b.passkeys()
	if len(list) != 2 || change != "allowed" || list[1].Name != "Security key" || list[1].Current || list[1].Synced {
		t.Fatalf("list: %+v %s", list, change)
	}
	x.advance(passkeyRecent)
	if _, change := b.passkeys(); change != "verification_required" {
		t.Fatalf("change after the window: %s", change)
	}
	if w := b.post("/auth/passkeys/add/begin", nil); w.Code != 403 || codeOf(w) != "passkey_verification_required" {
		t.Fatalf("add after the window: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/passkeys/revoke", map[string]any{"id": list[1].ID}); w.Code != 403 || codeOf(w) != "passkey_verification_required" {
		t.Fatalf("revoke after the window: %d %s", w.Code, w.Body.String())
	}
	// Renaming changes no way in.
	if w := b.post("/auth/passkeys/rename", map[string]any{"id": list[1].ID, "name": "YubiKey"}); w.Code != 204 {
		t.Fatalf("rename: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/passkeys/rename", map[string]any{"id": "ZZZZZZZZZZZZZZZZZZZZZZ", "name": "Nobody's"}); w.Code != 404 || codeOf(w) != "passkey_not_found" {
		t.Fatalf("rename of an unknown passkey: %d %s", w.Code, w.Body.String())
	}
	// A refused verification opens nothing.
	if w := b.verify(d, tamper{badSig: true}); w.Code != 403 || codeOf(w) != "passkey_rejected" {
		t.Fatalf("bad verification: %d %s", w.Code, w.Body.String())
	}
	if _, change := b.passkeys(); change != "verification_required" {
		t.Fatalf("change after a refused verification: %s", change)
	}
	// Any of the person's passkeys verifies; the session stays its own.
	if w := b.verify(second, tamper{}); w.Code != 200 || text(decode(t, w)["verified_until"]) != x.now.Add(passkeyRecent).Format("2006-01-02T15:04:05Z") {
		t.Fatalf("verification: %d %s", w.Code, w.Body.String())
	}
	list, change = b.passkeys()
	if change != "allowed" || !list[0].Current || list[1].Current || list[1].Name != "YubiKey" {
		t.Fatalf("list after verification: %+v %s", list, change)
	}
	// The window is checked when the passkey is added, not only when the
	// ceremony began.
	x.advance(passkeyRecent - time.Minute)
	id, options := b.begin("/auth/passkeys/add/begin", nil)
	answer := map[string]any{"ceremony": id, "credential": newDevice(t, true).create(t, options, tamper{}), "name": "Late"}
	x.advance(time.Minute)
	if w := b.post("/auth/passkeys/add/finish", answer); w.Code != 403 || codeOf(w) != "passkey_verification_required" {
		t.Fatalf("add finished after the window: %d %s", w.Code, w.Body.String())
	}
	if list, _ := b.passkeys(); len(list) != 2 {
		t.Fatalf("list: %+v", list)
	}
}

// A device link moves a session, not a passkey. The moved session lives
// and dies with the passkey that made its parent, but it has proved no
// passkey of its own, so it adds and revokes nothing however fresh its
// parent was.
func TestDeviceLinkSessionInheritsThePasskeyButNotItsTime(t *testing.T) {
	x := newLocalHarness(t)
	b, d, _ := x.owner(true)
	second := newDevice(t, true)
	if w := b.add(second, "Phone"); w.Code != 200 {
		t.Fatalf("add: %d", w.Code)
	}
	linked := b.link()
	list, change := linked.passkeys()
	if change != "sign_in_required" || !list[0].Current {
		t.Fatalf("link session's list: %+v %s", list, change)
	}
	for path, body := range map[string]any{"/auth/passkeys/add/begin": nil, "/auth/passkey/verify/begin": nil, "/auth/passkeys/revoke": map[string]any{"id": list[1].ID}} {
		if w := linked.post(path, body); w.Code != 403 || codeOf(w) != "passkey_sign_in_required" {
			t.Fatalf("%s from a link session: %d %s", path, w.Code, w.Body.String())
		}
	}
	// Renaming is open to it, as to any session of the person.
	if w := linked.post("/auth/passkeys/rename", map[string]any{"id": list[1].ID, "name": "Android"}); w.Code != 204 {
		t.Fatalf("rename from a link session: %d", w.Code)
	}
	// Signing in with a passkey in that browser makes it a passkey session.
	if w := linked.signIn(second, tamper{}); w.Code != 204 || !linked.signedIn() {
		t.Fatalf("sign-in in the linked browser: %d", w.Code)
	}
	if _, change := linked.passkeys(); change != "allowed" {
		t.Fatalf("change after a passkey sign-in: %s", change)
	}
	// Revoking the first passkey ends the session it made and a link
	// session inherited from it, and nothing of the second passkey's.
	inherited := b.link()
	if w := linked.post("/auth/passkeys/revoke", map[string]any{"id": list[0].ID}); w.Code != 200 || string(decode(t, w)["signed_out"]) != "false" {
		t.Fatalf("revoke: %d %s", w.Code, w.Body.String())
	}
	if b.signedIn() || inherited.signedIn() {
		t.Fatal("a session of the revoked passkey is still honoured")
	}
	if !linked.signedIn() {
		t.Fatal("the revoking session ended")
	}
	if w := x.browser().signIn(d, tamper{}); w.Code != 403 || x.lastReason("passkey_sign_in") != "unknown_credential" {
		t.Fatalf("sign-in with the revoked passkey: %d", w.Code)
	}
	x.a.mu.Lock()
	sessions := len(x.a.sessions)
	x.a.mu.Unlock()
	if sessions != 1 {
		t.Fatalf("%d session records left, want the revoking one", sessions)
	}
}

// The passkey in use may be revoked, which signs this browser out. The
// last one may not, whatever the session has proved: recovery is the only
// way out of having none.
func TestRevokeCurrentAndLastPasskey(t *testing.T) {
	x := newLocalHarness(t)
	b, d, _ := x.owner(true)
	list, _ := b.passkeys()
	// The last passkey is refused before a verification is asked for.
	x.advance(passkeyRecent)
	if w := b.post("/auth/passkeys/revoke", map[string]any{"id": list[0].ID}); w.Code != 409 || codeOf(w) != "last_passkey" {
		t.Fatalf("revoke the last passkey, stale: %d %s", w.Code, w.Body.String())
	}
	if w := b.verify(d, tamper{}); w.Code != 200 {
		t.Fatalf("verify: %d", w.Code)
	}
	if w := b.post("/auth/passkeys/revoke", map[string]any{"id": list[0].ID}); w.Code != 409 || codeOf(w) != "last_passkey" {
		t.Fatalf("revoke the last passkey, verified: %d %s", w.Code, w.Body.String())
	}
	if w := b.post("/auth/passkeys/revoke", map[string]any{"id": "ZZZZZZZZZZZZZZZZZZZZZZ"}); w.Code != 404 {
		t.Fatalf("revoke an unknown passkey: %d", w.Code)
	}
	second := newDevice(t, true)
	if w := b.add(second, "Phone"); w.Code != 200 {
		t.Fatalf("add: %d", w.Code)
	}
	w := b.post("/auth/passkeys/revoke", map[string]any{"id": list[0].ID})
	if w.Code != 200 || string(decode(t, w)["signed_out"]) != "true" || b.cookies[cookieName] != "" {
		t.Fatalf("revoke the passkey in use: %d %s", w.Code, w.Body.String())
	}
	if b.signedIn() {
		t.Fatal("still signed in after revoking the passkey in use")
	}
	// The one that is left is now the last.
	if w := b.signIn(second, tamper{}); w.Code != 204 || !b.signedIn() {
		t.Fatalf("sign-in with the remaining passkey: %d", w.Code)
	}
	list, _ = b.passkeys()
	if len(list) != 1 {
		t.Fatalf("list: %+v", list)
	}
	if w := b.post("/auth/passkeys/revoke", map[string]any{"id": list[0].ID}); w.Code != 409 || codeOf(w) != "last_passkey" {
		t.Fatalf("revoke the new last passkey: %d %s", w.Code, w.Body.String())
	}
	if reasons := x.events("passkey_revoke"); len(reasons) != 1 || reasons[0]["user"] != "aino" || reasons[0]["credential"] != fingerprintOf(d.id) {
		t.Fatalf("revocation in the journal: %v", reasons)
	}
}

// A passkey's sessions end with the passkey even when their records could
// not be rewritten: the passkey is the authority, not the record.
func TestRevokedPasskeySessionsEndWithoutTheirRecords(t *testing.T) {
	x := newLocalHarness(t)
	b, _, id := x.owner(true)
	second := newDevice(t, true)
	if w := b.add(second, "Phone"); w.Code != 200 {
		t.Fatalf("add: %d", w.Code)
	}
	other := x.browser()
	if w := other.signIn(second, tamper{}); w.Code != 204 || !other.signedIn() {
		t.Fatalf("second sign-in: %d", w.Code)
	}
	// The passkey leaves the record behind the session store's back, as a
	// crash between the two writes would have it.
	x.a.mu.Lock()
	if err := x.a.changedLocal(func(next map[string]localPerson) {
		p := next[id]
		p.Passkeys = p.Passkeys[:1]
		next[id] = p
	}); err != nil {
		t.Fatal(err)
	}
	x.a.mu.Unlock()
	if other.signedIn() {
		t.Fatal("a session outlived its passkey")
	}
	x.start()
	if other.signedIn() || !b.signedIn() {
		t.Fatal("after a restart the wrong sessions are honoured")
	}
}

// A sign-in goes through the broker's ensure, which brings the person's
// sockets up, before the recheck and the session: an owner whose sockets
// were down is signed in with them up, and one whose sockets cannot come up
// gets no session.
func TestPasskeySignInActivatesTheBinding(t *testing.T) {
	x := newLocalHarness(t)
	_, d, id := x.owner(true)
	x.broker.mu.Lock()
	x.broker.active[id] = false
	x.broker.ops = nil
	x.broker.ensureDown = true
	x.broker.mu.Unlock()
	b := x.browser()
	if w := b.signIn(d, tamper{}); w.Code != 503 || codeOf(w) != "temporarily_unavailable" || b.signedIn() {
		t.Fatalf("sign-in while the sockets cannot start: %d %s", w.Code, w.Body.String())
	}
	x.broker.mu.Lock()
	x.broker.ensureDown = false
	x.broker.mu.Unlock()
	if w := b.signIn(d, tamper{}); w.Code != 204 || !b.signedIn() {
		t.Fatalf("sign-in: %d %s", w.Code, w.Body.String())
	}
	x.broker.mu.Lock()
	active := x.broker.active[id]
	x.broker.mu.Unlock()
	if ops := x.broker.opsOf(id); !active || !slices.Equal(ops, []string{"ensure", "ensure", "authorize"}) {
		t.Fatalf("active=%v operations=%v", active, ops)
	}
	// A person the broker no longer admits has a passkey that signs
	// nobody in: admission is the broker's answer, not the passkey's.
	x.broker.mu.Lock()
	route := x.broker.routes[id]
	delete(x.broker.routes, id)
	x.broker.mu.Unlock()
	c := x.browser()
	if w := c.signIn(d, tamper{}); w.Code != 403 || codeOf(w) != "identity_mapping_denied" || c.signedIn() {
		t.Fatalf("sign-in of a person the broker denies: %d %s", w.Code, w.Body.String())
	}
	x.broker.mu.Lock()
	x.broker.routes[id] = route
	x.broker.mu.Unlock()
	// Root's revocation and a withdrawal's deny refuse a passkey as they
	// refuse a GitHub sign-in.
	x.a.mu.Lock()
	x.a.settings.Denied = []string{id}
	x.a.mu.Unlock()
	if w := c.signIn(d, tamper{}); w.Code != 403 || codeOf(w) != "authentication_required" || x.lastReason("passkey_sign_in") != "subject_revoked" {
		t.Fatalf("sign-in of a denied person: %d %s", w.Code, w.Body.String())
	}
}
