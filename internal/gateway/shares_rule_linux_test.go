//go:build linux

package gateway

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

type sharingRuleBroker struct {
	*peopleBroker
	mode atomic.Value // a value of the rule, or "" for unreadable rules
}

func (b *sharingRuleBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) {
	mode, _ := b.mode.Load().(string)
	if mode == "" {
		return siterules.Snapshot{}, siterules.ErrUnavailable
	}
	return siterules.Snapshot{Revision: 1, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.SharedConversations}, Value: json.RawMessage(`"` + mode + `"`)}}}}, nil
}

// The shared_conversations rule at the gateway: off closes every participant
// operation and open stream before the owner's daemon is asked, and keeps the
// invitation; talk leaves talking alone and refuses full rights.
func TestSharedConversationsRule(t *testing.T) {
	f := newShareFixture(t, "")
	b := &sharingRuleBroker{peopleBroker: f.a.broker.(*peopleBroker)}
	b.mode.Store("full")
	f.a.broker = b
	members := "/api/v1/conversations/" + membersConv + "/members"
	f.invite(t, "invite", "github:43")
	base := sharedPrefix + f.shares(t, "b")[0].ShareID + "/"
	if w := f.send("b", "POST", base+"join", ""); w.Code != 200 {
		t.Fatalf("join: %d", w.Code)
	}
	if w := f.send("b", "GET", sharedPath, ""); strings.Contains(w.Body.String(), "site_rule") {
		t.Fatalf("an unlimited site named a rule: %s", w.Body.String())
	}
	f.daemon.guest = func(w http.ResponseWriter, _ *http.Request, _ []byte) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"schema_version":1}`)
	}
	reached := func() int {
		f.daemon.mu.Lock()
		defer f.daemon.mu.Unlock()
		return len(f.daemon.dials)
	}
	refused := func(what, who, method, path, body string) {
		t.Helper()
		before := reached()
		if w := f.send(who, method, path, body); w.Code != 409 || !strings.Contains(w.Body.String(), `"capability_off"`) {
			t.Fatalf("%s: %d %s", what, w.Code, w.Body.String())
		}
		if reached() != before {
			t.Fatalf("%s reached a daemon", what)
		}
	}
	f.a.mu.Lock()
	session := f.a.sessions["b"]
	f.a.mu.Unlock()
	share := strings.Split(strings.TrimPrefix(base, sharedPrefix), "/")[0]
	_, stream, release, ok := f.a.shareRequest(shareCookieRequest("b"), session, share, true)
	if !ok {
		t.Fatal("stream not admitted")
	}
	defer release()
	_, exchange, releaseExchange, _ := f.a.shareRequest(shareCookieRequest("b"), session, share, false)
	defer releaseExchange()

	b.mode.Store("talk")
	if w := f.send("b", "POST", base+"send", `{"text":"hi"}`); w.Code != 200 {
		t.Fatalf("talking under talk: %d", w.Code)
	}
	refused("full rights under talk", "a", "POST", members, `{"action":"full_rights","subject":"github:43"}`)
	f.invite(t, "take_back", "github:43")

	for name, set := range map[string]string{"off": "off", "unreadable": ""} {
		b.mode.Store(set)
		for op, method := range guestOperations {
			body := map[string]string{"send": `{"text":"hi"}`, "presence": `{"state":"present"}`, "cancel": `{"message_id":"00000000-0000-4000-8000-000000000011"}`}[op]
			refused(name+" "+op, "b", method, base+op, body)
		}
		refused(name+" invite", "a", "POST", members, `{"action":"invite","subject":"github:43"}`)
		refused(name+" picker", "a", "GET", "/api/v1/conversations/"+membersConv+"/people", "")
		if w := f.send("c", "GET", base+"state", ""); w.Code != 404 {
			t.Fatalf("%s told a stranger about the share: %d", name, w.Code)
		}
		w := f.send("b", "GET", sharedPath, "")
		if w.Code != 200 || !strings.Contains(w.Body.String(), `"site_rule":"off"`) || !strings.Contains(w.Body.String(), share) {
			t.Fatalf("%s list: %d %s", name, w.Code, w.Body.String())
		}
		sharesMatchSchema(t, "", w.Body.String())
	}
	b.mode.Store("off")
	select {
	case <-stream.Done():
	case <-time.After(3 * time.Second):
		t.Fatal("the rule left a participant's stream open")
	}
	if exchange.Err() != nil {
		t.Fatal("the rule cut an exchange that had begun")
	}

	// The invitation was kept, and works again without a new one.
	b.mode.Store("full")
	if w := f.send("b", "GET", base+"state", ""); w.Code != 200 {
		t.Fatalf("after the rule: %d", w.Code)
	}
	b.mode.Store("off")
	f.invite(t, "remove", "github:43")
	b.mode.Store("full")
	if len(f.shares(t, "b")) != 0 {
		t.Fatal("a person removed while paused came back")
	}
}
