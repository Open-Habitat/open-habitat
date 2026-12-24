//go:build linux

package gateway

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

type editorRuleBroker struct {
	*fakeBroker
	state atomic.Int32
}

func (b *editorRuleBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) {
	switch b.state.Load() {
	case 1:
		return siterules.Snapshot{Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.Editor}, Value: json.RawMessage(`false`)}}}}, nil
	case 2:
		return siterules.Snapshot{}, errors.New("unreadable")
	default:
		return siterules.Snapshot{}, nil
	}
}

func TestEditorSiteRuleDeniesStaleHandoffAndRelay(t *testing.T) {
	d := newEditorDesk(t, nil)
	b := &editorRuleBroker{fakeBroker: newFakeBroker()}
	d.a.broker = b
	cookie := d.redeem(d.mint())
	grant := d.mint()
	b.state.Store(1)
	check := func(res *http.Response, status int, code string) {
		t.Helper()
		data, _ := io.ReadAll(res.Body)
		if res.StatusCode != status || !strings.Contains(string(data), code) {
			t.Fatalf("got %d %s, expected %d %s", res.StatusCode, data, status, code)
		}
	}
	check(d.do("POST", editorTestHost, "/_open-habitat/handoff", `{"token":"`+grant+`"}`, editorWrite), 403, siterules.CapabilityOff)
	check(d.do("POST", "host.test", "/auth/editor", "", appWrite), 403, siterules.CapabilityOff)
	// The old relay cookie is cleared once off was observed; it cannot start
	// a new workbench even after the site restores access.
	b.state.Store(2)
	check(d.do("POST", "host.test", "/auth/editor", "", appWrite), 503, "site_rules_unavailable")
	b.state.Store(0)
	old := func(r *http.Request) { r.AddCookie(cookie); editorWrite(r) }
	check(d.do("POST", editorTestHost, "/_open-habitat/start", "", old), 401, "authentication_required")
	c := d.redeem(d.mint())
	check(d.do("POST", editorTestHost, "/_open-habitat/start", "", func(r *http.Request) { r.AddCookie(c); editorWrite(r) }), 200, "code-server:/api/v1/editor/start")
}
