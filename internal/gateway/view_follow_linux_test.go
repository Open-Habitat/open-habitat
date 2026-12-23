//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	"io"
	"maps"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"
)

const (
	followV1 = viewTestA
	followV2 = "v22222222222222222222222222"
	followV3 = "v33333333333333333333333333"
)

var followOutput = strings.Repeat("ab", 32)

type followDesk struct {
	*viewDesk
	versions []string // newest first
}

// newFollowDesk is a share desk whose daemon knows one output's versions.
func newFollowDesk(t *testing.T) *followDesk {
	d := &followDesk{viewDesk: namedShareDesk(t)}
	d.files[accountPreferencesPath] = `{"schema_version":1,"experimental":{"internal-sharing":true,"following-shares":true}}`
	d.versions = []string{followV1}
	d.list()
	return d
}

var followMinute = map[string]string{followV1: "02", followV2: "20", followV3: "42"}

// list publishes the daemon's answers for the output as it is now.
func (d *followDesk) list() {
	d.mu.Lock()
	defer d.mu.Unlock()
	rows := []map[string]any{}
	for _, id := range d.versions {
		rows = append(rows, map[string]any{"item_id": id, "title": "Prices " + followMinute[id], "created_at": "2026-01-02T10:" + followMinute[id] + ":00.123456789Z", "change": "Note " + followMinute[id]})
	}
	body, _ := json.Marshal(map[string]any{"schema_version": 1, "output": followOutput, "versions": rows})
	for id := range followMinute {
		delete(d.files, daemonOutputVersions+id)
	}
	for _, id := range d.versions {
		d.files[daemonOutputVersions+id] = string(body)
	}
}

func (d *followDesk) offer(id, text string) {
	d.mu.Lock()
	d.files["/view-export/"+id+"/"] = `{"schema_version":1,"view":{"title":"Prices","entry":"index.html"}}`
	d.files["/view-export/"+id+"/index.html"] = text
	d.files["/view-export/"+id+"/late.txt"] = text
	d.mu.Unlock()
	d.versions = append([]string{id}, d.versions...)
	d.list()
}

func (d *followDesk) remove(id string) {
	d.mu.Lock()
	for k := range d.files {
		if strings.Contains(k, id) {
			delete(d.files, k)
		}
	}
	d.mu.Unlock()
	kept := []string{}
	for _, v := range d.versions {
		if v != id {
			kept = append(kept, v)
		}
	}
	d.versions = kept
	d.list()
}

// share starts a following share of the first version.
func (d *followDesk) share(people ...string) string {
	d.t.Helper()
	addr := d.ensure(followV1)
	b, _ := json.Marshal(map[string]any{"id": addr.AddressID, "revision": "", "recipients": people, "follow": true})
	if res := d.do("POST", "host.test", viewSharesPath, string(b), appWrite); res.StatusCode != 200 {
		d.t.Fatalf("share: %d", res.StatusCode)
	}
	d.drain()
	return addr.AddressID
}

func (d *followDesk) sync(id string) {
	d.t.Helper()
	if err := d.a.syncFollow(context.Background(), id); err != nil {
		d.t.Fatalf("sync: %v", err)
	}
	d.drain()
}

func (d *followDesk) choose(id, item string, follow bool, actor func(*http.Request), want int) {
	d.t.Helper()
	b, _ := json.Marshal(map[string]any{"id": id, "item_id": item, "follow": follow})
	if res := d.do("POST", "host.test", viewShareVersionPath, string(b), actor); res.StatusCode != want {
		body, _ := io.ReadAll(res.Body)
		d.t.Fatalf("choose version: %d != %d %s", res.StatusCode, want, body)
	}
	d.drain()
}

func (d *followDesk) shows(id string) (string, bool) {
	d.a.mu.Lock()
	defer d.a.mu.Unlock()
	v := d.a.viewAddresses[id]
	if v.Follow == nil {
		return "", false
	}
	return v.Follow.Current, v.Follow.Paused
}

func (d *followDesk) received(actor func(*http.Request)) (list struct {
	Received []receivedViewShare
	Ended    []endedViewShareRow
}) {
	d.t.Helper()
	res := d.do("GET", "host.test", viewSharesPath, "", actor)
	if res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&list) != nil {
		d.t.Fatalf("list: %d", res.StatusCode)
	}
	return list
}

type openedShare struct {
	host   string
	cookie *http.Cookie
}

func (d *followDesk) read(o openedShare, path string, want int, text string) {
	d.t.Helper()
	res := d.do("GET", o.host, path, "", withCookie(o.cookie))
	body, _ := io.ReadAll(res.Body)
	if res.StatusCode != want || text != "" && string(body) != text {
		d.t.Fatalf("read %s: %d %q, want %d %q", path, res.StatusCode, body, want, text)
	}
	d.drain()
}

func (d *followDesk) open(id string, actor func(*http.Request)) openedShare {
	d.t.Helper()
	u := mintReceived(d.viewDesk, id, actor, 200)
	return openedShare{u.Host, redeemReceived(d.viewDesk, u)}
}

func TestFollowingShare(t *testing.T) {
	d := newFollowDesk(t)
	reader := shareBrowser("43")
	id := d.share("github:43")
	first := d.open(id, reader)
	d.offer(followV2, "second")
	d.sync(id)
	if got, paused := d.shows(id); got != followV2 || paused {
		t.Fatalf("after an offer the share shows %s, paused %v", got, paused)
	}
	list := d.received(reader)
	if len(list.Received) != 1 || list.Received[0].Update == nil || list.Received[0].Update.Version != 2 || list.Received[0].Update.Change != "Note 20" || list.Received[0].Title != "Prices 20" {
		t.Fatalf("recipient's row: %+v", list.Received)
	}
	second := d.open(id, reader)
	if first.host == second.host {
		t.Fatal("two versions share an origin, and so one cookie")
	}
	// The frame opened before the update keeps its own version.
	d.read(first, "/site/app.js", 200, "1")
	d.read(first, "/late.txt", 404, "")
	d.read(second, "/late.txt", 200, "second")
	if got := d.a.offerOutcome(d.a.viewAddresses[id].Owner, followV2); got == nil || got.State != "updated" || got.People != 1 {
		t.Fatalf("agent's answer: %+v", got)
	}

	// Going back takes effect for open frames too, and holds later offers.
	d.choose(id, followV1, false, reader, 404)
	d.choose(id, followV1, false, appWrite, 200)
	d.read(second, "/late.txt", 401, "")
	d.read(first, "/site/app.js", 200, "1")
	d.offer(followV3, "third")
	d.sync(id)
	if got, paused := d.shows(id); got != followV1 || !paused {
		t.Fatalf("a held share moved to %s, paused %v", got, paused)
	}
	if got := d.a.offerOutcome(d.a.viewAddresses[id].Owner, followV3); got == nil || got.State != "held_by_owner" {
		t.Fatalf("agent's answer while held: %+v", got)
	}
	if row := d.received(reader).Received[0]; !row.Update.SteppedBack || row.Update.Change != "" || row.Update.Follows {
		t.Fatalf("row after going back: %+v", row.Update)
	}
	d.choose(id, followV3, true, appWrite, 200)
	if got, paused := d.shows(id); got != followV3 || paused {
		t.Fatalf("resumed share shows %s, paused %v", got, paused)
	}
	d.read(second, "/late.txt", 401, "")
}

func TestFollowingShareNeedsItsOwner(t *testing.T) {
	d := newFollowDesk(t)
	id := d.share("github:43")
	// Neither a second offer's own address nor another output joins the share.
	d.offer(followV2, "second")
	b, _ := json.Marshal(map[string]any{"id": d.ensure(followV2).AddressID, "revision": "", "recipients": []string{"github:44"}, "follow": true})
	if res := d.do("POST", "host.test", viewSharesPath, string(b), appWrite); res.StatusCode != 409 {
		t.Fatalf("a second following share of one output: %d", res.StatusCode)
	}
	d.mu.Lock()
	d.files[daemonOutputVersions+viewTestB] = strings.ReplaceAll(strings.ReplaceAll(d.files[daemonOutputVersions+followV2], followV2, viewTestB), followOutput, strings.Repeat("cd", 32))
	d.mu.Unlock()
	d.choose(id, viewTestB, false, appWrite, 409)
	d.choose(id, viewTestB, false, appCookie, 403)

	// Without the experiment a share neither starts to follow nor changes.
	plain := newFollowDesk(t)
	plain.files[accountPreferencesPath] = `{"schema_version":1,"experimental":{"internal-sharing":true}}`
	addr := plain.ensure(followV1)
	b, _ = json.Marshal(map[string]any{"id": addr.AddressID, "revision": "", "recipients": []string{"github:43"}, "follow": true})
	if res := plain.do("POST", "host.test", viewSharesPath, string(b), appWrite); res.StatusCode != 403 {
		t.Fatalf("following without the experiment: %d", res.StatusCode)
	}
	updateNamedShare(plain.viewDesk, addr.AddressID, "", []string{"github:43"}, appWrite, 200)
	plain.offer(followV2, "second")
	plain.sync(addr.AddressID)
	if v := plain.a.viewAddresses[addr.AddressID]; v.Follow != nil || v.showsItem() != followV1 {
		t.Fatalf("a frozen share followed: %+v", v.Follow)
	}
	plain.choose(addr.AddressID, followV1, true, appWrite, 403)
	plain.mu.Lock()
	plain.files[accountPreferencesPath] = `{"schema_version":1,"experimental":{"internal-sharing":true,"following-shares":true}}`
	plain.mu.Unlock()
	plain.choose(addr.AddressID, followV2, true, appWrite, 200)
	if got, _ := plain.shows(addr.AddressID); got != followV2 {
		t.Fatalf("the switched share shows %s", got)
	}
}

// duringFreeze runs f once while version id is being recorded.
func (d *followDesk) duringFreeze(id string, f func()) {
	ran := false
	hook := func(path string) {
		if path == "/view-export/"+id+"/index.html" && !ran {
			ran = true
			f()
		}
	}
	d.before.Store(&hook)
}

func TestFollowingShareRaces(t *testing.T) {
	t.Run("back", func(t *testing.T) {
		d := newFollowDesk(t)
		id := d.share("github:43")
		d.offer(followV2, "second")
		d.sync(id)
		d.offer(followV3, "third")
		d.duringFreeze(followV3, func() { d.choose(id, followV1, false, appWrite, 200) })
		d.sync(id)
		if got, paused := d.shows(id); got != followV1 || !paused {
			t.Fatalf("the update won: %s, paused %v", got, paused)
		}
	})
	t.Run("removed", func(t *testing.T) {
		d := newFollowDesk(t)
		id := d.share("github:43", "github:44")
		opened := d.open(id, shareBrowser("43"))
		d.offer(followV2, "second")
		d.duringFreeze(followV2, func() {
			d.a.mu.Lock()
			revision := viewShareRevision(d.a.viewAddresses[id].Recipients)
			d.a.mu.Unlock()
			updateNamedShare(d.viewDesk, id, revision, []string{"github:44"}, appWrite, 200)
		})
		d.sync(id)
		if got, _ := d.shows(id); got != followV2 {
			t.Fatalf("the update was lost: %s", got)
		}
		mintReceived(d.viewDesk, id, shareBrowser("43"), 404)
		mintReceived(d.viewDesk, id, shareBrowser("44"), 200)
		d.read(opened, "/site/app.js", 401, "")
		if ended := d.received(shareBrowser("43")).Ended; len(ended) != 1 || ended[0].Reason != "withdrawn" {
			t.Fatalf("the removed recipient's row: %+v", ended)
		}
	})
	t.Run("ended", func(t *testing.T) {
		d := newFollowDesk(t)
		id := d.share("github:43")
		d.offer(followV2, "second")
		d.duringFreeze(followV2, func() {
			d.do("POST", "host.test", viewSharesPath, `{"id":"`+id+`","revision":"","recipients":[],"private":true}`, appWrite)
		})
		d.sync(id)
		if v := d.a.viewAddresses[id]; v.Follow != nil || v.InternalFrozen != "" || v.EndedItem == "" {
			t.Fatalf("an update revived the share: %+v", v)
		}
		mintReceived(d.viewDesk, id, shareBrowser("43"), 404)
	})
	t.Run("newer", func(t *testing.T) {
		d := newFollowDesk(t)
		id := d.share("github:43")
		d.offer(followV2, "second")
		d.duringFreeze(followV2, func() { d.offer(followV3, "third") })
		d.sync(id)
		d.sync(id) // The second offer is news of its own.
		if got, _ := d.shows(id); got != followV3 {
			t.Fatalf("the newest offer is not shown: %s", got)
		}
		if got := d.a.offerOutcome(d.a.viewAddresses[id].Owner, followV2); got == nil || got.State != "superseded" {
			t.Fatalf("the overtaken offer: %+v", got)
		}
	})
}

func TestFollowingShareRemovals(t *testing.T) {
	d := newFollowDesk(t)
	reader := shareBrowser("43")
	id := d.share("github:43")
	d.offer(followV2, "second")
	d.sync(id)
	// The older version is gone from the home: there is nothing to go back
	// to, and the share stays as it was.
	d.remove(followV1)
	d.gone(followV1)
	d.choose(id, followV1, false, appWrite, 404)
	if got, paused := d.shows(id); got != followV2 || paused {
		t.Fatalf("a refused step back changed the share: %s, %v", got, paused)
	}
	d.sync(id)
	// A daemon that cannot answer is not a removal.
	d.mu.Lock()
	saved := d.files[daemonOutputVersions+followV2]
	d.files[daemonOutputVersions+followV2] = "{}"
	d.mu.Unlock()
	if d.a.syncFollow(context.Background(), id) == nil {
		t.Fatal("an unreadable answer passed")
	}
	if got, _ := d.shows(id); got != followV2 {
		t.Fatal("an unreadable answer ended the share")
	}
	d.mu.Lock()
	d.files[daemonOutputVersions+followV2] = saved
	d.mu.Unlock()
	d.remove(followV2)
	d.gone(followV2)
	d.sync(id)
	list := d.received(reader)
	if len(list.Received) != 0 || len(list.Ended) != 1 || list.Ended[0].Reason != "deleted" || list.Ended[0].Title != "Prices 20" {
		t.Fatalf("after the output was removed: %+v", list)
	}
	if res := d.do("POST", "host.test", viewShareDismissPath, `{"id":"`+id+`"}`, shareBrowser("44")); res.StatusCode != 204 {
		t.Fatalf("dismissing nothing: %d", res.StatusCode)
	}
	if len(d.received(reader).Ended) != 1 {
		t.Fatal("another person dismissed the row")
	}
	d.do("POST", "host.test", viewShareDismissPath, `{"id":"`+id+`"}`, reader)
	if len(d.received(reader).Ended) != 0 {
		t.Fatal("the row stayed")
	}
}

// gone makes the daemon answer that item is removed, as its route does.
func (d *followDesk) gone(item string) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.missing[daemonOutputVersions+item] = "view_not_found"
}

func TestFollowingShareSurvivesRestart(t *testing.T) {
	d := newFollowDesk(t)
	id := d.share("github:43", "github:44")
	d.offer(followV2, "second")
	d.sync(id)
	d.choose(id, followV1, false, appWrite, 200)
	d.a.mu.Lock()
	revision := viewShareRevision(d.a.viewAddresses[id].Recipients)
	d.a.mu.Unlock()
	updateNamedShare(d.viewDesk, id, revision, []string{"github:43"}, appWrite, 200)
	// What a restarted gateway reads back is what the file holds.
	d.a.mu.Lock()
	// The desk's daemon socket is not where an installed one is.
	installed := slices.Collect(maps.Values(d.a.viewAddresses))
	owner := installed[0].Owner
	for i := range installed {
		installed[i].Owner = Identity{"github", "42", 1001, "example-owner", "/run/open-habitat/users/example-owner/daemon.sock"}
	}
	data, _ := json.Marshal(viewAddressState{viewLinkStoreVersion, installed, d.a.viewEnded})
	state, reason := decodeViewAddressStore(data)
	if reason != "" {
		t.Fatal(reason)
	}
	next := map[string]viewAddress{}
	for _, v := range state.Addresses {
		v.Owner = owner
		next[v.ID] = v
	}
	d.a.publishViewAddresses(next)
	d.a.viewEnded = state.Ended
	d.a.mu.Unlock()
	d.offer(followV3, "third")
	d.sync(id)
	if got, paused := d.shows(id); got != followV1 || !paused {
		t.Fatalf("the hold did not survive: %s, %v", got, paused)
	}
	if len(d.received(shareBrowser("44")).Ended) != 1 {
		t.Fatal("the ended row did not survive")
	}
	// The version taken back can still be shown again from its record.
	d.choose(id, followV2, false, appWrite, 200)
	d.read(d.open(id, shareBrowser("43")), "/late.txt", 200, "second")
	// A forged earlier version is refused by its record, not shown.
	d.mu.Lock()
	d.files["/view-export/"+followV2+"/late.txt"] = "forged"
	d.mu.Unlock()
	d.read(d.open(id, shareBrowser("43")), "/late.txt", 409, "")
}

// The owner's agent can rewrite the exports' manifests: a later date there
// must not bring back a version its owner took from the share, nor new bytes
// under a version that was out.
func TestTakenBackVersionStaysBack(t *testing.T) {
	d := newFollowDesk(t)
	id := d.share("github:43")
	d.offer(followV2, "second")
	d.sync(id)
	d.choose(id, followV1, false, appWrite, 200)
	d.offer(followV3, "third")
	d.choose(id, followV3, true, appWrite, 200)
	followMinute[followV2] = "59"
	defer func() { followMinute[followV2] = "20" }()
	d.offer(followV2, "forged")
	d.versions = []string{followV2, followV3, followV1}
	d.list()
	d.sync(id)
	v := d.a.viewAddresses[id]
	pulled, _ := v.Follow.version(followV2)
	if v.Follow.Current != followV3 || !pulled.Pulled {
		t.Fatalf("a rewritten date revived a version: %+v", v.Follow)
	}
	// Nor does taking its export away and putting it back.
	d.versions = []string{followV3, followV1}
	d.list()
	d.sync(id)
	d.versions = []string{followV2, followV3, followV1}
	d.list()
	d.sync(id)
	if got, _ := d.shows(id); got != followV3 {
		t.Fatalf("an export put back was taken for a new version: %s", got)
	}
	// Two rows of one version would be a state no restart accepts.
	d.versions = []string{followV3, followV3, followV1}
	d.list()
	if d.a.syncFollow(context.Background(), id) == nil {
		t.Fatal("a list naming one version twice passed")
	}
}

// Going back takes the later version away whatever its manifest, or the
// target's, says now.
func TestStepBackIgnoresRewrittenDates(t *testing.T) {
	d := newFollowDesk(t)
	id := d.share("github:43")
	d.offer(followV2, "second")
	d.sync(id)
	opened := d.open(id, shareBrowser("43"))
	followMinute[followV1] = "59"
	defer func() { followMinute[followV1] = "02" }()
	d.list()
	d.choose(id, followV1, false, appWrite, 200)
	d.read(opened, "/late.txt", 401, "")
}

// A long series of offers does not end a session reading an earlier version.
func TestManyVersionsKeepAnOpenSession(t *testing.T) {
	d := newFollowDesk(t)
	id := d.share("github:43")
	first := d.open(id, shareBrowser("43"))
	at := time.Date(2026, 1, 2, 11, 0, 0, 0, time.UTC)
	var list []viewVersion
	oldest := d.a.viewAddresses[id].Follow.Versions[0]
	for i := range outputVersionsMax + 5 {
		item := "v" + strings.Repeat("c", 24) + string(rune('a'+i/26)) + string(rune('a'+i%26))
		list = append([]viewVersion{{Item: item, Title: "Prices", Created: at.Add(time.Duration(i) * time.Minute)}}, list...)
		d.a.mu.Lock()
		v := d.a.viewAddresses[id]
		target := list[0]
		target.Frozen = strings.Repeat("0", 64)
		v.Follow = v.Follow.merged(slices.Concat(list, []viewVersion{oldest})[:min(len(list)+1, outputVersionsMax)]).showing(target, at, true)
		v.InternalFrozen = target.Frozen
		if !validViewFollow(v) {
			t.Fatalf("invalid state after %d versions", i)
		}
		if err := d.a.changeViewAddresses(func(next map[string]viewAddress) bool { next[id] = v; return true }); err != nil {
			t.Fatal(err)
		}
		rows := d.a.ownedFollowLocked(v).Versions
		d.a.mu.Unlock()
		if len(rows) > outputVersionsMax || rows[0].State != "current" {
			t.Fatalf("owner's list: %d rows, first %s", len(rows), rows[0].State)
		}
	}
	d.read(first, "/site/app.js", 200, "1")
}

func TestPublicLinkMovesOnlyByItsOwner(t *testing.T) {
	d := newFollowDesk(t)
	id := d.share("github:43")
	public := d.publish(id, 1)
	published := d.a.viewAddresses[id].PublishedAt
	d.offer(followV2, "second")
	d.sync(id)
	if v := d.a.viewAddresses[id]; v.item() != followV1 || v.Token == "" || !v.public(d.a.now()) {
		t.Fatal("an update moved the public link")
	}
	if res := d.viewDesk.open(public.ContentURL, "site/app.js"); res.StatusCode != 200 {
		t.Fatalf("public link after an update: %d", res.StatusCode)
	}
	if res := d.do("POST", "host.test", viewAddressMovePath, `{"address_id":"`+id+`","item_id":"`+followV2+`"}`, shareBrowser("43")); res.StatusCode != 404 {
		t.Fatalf("a recipient moved the link: %d", res.StatusCode)
	}
	moved := d.addressCall(viewAddressMovePath, `{"address_id":"`+id+`","item_id":"`+followV2+`"}`, 200)
	if moved.ViewID != followV2 || moved.URL != public.URL || moved.ShareURL != public.ShareURL || moved.PublicUntil != public.PublicUntil || moved.State != "public" {
		t.Fatalf("moved link: %+v from %+v", moved, public)
	}
	old := d.a.viewAddresses[id]
	if old.public(d.a.now()) || old.Follow == nil || d.a.viewAddresses[moved.AddressID].Follow != nil {
		t.Fatal("the link took the share with it, or stayed on the old version")
	}
	stored := func(what string) {
		t.Helper()
		for _, v := range d.a.viewAddresses {
			v.Owner.Socket = "/run/open-habitat/users/" + v.Owner.Username + "/daemon.sock"
			if !validViewAddress(v) {
				t.Fatalf("%s: the store would not be read again: %+v", what, v)
			}
		}
	}
	stored("moved")
	if start := d.a.viewAddresses[moved.AddressID].PublishedAt; !start.Equal(published) {
		t.Fatalf("moving the link started a new term: %s, was %s", start, published)
	}
	d.publish(id, 1)
	// Deleting the first version's address leaves the share it carries.
	d.do("POST", "host.test", viewAddressDeletePath, `{"address_id":"`+id+`"}`, appWrite)
	stored("deleted")
	if got, _ := d.shows(id); got != followV2 {
		t.Fatalf("the share ended with an old version's address: %q", got)
	}
	d.offer(followV3, "third")
	d.a.now = func() time.Time { return time.Now().Add(48 * time.Hour) }
	d.addressCall(viewAddressMovePath, `{"address_id":"`+moved.AddressID+`","item_id":"`+followV3+`"}`, 409)
}
