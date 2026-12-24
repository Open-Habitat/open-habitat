package slackgrant

import (
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

func TestVerifyPastedReadScopes(t *testing.T) {
	for _, tc := range []struct {
		name, header, wantCode string
		want                   []string
	}{
		{"manifest plus identify", scopes, "", integrationapps.SlackReadScopes()},
		{"subset plus identify", "channels:read", "", []string{"channels:read"}},
		{"identify only", "identify", "slack_missing_scopes", nil},
		{"missing header", "", "slack_missing_scopes", nil},
		{"not the identity marker", "channels:read,identify:write", "slack_excess_scopes", nil},
	} {
		t.Run(tc.name, func(t *testing.T) {
			grant, refusal := VerifyPasted(t.Context(), token, transport(func(*http.Request) (*http.Response, error) {
				return response(200, probeOK, tc.header)
			}))
			var code string
			if refusal != nil {
				code = refusal.Code
			}
			if code != tc.wantCode || !slices.Equal(grant.Scopes, tc.want) {
				t.Fatalf("got %q with scopes %v, want %q with %v", code, grant.Scopes, tc.wantCode, tc.want)
			}
		})
	}
}

func TestVerifyPastedWithoutIdentityMarker(t *testing.T) {
	grant, refusal := VerifyPasted(t.Context(), token, transport(func(*http.Request) (*http.Response, error) {
		r, err := response(200, probeOK, scopes)
		r.Header.Set("X-OAuth-Scopes", strings.Join(integrationapps.SlackReadScopes(), ","))
		return r, err
	}))
	if refusal != nil || len(grant.Scopes) != 14 {
		t.Fatal("read scopes without the optional marker rejected")
	}
}

func TestExcessScopeDiagnosticsDoNotControlRefusal(t *testing.T) {
	out, have, excess := observedScopes([]string{"identify,channels:read, " + token + ", <malformed>, " + strings.Repeat("a", 65)})
	if out != Refused || have != nil || len(excess) != 0 {
		t.Fatalf("unsafe scope values should still trigger refusal but never be reported: %s %v %v", out, have, excess)
	}
	out, have, excess = observedScopes([]string{"identify,channels:read,chat:write,chat:write, files:write, a:b, c:d, e:f, g:h, i:j, k:l, m:n"})
	if out != Refused || have != nil || !slices.Equal(excess, []string{"chat:write", "files:write", "a:b", "c:d", "e:f", "g:h", "i:j", "k:l"}) {
		t.Fatalf("unexpected bounded diagnostics: %s %v %v", out, have, excess)
	}
}
