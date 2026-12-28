package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"slices"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/invitation"
)

const fixtureLocalSubject = "local:aaaaaaaaaaaaaaaaaaaaaaaaaa"

// Only the first 16-byte draw (the setup user handle) is fixed, so the
// precreated synthetic daemon has that subject. All cookies, challenges and
// credential row ids still use independent randomness. This is not a broker
// provisioning test: only the gateway and browser ceremony are real here.
type localFixtureRandom struct {
	mu   sync.Mutex
	used bool
}

func (r *localFixtureRandom) Read(p []byte) (int, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if len(p) == 16 && !r.used {
		clear(p)
		r.used = true
		return len(p), nil
	}
	return rand.Read(p)
}

type localFixtureBroker struct {
	*fixtureBroker
	lock             sync.Mutex
	now              func() time.Time
	secret           string
	grant            gateway.SignInGrant
	used, boundOwner bool
	invites          []fixtureInvitation
	invitee          gateway.AccessRow
	guestSecret      string
	guestRecovery    gateway.SignInGrant
}

type fixtureInvitation struct {
	row     invitation.Row
	secret  string
	expires time.Time
}

func (b *localFixtureBroker) Invites(_ context.Context, actor, operation string, request *invitation.Request) (invitation.Reply, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	out := invitation.Reply{Enabled: true, Rows: []invitation.Row{}}
	switch operation {
	case invitation.List:
		for _, g := range b.invites {
			if b.now().Before(g.expires) {
				out.Rows = append(out.Rows, g.row)
			}
		}
	case invitation.Mint:
		var secret [32]byte
		var id [16]byte
		_, _ = rand.Read(secret[:])
		_, _ = rand.Read(id[:])
		g := fixtureInvitation{secret: base64.RawURLEncoding.EncodeToString(secret[:]), expires: b.now().Add(invitation.Lifetime)}
		g.row = invitation.Row{ID: hex.EncodeToString(id[:]), State: "open", Actor: actor, Note: request.Note, Administrator: request.Administrator, Expires: g.expires.UTC().Format(time.RFC3339)}
		b.invites = append(b.invites, g)
		out.Rows, out.Secret = []invitation.Row{g.row}, g.secret
	case invitation.Revoke:
		i := slices.IndexFunc(b.invites, func(g fixtureInvitation) bool { return g.row.ID == request.ID })
		if i < 0 {
			return invitation.Reply{}, gateway.GrantInvalid
		}
		if b.invites[i].row.State == "used" {
			return invitation.Reply{}, gateway.GrantUsed
		}
		b.invites[i].row.State = "revoked"
		out.Rows = []invitation.Row{b.invites[i].row}
	}
	return out, nil
}

func (b *localFixtureBroker) mint(w http.ResponseWriter, r *http.Request) {
	b.lock.Lock()
	defer b.lock.Unlock()
	raw := make([]byte, 32)
	_, _ = rand.Read(raw)
	secret := base64.RawURLEncoding.EncodeToString(raw)
	person := r.URL.Query().Get("person")
	if person != "" {
		if b.invitee.ID == "" || person != b.invitee.Username {
			http.NotFound(w, r)
			return
		}
		b.guestSecret = secret
		b.guestRecovery = gateway.SignInGrant{Kind: gateway.GrantRecovery, Subject: b.invitee.ID, Account: person, Expires: b.now().Add(30 * time.Minute)}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"secret": secret})
		return
	}
	b.secret = secret
	b.used = false
	b.grant = gateway.SignInGrant{Kind: gateway.GrantSetup, Suggested: "alice", Expires: b.now().Add(30 * time.Minute)}
	if b.boundOwner {
		b.grant.Kind = gateway.GrantRecovery
		b.grant.Subject = fixtureLocalSubject
		b.grant.Account = "alice-habitat"
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{"secret": b.secret})
}
func (b *localFixtureBroker) describe(secret string) (gateway.SignInGrant, error) {
	if secret != "" && secret == b.guestSecret {
		if b.guestRecovery.Redeemed {
			return gateway.SignInGrant{}, gateway.GrantUsed
		}
		if !b.now().Before(b.guestRecovery.Expires) {
			return gateway.SignInGrant{}, gateway.GrantExpired
		}
		return b.guestRecovery, nil
	}
	if secret == "" || secret != b.secret {
		for _, g := range b.invites {
			if secret != g.secret {
				continue
			}
			if g.row.State == "used" {
				return gateway.SignInGrant{}, gateway.GrantUsed
			}
			if g.row.State == "revoked" {
				return gateway.SignInGrant{}, gateway.GrantRevoked
			}
			if !b.now().Before(g.expires) {
				return gateway.SignInGrant{}, gateway.GrantExpired
			}
			return gateway.SignInGrant{Kind: gateway.GrantInvite, Expires: g.expires, Actor: g.row.Actor, Administrator: g.row.Administrator}, nil
		}
		return gateway.SignInGrant{}, gateway.GrantInvalid
	}
	if b.used {
		return gateway.SignInGrant{}, gateway.GrantUsed
	}
	if !b.now().Before(b.grant.Expires) {
		return gateway.SignInGrant{}, gateway.GrantExpired
	}
	return b.grant, nil
}
func (b *localFixtureBroker) GrantDescribe(_ context.Context, secret string) (gateway.SignInGrant, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	return b.describe(secret)
}
func (b *localFixtureBroker) GrantNameCheck(_ context.Context, secret, name string) (gateway.AccountNameCheck, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	g, err := b.describe(secret)
	if err != nil {
		return gateway.AccountNameCheck{}, err
	}
	out := gateway.AccountNameCheck{State: "invalid", Alternatives: []string{}}
	if name == "alice" {
		out.State = "taken"
		out.Alternatives = []string{"alice-habitat"}
	}
	if name == "alice-habitat" && g.Kind != gateway.GrantInvite || name == "bob" && g.Kind == gateway.GrantInvite && b.invitee.ID == "" {
		out.State = "free"
	}
	return out, nil
}
func (b *localFixtureBroker) GrantRedeem(_ context.Context, secret, subject, account string, _ uint64) (gateway.SignInGrant, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	grant, err := b.describe(secret)
	if err != nil {
		return grant, err
	}
	if grant.Kind == gateway.GrantInvite {
		if b.invitee.ID != "" || account != "bob" || subject == fixtureLocalSubject {
			return gateway.SignInGrant{}, gateway.GrantRequest
		}
		b.invitee = gateway.AccessRow{ID: subject, Source: "site_admin", State: "joined", Username: account, Actor: grant.Actor, At: b.now().UTC().Format(time.RFC3339)}
		for i := range b.invites {
			if b.invites[i].secret == secret {
				b.invites[i].row.State = "used"
			}
		}
		grant.Subject, grant.Account, grant.Redeemed = subject, account, true
		return grant, nil
	}
	if secret == b.guestSecret {
		if subject != grant.Subject || account != "" {
			return gateway.SignInGrant{}, gateway.GrantRequest
		}
		b.guestRecovery.Redeemed = true
		return b.guestRecovery, nil
	}
	if subject != fixtureLocalSubject || (grant.Kind == gateway.GrantSetup && account != "alice-habitat") {
		return gateway.SignInGrant{}, gateway.GrantRequest
	}
	b.used, b.boundOwner = true, true
	grant.Subject, grant.Account, grant.Redeemed = subject, "alice-habitat", true
	return grant, nil
}
func (b *localFixtureBroker) Exchange(_ context.Context, r gateway.BrokerRequest) (gateway.BrokerReply, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	m := b.identities[0]
	switch {
	case b.boundOwner && r.ID == fixtureLocalSubject:
	case b.invitee.ID != "" && r.ID == b.invitee.ID:
		m = b.identities[1]
	default:
		return gateway.BrokerReply{}, gateway.BrokerDenied
	}
	return gateway.BrokerReply{Route: &gateway.BrokerRoute{UID: uint32(m.UID), Username: m.Username, Socket: m.Socket}, Epoch: 1, Generation: 1}, nil
}
func (b *localFixtureBroker) LookupBound(_ context.Context, id string) (bool, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	return b.boundOwner && id == fixtureLocalSubject || b.invitee.ID != "" && id == b.invitee.ID, nil
}

func (b *localFixtureBroker) AccessList(context.Context) (gateway.AccessPage, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	out := gateway.AccessPage{Mode: "allowlist", RuntimeAdmission: true}
	if b.boundOwner {
		out.Rows = append(out.Rows, gateway.AccessRow{ID: fixtureLocalSubject, Source: "operator", State: "joined", Username: "alice-habitat"})
	}
	if b.invitee.ID != "" {
		out.Rows = append(out.Rows, b.invitee)
	}
	return out, nil
}
func (b *localFixtureBroker) ListBound(context.Context) ([]gateway.BoundUser, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	if !b.boundOwner {
		return nil, nil
	}
	return []gateway.BoundUser{{ID: fixtureLocalSubject, Username: "alice-habitat"}}, nil
}
