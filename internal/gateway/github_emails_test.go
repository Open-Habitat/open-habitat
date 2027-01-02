package gateway

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"
)

const (
	privatePrimary = `{"email":"person@private.example.invalid","verified":true,"primary":true}`
	orgAddress     = `{"email":"Worker@TEAM.example.invalid","verified":true,"primary":false}`
	orgOther       = `{"email":"second@team.example.invalid","verified":true,"primary":false}`
	orgPrimary     = `{"email":"second@team.example.invalid","verified":true,"primary":true}`
	partnerAddress = `{"email":"partner@other.example.invalid","verified":true,"primary":false}`
	legacyEmail    = "person@private.example.invalid"
	workerEmail    = "worker@team.example.invalid"
)

func emailPage(rows ...string) string { return "[" + strings.Join(rows, ",") + "]" }

func githubEmailAuth(t *testing.T, transport providerRoundTrip, domains []string, options AuthOptions) *Auth {
	t.Helper()
	provider := GitHubProvider{Client: &http.Client{Transport: transport}}
	options.Provider = provider
	if options.Sink == nil {
		options.Sink = nopSink{}
	}
	if options.Log == nil {
		options.Log = CallbackLogger(io.Discard)
	}
	a, err := NewAuth(OAuthConfig{Origin: oidcTestOrigin, ClientID: "fixture", ClientSecret: "fixture", CallbackURL: oidcTestOrigin + "/auth/github/callback", PreferredEmailDomains: domains}, options)
	if err != nil {
		t.Fatal(err)
	}
	return a
}

func providerEmailResponse(body string, status int, headers http.Header) *http.Response {
	return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body)), Header: headers}
}

func TestGitHubPreferredEmailsAcrossSignIns(t *testing.T) {
	domains := []string{"TEAM.example.invalid", "other.example.invalid", "xn--bcher-kva.example.invalid"}
	privateAlias := strings.Replace(privatePrimary, `"primary":true`, `"primary":false`, 1)
	partnerPrimary := strings.Replace(partnerAddress, `"primary":false`, `"primary":true`, 1)
	for _, tc := range []struct {
		name, stored, want string
		rows               []string
		ambiguous          bool
	}{
		{"replace private primary on existing account", legacyEmail, workerEmail, []string{privatePrimary, orgAddress}, false},
		{"stored verified beats organisation primary", workerEmail, workerEmail, []string{orgPrimary, orgAddress}, false},
		{"organisation primary beats even earlier domain", "", "partner@other.example.invalid", []string{partnerPrimary, orgAddress}, false},
		{"ASCII internationalised domain", legacyEmail, "worker@xn--bcher-kva.example.invalid", []string{privatePrimary, `{"email":"worker@XN--BCHER-KVA.example.invalid","verified":true,"primary":false}`}, false},
		{"earliest domain wins over GitHub order", "", workerEmail, []string{privatePrimary, partnerAddress, orgAddress}, false},
		{"still-verified address wins over earlier domain", "partner@other.example.invalid", "partner@other.example.invalid", []string{privatePrimary, partnerAddress, orgAddress}, false},
		{"same-domain tie keeps verified private address", legacyEmail, legacyEmail, []string{privateAlias, orgAddress, orgOther, partnerAddress}, true},
		{"same-domain tie clears revoked organisation address", "retired@team.example.invalid", "", []string{privatePrimary, orgAddress, orgOther}, true},
		{"same-domain tie clears revoked private address", legacyEmail, "", []string{orgAddress, orgOther}, true},
		{"same-domain tie without proof never stores primary", "", "", []string{privatePrimary, orgAddress, orgOther}, true},
		{"exact match, no suffix or subdomain", workerEmail, legacyEmail, []string{privatePrimary, `{"email":"x@sub.team.example.invalid","verified":true,"primary":false}`, `{"email":"x@not-team.example.invalid","verified":true,"primary":false}`}, false},
		{"revoked organisation address replaced by a verified one", workerEmail, "second@team.example.invalid", []string{privatePrimary, strings.Replace(orgAddress, `"verified":true`, `"verified":false`, 1), orgOther}, false},
		{"unverified organisation primary not evidence", workerEmail, "partner@other.example.invalid", []string{strings.Replace(orgPrimary, `"verified":true`, `"verified":false`, 1), partnerAddress}, false},
		{"complete loss retires stored address", workerEmail, "", nil, false},
	} {
		for _, reverse := range []bool{false, true} {
			label := "/forward-then-reverse"
			if reverse {
				label = "/reverse-then-forward"
			}
			t.Run(tc.name+label, func(t *testing.T) {
				rows := slices.Clone(tc.rows)
				if reverse {
					slices.Reverse(rows)
				}
				var logs bytes.Buffer
				a := githubEmailAuth(t, func(_ *http.Request) (*http.Response, error) {
					return providerEmailResponse(emailPage(rows...), 200, nil), nil
				}, domains, AuthOptions{Broker: newFakeBroker(), Log: CallbackLogger(&logs)})
				if err := a.rememberVerifiedEmail("42", tc.stored); err != nil {
					t.Fatal(err)
				}
				for range 2 {
					logs.Reset()
					if _, _, err := a.ensureGitHub(context.Background(), "fixture-attempt", "42", "fictional", "fixture-token", 0); err != nil {
						t.Fatal(err)
					}
					if got := a.oidcIDs.Emails["42"]; got != tc.want {
						t.Fatalf("stored %q, want %q", got, tc.want)
					}
					if tc.ambiguous != strings.Contains(logs.String(), `"reason":"ambiguous_preferred_domain"`) || strings.Contains(logs.String(), "@") || strings.Contains(logs.String(), "fixture-token") {
						t.Fatalf("unexpected diagnostics: %s", &logs)
					}
					slices.Reverse(rows)
				}
			})
		}
	}
}

func TestGitHubEmailFailureLeavesProofUntouched(t *testing.T) {
	for _, tc := range []struct {
		name, body, failure string
		status              int
		header              http.Header
	}{
		{"transport", "", "transport", 0, nil},
		{"http status", workerEmail, "http_status", 403, nil},
		{"first page has primary", emailPage(privatePrimary), "paginated", 200, http.Header{"Link": {`<https://api.github.com/user/emails?page=2>; rel="next"`}}},
		{"truncated json", `[` + privatePrimary, "invalid_response", 200, nil},
		{"oversized", strings.Repeat(" ", 64<<10) + `[]`, "invalid_response", 200, nil},
		{"missing verified flag", `[{"email":"` + workerEmail + `","primary":true}]`, "invalid_response", 200, nil},
		{"missing primary flag", `[{"email":"` + workerEmail + `","verified":false}]`, "invalid_response", 200, nil},
		{"missing address", `[{"primary":false,"verified":false}]`, "invalid_response", 200, nil},
		{"null flag", `[{"email":"` + workerEmail + `","primary":null,"verified":true}]`, "invalid_response", 200, nil},
		{"duplicate flag", `[{"email":"` + workerEmail + `","primary":true,"verified":false,"verified":true}]`, "invalid_response", 200, nil},
		{"contradictory verification", emailPage(orgAddress, strings.Replace(orgAddress, `"verified":true`, `"verified":false`, 1)), "invalid_response", 200, nil},
		{"non-email proof", `[{"email":"Wrong <x@team.example.invalid>","primary":false,"verified":true}]`, "invalid_response", 200, nil},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var logs bytes.Buffer
			a := githubEmailAuth(t, func(r *http.Request) (*http.Response, error) {
				if tc.status == 0 {
					return nil, errors.New(r.Header.Get("Authorization") + " " + workerEmail)
				}
				return providerEmailResponse(tc.body, tc.status, tc.header), nil
			}, []string{"team.example.invalid"}, AuthOptions{Broker: newFakeBroker(), Log: CallbackLogger(&logs)})
			if err := a.rememberVerifiedEmail("42", workerEmail); err != nil {
				t.Fatal(err)
			}
			if _, _, err := a.ensureGitHub(context.Background(), "fixture-attempt", "42", "fictional", "fixture-token", 0); err != nil {
				t.Fatal(err)
			}
			if a.oidcIDs.Emails["42"] != workerEmail {
				t.Fatal("an incomplete answer changed the stored evidence")
			}
			line := logs.String()
			if strings.Count(line, "\n") != 1 || !strings.Contains(line, `"subject":"42"`) || !strings.Contains(line, `"reason":"`+tc.failure+`"`) || strings.ContainsAny(line, "@") || strings.Contains(line, "fixture-token") {
				t.Fatalf("unexpected diagnostics: %s", line)
			}
		})
	}
}

func TestConcurrentGitHubPreferredEmailHasOneOwner(t *testing.T) {
	for _, slower := range []string{"token-42", "token-43"} {
		a := githubEmailAuth(t, func(r *http.Request) (*http.Response, error) {
			if r.Header.Get("Authorization") == "Bearer "+slower {
				time.Sleep(time.Millisecond) // Exercise both provider reply orders.
			}
			return providerEmailResponse(emailPage(privatePrimary, orgAddress), 200, nil), nil
		}, []string{"team.example.invalid"}, AuthOptions{Broker: newFakeBroker()})
		start := make(chan struct{})
		done := make(chan error, 2)
		for _, id := range []string{"42", "43"} {
			go func() {
				<-start
				_, _, err := a.ensureGitHub(context.Background(), "", id, "fictional", "token-"+id, 0)
				done <- err
			}()
		}
		close(start)
		for range 2 {
			if err := <-done; err != nil {
				t.Fatal(err)
			}
		}
		first, second := a.oidcIDs.Emails["42"], a.oidcIDs.Emails["43"]
		if !((first == workerEmail && second == "") || (first == "" && second == workerEmail)) {
			t.Fatalf("expected one owner, got %q and %q", first, second)
		}
	}
}

func TestGitHubPreferredEmailCollision(t *testing.T) {
	broker := &oidcBrokerFixture{accounts: map[string]BrokerRoute{
		"42": {UID: 32001, Username: "existing", Socket: "/run/open-habitat/users/existing/daemon.sock"},
		"43": {UID: 32002, Username: "current-owner", Socket: "/run/open-habitat/users/current-owner/daemon.sock"},
	}}
	a := githubEmailAuth(t, func(_ *http.Request) (*http.Response, error) {
		return providerEmailResponse(emailPage(privatePrimary, orgAddress), 200, nil), nil
	}, []string{"team.example.invalid"}, AuthOptions{Broker: broker})
	if err := a.rememberVerifiedEmail("43", workerEmail); err != nil {
		t.Fatal(err)
	}
	if err := a.rememberVerifiedEmail("42", legacyEmail); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"42", "44"} {
		_, _, err := a.ensureGitHub(context.Background(), "", id, "fictional", "fixture-token", 0)
		if (err == nil) != (id == "42") || broker.requests[len(broker.requests)-1].Operation != "ensure_existing" {
			t.Fatalf("collision did not require a previously bound account: %v %v", broker.requests, err)
		}
	}
	if len(broker.accounts) != 2 || a.oidcIDs.Emails["43"] != workerEmail || a.oidcIDs.Emails["42"] != "" {
		t.Fatalf("collision did not preserve the owner and existing-account rule: %v", a.oidcIDs.Emails)
	}
}
