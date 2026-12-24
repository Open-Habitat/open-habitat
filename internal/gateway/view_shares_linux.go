//go:build linux

package gateway

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"slices"
	"sort"
	"time"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/publication"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/internal/udssecure"
)

const (
	viewSharesPath      = "/api/v1/view-shares"
	viewSharePeoplePath = viewSharesPath + "/people"
	viewShareOpenPath   = viewSharesPath + "/open"
	viewShareExperiment = "internal-sharing"
	viewSharePeopleMax  = 64
	// Leave room for all ordinary address reservations even when every
	// recipient label uses its maximum encoded length.
	viewShareRowsMax = 8192
)

func ValidViewInternalSharing(value string) bool {
	return value == "" || value == "off" || value == "named" || value == "server"
}

func (a *Auth) namedSharingConfigured() bool {
	return a.cfg.ViewOrigin != "" && (a.cfg.ViewInternalSharing == "named" || a.cfg.ViewInternalSharing == "server")
}

// namedViewSharing: named shares are read and made now. Off, whether by the
// operator's setting or by a site rule that leaves the experiment out, every
// grant stays and can be withdrawn. Public links are another permission.
func (a *Auth) namedViewSharing() bool {
	return a.namedSharingConfigured() && a.experiments().Allows(viewShareExperiment)
}

// experiments is the site's limit on experiments now; each person's own choice
// is their daemon's to report, already masked by the same rule.
func (a *Auth) experiments() siterules.Experiments {
	p, ok := a.broker.(siteRuleSnapshots)
	if !ok {
		return siterules.EveryExperiment()
	}
	return siterules.ExperimentsAllowed(p.ReadSiteRulesSnapshot())
}

type viewSharePerson struct {
	Subject     string `json:"subject"`
	DisplayName string `json:"display_name"`
	Login       string `json:"login,omitempty"`
	AvatarURL   string `json:"avatar_url,omitempty"`
}

type viewRecipient struct {
	viewSharePerson
	// Cleared when the account is revoked. Keep the display row until the
	// owner clears it; restoration never reactivates a grant.
	Grant string `json:"grant,omitempty"`
}

func hasViewGrants(people []viewRecipient) bool {
	return slices.ContainsFunc(people, func(p viewRecipient) bool { return p.Grant != "" })
}

func validViewRecipients(v viewAddress) bool {
	if len(v.Recipients) == 0 {
		return v.InternalFrozen == "" && v.InternalOwnerName == "" && v.Follow == nil
	}
	if len(v.Recipients) > viewSharePeopleMax || v.InternalOwnerName == "" || memberName(v.InternalOwnerName) != v.InternalOwnerName {
		return false
	}
	active := hasViewGrants(v.Recipients)
	if active && !publication.ValidDigest(v.InternalFrozen) || !active && v.InternalFrozen != "" {
		return false
	}
	previous := ""
	for _, p := range v.Recipients {
		if !validQualifiedSubject(p.Subject) || p.Subject <= previous || p.Subject == qualifiedSubject(v.Owner.Subject) || p.DisplayName == "" || memberName(p.DisplayName) != p.DisplayName || memberName(p.Login) != p.Login || p.AvatarURL != "" || p.Grant != "" && !validViewLinkToken(p.Grant) {
			return false
		}
		previous = p.Subject
	}
	return validViewFollow(v)
}

// viewRecipientLocked is the authority for a recipient open. Public state
// and the owner's private session deliberately do not participate. Call under mu.
func (a *Auth) viewRecipientLocked(v viewAddress, who Identity) (viewRecipient, bool) {
	// The cheap checks first: a list asks this of every address.
	if p, ok := grantedViewRecipient(v, who); ok && v.InternalFrozen != "" && a.viewAddressStoreUsable() && !a.deniedLocked(v.Owner.Subject) && !a.deniedLocked(who.Subject) && a.namedViewSharing() {
		return p, true
	}
	return viewRecipient{}, false
}

func grantedViewRecipient(v viewAddress, who Identity) (viewRecipient, bool) {
	for _, p := range v.Recipients {
		if p.Grant != "" && p.Subject == qualifiedSubject(who.Subject) {
			return p, true
		}
	}
	return viewRecipient{}, false
}

type viewRecipientRow struct {
	viewSharePerson
	Removed bool `json:"removed"`
}

type ownedViewShare struct {
	AddressID  string             `json:"address_id"`
	ItemID     string             `json:"item_id"`
	Revision   string             `json:"revision"`
	Recipients []viewRecipientRow `json:"recipients"`
	Follow     *ownedFollow       `json:"follow,omitempty"`
	EndedAt    string             `json:"ended_at,omitempty"`
}

type receivedViewShare struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	Owner string `json:"owner"`
	Kind  string `json:"kind"`

	Update *receivedUpdate `json:"update,omitempty"`
}

// The revision detects another tab (or account removal) changing the picker
// underneath the owner. It must not expose individual grant identities.
func viewShareRevision(people []viewRecipient) string {
	if len(people) == 0 {
		return ""
	}
	b, _ := json.Marshal(people)
	digest := sha256.Sum256(b)
	return hex.EncodeToString(digest[:])
}

func (a *Auth) ownedViewShareLocked(v viewAddress) ownedViewShare {
	out := ownedViewShare{AddressID: v.ID, ItemID: v.showsItem(), Follow: a.ownedFollowLocked(v), Revision: viewShareRevision(v.Recipients), Recipients: []viewRecipientRow{}}
	for _, p := range v.Recipients {
		row := viewRecipientRow{viewSharePerson: p.viewSharePerson, Removed: p.Grant == ""}
		out.Recipients = append(out.Recipients, row)
	}
	if !v.EndedAt.IsZero() {
		out.ItemID, out.EndedAt = v.EndedItem, wireTime(v.EndedAt)
	}
	return out
}

func (a *Auth) listViewShares(w http.ResponseWriter, s session, key string) {
	owned := []ownedViewShare{}
	received := []receivedViewShare{}
	a.mu.Lock()
	if !a.viewParentValid(key, s.id, s.identity) || !a.viewAddressStoreUsable() {
		a.mu.Unlock()
		safe(w, 503, "view_shares_unavailable")
		return
	}
	for _, v := range a.viewAddresses {
		if sameOwner(v, s.identity) && (len(v.Recipients) != 0 || !v.EndedAt.IsZero()) {
			owned = append(owned, a.ownedViewShareLocked(v))
		}
		if !a.namedViewSharing() || v.InternalFrozen == "" || a.deniedLocked(v.Owner.Subject) {
			continue
		}
		if _, ok := grantedViewRecipient(v, s.identity); ok {
			kind := "view"
			if v.OfferID != "" {
				kind = "files"
			}
			title := v.Title
			if v.Follow != nil {
				current, _ := v.Follow.version(v.Follow.Current)
				title = current.Title
			}
			received = append(received, receivedViewShare{v.ID, title, v.InternalOwnerName, kind, receivedUpdateOf(v)})
		}
	}
	ended := []endedViewShareRow{}
	for _, e := range a.viewEnded {
		if e.Recipient != qualifiedSubject(s.identity.Subject) || a.now().Sub(e.At) > viewEndedLifetime {
			continue
		}
		row := endedViewShareRow{e.ID, e.Title, e.OwnerName, "view", "withdrawn", wireTime(e.At)}
		if e.Files {
			row.Kind = "files"
		}
		if e.Deleted {
			row.Reason = "deleted"
		}
		ended = append(ended, row)
	}
	a.mu.Unlock()
	slices.Reverse(ended)
	sort.Slice(owned, func(i, j int) bool { return owned[i].AddressID < owned[j].AddressID })
	sort.Slice(received, func(i, j int) bool {
		if received[i].Title != received[j].Title {
			return received[i].Title < received[j].Title
		}
		return received[i].ID < received[j].ID
	})
	writeJSON(w, map[string]any{"schema_version": 1, "named": a.namedViewSharing(), "owned": owned, "received": received, "ended": ended})
}

func (a *Auth) viewShareDirectory(ctx context.Context, owner Identity) ([]viewSharePerson, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	members, err := a.invitablePeople(ctx, owner)
	people := make([]viewSharePerson, 0, len(members))
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, p := range members {
		bare, _ := subject.Bare(p.Subject)
		if a.deniedLocked(bare) {
			continue
		}
		people = append(people, viewSharePerson{Subject: p.Subject, DisplayName: p.DisplayName, Login: p.Login, AvatarURL: p.AvatarURL})
	}
	return people, err
}

func (a *Auth) viewSharesHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	path := r.URL.Path
	get := r.Method == http.MethodGet && (path == viewSharesPath || path == viewSharePeoplePath)
	post := r.Method == http.MethodPost && path != viewSharePeoplePath
	if !a.exact(r, path) || !get && !post || len(r.TransferEncoding) != 0 || get && r.ContentLength != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	s, key, ok := a.currentSession(w, r, post)
	if !ok {
		return
	}
	switch {
	case get && path == viewSharesPath:
		a.listViewShares(w, s, key)
	case get && path == viewSharePeoplePath:
		if !a.namedViewSharing() {
			safe(w, 403, "view_sharing_off")
			return
		}
		enabled, err := a.accountExperimentEnabled(r.Context(), s.identity, viewShareExperiment)
		if err != nil {
			safe(w, 503, "view_shares_unavailable")
			return
		}
		if !enabled {
			safe(w, 403, "feature_disabled")
			return
		}
		people, err := a.viewShareDirectory(r.Context(), s.identity)
		a.mu.Lock()
		live := a.viewParentValid(key, s.id, s.identity)
		a.mu.Unlock()
		if !live || err != nil {
			safe(w, 503, "view_shares_unavailable")
			return
		}
		writeJSON(w, map[string]any{"schema_version": 1, "people": people})
	case post && path == viewShareOpenPath:
		var body struct {
			ID string `json:"id"`
		}
		if !jsonBody(w, r, &body) || !viewAddressIDPattern.MatchString(body.ID) {
			safe(w, 400, "invalid_request")
			return
		}
		a.mu.Lock()
		v := a.viewAddresses[body.ID]
		p, allowed := a.viewRecipientLocked(v, s.identity)
		g := viewGrant{parent: key, parentID: s.id, identity: s.identity, accessEmail: s.accessEmail, shareID: body.ID, grant: p.Grant, shareFrozen: v.InternalFrozen}
		if v.Follow != nil {
			g.shareVersion = v.Follow.Serial
			if v.Follow.Current != v.item() {
				g.shareItem = v.Follow.Current
			}
		}
		a.mu.Unlock()
		if !allowed {
			safe(w, 404, "view_not_found")
			return
		}
		a.issueViewHandoff(w, g)
	case post && path == viewShareVersionPath:
		a.chooseViewVersion(w, r, s, key)
	case post && path == viewShareDismissPath:
		var body struct {
			ID string `json:"id"`
		}
		if !jsonBody(w, r, &body) || !viewAddressIDPattern.MatchString(body.ID) {
			safe(w, 400, "invalid_request")
			return
		}
		a.dismissEndedShare(w, s, key, body.ID)
	case post && path == viewSharesPath:
		a.replaceViewRecipients(w, r, s, key)
	default:
		http.NotFound(w, r)
	}
}

type viewShareChange struct {
	ID         string   `json:"id"`
	Revision   *string  `json:"revision"`
	Recipients []string `json:"recipients"`
	Private    bool     `json:"private,omitempty"`
	Follow     bool     `json:"follow,omitempty"`
}

func readViewShareChange(w http.ResponseWriter, r *http.Request) (viewShareChange, bool) {
	const limit = 4096
	var in viewShareChange
	if r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 || r.ContentLength < 2 || r.ContentLength > limit {
		return in, false
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	if err != nil || int64(len(data)) != r.ContentLength || !jsoncheck.NoDuplicates(data) || dec.Decode(&in) != nil || dec.Decode(new(any)) != io.EOF || !viewAddressIDPattern.MatchString(in.ID) || in.Revision == nil || *in.Revision != "" && !publication.ValidDigest(*in.Revision) || in.Recipients == nil || len(in.Recipients) > viewSharePeopleMax || in.Private && len(in.Recipients) > 0 {
		return in, false
	}
	slices.Sort(in.Recipients)
	for i, sub := range in.Recipients {
		if !validQualifiedSubject(sub) || i > 0 && sub == in.Recipients[i-1] {
			return in, false
		}
	}
	return in, true
}

func (a *Auth) replaceViewRecipients(w http.ResponseWriter, r *http.Request, s session, key string) {
	in, ok := readViewShareChange(w, r)
	if !ok {
		safe(w, 400, "invalid_request")
		return
	}
	a.mu.Lock()
	usable := a.viewAddressStoreUsable()
	old, found := a.viewAddresses[in.ID]
	a.serial++
	serial := a.serial
	a.mu.Unlock()
	if !usable {
		safe(w, 503, "view_shares_unavailable")
		return
	}
	if !found || !sameOwner(old, s.identity) {
		safe(w, 404, "view_not_found")
		return
	}
	if !in.Private && viewShareRevision(old.Recipients) != *in.Revision {
		safe(w, 409, "view_share_changed")
		return
	}
	prior := map[string]viewRecipient{}
	for _, p := range old.Recipients {
		prior[p.Subject] = p
	}
	var additions []string
	for _, sub := range in.Recipients {
		if _, ok := prior[sub]; !ok {
			additions = append(additions, sub)
		}
	}
	var rec *publication.Record
	var follow *viewFollow
	if len(additions) != 0 {
		if !a.namedViewSharing() {
			safe(w, 403, "view_sharing_off")
			return
		}
		enabled, err := a.accountExperimentEnabled(r.Context(), s.identity, viewShareExperiment)
		if err != nil {
			safe(w, 503, "view_shares_unavailable")
			return
		}
		if !enabled {
			safe(w, 403, "feature_disabled")
			return
		}
		people, err := a.viewShareDirectory(r.Context(), s.identity)
		if err != nil {
			safe(w, 503, "view_shares_unavailable")
			return
		}
		directory := make(map[string]viewSharePerson, len(people))
		for _, person := range people {
			directory[person.Subject] = person
		}
		for _, sub := range additions {
			p, ok := directory[sub]
			if !ok {
				safe(w, 409, "view_share_person_unavailable")
				return
			}
			grant, err := a.secret()
			if err != nil {
				safe(w, 503, "view_shares_unavailable")
				return
			}
			p.AvatarURL = "" // Derive on read; never persist external URLs.
			prior[sub] = viewRecipient{viewSharePerson: p, Grant: grant}
		}
		if old.InternalFrozen == "" {
			frozen, status := a.publications().Freeze(r.Context(), a.publicationDaemon(s.identity), old.publicationKey())
			if status != 200 {
				safe(w, status, "view_unavailable")
				return
			}
			rec = &frozen
			if in.Follow {
				if !a.experimentOn(w, r, s, viewFollowExperiment) {
					return
				}
				output, list, status := a.outputVersions(r.Context(), s.identity, old.item())
				if status != 200 {
					safe(w, status, "view_unavailable")
					return
				}
				// An export without a recorded source has no later versions
				// to follow: it is shared as it is, and the reply says so.
				follow, _ = startFollow(output, list, old.item(), "", a.now())
			}
		}
	}
	people := make([]viewRecipient, 0, len(in.Recipients))
	for _, sub := range in.Recipients {
		people = append(people, prior[sub])
	}
	changed, status, code := a.saveInternalViewShare(s, key, in, people, additions, serial, rec, follow)
	if status != 200 {
		safe(w, status, code)
		return
	}
	if a.log != nil && in.Private {
		a.log.Info("view_share", "outcome", "accepted", "level", "named", "address", in.ID, "reason", "withdrawn")
	} else if a.log != nil && !slices.Equal(old.Recipients, changed.Recipients) {
		removed := len(old.Recipients) + len(additions) - len(changed.Recipients)
		a.log.Info("view_share", "outcome", "accepted", "level", "named", "address", in.ID, "added", len(additions), "removed", removed)
	}
	if changed.Follow != nil {
		a.kickFollowing()
	}
	a.mu.Lock()
	share := a.ownedViewShareLocked(changed)
	a.mu.Unlock()
	writeJSON(w, map[string]any{"schema_version": 1, "share": share})
}

func (a *Auth) saveInternalViewShare(s session, key string, in viewShareChange, people []viewRecipient, additions []string, serial uint64, rec *publication.Record, follow *viewFollow) (viewAddress, int, string) {
	unpublished := false
	defer func() {
		if unpublished && a.log != nil {
			a.log.Info("view_address", "outcome", "accepted", "reason", "private", "address", in.ID, "user", s.identity.Username)
		}
	}()
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.viewParentValid(key, s.id, s.identity) {
		return viewAddress{}, 401, "authentication_required"
	}
	if !a.viewAddressStoreUsable() {
		return viewAddress{}, 503, "view_shares_unavailable"
	}
	v, ok := a.viewAddresses[in.ID]
	if !ok || !sameOwner(v, s.identity) {
		return v, 404, "view_not_found"
	}
	// Only you is an explicit withdrawal of every grant, including any
	// added in another tab. Editing a particular list remains conditional.
	if !in.Private && viewShareRevision(v.Recipients) != *in.Revision {
		return v, 409, "view_share_changed"
	}
	if len(people) > len(v.Recipients) {
		rows := len(people) - len(v.Recipients)
		for _, other := range a.viewAddresses {
			rows += len(other.Recipients)
		}
		if rows > viewShareRowsMax {
			return v, 429, "view_addresses_limited"
		}
	}
	for _, sub := range additions {
		bare, _ := subject.Bare(sub)
		if a.subjectClosedLocked(bare, serial) {
			return v, 409, "view_share_person_unavailable"
		}
	}
	if rec != nil {
		mine, total := 0, 0
		for _, other := range a.viewAddresses {
			if other.InternalFrozen != "" {
				total++
				if sameOwner(other, s.identity) {
					mine++
				}
			}
		}
		if mine >= viewPublicationsPerPerson || total >= viewPublicationsMax {
			return v, 429, "view_addresses_limited"
		}
		if follow != nil && a.followedElsewhereLocked(v.ID, s.identity, follow.Output) {
			return v, 409, "view_output_followed"
		}
		digest, err := a.publications().SaveLocked(*rec)
		if err != nil {
			return v, 503, "view_shares_unavailable"
		}
		v.InternalFrozen = digest
		if follow != nil {
			for i := range follow.Versions {
				if follow.Versions[i].Item == follow.Current {
					follow.Versions[i].Frozen = digest
				}
			}
			v.Follow = follow
		}
	}
	before := v
	var gone []viewRecipient
	for _, p := range v.Recipients {
		if !slices.ContainsFunc(people, func(q viewRecipient) bool { return q.Subject == p.Subject }) {
			gone = append(gone, p)
		}
	}
	if hasViewGrants(people) {
		v.EndedItem, v.EndedAt = "", time.Time{}
	} else {
		v = v.closeShare(false, a.now())
		v.InternalOwnerName = before.InternalOwnerName
	}
	v.Recipients = people
	if len(people) == 0 {
		v.InternalOwnerName = ""
	} else if v.InternalOwnerName == "" {
		v.InternalOwnerName = memberName(s.profile.Name)
		if v.InternalOwnerName == "" {
			v.InternalOwnerName = memberName(fallbackName(s.identity.Subject))
		}
		if v.InternalOwnerName == "" {
			v.InternalOwnerName = "—"
		}
	}
	wasPublished := in.Private && !v.PublicUntil.IsZero()
	if in.Private {
		v.unpublish()
	}
	if !validViewRecipients(v) {
		a.pruneFrozenLocked()
		return v, 503, "view_shares_unavailable"
	}
	if err := a.changeViewShares(func(next map[string]viewAddress, ended *[]endedViewShare) bool {
		*ended = addEndedShares(*ended, before, gone, false, a.now())
		for _, sub := range additions {
			*ended = dropEndedShare(*ended, v.ID, sub)
		}
		next[v.ID] = v
		return true
	}); err != nil {
		a.pruneFrozenLocked()
		return v, 503, "view_shares_unavailable"
	}
	unpublished = wasPublished
	return v, 200, ""
}

func (a *Auth) internalViewServe(w http.ResponseWriter, r *http.Request, s viewSession) {
	w.Header().Set("X-Robots-Tag", "noindex, nofollow, noarchive")
	a.mu.Lock()
	v := a.viewAddresses[s.shareID]
	allowed := a.viewSessionValidLocked(s)
	a.mu.Unlock()
	if !allowed {
		viewFailure(w, r, 401, viewSessionEnded)
		return
	}
	release, ok := a.acquireViewRelay(&a.viewShareTraffic, v.ID)
	if !ok {
		viewFailure(w, r, 429, viewLinkBusy)
		return
	}
	defer release()
	// The version this session opened, never the one that is current now.
	item := s.shareItem
	if item == "" {
		item = v.item()
	}
	v = v.at(item, s.shareFrozen)
	v.Follow = nil
	if r.Method == http.MethodHead {
		if status := publication.ItemStatus(r.Context(), a.publicationDaemon(v.Owner), v.publicationKey()); status != 200 {
			offerGone(w, r, status)
			return
		}
	}
	// Use the checked reader, not the public entry, token or authorization.
	// Its digest is distinct so publishing never changes an internal share.
	rec, ok := a.publications().Load(v.internalPublicationRef())
	if !ok {
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	charge := func(n int64) bool { return a.chargeViewRelay(&a.viewShareTraffic, v.ID, n) }
	if v.OfferID != "" {
		a.frozenOfferServe(w, r, v, rec, "", charge, a.cfg.Origin)
		return
	}
	a.viewRelay(w, r, v.Owner, v.ViewID, "", "", rec, charge, "address", v.ID)
}

var errAccountPreferences = errors.New("account preferences unavailable")

func (a *Auth) accountExperimentEnabled(ctx context.Context, target Identity, experiment string) (bool, error) {
	if !a.experiments().Allows(experiment) {
		return false, nil
	}
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		return false, errAccountPreferences
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	transport := &http.Transport{
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 16 << 10,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, target)
		},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://unix"+accountPreferencesPath, nil)
	if err != nil {
		return false, err
	}
	res, err := transport.RoundTrip(req)
	if err != nil {
		return false, err
	}
	defer res.Body.Close()
	const capBytes = 16 << 10
	b, err := io.ReadAll(io.LimitReader(res.Body, capBytes+1))
	var prefs struct {
		SchemaVersion int             `json:"schema_version"`
		Experimental  map[string]bool `json:"experimental"`
	}
	if err != nil || res.StatusCode != http.StatusOK || len(b) > capBytes || json.Unmarshal(b, &prefs) != nil || prefs.SchemaVersion != 1 || prefs.Experimental == nil {
		return false, errAccountPreferences
	}
	return prefs.Experimental[experiment], nil
}
