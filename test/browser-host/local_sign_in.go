package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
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
}

func (b *localFixtureBroker) mint(w http.ResponseWriter) {
	b.lock.Lock()
	defer b.lock.Unlock()
	raw := make([]byte, 32)
	_, _ = rand.Read(raw)
	b.secret = base64.RawURLEncoding.EncodeToString(raw)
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
	if secret == "" || secret != b.secret {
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
	if _, err := b.describe(secret); err != nil {
		return gateway.AccountNameCheck{}, err
	}
	out := gateway.AccountNameCheck{State: "invalid", Alternatives: []string{}}
	if name == "alice" {
		out.State = "taken"
		out.Alternatives = []string{"alice-habitat"}
	}
	if name == "alice-habitat" {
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
	if !b.boundOwner || r.ID != fixtureLocalSubject {
		return gateway.BrokerReply{}, gateway.BrokerDenied
	}
	m := b.identities[0]
	return gateway.BrokerReply{Route: &gateway.BrokerRoute{UID: uint32(m.UID), Username: m.Username, Socket: m.Socket}, Epoch: 1, Generation: 1}, nil
}
func (b *localFixtureBroker) LookupBound(_ context.Context, id string) (bool, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	return b.boundOwner && id == fixtureLocalSubject, nil
}
func (b *localFixtureBroker) ListBound(context.Context) ([]gateway.BoundUser, error) {
	b.lock.Lock()
	defer b.lock.Unlock()
	if !b.boundOwner {
		return nil, nil
	}
	return []gateway.BoundUser{{ID: fixtureLocalSubject, Username: "alice-habitat"}}, nil
}
