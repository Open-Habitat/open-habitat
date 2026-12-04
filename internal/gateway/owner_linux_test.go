//go:build linux

package gateway

import (
	"context"
	"fmt"
	"testing"
)

func TestRootOwnerDenyEndsSessionsAndSurvivesRestart(t *testing.T) {
	x := newLocalHarness(t)
	b, d, id := x.owner(true)
	request := []byte(fmt.Sprintf(`{"operation":"access_deny_local_owner","subject":%q}`, id))
	if _, err := x.a.AdminControl(context.Background(), request); err != nil {
		t.Fatal(err)
	}
	if b.signedIn() {
		t.Fatal("old session survived")
	}
	// Even before root publishes the broker change, both restart and a fresh
	// valid passkey must respect the durable deny.
	x.start()
	if b.signedIn() {
		t.Fatal("old session returned after restart")
	}
	if w := b.signIn(d, tamper{}); w.Code == 200 {
		t.Fatal("passkey bypassed deny")
	}
	if _, err := x.a.AdminControl(context.Background(), request); err != nil {
		t.Fatal("retry failed", err)
	}
	for _, bad := range []string{`{"operation":"access_deny_local_owner","subject":"42"}`, `{"operation":"access_deny_local_owner","subject":"invalid"}`, fmt.Sprintf(`{"operation":"access_deny_local_owner","subject":%q,"login":"other"}`, id)} {
		if _, err := x.a.AdminControl(context.Background(), []byte(bad)); err == nil {
			t.Fatal("accepted", bad)
		}
	}
}
