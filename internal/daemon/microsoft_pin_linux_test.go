package daemon

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestMicrosoftPinBrowserPreferenceOwnSession(t *testing.T) {
	alice, bob := t.TempDir(), t.TempDir()
	if _, err := applyPreferences(alice, preferencesWrite{Experimental: map[string]bool{"microsoft-folder-pin": true}}); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		home    string
		trusted bool
		host    string
		want    int
	}{
		{alice, true, "unix", 200},
		{alice, false, "unix", 403},
		{alice, true, "not-the-daemon", 403},
		{bob, true, "unix", 404},
	} {
		c := integrations.New(integrations.Env{Home: tc.home}, nil, nil, integrations.WithMicrosoftPinStorage())
		handler := MicrosoftPinHandler(transport.Config{Home: tc.home}, func(*http.Request) bool { return tc.trusted }, c)
		r := httptest.NewRequest("GET", "http://"+tc.host+integrations.MicrosoftPinPath+"?account=person%40example.test~00000000-0000-4000-8000-000000000001", nil)
		r.RequestURI = r.URL.RequestURI()
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		if w.Code != tc.want {
			t.Fatalf("got %d, want %d: %s", w.Code, tc.want, w.Body)
		}
	}
}
