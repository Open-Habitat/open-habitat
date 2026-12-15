package integrations

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/storagebaseline"
)

func TestMicrosoftPinInstalledStorageMode(t *testing.T) {
	for _, tc := range []struct {
		policy storagebaseline.Policy
		err    error
		want   microsoftPinQuotaPolicy
	}{
		{storagebaseline.Policy{UserQuota: true}, nil, microsoftPinQuotaRequired},
		{storagebaseline.Policy{UserQuota: false}, nil, microsoftPinSharedDisk},
		{storagebaseline.Policy{}, storagebaseline.ErrStorage, microsoftPinQuotaRequired},
	} {
		if got := microsoftPinStorageMode(tc.policy, tc.err); got != tc.want {
			t.Errorf("policy %+v (%v): got %v, want %v", tc.policy, tc.err, got, tc.want)
		}
	}
	if c := New(Env{}, nil, nil, WithMicrosoftPinStorage()); c.pinPolicy != microsoftPinInstalledPolicy || !c.pinPolicy.configured() {
		t.Fatal("catalog did not select installed policy")
	}
}

func TestMicrosoftPinQuoteJoinsCatalogShutdown(t *testing.T) {
	c := New(Env{}, nil, nil)
	c.pinContext, c.cancelStart = context.WithCancel(t.Context())
	key := microsoftName("person@example.test", testTenant)
	c.write.Lock()
	_, scan, done, err := c.beginMicrosoftPinQuote(t.Context(), key)
	if err != nil {
		c.write.Unlock()
		t.Fatal(err)
	}
	done = sync.OnceFunc(done)
	defer done()
	// Supersede the offer without releasing or losing track of its reader.
	_, err = c.reserveMicrosoftPinChoice(key)
	c.write.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	stopped := make(chan struct{})
	go func() {
		c.Stop()
		close(stopped)
	}()
	select {
	case <-scan.Done():
	case <-time.After(5 * time.Second):
		t.Fatal("scan outlived catalog cancellation")
	}
	select {
	case <-stopped:
		t.Error("catalog shutdown did not join the superseded scan")
	case <-time.After(25 * time.Millisecond):
	}
	// Release the simulated native scan and confirm shutdown quiesces.
	done()
	<-stopped
}

func TestMicrosoftPinChoiceLifetime(t *testing.T) {
	now := time.Now()
	c := New(Env{Home: t.TempDir()}, nil, nil, WithClock(func() time.Time { return now }))
	c.pinPolicy = microsoftPinSharedDisk
	key := microsoftName("person@example.test", testTenant)
	ctx := t.Context()
	c.pinContext = ctx
	old, err := c.reserveMicrosoftPinChoice(key)
	if err != nil {
		t.Fatal(err)
	}
	current, err := c.reserveMicrosoftPinChoice(key)
	if err != nil {
		t.Fatal(err)
	}
	q := microsoftPinQuote{key: key, room: 20, additional: 21, fitting: []microsoftPinChildQuote{{name: "smaller"}}}
	if _, err := c.finishMicrosoftPinChoice(ctx, key, old, q, nil); !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("superseded estimate returned a viable offer", err)
	}
	offer, err := c.finishMicrosoftPinChoice(ctx, key, current, q, nil)
	if err != nil || len(offer.Children) != 1 || offer.Confirm != "" {
		t.Fatalf("oversize offer: %+v, %v", offer, err)
	}
	offer.Children[0].Choice = "forged"
	if current.offer.Children[0].Choice == "forged" {
		t.Fatal("presentation slice aliases the store")
	}
	release, err := c.fenceMicrosoftPin(key, false)
	if err != nil {
		t.Fatal(err)
	}
	release()
	if len(c.pinChoices) != 0 {
		t.Fatal("choice survived the credential fence")
	}
	for i := range microsoftPinChoiceAccounts {
		if _, err := c.reserveMicrosoftPinChoice(fmt.Sprintf("person%d@example.test", i)); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := c.reserveMicrosoftPinChoice(key); !errors.Is(err, errMicrosoftPinIncomplete) {
		t.Fatal("unbounded resident choices", err)
	}
	now = now.Add(microsoftPinChoiceTTL)
	if _, err := c.reserveMicrosoftPinChoice(key); err != nil || len(c.pinChoices) != 1 {
		t.Fatal("expired choices consumed capacity", err)
	}
}
