//go:build linux

package integrations

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/msmcp"
)

func TestMicrosoftSharedMailReconnectUsesObservedGrant(t *testing.T) {
	env := microsoftEnv(t)
	m := syntheticMicrosoft(t, "person@example.test", "")
	base := m.client.Transport
	const personal = "User.Read Mail.Read Files.Read.All Sites.Read.All"
	scopes := personal
	mailbox, sharedWasRegistered := true, false
	m.client.Transport = dropboxTransport(func(r *http.Request) (*http.Response, error) {
		res, err := base.RoundTrip(r)
		if err != nil {
			return nil, err
		}
		switch {
		case strings.HasSuffix(r.URL.Path, "/devicecode"):
			if got := r.Form.Get("scope"); strings.Contains(got, msmcp.SharedMailScope) != sharedWasRegistered {
				t.Errorf("device request did not preserve the previously selected shared access: %q", got)
			}
		case strings.HasSuffix(r.URL.Path, "/token"):
			res.Body.Close()
			res.Body = io.NopCloser(strings.NewReader(fmt.Sprintf(`{"access_token":"access-secret","refresh_token":"refresh-secret","expires_in":3600,"scope":%q}`, scopes)))
		case r.URL.Path == "/v1.0/me/mailFolders/inbox" && !mailbox:
			res.Body.Close()
			res.StatusCode = 404
			res.Body = io.NopCloser(strings.NewReader(`{"error":{"code":"MailboxNotEnabledForRESTAPI"}}`))
		}
		return res, nil
	})

	connect := func(expected, allowed string, wantShared, filesOnly bool) string {
		t.Helper()
		l := msLogin(t, m, env, expected)
		key, err := l.WaitWithPrompt(context.Background(), nil)
		if err != nil {
			t.Fatal(err)
		}
		if err := l.Commit(context.Background(), key); err != nil {
			t.Fatal(err)
		}
		binding, err := microsoftBinding(env, key)
		if err != nil || binding.SharedMail != wantShared {
			t.Fatalf("binding grants shared read = %v, want %v: %v", binding.SharedMail, wantShared, err)
		}
		if !slices.Equal(binding.Args, microsoftMCPArgs(allowed)) {
			t.Fatalf("unexpected native scope/tool ceiling: %q", binding.Args)
		}
		s, _, err := microsoftServerOf(env, key)
		if err != nil || s.filesOnly() != filesOnly {
			t.Fatalf("unexpected area registration: %v, %v", s.areas, err)
		}
		body := m.Skill(env, key).Body
		if strings.Contains(body, "`list-shared-mailbox-folders`") != wantShared || (!filesOnly && !strings.Contains(body, "personal mail")) {
			t.Fatal("skill gave wrong shared-mail routing")
		}
		sharedWasRegistered = wantShared
		return key
	}
	key := connect("", personal, false, false)
	scopes = personal + " https://other.example.test/" + msmcp.SharedMailScope
	connect(key, personal, false, false)
	scopes = personal + " https://graph.microsoft.com/" + msmcp.SharedMailScope
	connect(key, personal+" "+msmcp.SharedMailScope, true, false)
	// A provider returning only some of the named consent request must
	// not cause a successful renewal to drop previously working tools.
	scopes = personal + " Contacts.ReadWrite"
	if _, err := msLogin(t, m, env, key).WaitWithPrompt(t.Context(), nil); !errors.Is(err, CredentialsRejected) {
		t.Fatalf("accepted a response without its existing shared scope: %v", err)
	}
	if b, err := microsoftBinding(env, key); err != nil || !b.SharedMail {
		t.Fatal("partial renewal replaced the old grant", err)
	}
	mailbox = false
	scopes = personal + " " + msmcp.SharedMailScope
	connect(key, personal, false, true)
	mailbox = true
	scopes = personal
	connect(key, personal, false, false)
	scopes = "User.Read " + msmcp.SharedMailScope
	env = microsoftEnv(t)
	connect("", scopes, true, false)
	if microsoftRules.access("mail", microsoftGranted(strings.Fields(scopes))) != AccessNone {
		t.Fatal("shared-only grant was treated as personal mail access")
	}
}
