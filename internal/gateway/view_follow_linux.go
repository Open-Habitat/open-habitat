//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"slices"
	"time"

	"github.com/open-habitat/open-habitat/internal/publication"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/udssecure"
)

// A named share may follow its output (ADR 0032, 2026-12-23). The share stays
// on the address it was made from; its follow state names the version the
// recipients see, every version that was out with the digest of its record,
// and whether the owner holds it. A new version is an ordinary immutable
// export, recorded before anyone sees it.
//
// The owner's agent causes an update only by offering a version of the same
// output, which the owner's daemon decides. Nothing here lets it reach the
// recipients, the pause or a public link. The daemon cannot call the gateway,
// so while a person has a following share the gateway keeps one request
// waiting at their daemon (followOwner).

const (
	viewShareVersionPath = viewSharesPath + "/version"
	viewShareDismissPath = viewSharesPath + "/dismiss"
	viewFollowExperiment = "following-shares"

	daemonOutputVersions = "/api/v1/output-versions/"
	daemonOutputOffers   = "/api/v1/output-offers"

	// The daemon names this many of an output's newest versions, which is
	// also what the owner's list shows. The store keeps more of those that
	// were out, so that a long series of offers does not end a session
	// reading an earlier one.
	outputVersionsMax = 20
	viewVersionsMax   = 60
	// Ended rows wait for their recipient to dismiss them, but not forever.
	viewEndedMax       = 4096
	viewEndedPerPerson = 50
	viewEndedLifetime  = 90 * 24 * time.Hour

	followTick      = 5 * time.Second
	followResync    = 10 * time.Minute
	followPollLimit = 40 * time.Second
	followSyncRetry = 20 * time.Second
	followRetryMin  = time.Minute
	followRetryMax  = time.Hour
)

var errOutputUnavailable = errors.New("output versions unavailable")

type viewVersion struct {
	Item    string    `json:"item"`
	Title   string    `json:"title"`
	Created time.Time `json:"created"`
	Change  string    `json:"change,omitempty"`
	// Frozen is the digest of the record taken when the version went out;
	// empty for a version that never did.
	Frozen string `json:"frozen,omitempty"`
	// Pulled: the owner stepped back from it, so no open session reads it.
	Pulled bool `json:"pulled,omitempty"`
	// Gone: it was out and the daemon no longer lists it. It is remembered
	// so that the same export, put back later, is not taken for a new one.
	Gone bool `json:"gone,omitempty"`
}

type viewFollow struct {
	// Output is the daemon's opaque name of the output.
	Output  string    `json:"output"`
	Current string    `json:"current"`
	Serial  int64     `json:"serial"`
	Changed time.Time `json:"changed"`
	Back    bool      `json:"back,omitempty"`
	Paused  bool      `json:"paused,omitempty"`
	// Versions are the output's known versions, newest first.
	Versions []viewVersion `json:"versions"`
}

func (f *viewFollow) version(item string) (viewVersion, bool) {
	for _, v := range f.Versions {
		if v.Item == item {
			return v, true
		}
	}
	return viewVersion{}, false
}

// newest is the output's newest version that still exists.
func (f *viewFollow) newest() viewVersion {
	for _, v := range f.Versions {
		if !v.Gone {
			return v
		}
	}
	return viewVersion{}
}

func (f *viewFollow) clone() *viewFollow {
	next := *f
	next.Versions = slices.Clone(f.Versions)
	return &next
}

// merged takes the daemon's list as the output's versions. A version is an
// immutable export, so what the gateway already knows of one stands: the
// owner's agent can rewrite a manifest, and a later date there must not bring
// back a version its owner took from the share.
func (f *viewFollow) merged(list []viewVersion) *viewFollow {
	next := f.clone()
	next.Versions = slices.Clone(list)
	for i, v := range next.Versions {
		if known, ok := f.version(v.Item); ok {
			known.Gone = false
			next.Versions[i] = known
		}
	}
	// A full list was cut, and older versions that were out may still exist.
	cut := time.Time{}
	if len(list) == outputVersionsMax {
		cut = list[0].Created
		for _, v := range list {
			if v.Item != f.Current && v.Created.Before(cut) {
				cut = v.Created
			}
		}
	}
	for _, v := range f.Versions {
		if _, listed := next.version(v.Item); !listed && v.Frozen != "" && len(next.Versions) < viewVersionsMax {
			v.Gone = v.Gone || !v.Created.Before(cut)
			next.Versions = append(next.Versions, v)
		}
	}
	sortVersions(next.Versions)
	return next
}

func sortVersions(list []viewVersion) {
	slices.SortStableFunc(list, func(a, b viewVersion) int { return b.Created.Compare(a.Created) })
}

// showing makes target the version recipients see.
func (f *viewFollow) showing(target viewVersion, now time.Time, follow bool) *viewFollow {
	next := f.clone()
	next.Paused = !follow
	if known, ok := f.version(target.Item); ok {
		// The order that decides what is taken back is the gateway's own.
		target.Created = known.Created
	}
	if target.Item == f.Current {
		return next
	}
	if _, known := next.version(target.Item); !known {
		next.Versions = append(next.Versions, target)
		sortVersions(next.Versions)
		for i := len(next.Versions) - 1; i >= 0 && len(next.Versions) > viewVersionsMax; i-- {
			if next.Versions[i].Item != target.Item {
				next.Versions = slices.Delete(next.Versions, i, i+1)
			}
		}
	}
	current, _ := f.version(f.Current)
	next.Back = target.Created.Before(current.Created)
	for i := range next.Versions {
		v := &next.Versions[i]
		switch {
		case v.Item == target.Item:
			v.Frozen, v.Pulled, v.Gone = target.Frozen, false, false
		case next.Back && v.Frozen != "" && v.Created.After(target.Created):
			v.Pulled = true
		}
	}
	next.Current = target.Item
	next.Serial++
	next.Changed = now
	return next
}

func validViewFollow(v viewAddress) bool {
	f := v.Follow
	if f == nil {
		return true
	}
	if !hasViewGrants(v.Recipients) || !publication.ValidDigest(f.Output) || f.Serial < 1 || f.Changed.IsZero() || len(f.Versions) == 0 || len(f.Versions) > viewVersionsMax {
		return false
	}
	seen := map[string]bool{}
	for _, x := range f.Versions {
		if seen[x.Item] || !sameItemKind(v, x.Item) || !publication.ValidTitle(x.Title) || x.Created.IsZero() || x.Change != "" && !publication.ValidTitle(x.Change) || x.Frozen != "" && !publication.ValidDigest(x.Frozen) || (x.Pulled || x.Gone) && x.Frozen == "" {
			return false
		}
		seen[x.Item] = true
	}
	current, ok := f.version(f.Current)
	return ok && current.Frozen == v.InternalFrozen && !current.Pulled && !current.Gone
}

func sameItemKind(v viewAddress, item string) bool {
	if v.OfferID != "" {
		return fileOfferIDPattern.MatchString(item)
	}
	return viewIDPattern.MatchString(item)
}

// showsItem is the item the share's recipients see now.
func (v viewAddress) showsItem() string {
	if v.Follow != nil {
		return v.Follow.Current
	}
	return v.item()
}

// at is the address reading item: the same reservation, another version.
func (v viewAddress) at(item, frozen string) viewAddress {
	if v.OfferID != "" {
		v.OfferID = item
	} else {
		v.ViewID = item
	}
	v.InternalFrozen = frozen
	return v
}

// versionReadableLocked: a session keeps the exact version it opened. One that
// a newer replaced stays readable for that session, since the recipient was
// given it and content must not change under a reader. One the owner stepped
// back from, or that is gone, does not. Call under mu.
func (v viewAddress) versionReadable(item, frozen string) bool {
	if item == "" {
		item = v.item()
	}
	if frozen == "" {
		return false
	}
	if v.Follow == nil {
		return item == v.item() && frozen == v.InternalFrozen
	}
	x, ok := v.Follow.version(item)
	return ok && x.Frozen == frozen && !x.Pulled && !x.Gone
}

// endedViewShare is one recipient's row of a following share that ended.
type endedViewShare struct {
	ID        string    `json:"id"`
	Recipient string    `json:"recipient"`
	Owner     string    `json:"owner"`
	OwnerName string    `json:"owner_name"`
	Title     string    `json:"title"`
	Files     bool      `json:"files,omitempty"`
	Deleted   bool      `json:"deleted,omitempty"`
	At        time.Time `json:"at"`
}

func validEndedShares(list []endedViewShare) bool {
	seen := map[string]bool{}
	for _, e := range list {
		key := e.ID + "\x00" + e.Recipient
		if seen[key] || !viewAddressIDPattern.MatchString(e.ID) || !validQualifiedSubject(e.Recipient) || e.Owner == "" || e.OwnerName == "" || memberName(e.OwnerName) != e.OwnerName || !publication.ValidTitle(e.Title) || e.At.IsZero() {
			return false
		}
		seen[key] = true
	}
	return len(list) <= viewEndedMax
}

// addEndedShares leaves each of people a row for the following share v.
func addEndedShares(list []endedViewShare, v viewAddress, people []viewRecipient, deleted bool, now time.Time) []endedViewShare {
	list = slices.DeleteFunc(slices.Clone(list), func(e endedViewShare) bool { return now.Sub(e.At) > viewEndedLifetime })
	if v.Follow == nil {
		return list
	}
	current, _ := v.Follow.version(v.Follow.Current)
	for _, p := range people {
		if p.Grant == "" {
			continue
		}
		list = dropEndedShare(list, v.ID, p.Subject)
		mine := 0
		for i := len(list) - 1; i >= 0; i-- {
			if list[i].Recipient == p.Subject {
				if mine++; mine >= viewEndedPerPerson {
					list = slices.Delete(list, i, i+1)
				}
			}
		}
		list = append(list, endedViewShare{ID: v.ID, Recipient: p.Subject, Owner: v.Owner.Subject, OwnerName: v.InternalOwnerName, Title: current.Title, Files: v.OfferID != "", Deleted: deleted, At: now})
	}
	if extra := len(list) - viewEndedMax; extra > 0 {
		list = slices.Delete(list, 0, extra)
	}
	return list
}

func dropEndedShare(list []endedViewShare, id, recipient string) []endedViewShare {
	return slices.DeleteFunc(list, func(e endedViewShare) bool { return e.ID == id && e.Recipient == recipient })
}

// closeShare ends every grant of v. A share its owner ended says so on the
// output's newest version until it is shared again.
func (v viewAddress) closeShare(deleted bool, now time.Time) viewAddress {
	if v.Follow != nil && !deleted {
		v.EndedItem, v.EndedAt = v.Follow.newest().Item, now
	}
	v.Recipients, v.InternalFrozen, v.InternalOwnerName, v.Follow = nil, "", "", nil
	return v
}

type viewVersionRow struct {
	ItemID    string `json:"item_id"`
	Title     string `json:"title"`
	CreatedAt string `json:"created_at"`
	Change    string `json:"change,omitempty"`
	State     string `json:"state"`
}

type ownedFollow struct {
	State       string           `json:"state"`
	ChangedAt   string           `json:"changed_at"`
	SteppedBack bool             `json:"stepped_back"`
	Versions    []viewVersionRow `json:"versions"`
}

type receivedUpdate struct {
	Version     int64  `json:"version"`
	ChangedAt   string `json:"changed_at"`
	SteppedBack bool   `json:"stepped_back"`
	Follows     bool   `json:"follows"`
	Change      string `json:"change,omitempty"`
}

type endedViewShareRow struct {
	ID      string `json:"id"`
	Title   string `json:"title"`
	Owner   string `json:"owner"`
	Kind    string `json:"kind"`
	Reason  string `json:"reason"`
	EndedAt string `json:"ended_at"`
}

func wireTime(t time.Time) string { return t.UTC().Format(time.RFC3339) }

// ownedFollowLocked is the owner's view of a following share. Call under mu.
func (a *Auth) ownedFollowLocked(v viewAddress) *ownedFollow {
	f := v.Follow
	if f == nil {
		return nil
	}
	out := &ownedFollow{State: "following", ChangedAt: wireTime(f.Changed), SteppedBack: f.Back}
	newest := f.newest().Item
	if f.Paused {
		out.State = "paused"
	} else if !a.experiments().Allows(viewFollowExperiment) {
		out.State = "rule_paused"
	} else if newest != f.Current && a.followRetry[v.ID].item == newest {
		out.State = "delayed"
	}
	for _, x := range f.Versions {
		if x.Gone || len(out.Versions) == outputVersionsMax && x.Item != f.Current {
			continue
		}
		// The shown version always has its place among the listed ones.
		if len(out.Versions) == outputVersionsMax {
			out.Versions = out.Versions[:outputVersionsMax-1]
		}
		state := "unshared"
		switch {
		case x.Item == f.Current:
			state = "current"
		case x.Pulled:
			state = "taken_back"
		case x.Frozen != "":
			state = "earlier"
		}
		// The browser matches versions by the time the daemon wrote.
		out.Versions = append(out.Versions, viewVersionRow{x.Item, x.Title, x.Created.UTC().Format(time.RFC3339Nano), x.Change, state})
	}
	return out
}

func receivedUpdateOf(v viewAddress) *receivedUpdate {
	f := v.Follow
	if f == nil {
		return nil
	}
	out := &receivedUpdate{Version: f.Serial, ChangedAt: wireTime(f.Changed), SteppedBack: f.Back, Follows: !f.Paused}
	// The note tells what an update brought: nothing at first, and nothing
	// after a step back, where it would describe the wrong direction.
	if current, _ := f.version(f.Current); f.Serial > 1 && !f.Back {
		out.Change = current.Change
	}
	return out
}

// outputVersions asks the owner's daemon for the versions of item's output:
// 200, 404 when the item itself is gone, or 503.
func (a *Auth) outputVersions(ctx context.Context, owner Identity, item string) (string, []viewVersion, int) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	res, err := a.daemonGet(ctx, owner, daemonOutputVersions+item, nil)
	if err != nil {
		return "", nil, 503
	}
	defer res.Body.Close()
	var body struct {
		SchemaVersion int    `json:"schema_version"`
		Output        string `json:"output"`
		Versions      []struct {
			ItemID    string `json:"item_id"`
			Title     string `json:"title"`
			CreatedAt string `json:"created_at"`
			Change    string `json:"change"`
		} `json:"versions"`
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	const limit = 64 << 10
	if json.NewDecoder(io.LimitReader(res.Body, limit)).Decode(&body) != nil || body.SchemaVersion != 1 {
		return "", nil, 503
	}
	// Only the daemon's own word that the item is gone ends a share: a
	// missing route on another daemon version is not one.
	if res.StatusCode == 404 && body.Error.Code == "view_not_found" {
		return "", nil, 404
	}
	if res.StatusCode != 200 || body.Output != "" && !publication.ValidDigest(body.Output) || len(body.Versions) == 0 || len(body.Versions) > outputVersionsMax {
		return "", nil, 503
	}
	out := make([]viewVersion, 0, len(body.Versions))
	found := false
	for _, x := range body.Versions {
		created, err := time.Parse(time.RFC3339Nano, x.CreatedAt)
		if err != nil || created.IsZero() || !publication.ValidTitle(x.Title) || x.Change != "" && !publication.ValidTitle(x.Change) || viewIDPattern.MatchString(x.ItemID) != viewIDPattern.MatchString(item) || !validAddressItem("", x.ItemID) && !validAddressItem(x.ItemID, "") {
			return "", nil, 503
		}
		if _, twice := pickVersion(out, x.ItemID); twice {
			return "", nil, 503
		}
		found = found || x.ItemID == item
		out = append(out, viewVersion{Item: x.ItemID, Title: x.Title, Created: created, Change: x.Change})
	}
	if !found {
		return "", nil, 503
	}
	return body.Output, out, 200
}

func pickVersion(list []viewVersion, item string) (viewVersion, bool) {
	i := slices.IndexFunc(list, func(v viewVersion) bool { return v.Item == item })
	if i < 0 {
		return viewVersion{}, false
	}
	return list[i], true
}

// startFollow is a share's follow state when it begins at item. Sharing an
// older version is a choice of that version: it is held until resumed.
func startFollow(output string, list []viewVersion, item, frozen string, now time.Time) (*viewFollow, bool) {
	if _, ok := pickVersion(list, item); output == "" || !ok {
		return nil, false
	}
	f := &viewFollow{Output: output, Current: item, Serial: 1, Changed: now, Paused: list[0].Item != item, Versions: slices.Clone(list)}
	for i := range f.Versions {
		if f.Versions[i].Item == item {
			f.Versions[i].Frozen = frozen
		}
	}
	return f, true
}

// followedElsewhereLocked: one output has at most one following share, or an
// offer would have two answers. Call under mu.
func (a *Auth) followedElsewhereLocked(id string, owner Identity, output string) bool {
	for _, v := range a.viewAddresses {
		if v.ID != id && sameOwner(v, owner) && v.Follow != nil && v.Follow.Output == output {
			return true
		}
	}
	return false
}

func (a *Auth) experimentOn(w http.ResponseWriter, r *http.Request, s session, names ...string) bool {
	for _, name := range names {
		enabled, err := a.accountExperimentEnabled(r.Context(), s.identity, name)
		if err != nil {
			safe(w, 503, "view_shares_unavailable")
			return false
		}
		if !enabled {
			safe(w, 403, "feature_disabled")
			return false
		}
	}
	return true
}

// followHeldByRule: while a site rule leaves the experiments out, the owner may
// still step back to a version that was already out, and nothing else goes out.
func (a *Auth) followHeldByRule(follow bool, frozen string) bool {
	limits := a.experiments()
	return (follow || frozen == "") && !(limits.Allows(viewShareExperiment) && limits.Allows(viewFollowExperiment))
}

// chooseViewVersion is the owner's own press: go back, resume, or let a
// frozen share follow its output.
func (a *Auth) chooseViewVersion(w http.ResponseWriter, r *http.Request, s session, key string) {
	var in struct {
		ID     string `json:"id"`
		ItemID string `json:"item_id"`
		Follow *bool  `json:"follow"`
	}
	if !jsonBody(w, r, &in) || !viewAddressIDPattern.MatchString(in.ID) || in.Follow == nil || !validAddressItem(in.ItemID, "") && !validAddressItem("", in.ItemID) {
		safe(w, 400, "invalid_request")
		return
	}
	a.mu.Lock()
	usable := a.viewAddressStoreUsable()
	v, ok := a.viewAddresses[in.ID]
	a.mu.Unlock()
	if !usable {
		safe(w, 503, "view_shares_unavailable")
		return
	}
	if !ok || !sameOwner(v, s.identity) || v.InternalFrozen == "" || !sameItemKind(v, in.ItemID) {
		safe(w, 404, "view_not_found")
		return
	}
	starting := v.Follow == nil
	if starting {
		if !*in.Follow || !a.namedViewSharing() {
			safe(w, 409, "view_share_changed")
			return
		}
		if !a.experimentOn(w, r, s, viewShareExperiment, viewFollowExperiment) {
			return
		}
	}
	output, list, status := a.outputVersions(r.Context(), s.identity, in.ItemID)
	if status == 404 {
		safe(w, 404, "view_version_gone")
		return
	}
	target, found := pickVersion(list, in.ItemID)
	if status != 200 || !found {
		safe(w, 503, "view_unavailable")
		return
	}
	if starting {
		if _, ok := pickVersion(list, v.item()); output == "" || !ok {
			safe(w, 409, "view_output_unknown")
			return
		}
	} else if output != v.Follow.Output {
		safe(w, 409, "view_share_changed")
		return
	}
	// A version that was out is shown at once from its record: stepping back
	// from a mistake must not wait for reading it whole. Reads check it.
	known := viewVersion{}
	if starting {
		if in.ItemID == v.item() {
			known.Frozen = v.InternalFrozen
		}
	} else {
		known, _ = v.Follow.version(in.ItemID)
	}
	if !starting && a.followHeldByRule(*in.Follow, known.Frozen) {
		safe(w, 409, siterules.CapabilityOff)
		return
	}
	var rec *publication.Record
	if target.Frozen = known.Frozen; target.Frozen == "" {
		frozen, status := a.publications().Freeze(r.Context(), a.publicationDaemon(s.identity), v.at(in.ItemID, "").publicationKey())
		if status != 200 {
			safe(w, status, map[bool]string{true: "view_version_gone", false: "view_unavailable"}[status == 404])
			return
		}
		rec = &frozen
	}
	changed, status, code := a.saveViewVersion(s, key, in.ID, starting, output, list, target, rec, *in.Follow)
	if status != 200 {
		safe(w, status, code)
		return
	}
	if a.log != nil {
		a.log.Info("view_share", "outcome", "accepted", "level", "named", "address", in.ID, "reason", map[bool]string{true: "following", false: "held"}[*in.Follow])
	}
	if *in.Follow {
		// Later versions that waited go out now, without the owner waiting.
		a.syncSoon(in.ID)
		a.kickFollowing()
	}
	a.mu.Lock()
	share := a.ownedViewShareLocked(changed)
	a.mu.Unlock()
	writeJSON(w, map[string]any{"schema_version": 1, "share": share})
}

func (a *Auth) saveViewVersion(s session, key, id string, starting bool, output string, list []viewVersion, target viewVersion, rec *publication.Record, follow bool) (viewAddress, int, string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.viewParentValid(key, s.id, s.identity) {
		return viewAddress{}, 401, "authentication_required"
	}
	if !a.viewAddressStoreUsable() {
		return viewAddress{}, 503, "view_shares_unavailable"
	}
	v, ok := a.viewAddresses[id]
	if !ok || !sameOwner(v, s.identity) || v.InternalFrozen == "" {
		return v, 404, "view_not_found"
	}
	// The share may have been ended and made again meanwhile. An update by
	// the agent is not a reason to refuse: the owner's choice wins over it.
	if starting != (v.Follow == nil) || !starting && v.Follow.Output != output {
		return v, 409, "view_share_changed"
	}
	// The rule may have come while the version was read.
	known := ""
	if rec == nil {
		known = target.Frozen
	}
	if a.followHeldByRule(follow, known) {
		return v, 409, siterules.CapabilityOff
	}
	now := a.now()
	f := v.Follow
	if starting {
		if a.followedElsewhereLocked(id, s.identity, output) {
			return v, 409, "view_output_followed"
		}
		if f, ok = startFollow(output, list, v.item(), v.InternalFrozen, now); !ok {
			return v, 409, "view_output_unknown"
		}
	}
	if rec != nil {
		digest, err := a.publications().SaveLocked(*rec)
		if err != nil {
			return v, 503, "view_shares_unavailable"
		}
		target.Frozen = digest
	} else if known, ok := f.version(target.Item); !ok || known.Frozen != target.Frozen {
		// The version was removed since it was read, and its record with it.
		return v, 404, "view_version_gone"
	}
	v.Follow = f.showing(target, now, follow)
	current, _ := v.Follow.version(v.Follow.Current)
	v.InternalFrozen = current.Frozen
	if !validViewRecipients(v) || a.changeViewAddresses(func(next map[string]viewAddress) bool {
		next[id] = v
		return true
	}) != nil {
		a.pruneFrozenLocked()
		return v, 503, "view_shares_unavailable"
	}
	delete(a.followRetry, id)
	return v, 200, ""
}

func (a *Auth) dismissEndedShare(w http.ResponseWriter, s session, key, id string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.viewParentValid(key, s.id, s.identity) {
		safe(w, 401, "authentication_required")
		return
	}
	if err := a.changeViewShares(func(_ map[string]viewAddress, ended *[]endedViewShare) bool {
		before := len(*ended)
		*ended = dropEndedShare(*ended, id, qualifiedSubject(s.identity.Subject))
		return len(*ended) != before
	}); err != nil {
		safe(w, 503, "view_shares_unavailable")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// followRetry holds a newest version that could not be recorded, in memory: a
// restart simply tries it again.
type followRetry struct {
	item string
	at   time.Time
	wait time.Duration
}

// syncSoon syncs one share in the background, at most one such run at a time
// for each: a press during a run makes it look once more.
func (a *Auth) syncSoon(id string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.followSoon == nil {
		a.followSoon = map[string]bool{}
	}
	if _, running := a.followSoon[id]; running {
		a.followSoon[id] = true
		return
	}
	a.followSoon[id] = false
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 6*time.Minute)
		defer cancel()
		for {
			_ = a.syncFollow(ctx, id)
			a.mu.Lock()
			again := a.followSoon[id] && ctx.Err() == nil
			if again {
				a.followSoon[id] = false
			} else {
				delete(a.followSoon, id)
			}
			a.mu.Unlock()
			if !again {
				return
			}
		}
	}()
}

func (a *Auth) followLiveLocked(v viewAddress) bool {
	return v.Follow != nil && v.InternalFrozen != "" && !a.deniedLocked(v.Owner.Subject) && a.namedViewSharing() && a.experiments().Allows(viewFollowExperiment)
}

// syncFollow brings one following share up to date with the owner's daemon:
// the newest version goes out unless the owner holds the share, and a share
// whose shown version was removed ends. The owner's own change meanwhile, seen
// as another serial or a pause, always wins over what was read before it.
func (a *Auth) syncFollow(ctx context.Context, id string) error {
	for range 4 {
		a.mu.Lock()
		v, ok := a.viewAddresses[id]
		if !ok || !a.viewAddressStoreUsable() || !a.followLiveLocked(v) {
			a.mu.Unlock()
			return nil
		}
		base := v.Follow
		a.mu.Unlock()
		// unchanged reads the share again under mu.
		unchanged := func() (viewAddress, bool) {
			v, ok := a.viewAddresses[id]
			return v, ok && a.viewAddressStoreUsable() && a.followLiveLocked(v) && v.Follow.Serial == base.Serial && v.Follow.Output == base.Output && v.Follow.Current == base.Current
		}
		output, list, status := a.outputVersions(ctx, v.Owner, base.Current)
		if status == 404 {
			// Removing the output ends the share: an earlier version does not
			// take its place, and a later one is not this share's anymore.
			a.mu.Lock()
			v, ok := unchanged()
			var err error
			if ok {
				err = a.changeViewShares(func(next map[string]viewAddress, ended *[]endedViewShare) bool {
					*ended = addEndedShares(*ended, v, v.Recipients, true, a.now())
					next[id] = v.closeShare(true, a.now())
					return true
				})
			}
			a.mu.Unlock()
			if err != nil || ok {
				if err == nil && a.log != nil {
					a.log.Info("view_share", "outcome", "accepted", "level", "named", "address", id, "reason", "output_removed")
				}
				return err
			}
			continue
		}
		if status != 200 || output != base.Output {
			return errOutputUnavailable
		}
		a.mu.Lock()
		v, ok = unchanged()
		if !ok {
			a.mu.Unlock()
			continue
		}
		merged := v.Follow.merged(list)
		if !slices.EqualFunc(merged.Versions, v.Follow.Versions, func(a, b viewVersion) bool {
			same := a.Created.Equal(b.Created)
			a.Created, b.Created = time.Time{}, time.Time{}
			return same && a == b
		}) {
			v.Follow = merged
			if !validViewFollow(v) {
				a.mu.Unlock()
				return errOutputUnavailable
			}
			if err := a.changeViewAddresses(func(next map[string]viewAddress) bool { next[id] = v; return true }); err != nil {
				a.mu.Unlock()
				return err
			}
		}
		newest := merged.newest()
		current, _ := merged.version(merged.Current)
		// Only a version that was never out goes out by itself: one that was
		// is the owner's to show again.
		if v.Follow.Paused || newest.Frozen != "" || !newest.Created.After(current.Created) {
			delete(a.followRetry, id)
			a.mu.Unlock()
			return nil
		}
		retry := a.followRetry[id]
		if retry.item == newest.Item && time.Now().Before(retry.at) {
			a.mu.Unlock()
			return errOutputUnavailable
		}
		a.mu.Unlock()

		// One background read at a time, so that owners' own presses always
		// find a free reader.
		a.followOnce.Do(a.followInit)
		select {
		case a.followFreeze <- struct{}{}:
		case <-ctx.Done():
			return ctx.Err()
		}
		rec, status := a.publications().Freeze(ctx, a.publicationDaemon(v.Owner), v.at(newest.Item, "").publicationKey())
		<-a.followFreeze
		if status == 404 {
			continue
		}
		a.mu.Lock()
		if status != 200 {
			wait := followRetryMin
			if retry.item == newest.Item {
				wait = min(retry.wait*2, followRetryMax)
			}
			if a.followRetry == nil {
				a.followRetry = map[string]followRetry{}
			}
			a.followRetry[id] = followRetry{newest.Item, time.Now().Add(wait), wait}
			a.mu.Unlock()
			if a.log != nil {
				a.log.Warn("view_share", "outcome", "failed", "level", "named", "address", id, "reason", "version_unreadable")
			}
			return errOutputUnavailable
		}
		v, ok = unchanged()
		if !ok || v.Follow.Paused {
			a.mu.Unlock()
			continue
		}
		digest, err := a.publications().SaveLocked(rec)
		if err == nil {
			newest.Frozen = digest
			v.Follow, v.InternalFrozen = v.Follow.showing(newest, a.now(), true), digest
			// Never write what a restart would refuse to read.
			if err = errOutputUnavailable; validViewFollow(v) {
				err = a.changeViewAddresses(func(next map[string]viewAddress) bool { next[id] = v; return true })
			}
		}
		if err != nil {
			a.pruneFrozenLocked()
			a.mu.Unlock()
			return err
		}
		delete(a.followRetry, id)
		a.mu.Unlock()
		if a.log != nil {
			a.log.Info("view_share", "outcome", "accepted", "level", "named", "address", id, "reason", "updated")
		}
		return nil
	}
	return errOutputUnavailable
}

type offeredShare struct {
	State  string `json:"state"`
	People int    `json:"people,omitempty"`
}

type offerResult struct {
	ID    int64         `json:"id"`
	Share *offeredShare `json:"share"`
}

// offerOutcome is what the agent is told of an offered item: a state and a
// number, never who.
func (a *Auth) offerOutcome(owner Identity, item string) *offeredShare {
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, v := range a.viewAddresses {
		if !sameOwner(v, owner) || !a.followLiveLocked(v) {
			continue
		}
		if _, ok := v.Follow.version(item); !ok {
			continue
		}
		out := &offeredShare{State: "not_updated"}
		for _, p := range v.Recipients {
			if p.Grant != "" {
				out.People++
			}
		}
		switch {
		case v.Follow.Current == item:
			out.State = "updated"
		case v.Follow.Paused:
			out.State = "held_by_owner"
		case v.Follow.newest().Item != item:
			out.State = "superseded"
		}
		return out
	}
	return nil
}

func (a *Auth) followedSharesLocked() map[Identity][]string {
	out := map[Identity][]string{}
	if a.viewAddressStoreUsable() {
		for id, v := range a.viewAddresses {
			if a.followLiveLocked(v) {
				out[v.Owner] = append(out[v.Owner], id)
			}
		}
	}
	return out
}

func (a *Auth) followInit() {
	a.followKick, a.followFreeze = make(chan struct{}, 1), make(chan struct{}, 1)
}

func (a *Auth) followKicks() chan struct{} {
	a.followOnce.Do(a.followInit)
	return a.followKick
}

func (a *Auth) kickFollowing() {
	select {
	case a.followKicks() <- struct{}{}:
	default:
	}
}

// RunFollowingShares serves following shares until ctx ends. open is the
// composition root's read-only maintenance predicate: a daemon being upgraded
// is left alone.
func (a *Auth) RunFollowingShares(ctx context.Context, open func() bool) {
	if !a.namedSharingConfigured() {
		return
	}
	done := make(chan Identity)
	running := map[Identity]bool{}
	ticker := time.NewTicker(followTick)
	defer ticker.Stop()
	for {
		if open() {
			a.mu.Lock()
			owners := a.followedSharesLocked()
			a.mu.Unlock()
			for owner := range owners {
				if !running[owner] {
					running[owner] = true
					go func() {
						a.followOwner(ctx, open, owner)
						select {
						case done <- owner:
						case <-ctx.Done():
						}
					}()
				}
			}
		}
		select {
		case <-ctx.Done():
			return
		case owner := <-done:
			delete(running, owner)
		case <-ticker.C:
		case <-a.followKicks():
		}
	}
}

// followOwner keeps one request waiting at owner's daemon while they have a
// following share. Every connection starts by reading the versions, so an
// offer made while the gateway or the daemon was away is not missed.
func (a *Auth) followOwner(ctx context.Context, open func() bool, owner Identity) {
	var results []offerResult
	var offers []offeredItem
	synced, again := time.Time{}, time.Time{}
	backoff := time.Second
	for ctx.Err() == nil && open() {
		a.mu.Lock()
		ids := a.followedSharesLocked()[owner]
		retry := false
		for _, id := range ids {
			r, waiting := a.followRetry[id]
			retry = retry || waiting && !time.Now().Before(r.at)
		}
		a.mu.Unlock()
		retry = retry || !again.IsZero() && time.Now().After(again)
		if synced.IsZero() || retry || time.Since(synced) > followResync {
			again = time.Time{}
			for _, id := range ids {
				if a.syncFollow(ctx, id) != nil {
					// Not the ordinary interval: news may be waiting there.
					again = time.Now().Add(followSyncRetry)
				}
			}
			synced = time.Now()
			for _, o := range offers {
				share := a.offerOutcome(owner, o.ItemID)
				if share == nil && !again.IsZero() {
					// The share that failed may be this output's.
					share = &offeredShare{State: "unconfirmed"}
				}
				results = append(results, offerResult{o.ID, share})
			}
			offers = nil
		}
		if len(ids) == 0 {
			_, _, _ = a.awaitOffers(ctx, owner, results, true)
			return
		}
		news, next, err := a.awaitOffers(ctx, owner, results, false)
		results = nil
		if err != nil {
			synced = time.Time{}
			select {
			case <-ctx.Done():
			case <-time.After(backoff):
			}
			backoff = min(backoff*2, 30*time.Second)
			continue
		}
		backoff = time.Second
		if offers = next; news || len(offers) > 0 {
			synced = time.Time{}
		}
	}
}

type offeredItem struct {
	ID     int64  `json:"id"`
	ItemID string `json:"item_id"`
}

func (a *Auth) awaitOffers(ctx context.Context, owner Identity, results []offerResult, detach bool) (bool, []offeredItem, error) {
	if a.snapshotDial == nil && udssecure.Mapped(owner.Socket, owner.UID) != nil {
		return false, nil, errOutputUnavailable
	}
	if results == nil {
		results = []offerResult{}
	}
	data, err := json.Marshal(map[string]any{"results": results, "detach": detach})
	if err != nil {
		return false, nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, followPollLimit)
	defer cancel()
	transport := &http.Transport{
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 16 << 10,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, owner)
		},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://unix"+daemonOutputOffers, bytes.NewReader(data))
	if err != nil {
		return false, nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := transport.RoundTrip(req)
	if err != nil {
		return false, nil, err
	}
	defer res.Body.Close()
	var body struct {
		SchemaVersion int           `json:"schema_version"`
		News          bool          `json:"news"`
		Offers        []offeredItem `json:"offers"`
	}
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&body) != nil || body.SchemaVersion != 1 {
		return false, nil, errOutputUnavailable
	}
	return body.News, body.Offers, nil
}

// moveViewAddress lets the owner's current public link show another version of
// the same output. The link's secrets and end date go to that version's own
// reservation, so an address still names one frozen copy; the version that had
// them becomes private with new ones. Only the person's app session moves a
// link: a following share never does.
func (a *Auth) moveViewAddress(w http.ResponseWriter, r *http.Request, s session, id, item string) {
	a.mu.Lock()
	usable := a.viewAddressStoreUsable()
	from, ok := a.viewAddresses[id]
	days, clamp := a.viewLinkRule()
	public := ok && from.withinLinkRule(a.now(), days, clamp)
	to, reserved := a.ownedAddressLocked(s, item)
	a.mu.Unlock()
	if !usable {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if !ok || !sameOwner(from, s.identity) || !sameItemKind(from, item) || from.item() == item {
		safe(w, 404, "view_address_not_found")
		return
	}
	if !public {
		safe(w, 409, "view_address_not_public")
		return
	}
	output, list, status := a.outputVersions(r.Context(), s.identity, item)
	target, found := pickVersion(list, item)
	same := output != ""
	if status == 200 && same {
		var other string
		other, _, status = a.outputVersions(r.Context(), s.identity, from.item())
		same = other == output
	}
	if status == 404 {
		safe(w, 404, "view_not_found")
		return
	}
	if status != 200 || !found {
		safe(w, 503, "view_unavailable")
		return
	}
	if !same {
		safe(w, 409, "view_output_unknown")
		return
	}
	entry, entryErr := a.secret()
	token, tokenErr := a.secret()
	newID, idErr := a.newViewAddressID()
	if entryErr != nil || tokenErr != nil || idErr != nil {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if !reserved {
		to = from.at(item, "")
		to = viewAddress{ID: newID, Owner: s.identity, ViewID: to.ViewID, OfferID: to.OfferID, Title: target.Title, Created: a.now()}
	}
	rec, status := a.publications().Freeze(r.Context(), a.publicationDaemon(s.identity), to.publicationKey())
	if status != 200 {
		safe(w, status, map[bool]string{true: "view_not_found", false: "view_unavailable"}[status == 404])
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if _, live := a.authenticatedLocked(s); !live {
		safe(w, 401, "authentication_required")
		return
	}
	now := a.now()
	current, ok := a.viewAddresses[id]
	existing, have := a.ownedAddressLocked(s, item)
	days, clamp = a.viewLinkRule()
	if have && existing.ID != to.ID || !have && reserved || !ok || current.Token != from.Token || !current.withinLinkRule(now, days, clamp) {
		safe(w, 409, "view_address_not_public")
		return
	}
	if have {
		if to = existing; to.public(now) {
			safe(w, 409, "view_address_public")
			return
		}
	} else {
		mine := 0
		for _, o := range a.viewAddresses {
			if sameOwner(o, s.identity) {
				mine++
			}
		}
		if mine >= viewAddressesPerPerson || len(a.viewAddresses) >= viewAddressesMax {
			safe(w, 429, "view_addresses_limited")
			return
		}
	}
	digest, err := a.publications().SaveLocked(rec)
	if err != nil {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	// The link's term goes on: moving it is no new publication.
	to.Entry, to.Token, to.PublicUntil, to.PublishedAt, to.Frozen = current.Entry, current.Token, current.PublicUntil, current.termStart(), digest
	current.Entry, current.Token = entry, token
	current.unpublish()
	if err := a.changeViewAddresses(func(next map[string]viewAddress) bool {
		next[current.ID], next[to.ID] = current, to
		return true
	}); err != nil {
		a.pruneFrozenLocked()
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	a.log.Info("view_address", "outcome", "accepted", "reason", "moved", "address", to.ID, "user", s.identity.Username)
	writeJSON(w, map[string]any{"schema_version": 1, "address": a.viewAddressReply(to)})
}
