package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// fixtureMicrosoft stands in for the person's companion behind the real
// gateway routes: the browser's own redirect, callback, session and contract
// are real, Microsoft and the companion's custody are not (they have their
// own lab, scripts/test-microsoft-protected-uids.sh).
type fixtureMicrosoft struct {
	apps string // the gateway's application file

	mu      sync.Mutex
	conns   []secrets.MicrosoftConnectionView
	tenants map[string]string // flow → tenant
	reason  string            // what the next sign-in ends in
	fail    string            // the operation that is refused or unavailable
	next    int
}

const (
	msFixtureTenant  = "11111111-2222-4333-8444-555555555555"
	msFixtureTenant2 = "11111111-2222-4333-8444-666666666666"
	msFixtureClient  = "22222222-2222-4333-8444-555555555555"
	msFixtureClient2 = "22222222-2222-4333-8444-666666666666"
)

func newFixtureMicrosoft(tmp string) (*fixtureMicrosoft, error) {
	f := &fixtureMicrosoft{apps: filepath.Join(tmp, "microsoft-apps.json"), tenants: map[string]string{}}
	return f, f.approve(msFixtureClient, "Esimerkki Oy")
}

// approve writes the applications for the labels given, in tenant order.
func (f *fixtureMicrosoft) approve(client string, labels ...string) error {
	apps := []map[string]string{}
	for i, label := range labels {
		apps = append(apps, map[string]string{"tenant_id": []string{msFixtureTenant, msFixtureTenant2}[i], "client_id": client, "label": label, "certificate": "", "private_key": ""})
	}
	b, err := json.Marshal(map[string]any{"version": 1, "apps": apps})
	if err != nil {
		return err
	}
	return os.WriteFile(f.apps, b, 0600)
}

func (f *fixtureMicrosoft) id() string {
	f.next++
	return strings.Repeat("0", 31) + string("0123456789abcdef"[f.next%16])
}

func (f *fixtureMicrosoft) call(_ context.Context, person string, _ int, c secrets.MicrosoftCall) (secrets.MicrosoftReply, error) {
	if person != "alice" {
		return secrets.MicrosoftReply{}, errors.New("no Microsoft fixture for this person")
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	switch f.fail {
	case c.Operation:
		return secrets.MicrosoftReply{}, errors.New("synthetic companion failure")
	case "stale-" + c.Operation:
		f.fail = ""
		return secrets.MicrosoftReply{}, secrets.ErrMicrosoftRefused
	}
	reply := secrets.MicrosoftReply{}
	at := slices.IndexFunc(f.conns, func(v secrets.MicrosoftConnectionView) bool { return v.ID == c.Connection })
	switch c.Operation {
	case "begin":
		reply.Flow, reply.Challenge, reply.Nonce = f.id(), strings.Repeat("c", 43), strings.Repeat("n", 43)
		f.tenants[reply.Flow] = c.Tenant
	case "complete":
		if reply.Reason = f.reason; reply.Reason != "" {
			f.reason = ""
			break
		}
		tenant := f.tenants[c.Flow]
		allowed := []string{}
		f.conns = slices.DeleteFunc(f.conns, func(v secrets.MicrosoftConnectionView) bool {
			if v.Tenant == tenant && v.Client == msFixtureClient && v.State == secrets.MicrosoftSignInRequired {
				allowed = v.Allowed
			}
			return v.Tenant == tenant
		})
		f.conns = append(f.conns, secrets.MicrosoftConnectionView{ID: f.id(), Tenant: tenant, Client: f.client(), Address: "aino@example.test", State: secrets.MicrosoftReady,
			Granted: []string{secrets.MicrosoftFilesRead, secrets.MicrosoftFilesContent, secrets.MicrosoftMailRead, secrets.MicrosoftMailDrafts, secrets.MicrosoftCalendarRead}, Allowed: allowed, New: []string{}, Generation: f.id()})
	case "allow":
		if at < 0 || f.conns[at].Generation != c.Generation {
			return secrets.MicrosoftReply{}, secrets.ErrMicrosoftRefused
		}
		f.conns[at].Allowed, f.conns[at].New, f.conns[at].Generation = append([]string{}, c.Allowed...), []string{}, f.id()
		if f.conns[at].State == secrets.MicrosoftBlocked {
			f.conns[at].State = secrets.MicrosoftReady
		}
	case "disconnect":
		if at < 0 {
			return secrets.MicrosoftReply{}, secrets.ErrMicrosoftRefused
		}
		f.conns = slices.Delete(f.conns, at, at+1)
	}
	reply.Connections = append([]secrets.MicrosoftConnectionView{}, f.conns...)
	return reply, nil
}

func (f *fixtureMicrosoft) client() string {
	b, _ := os.ReadFile(f.apps)
	if strings.Contains(string(b), msFixtureClient2) {
		return msFixtureClient2
	}
	return msFixtureClient
}

// serve is /fixture/microsoft-protected?set=…, one change of the world each.
func (f *fixtureMicrosoft) serve(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	set, value := r.URL.Query().Get("set"), r.URL.Query().Get("value")
	var err error
	switch set {
	case "apps":
		switch value {
		case "none":
			err = f.approve(msFixtureClient)
		case "one":
			err = f.approve(msFixtureClient, "Esimerkki Oy")
		case "two":
			err = f.approve(msFixtureClient, "Esimerkki Oy", "Example Partners")
		case "replaced":
			err = f.approve(msFixtureClient2, "Esimerkki Oy")
		default:
			err = errors.New("unknown applications")
		}
	case "reason":
		f.reason = value
	case "fail":
		f.fail = value
	case "ungranted": // the organisation approved files alone
		for i := range f.conns {
			f.conns[i].Granted, f.conns[i].Allowed = []string{secrets.MicrosoftFilesRead, secrets.MicrosoftFilesContent}, []string{}
		}
	case "calendar-ungranted":
		for i := range f.conns {
			f.conns[i].Granted = slices.DeleteFunc(slices.Clone(f.conns[i].Granted), func(s string) bool { return s == secrets.MicrosoftCalendarRead })
			f.conns[i].Allowed = []string{secrets.MicrosoftFilesRead, secrets.MicrosoftMailRead}
		}
	case "upgraded": // the choice was made in the first release
		for i := range f.conns {
			f.conns[i].Allowed, f.conns[i].New = []string{secrets.MicrosoftFilesRead}, []string{secrets.MicrosoftFilesContent, secrets.MicrosoftMailRead, secrets.MicrosoftMailDrafts, secrets.MicrosoftCalendarRead}
		}
	case "state":
		for i := range f.conns {
			if value == "unreadable" {
				f.conns[i] = secrets.MicrosoftConnectionView{ID: f.conns[i].ID, State: secrets.MicrosoftBlocked, Granted: []string{}, Allowed: []string{}, New: []string{}}
				continue
			}
			f.conns[i].State = value
			if value == secrets.MicrosoftBlocked {
				f.conns[i].Allowed = []string{}
			}
		}
	default:
		err = errors.New("unknown setting")
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
