package secrets

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The companion reads the site's rule at each use: a paused connection answers
// nothing, not even its name, and is there again as it was.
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
