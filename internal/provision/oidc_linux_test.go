//go:build linux

package provision

import (
	"context"
	"testing"

	"github.com/open-habitat/open-habitat/internal/subject"
)

func TestOIDCProvisioningAndWithdrawal(t *testing.T) {
	w, _ := writerFixture(t)
	ctx := context.Background()
	id := subject.NewOIDC("https://issuer.example.invalid", "sub")
	limit := uint64(1 << 30)
	create := Request{Version: 1, Operation: "ensure", Provider: "oidc", ID: id, Candidate: "oidc", DefaultLimitBytes: &limit}
	existing := Request{Version: 1, Operation: OpEnsureExisting, Provider: "oidc", ID: id}
	recheck := Request{Version: 1, Operation: OpSessionRecheck, Provider: "oidc", ID: id}
	if got := w.Handle(ctx, create); got.Failure != Denied {
		t.Fatalf("created account outside OIDC policy: %+v", got)
	}
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":5,"ids":[],"oidc_admission":true}`)
	if got := w.Handle(ctx, existing); got.Failure != Denied {
		t.Fatalf("activation-only request created an account: %+v", got)
	}
	first := w.Handle(ctx, create)
	if first.Failure != "" || !first.Created || first.Route.Username != "oh-"+id[5:25] {
		t.Fatalf("initial OIDC binding: %+v", first)
	}
	if got := w.Handle(ctx, existing); got.Failure != "" || got.Created || *got.Route != *first.Route {
		t.Fatalf("existing activation changed binding: %+v", got)
	}
	if got := w.Handle(ctx, recheck); got.Failure != "" || *got.Route != *first.Route {
		t.Fatalf("session recheck: %+v", got)
	}
	read := Request{Version: 1, Operation: "access_read", Provider: "oidc", ID: id}
	if got := w.Handle(ctx, read); got.Failure != "" || len(got.Access.Rows) != 1 || got.Access.Rows[0].Source != SourceOIDC {
		t.Fatalf("missing organisation admission: %+v", got)
	}
	// The public Writer runs an extra real shutdown phase after a withdrawal;
	// here we inspect just the admission state transaction, using the fake host.
	withdraw := Request{Version: 1, Operation: "withdraw", Provider: "oidc", ID: id, Actor: "root", KeepAccount: true}
	if got := w.handleAccess(ctx, withdraw); got.Failure != "" || got.Access.Rows[0].State != StateWithdrawn {
		t.Fatalf("withdrawal: %+v", got)
	}
	if got := w.Handle(ctx, recheck); got.Failure != Denied {
		t.Fatalf("withdrawn OIDC session survived: %+v", got)
	}
	if got := w.Handle(ctx, create); got.Failure != Denied {
		t.Fatalf("withdrawn OIDC account signed back in: %+v", got)
	}
	restore := Request{Version: 1, Operation: "admit", Provider: "oidc", ID: id, Actor: "root", LoginHint: first.Route.Username}
	if got := w.handleAccess(ctx, restore); got.Failure != "" || got.Access.Rows[0].Source != SourceOIDC {
		t.Fatalf("restore became permanent grant: %+v", got)
	}
	if got := w.Handle(ctx, recheck); got.Failure != "" || *got.Route != *first.Route {
		t.Fatalf("restore changed binding: %+v", got)
	}
}
