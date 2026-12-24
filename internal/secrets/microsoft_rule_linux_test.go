package secrets

import (
	"context"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestProtectedMicrosoftCeilingChecksEffectsAndPreservesChoices(t *testing.T) {
	w := newMSWorld(t)
	w.scopes = append(w.scopes, "Mail.ReadWrite")
	w.graph = func(out http.ResponseWriter, r *http.Request) {
		if r.Method == "POST" && r.URL.Path == "/v1.0/me/messages" {
			out.WriteHeader(http.StatusCreated)
			_, _ = out.Write([]byte(`{"id":"synthetic-draft","changeKey":"v1","isDraft":true}`))
		}
	}
	id := w.connect(MicrosoftFilesRead, MicrosoftMailRead, MicrosoftMailDrafts)
	before := w.view()
	limit := siterules.MicrosoftRead
	w.h.ceiling = func() siterules.MicrosoftLevel { return limit }
	use := func(body string) (int, string) {
		out := httptest.NewRecorder()
		w.h.useHandler().ServeHTTP(out, httptest.NewRequest("POST", microsoftUsePath, strings.NewReader(body)))
		return out.Code, out.Body.String()
	}
	draft := `{"operation":"create_draft","connection":"` + id + `","draft":{"text":"synthetic draft"}}`
	find := `{"operation":"find_sites","connection":"` + id + `","search":"north"}`
	dials := w.dials.Load()
	if code, body := use(draft); code != http.StatusLocked || !strings.Contains(body, siterules.CapabilityOff) || w.dials.Load() != dials {
		t.Fatal("draft passed the read ceiling", code, body)
	}
	if code, body := use(find); code != http.StatusOK {
		t.Fatal("read should still work", code, body)
	}
	if code, body := use(`{"operation":"list_connections"}`); code != http.StatusOK || strings.Contains(body, MicrosoftMailDrafts) {
		t.Fatal("use discovery still offered drafts", code, body)
	}
	limit = siterules.MicrosoftDrafts
	admission, err := w.h.admit(id, microsoftCreateDraft)
	if err != nil {
		t.Fatal(err)
	}
	// The rule changes after admission but while preparing the Graph request.
	_, err = w.h.dispatch(t.Context(), admission, microsoftCreateDraft, func(ctx context.Context, a microsoftAuthority, token microsoftToken) error {
		limit = siterules.MicrosoftRead
		_, err := w.h.graph.createDraft(ctx, a, token, MicrosoftDraft{Text: text("synthetic draft")})
		return err
	})
	if err != errMicrosoftSiteLimit {
		t.Fatal("dispatch didn't recheck the effect", err)
	}
	flow, _, _, err := w.h.begin(msSession, msTenant, msClient, msReturn)
	if err != nil {
		t.Fatal(err)
	}
	limit = siterules.MicrosoftOff
	issued := w.issued
	if err := w.h.complete(t.Context(), msSession, flow, "synthetic-code"); err != microsoftSignInError(MicrosoftSignInSiteLimit) || w.issued != issued {
		t.Fatal("completed a pending sign-in while off", err)
	}
	if code, body := use(`{"operation":"list_connections"}`); code != http.StatusLocked || strings.Contains(body, id) {
		t.Fatal("connection listed while off", code, body)
	}
	if got := w.view(); got.Generation != before.Generation || !slices.Equal(got.Allowed, before.Allowed) {
		t.Fatal("site rule altered personal choices", got)
	}
	limit = siterules.MicrosoftDrafts
	if code, body := use(draft); code != http.StatusOK {
		t.Fatal("draft didn't resume", code, body)
	}
}

// An experiment rule pauses the whole use plane without deleting the choices.
func TestMicrosoftUseUnderASiteRule(t *testing.T) {
	w := newMSWorld(t)
	id := w.connect(MicrosoftFilesRead)
	paused := false
	w.h.paused = func() bool { return paused }
	use := func(body string) (int, string) {
		out := httptest.NewRecorder()
		w.h.useHandler().ServeHTTP(out, httptest.NewRequest("POST", microsoftUsePath, strings.NewReader(body)))
		return out.Code, out.Body.String()
	}
	find := `{"operation":"find_sites","connection":"` + id + `","search":"north"}`
	if code, _ := use(find); code != http.StatusOK {
		t.Fatalf("before the rule: %d", code)
	}
	before := w.view()
	paused = true
	for _, body := range []string{find, `{"operation":"list_connections"}`} {
		if code, reply := use(body); code != http.StatusLocked || strings.Contains(reply, id) {
			t.Fatalf("under the rule: %d %s", code, reply)
		}
	}
	paused = false
	if code, _ := use(find); code != http.StatusOK {
		t.Fatalf("after the rule: %d", code)
	}
	if after := w.view(); after.Generation != before.Generation || len(after.Allowed) != len(before.Allowed) {
		t.Fatalf("the rule changed the connection: %+v, was %+v", after, before)
	}
}
