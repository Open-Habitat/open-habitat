//go:build linux

package gateway

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base32"
	"encoding/json"
	"errors"
	"io"
	"maps"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/publication"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/udssecure"
)

// View addresses (ADR 0035, extending ADR 0033's shared links) are one
// gateway-private reservation per owner and frozen view or file offer (the
// same frozen-copy promise, public-file-offers): a stable entry
// secret for the app origin and a content secret for the reservation's own
// host in the view namespace. A reservation starts private and stays until
// its owner, an administrator or the person's revocation deletes it;
// publication, expiry and making private change only its public-until state
// and the record of what was published, never a secret, so publishing again
// revives earlier copies of the address with the content as it is then. A
// public read serves only bytes that match that record. A public
// address is the one place where the gateway reads a person's daemon for a
// request with no authenticated person: anyone holding the content URL reads
// that one frozen export through the owner's daemon and its fixed export-read
// route, or that one offer through its fixed offer routes, while the
// publication is valid. No cookie is set or read on the
// content host. Only the person's app session reserves, publishes, changes,
// deletes and moves a publication to another version of the same output
// (moveViewAddress); the agent listener has no route here and never learns
// an address.

const (
	viewAddressesPath       = "/api/v1/view-addresses"
	viewAddressPublishPath  = "/api/v1/view-addresses/publish"
	viewAddressDurationPath = "/api/v1/view-addresses/duration"
	viewAddressPrivatePath  = "/api/v1/view-addresses/private"
	viewAddressDeletePath   = "/api/v1/view-addresses/delete"
	viewAddressOpenPath     = "/api/v1/view-addresses/open"
	viewAddressMovePath     = "/api/v1/view-addresses/move"
	adminPublicationsPath   = "/api/v1/server/view-publications"
	adminPublicationsDelete = "/api/v1/server/view-publications/delete"
	viewEntryPrefix         = "/n/"
	viewLinkStoreName       = "view-links.json"
	// Version 1 held ADR 0033's movable links. It is never read as
	// addresses: only the upgrade resets it (ResetLegacyViewLinks).
	viewLinkStoreVersion = 2
	// Keep capacity for addresses independently of internal recipient rows.
	// The writer also refuses any representation the reader cannot hold.
	viewLinkStoreBytes = 32 << 20
	viewLinkMaxDays    = 365
	// Reservations and active publications are bounded separately: a
	// private address is a promise too, so the cap refuses a new
	// reservation and never evicts an old one.
	viewAddressesPerPerson    = 1000
	viewAddressesMax          = 8192
	viewPublicationsPerPerson = 50
	viewPublicationsMax       = 4096
	// Public reads cannot starve the owners' own traffic or exhaust a daemon:
	// concurrent relays and a day's bytes are bounded per address and per
	// site. The counters live in memory; a restart resets them.
	viewLinkRelaysPerLink = 8
	viewLinkRelaysSite    = 48
	viewLinkDailyPerLink  = int64(2) << 30
	viewLinkDailySite     = int64(20) << 30
)

var viewAddressIDPattern = regexp.MustCompile(`^a[a-z2-7]{26}$`)

// errViewAddressStore is a store that cannot be used: an unconverted legacy
// format, an unreadable file, or one an operator removed or loosened.
var errViewAddressStore = errors.New("view address store unavailable")

type viewAddress struct {
	ID    string   `json:"id"`
	Entry string   `json:"entry"`
	Token string   `json:"token"`
	Owner Identity `json:"owner"`
	// Exactly one of ViewID and OfferID names the frozen copy the address
	// reads, for good.
	ViewID  string    `json:"view_id,omitempty"`
	OfferID string    `json:"offer_id,omitempty"`
	Title   string    `json:"title"`
	Created time.Time `json:"created"`
	// PublicUntil is zero while private. Past, the publication has expired:
	// the address stays and anonymous reads end.
	PublicUntil time.Time `json:"public_until,omitzero"`
	PublishedAt time.Time `json:"published_at,omitzero"`
	// Frozen is the digest of the record of what was published
	// (view_frozen_linux.go), taken anew by every publication. An address
	// without one is never public.
	Frozen            string          `json:"frozen,omitempty"`
	InternalFrozen    string          `json:"internal_frozen,omitempty"`
	InternalOwnerName string          `json:"internal_owner_name,omitempty"`
	Recipients        []viewRecipient `json:"recipients,omitempty"`
	// Follow is set while the named share follows its output
	// (view_follow_linux.go). EndedItem and EndedAt remember, for the owner's
	// card only, that such a share was ended and where.
	Follow    *viewFollow `json:"follow,omitempty"`
	EndedItem string      `json:"ended_item,omitempty"`
	EndedAt   time.Time   `json:"ended_at,omitzero"`
}

// item is the frozen view or offer the address reads.
func (v viewAddress) item() string {
	return v.ViewID + v.OfferID
}

// public reports the stored publication's own term. Keep it for quotas and
// moderation even when the site rule keeps it closed; reads need withinLinkRule.
func (v viewAddress) public(now time.Time) bool {
	return !v.PublicUntil.IsZero() && now.Before(v.PublicUntil) && v.Frozen != ""
}

func (v *viewAddress) unpublish() {
	v.PublicUntil, v.PublishedAt, v.Frozen = time.Time{}, time.Time{}, ""
}

// A fresh term starts both when publishing and when the owner changes the
// duration; choosing days has always meant days from now. Keep the term
// after reservation even if the wall clock moved backwards meanwhile.
func (v *viewAddress) renewPublicFor(now time.Time, days int) {
	if now.Before(v.Created) {
		now = v.Created
	}
	v.PublishedAt = now
	v.PublicUntil = now.Add(time.Duration(days) * 24 * time.Hour)
}

// viewLinkTraffic is the in-memory relay accounting of public reads.
type viewLinkTraffic struct {
	day      string
	bytes    map[string]int64
	site     int64
	relays   map[string]int
	relaying int
}

func validViewLinkToken(token string) bool {
	return len(token) == 43 && !strings.ContainsAny(token, "=+/") && strings.Trim(token, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_") == ""
}

func validViewAddress(v viewAddress) bool {
	if !validViewRecipients(v) || (v.EndedItem == "") != v.EndedAt.IsZero() || v.EndedItem != "" && !sameItemKind(v, v.EndedItem) || !viewAddressIDPattern.MatchString(v.ID) || !validViewLinkToken(v.Entry) || !validViewLinkToken(v.Token) || v.Entry == v.Token || !validAddressItem(v.ViewID, v.OfferID) || !publication.ValidTitle(v.Title) || v.Created.IsZero() || !v.PublicUntil.IsZero() && !v.PublicUntil.After(v.Created) || v.Frozen != "" && !publication.ValidDigest(v.Frozen) {
		return false
	}
	// A link moved to a newer version keeps its start, which can be before that
	// version's own address was made.
	if !v.PublishedAt.IsZero() && (!v.PublishedAt.Before(v.PublicUntil) || v.Frozen == "") {
		return false
	}
	route, ok := brokerIdentity(v.Owner.Subject, BrokerReply{Route: &BrokerRoute{UID: uint32(v.Owner.UID), Username: v.Owner.Username, Socket: v.Owner.Socket}, Epoch: 1, Generation: 1})
	return ok && v.Owner.UID > 0 && route == v.Owner
}

// validAddressItem: an address reads exactly one view or one file offer.
func validAddressItem(viewID, offerID string) bool {
	return viewIDPattern.MatchString(viewID) && offerID == "" || viewID == "" && fileOfferIDPattern.MatchString(offerID)
}

// viewAddressesEnabled: reservations need the view namespace for their
// content host; private opens work whether or not the site shares.
func (a *Auth) viewAddressesEnabled() bool {
	return a.cfg.ViewOrigin != ""
}

// viewSharingEnabled is the operator's switch for public access. Off, it
// pauses every publication without changing it.
func (a *Auth) viewSharingEnabled() bool { return a.viewMaxDays() > 0 }

func (a *Auth) viewMaxDays() int {
	if !a.viewAddressesEnabled() {
		return 0
	}
	p, ok := a.broker.(siteRuleSnapshots)
	if !ok {
		return a.cfg.ViewLinkMaxDays
	}
	facts, err := p.ReadSiteRulesSnapshot()
	if err != nil {
		return 0
	}
	if facts.Revision == 0 {
		return a.cfg.ViewLinkMaxDays
	}
	days, _, err := siterules.Value[int](facts, siterules.PublicLinks)
	if err != nil {
		return 0
	}
	return days
}

func (v viewAddress) withinLinkRule(now time.Time, days int) bool {
	return days > 0 && v.Frozen != "" && now.Before(v.linkDeadline(days))
}

// termStart is when the current publication began; an old record does not say,
// and its address's creation is the conservative bound.
func (v viewAddress) termStart() time.Time {
	if v.PublishedAt.IsZero() {
		return v.Created
	}
	return v.PublishedAt
}

func (v viewAddress) linkDeadline(days int) time.Time {
	if days <= 0 || v.PublicUntil.IsZero() {
		return v.PublicUntil
	}
	if bound := v.termStart().Add(time.Duration(days) * 24 * time.Hour); bound.Before(v.PublicUntil) {
		return bound
	}
	return v.PublicUntil
}

func (a *Auth) viewLinkFile() string {
	if a.sessionFile == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(a.sessionFile), viewLinkStoreName)
}

// viewLinkHost is the address's own content host in the view namespace. The
// label is a hash of the reservation ID, never of a secret: hostnames leak
// through DNS and SNI.
func (a *Auth) viewLinkHost(id string) string {
	h := sha256.Sum256([]byte("view-link\x00" + id))
	label := strings.ToLower(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(h[:]))
	return strings.Replace(a.viewTemplate(), "*", label, 1)
}

// viewContentURL is where the address's content is read: below its token on
// the fixed public link host when the operator configured one, otherwise on
// the address's own host.
func (a *Auth) viewContentURL(v viewAddress) string {
	if a.cfg.ViewLinkOrigin != "" {
		return a.cfg.ViewLinkOrigin + "/" + v.Token + "/"
	}
	return "https://" + a.viewLinkHost(v.ID) + "/" + v.Token + "/"
}

// viewShareURL is the address shown and copied: the content's own address
// on the public link host, or the app origin's entry where there is none.
func (a *Auth) viewShareURL(v viewAddress) string {
	if a.cfg.ViewLinkOrigin != "" {
		return a.viewContentURL(v)
	}
	return a.viewEntryURL(v)
}

// viewEntryURL is the stable address opened and copied for the view.
func (a *Auth) viewEntryURL(v viewAddress) string {
	return a.cfg.Origin + viewEntryPrefix + v.Entry
}

// viewEntryKey indexes an entry secret by its hash, so no lookup compares
// the secret itself byte by byte.
func viewEntryKey(entry string) string {
	h := sha256.Sum256([]byte("view-entry\x00" + entry))
	return string(h[:])
}

// viewTokenKey indexes a content secret by its hash, for the same reason.
func viewTokenKey(token string) string {
	h := sha256.Sum256([]byte("view-token\x00" + token))
	return string(h[:])
}

// publishViewAddresses replaces the in-memory store and its host and entry
// indexes. Call under mu.
func (a *Auth) publishViewAddresses(next map[string]viewAddress) {
	a.viewAddresses = next
	a.viewLinkHosts = make(map[string]string, len(next))
	a.viewEntries = make(map[string]string, len(next))
	a.viewTokens = make(map[string]string, len(next))
	for id, v := range next {
		a.viewEntries[viewEntryKey(v.Entry)] = id
		a.viewTokens[viewTokenKey(v.Token)] = id
	}
	if a.cfg.ViewOrigin == "" {
		return
	}
	for id := range next {
		a.viewLinkHosts[a.viewLinkHost(id)] = id
	}
}

// viewEntryLocked finds the reservation an entry secret names. Call under mu.
func (a *Auth) viewEntryLocked(entry string) (viewAddress, bool) {
	v, ok := a.viewAddresses[a.viewEntries[viewEntryKey(entry)]]
	if !ok || subtle.ConstantTimeCompare([]byte(entry), []byte(v.Entry)) != 1 {
		return viewAddress{}, false
	}
	return v, true
}

// publicLinkStatusLocked reads the current rule once per check. A zero limit
// pauses a still-current publication; an elapsed positive limit is expiry.
func (a *Auth) publicLinkStatusLocked(v viewAddress) (public, paused, expired bool) {
	if v.PublicUntil.IsZero() || v.Frozen == "" || !a.viewAddressStoreUsable() || a.deniedLocked(v.Owner.Subject) {
		return false, false, false
	}
	now := a.now()
	if !v.public(now) {
		return false, false, true
	}
	days := a.viewMaxDays()
	if days == 0 {
		return false, true, false
	}
	public = v.withinLinkRule(now, days)
	return public, false, !public
}

// publicViewAccess serves only the anonymous reads exempt from oauth.access.
// Dispatch directly, never to the app mux or owner view handler: publication
// can end between checks, and that must not become private-session access.
func (a *Auth) publicViewAccess(w http.ResponseWriter, r *http.Request) bool {
	if r.TLS == nil || (r.Method != http.MethodGet && r.Method != http.MethodHead) || r.Header.Get("Upgrade") != "" || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
		return false
	}
	if r.Host == strings.TrimPrefix(a.cfg.Origin, "https://") {
		// An expired entry's notice must not extend the access exemption.
		return strings.HasPrefix(r.URL.Path, viewEntryPrefix) && a.viewEntry(w, r, false)
	}
	linkHost := a.isViewLinkHost(r.Host)
	if !linkHost && !a.isViewHost(r.Host) {
		return false
	}
	token, _, _ := strings.Cut(strings.TrimPrefix(r.URL.Path, "/"), "/")
	if !validViewLinkToken(token) {
		return false
	}
	a.mu.Lock()
	id, linked := a.viewLinkHosts[r.Host]
	if linkHost {
		id, linked = a.viewTokens[viewTokenKey(token)]
	}
	v, ok := a.viewAddresses[id]
	known := false
	if linked && ok && subtle.ConstantTimeCompare([]byte(token), []byte(v.Token)) == 1 {
		public, paused, _ := a.publicLinkStatusLocked(v)
		known = public || paused
	}
	a.mu.Unlock()
	if !known {
		return false
	}
	a.viewLinkServe(w, r, id)
	return true
}

// viewEntry is the app origin's stable address of a view, /n/<entry>. A
// public one redirects to its content address (the public link host's when
// configured, so links copied before it keep working), the owner's own open included,
// so every public read goes through the content host's checks and budgets.
// One that the site's rule pauses says so to everyone but its owner.
// A past publication shows a neutral notice except to its signed-in owner.
// Anything else (private, deleted, unknown or malformed)
// reports false and the caller serves the app's own page, the same bytes
// for everyone: that page asks the gateway, as the signed-in person, whether
// the address is theirs, and frames the view only for its owner. Never
// export HTML on the app origin, and never a title or owner before sign-in.
// The secret is in the path, which request diagnostics record only as
// "ui"; these responses are neither cached nor indexed and send no referrer
// onward, so the address does not leak to the assets, the API calls, the
// view frame or a sign-in provider.
func (a *Auth) viewEntry(w http.ResponseWriter, r *http.Request, showExpired bool) bool {
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("X-Robots-Tag", "noindex, nofollow, noarchive")
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		safe(w, 405, "method_not_allowed")
		return true
	}
	// A query is ignored, never forwarded: messaging apps decorate shared
	// links with tracking parameters, and the address is the path alone.
	entry := strings.TrimPrefix(r.URL.Path, viewEntryPrefix)
	if r.TLS == nil || r.Host != strings.TrimPrefix(a.cfg.Origin, "https://") || !validViewLinkToken(entry) {
		return false
	}
	a.mu.Lock()
	v, _ := a.viewEntryLocked(entry)
	public, paused, expired := a.publicLinkStatusLocked(v)
	a.mu.Unlock()
	if paused || (showExpired && expired) {
		if s, in := a.authenticated(r); in && sameOwner(v, s.identity) {
			return false
		}
		if expired {
			closedPublicLink(w, r)
		} else {
			viewFailure(w, r, http.StatusForbidden, viewLinkPaused)
		}
		return true
	}
	if !public {
		return false
	}
	h.Set("Location", a.viewContentURL(v))
	w.WriteHeader(http.StatusFound)
	return true
}

// viewAddressStoreFailed disables every address read and write until a
// restart finds a usable store. The file is never replaced, so nothing an
// operator could still repair is lost. Call under mu.
func (a *Auth) viewAddressStoreFailed(reason string) {
	if a.viewAddressFault == "" {
		a.log.Warn("view_address_store_unavailable", "outcome", "rejected", "reason", reason)
	}
	a.viewAddressFault = reason
	a.publishViewAddresses(map[string]viewAddress{})
	a.viewEnded = nil
}

type viewAddressState struct {
	Version   int              `json:"version"`
	Addresses []viewAddress    `json:"addresses"`
	Ended     []endedViewShare `json:"ended,omitempty"`
}

// decodeViewAddressStore reads the store's bytes, or names why it is not one.
func decodeViewAddressStore(data []byte) (viewAddressState, string) {
	var head struct {
		Version int `json:"version"`
	}
	if json.Unmarshal(data, &head) == nil && head.Version == 1 {
		return viewAddressState{}, "legacy_view_link_store"
	}
	d := json.NewDecoder(bytes.NewReader(data))
	d.DisallowUnknownFields()
	var state viewAddressState
	if d.Decode(&state) != nil || state.Version != viewLinkStoreVersion || state.Addresses == nil || d.Decode(new(any)) != io.EOF || len(state.Addresses) > viewAddressesMax || !validEndedShares(state.Ended) {
		return viewAddressState{}, "invalid_view_address_store"
	}
	ids, entries, tokens, views := map[string]bool{}, map[string]bool{}, map[string]bool{}, map[string]bool{}
	rows := 0
	for i := range state.Addresses {
		// Moving a link once left its former address with a start and no
		// publication. It means private.
		if state.Addresses[i].PublicUntil.IsZero() && state.Addresses[i].Frozen == "" {
			state.Addresses[i].PublishedAt = time.Time{}
		}
		v := state.Addresses[i]
		rows += len(v.Recipients)
		if rows > viewShareRowsMax {
			return viewAddressState{}, "invalid_view_address_store"
		}
		key := v.Owner.Provider + "\x00" + v.Owner.Subject + "\x00" + v.item()
		if !validViewAddress(v) || ids[v.ID] || entries[v.Entry] || tokens[v.Token] || views[key] {
			return viewAddressState{}, "invalid_view_address_store"
		}
		ids[v.ID], entries[v.Entry], tokens[v.Token], views[key] = true, true, true, true
	}
	return state, ""
}

// CountPublicLinksPastSiteLimit returns only the number of recorded
// publications still within their owner's term but past the given site cap.
// This is an operator forecast from the address store, not a content probe.
func CountPublicLinksPastSiteLimit(data []byte, now time.Time, days int) (count int, known bool) {
	if days < 1 || days > viewLinkMaxDays || len(data) > viewLinkStoreBytes {
		return 0, false
	}
	state, reason := decodeViewAddressStore(data)
	if reason != "" {
		return 0, false
	}
	for _, v := range state.Addresses {
		if v.public(now) && !v.withinLinkRule(now, days) {
			count++
		}
	}
	return count, true
}

func readViewAddressFile(path string) ([]byte, error) {
	info, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !privateSessionFile(info) {
		return nil, errViewAddressStore
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, viewLinkStoreBytes+1))
	if err == nil && len(data) > viewLinkStoreBytes {
		err = errViewAddressStore
	}
	return data, err
}

// loadViewLinks reads the store once at startup. An absent store is empty;
// an unusable or unconverted one disables addresses, never the rest of the
// app, and is never silently reset.
func (a *Auth) loadViewLinks() {
	a.viewAddressFault = ""
	a.publishViewAddresses(map[string]viewAddress{})
	a.viewEnded = nil
	path := a.viewLinkFile()
	if path == "" {
		return
	}
	data, err := readViewAddressFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return
	}
	if err != nil {
		a.viewAddressStoreFailed("invalid_view_address_store")
		return
	}
	state, reason := decodeViewAddressStore(data)
	if reason != "" {
		a.viewAddressStoreFailed(reason)
		return
	}
	next := make(map[string]viewAddress, len(state.Addresses))
	unrecorded := 0
	for _, v := range state.Addresses {
		// A publication from before publications were recorded has no
		// record of what was published, and its export may have changed
		// since: it is private until its owner publishes it again, which
		// records the content then and revives the same address.
		if !v.PublicUntil.IsZero() && v.Frozen == "" {
			v.unpublish()
			unrecorded++
		}
		next[v.ID] = v
	}
	a.publishViewAddresses(next)
	a.viewEnded = state.Ended
	if unrecorded > 0 && a.log != nil {
		a.log.Warn("view_address", "outcome", "rejected", "reason", "republish_required", "count", unrecorded)
	}
	a.pruneFrozenLocked()
}

// viewAddressStoreUsable is false once the store failed, or an operator
// removed or loosened it while it held reservations. Call under mu.
func (a *Auth) viewAddressStoreUsable() bool {
	if a.viewAddressFault != "" {
		return false
	}
	path := a.viewLinkFile()
	if path == "" || len(a.viewAddresses) == 0 {
		return true
	}
	info, err := os.Lstat(path)
	if err != nil || !privateSessionFile(info) {
		a.viewAddressStoreFailed("invalid_view_address_store")
		return false
	}
	return true
}

func writeViewAddressFile(path string, list []viewAddress, ended []endedViewShare) error {
	// An empty store is an empty list: the reader refuses a null one.
	if list == nil {
		list = []viewAddress{}
	}
	sort.Slice(list, func(i, j int) bool { return list[i].ID < list[j].ID })
	data, err := json.Marshal(viewAddressState{viewLinkStoreVersion, list, ended})
	if err != nil {
		return err
	}
	if len(data) > viewLinkStoreBytes {
		return errors.New("view address store capacity exceeded")
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".view-links-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if err = f.Chmod(0600); err == nil {
		_, err = f.Write(data)
	}
	if err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}

// changeViewAddresses applies change to a copy, writes the store durably
// and publishes it. change returns false to leave the store as it is. Call
// under mu.
func (a *Auth) changeViewAddresses(change func(map[string]viewAddress) bool) error {
	return a.changeViewShares(func(next map[string]viewAddress, _ *[]endedViewShare) bool { return change(next) })
}

// changeViewShares is changeViewAddresses with the recipients' ended rows,
// written together so that a share never ends without them.
func (a *Auth) changeViewShares(change func(map[string]viewAddress, *[]endedViewShare) bool) error {
	if !a.viewAddressStoreUsable() {
		return errViewAddressStore
	}
	next, ended := maps.Clone(a.viewAddresses), slices.Clone(a.viewEnded)
	if next == nil {
		next = map[string]viewAddress{}
	}
	if !change(next, &ended) {
		return nil
	}
	if path := a.viewLinkFile(); path != "" {
		if err := writeViewAddressFile(path, slices.Collect(maps.Values(next)), ended); err != nil {
			return err
		}
		a.publishViewAddresses(next)
		a.viewEnded = ended
		err := syncDir(filepath.Dir(path))
		a.pruneFrozenLocked()
		return err
	}
	a.publishViewAddresses(next)
	a.viewEnded = ended
	a.pruneFrozenLocked()
	return nil
}

// StateDir is the installed gateway's private state directory.
const StateDir = "/var/lib/open-habitat-gateway"

// ResetLegacyViewLinks is the upgrade's one-time transition from ADR 0033's
// movable links, run as the gateway's account while the gateway is stopped:
// a version-1 store becomes the new empty format, so every old shared link
// stops working. A current store and an absent one stay as they are; an
// unusable one is left for the operator, since recovering it as empty would
// silently delete addresses. Ordinary startup never resets anything.
func ResetLegacyViewLinks(dir string) (string, error) {
	path := filepath.Join(dir, viewLinkStoreName)
	data, err := readViewAddressFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return "absent", nil
	}
	if err != nil {
		return "unusable_left_unchanged", nil
	}
	switch _, reason := decodeViewAddressStore(data); reason {
	case "":
		return "current", nil
	case "legacy_view_link_store":
	default:
		return "unusable_left_unchanged", nil
	}
	if err := writeViewAddressFile(path, []viewAddress{}, nil); err != nil {
		return "", err
	}
	if err := syncDir(dir); err != nil {
		return "", err
	}
	return "reset", nil
}

// removeViewLinksLocked permanently deletes every address of subject: a
// revoked or withdrawn person's old recipients stay locked out even if the
// person is admitted again. An unusable store cannot be changed, so the
// deletion fails rather than leave addresses an operator's repair would
// revive. Call under mu.
func (a *Auth) removeViewLinksLocked(subject string) (int, error) {
	removed := 0
	err := a.changeViewShares(func(next map[string]viewAddress, ended *[]endedViewShare) bool {
		rows := len(*ended)
		*ended = slices.DeleteFunc(*ended, func(e endedViewShare) bool {
			return e.Owner == subject || e.Recipient == qualifiedSubject(subject)
		})
		for id, v := range next {
			if v.Owner.Subject == subject {
				delete(next, id)
				removed++
				continue
			}
			for i, p := range v.Recipients {
				if p.Subject == qualifiedSubject(subject) && p.Grant != "" {
					v.Recipients = slices.Clone(v.Recipients)
					v.Recipients[i].Grant = ""
					if !hasViewGrants(v.Recipients) {
						v.InternalFrozen, v.Follow = "", nil
					}
					next[id] = v
					removed++
					break
				}
			}
		}
		return removed > 0 || len(*ended) != rows
	})
	return removed, err
}

func (a *Auth) newViewAddressID() (string, error) {
	b := make([]byte, 17)
	if _, err := io.ReadFull(a.random, b); err != nil {
		return "", err
	}
	return "a" + strings.ToLower(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(b))[:26], nil
}

// readViewSummary asks the owner's daemon for one export's or offer's
// summary. It answers the title, or 404 when the item is gone and 503
// otherwise.
func (a *Auth) readViewSummary(ctx context.Context, target Identity, item string) (string, int) {
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		return "", 503
	}
	transport := &http.Transport{
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 16 << 10,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, target)
		},
	}
	defer transport.CloseIdleConnections()
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	out := &url.URL{Scheme: "http", Host: "unix", Path: "/view-export/" + item + "/"}
	if fileOfferIDPattern.MatchString(item) {
		out.Path = fileOffersPath + "/" + item
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, out.String(), http.NoBody)
	if err != nil {
		return "", 503
	}
	res, err := transport.RoundTrip(req)
	if err != nil {
		return "", 503
	}
	defer res.Body.Close()
	if res.StatusCode == 404 {
		return "", 404
	}
	var body struct {
		View struct {
			Title string `json:"title"`
		} `json:"view"`
		Offer struct {
			Title string `json:"title"`
		} `json:"offer"`
	}
	// An offer's facts carry its file list, up to the manifest's bound.
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, publication.ManifestBytes)).Decode(&body) != nil {
		return "", 503
	}
	title := body.View.Title
	if fileOfferIDPattern.MatchString(item) {
		title = body.Offer.Title
	}
	if !publication.ValidTitle(title) {
		return "", 503
	}
	return title, 200
}

type viewAddressReply struct {
	AddressID   string `json:"address_id"`
	ViewID      string `json:"view_id,omitempty"`
	OfferID     string `json:"offer_id,omitempty"`
	Title       string `json:"title"`
	URL         string `json:"url"`
	ContentURL  string `json:"content_url"`
	ShareURL    string `json:"share_url"`
	State       string `json:"state"`
	CreatedAt   string `json:"created_at"`
	PublicUntil string `json:"public_until,omitempty"`
}

func (a *Auth) viewAddressReply(v viewAddress) viewAddressReply {
	return a.viewAddressReplyUnder(v, a.viewMaxDays())
}

func (a *Auth) viewAddressReplyUnder(v viewAddress, days int) viewAddressReply {
	reply := viewAddressReply{AddressID: v.ID, ViewID: v.ViewID, OfferID: v.OfferID, Title: v.Title, URL: a.viewEntryURL(v), ContentURL: a.viewContentURL(v), ShareURL: a.viewShareURL(v), State: "private", CreatedAt: v.Created.UTC().Format(time.RFC3339)}
	if !v.PublicUntil.IsZero() {
		now := a.now()
		until := v.linkDeadline(days)
		switch {
		case v.Frozen != "" && until.Before(v.PublicUntil) && !now.Before(until):
			reply.State = "expired_by_rule"
		case !v.public(now):
			reply.State = "expired"
		case days == 0:
			reply.State = "paused"
		default:
			reply.State = "public"
		}
		reply.PublicUntil = until.UTC().Format(time.RFC3339)
	}
	return reply
}

func sameOwner(v viewAddress, id Identity) bool {
	return v.Owner.Provider == id.Provider && v.Owner.Subject == id.Subject
}

// viewLinksHTTP is the person's own addresses and their writes on the app
// origin. Without the view namespace the list is an empty 204 and writes are
// 404; with sharing off, reserving, making private and deleting still work.
func (a *Auth) viewLinksHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	path := r.URL.Path
	if !a.exact(r, path) || path != viewAddressesPath && path != viewAddressPublishPath && path != viewAddressDurationPath && path != viewAddressPrivatePath && path != viewAddressDeletePath && path != viewAddressOpenPath && path != viewAddressMovePath {
		safe(w, 400, "invalid_request")
		return
	}
	if path == viewAddressesPath && r.Method == http.MethodGet {
		if r.ContentLength > 0 {
			safe(w, 400, "invalid_request")
			return
		}
		s, ok := a.authenticated(r)
		if !ok {
			safe(w, 401, "authentication_required")
			return
		}
		if !a.viewAddressesEnabled() {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		a.mu.Lock()
		usable := a.viewAddressStoreUsable()
		var mine []viewAddress
		for _, v := range a.viewAddresses {
			// A private reservation that only carries a share now showing
			// another version is that version's to show, not a row here.
			if sameOwner(v, s.identity) && !(v.showsItem() != v.item() && v.PublicUntil.IsZero()) {
				mine = append(mine, v)
			}
		}
		a.mu.Unlock()
		if !usable {
			safe(w, 503, "view_addresses_unavailable")
			return
		}
		sort.Slice(mine, func(i, j int) bool {
			if !mine[i].Created.Equal(mine[j].Created) {
				return mine[i].Created.After(mine[j].Created)
			}
			return mine[i].ID < mine[j].ID
		})
		days := a.viewMaxDays()
		list := []viewAddressReply{}
		for _, v := range mine {
			list = append(list, a.viewAddressReplyUnder(v, days))
		}
		writeJSON(w, map[string]any{"schema_version": 1, "max_days": days, "addresses": list})
		return
	}
	if r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	s, _, ok := a.currentSession(w, r, true)
	if !ok {
		return
	}
	if !a.viewAddressesEnabled() {
		safe(w, 404, "view_addresses_unavailable")
		return
	}
	if path == viewAddressesPath {
		var body struct {
			ViewID  string `json:"view_id"`
			OfferID string `json:"offer_id"`
		}
		if !jsonBody(w, r, &body) || !validAddressItem(body.ViewID, body.OfferID) {
			safe(w, 400, "invalid_request")
			return
		}
		a.ensureViewAddress(w, r, s, body.ViewID, body.OfferID)
		return
	}
	if path == viewAddressOpenPath {
		var body struct {
			Entry string `json:"entry"`
		}
		if !jsonBody(w, r, &body) || !validViewLinkToken(body.Entry) {
			safe(w, 400, "invalid_request")
			return
		}
		a.openViewEntry(w, s, body.Entry)
		return
	}
	if path == viewAddressMovePath {
		var body struct {
			AddressID string `json:"address_id"`
			ItemID    string `json:"item_id"`
		}
		if !jsonBody(w, r, &body) || !viewAddressIDPattern.MatchString(body.AddressID) || !validAddressItem(body.ItemID, "") && !validAddressItem("", body.ItemID) {
			safe(w, 400, "invalid_request")
			return
		}
		if !a.viewSharingEnabled() {
			safe(w, 409, "view_sharing_off")
			return
		}
		a.moveViewAddress(w, r, s, body.AddressID, body.ItemID)
		return
	}
	var body struct {
		AddressID string `json:"address_id"`
		Days      *int   `json:"days"`
	}
	withDays := path == viewAddressPublishPath || path == viewAddressDurationPath
	if !jsonBody(w, r, &body) || !viewAddressIDPattern.MatchString(body.AddressID) || withDays != (body.Days != nil) || withDays && (*body.Days < 1 || *body.Days > viewLinkMaxDays) {
		safe(w, 400, "invalid_request")
		return
	}
	if withDays {
		maxDays := a.viewMaxDays()
		if maxDays == 0 {
			safe(w, 409, "view_sharing_off")
			return
		}
		if *body.Days > maxDays {
			safe(w, 400, "invalid_request")
			return
		}
	}
	switch path {
	case viewAddressPublishPath:
		a.publishViewAddress(w, r, s, body.AddressID, *body.Days)
	case viewAddressDurationPath:
		a.changeViewAddress(w, s, body.AddressID, "duration", func(v *viewAddress, now time.Time) string {
			maxDays := a.viewMaxDays()
			if maxDays == 0 {
				return "view_sharing_off"
			}
			if *body.Days > maxDays || !v.withinLinkRule(now, maxDays) {
				return "view_address_not_public"
			}
			v.renewPublicFor(now, *body.Days)
			return ""
		})
	case viewAddressPrivatePath:
		a.changeViewAddress(w, s, body.AddressID, "private", func(v *viewAddress, _ time.Time) string {
			v.unpublish()
			return ""
		})
	case viewAddressDeletePath:
		a.deleteViewAddress(w, &s, body.AddressID, func(v viewAddress) bool { return sameOwner(v, s.identity) }, "owner")
	}
}

// openViewEntry answers the signed-in owner which of their addresses an
// entry secret names, so their page can frame the view privately. The
// secret travels in the body, never a URL. Another person's address and one
// that does not exist answer alike: a wrong owner learns no title, owner or
// state. The answer opens nothing by itself; the frame still needs the
// session's own view hand-off.
func (a *Auth) openViewEntry(w http.ResponseWriter, s session, entry string) {
	a.mu.Lock()
	usable := a.viewAddressStoreUsable()
	v, ok := a.viewEntryLocked(entry)
	a.mu.Unlock()
	if !usable {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if !ok || !sameOwner(v, s.identity) {
		safe(w, 404, "view_address_not_found")
		return
	}
	writeJSON(w, map[string]any{"schema_version": 1, "address": a.viewAddressReply(v)})
}

func (a *Auth) ownedAddressLocked(s session, item string) (viewAddress, bool) {
	for _, v := range a.viewAddresses {
		if sameOwner(v, s.identity) && v.item() == item {
			return v, true
		}
	}
	return viewAddress{}, false
}

// ensureViewAddress answers the view's or offer's one reservation, creating
// it private on first need. Concurrent first needs agree on one address.
func (a *Auth) ensureViewAddress(w http.ResponseWriter, r *http.Request, s session, viewID, offerID string) {
	item := viewID + offerID
	a.mu.Lock()
	usable := a.viewAddressStoreUsable()
	existing, found := a.ownedAddressLocked(s, item)
	a.mu.Unlock()
	if !usable {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if found {
		writeJSON(w, map[string]any{"schema_version": 1, "address": a.viewAddressReply(existing)})
		return
	}
	title, status := a.readViewSummary(r.Context(), s.identity, item)
	if status == 404 {
		safe(w, 404, "view_not_found")
		return
	}
	if status != 200 {
		safe(w, 503, "view_unavailable")
		return
	}
	id, err := a.newViewAddressID()
	entry, entryErr := a.secret()
	token, tokenErr := a.secret()
	if err != nil || entryErr != nil || tokenErr != nil {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	v := viewAddress{ID: id, Entry: entry, Token: token, Owner: s.identity, ViewID: viewID, OfferID: offerID, Title: title, Created: a.now()}
	a.mu.Lock()
	// The person may have been revoked while the daemon answered.
	if _, ok := a.authenticatedLocked(s); !ok {
		a.mu.Unlock()
		safe(w, 401, "authentication_required")
		return
	}
	limited := false
	err = a.changeViewAddresses(func(next map[string]viewAddress) bool {
		mine := 0
		for _, o := range next {
			if sameOwner(o, s.identity) {
				if o.item() == item {
					v = o
					return false
				}
				mine++
			}
		}
		if mine >= viewAddressesPerPerson || len(next) >= viewAddressesMax {
			limited = true
			return false
		}
		next[id] = v
		return true
	})
	a.mu.Unlock()
	if errors.Is(err, errViewAddressStore) {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if err != nil {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if limited {
		safe(w, 429, "view_addresses_limited")
		return
	}
	if v.ID == id {
		a.log.Info("view_address", "outcome", "accepted", "reason", "reserved", "address", id, "user", s.identity.Username)
	}
	writeJSON(w, map[string]any{"schema_version": 1, "address": a.viewAddressReply(v)})
}

// authenticatedLocked reports whether s is still a live, unexpired session
// of its subject after a daemon call: revocation removes every session under
// mu, and an operator's removed store ends them all. Call under mu.
func (a *Auth) authenticatedLocked(s session) (session, bool) {
	if a.deniedLocked(s.identity.Subject) || a.sessionFile != "" && !a.sessionStoreHealthy() {
		return session{}, false
	}
	now := a.now()
	for _, o := range a.sessions {
		if o.id == s.id && o.identity == s.identity && now.Before(o.idle) && now.Before(o.absolute) {
			return o, true
		}
	}
	return session{}, false
}

// publishViewAddress makes the address public for days from now, whether it
// was private, expired or public. Its secrets stay: earlier copies revive.
func (a *Auth) publishViewAddress(w http.ResponseWriter, r *http.Request, s session, id string, days int) {
	a.mu.Lock()
	usable := a.viewAddressStoreUsable()
	v, ok := a.viewAddresses[id]
	a.mu.Unlock()
	if !usable {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if !ok || !sameOwner(v, s.identity) {
		safe(w, 404, "view_address_not_found")
		return
	}
	// A missing export is never published, nor replaced by another. What
	// is published is recorded as it is now: anonymous reads serve only
	// bytes that still match it.
	rec, status := a.publications().Freeze(r.Context(), a.publicationDaemon(s.identity), v.publicationKey())
	if status == 404 {
		safe(w, 404, "view_not_found")
		return
	} else if status != 200 {
		safe(w, 503, "view_unavailable")
		return
	}
	a.mu.Lock()
	if _, live := a.authenticatedLocked(s); !live {
		a.mu.Unlock()
		safe(w, 401, "authentication_required")
		return
	}
	if !a.viewAddressStoreUsable() {
		a.mu.Unlock()
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	digest, err := a.publications().SaveLocked(rec)
	if err != nil {
		a.mu.Unlock()
		a.log.Warn("view_address", "outcome", "failed", "reason", "publication_record_unwritable", "address", id)
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	var changed viewAddress
	refusal := ""
	err = a.changeViewAddresses(func(next map[string]viewAddress) bool {
		v, ok := next[id]
		if !ok || !sameOwner(v, s.identity) || v.item() != rec.Item {
			refusal = "view_address_not_found"
			return false
		}
		now := a.now()
		mine, total := 0, 0
		for _, o := range next {
			if o.ID != id && o.public(now) {
				total++
				if sameOwner(o, s.identity) {
					mine++
				}
			}
		}
		if mine >= viewPublicationsPerPerson || total >= viewPublicationsMax {
			refusal = "view_publications_limited"
			return false
		}
		if maxDays := a.viewMaxDays(); days > maxDays {
			refusal = "view_sharing_off"
			return false
		}
		v.renewPublicFor(now, days)
		v.Frozen = digest
		next[id], changed = v, v
		return true
	})
	if refusal != "" || err != nil {
		// The record no address names.
		a.pruneFrozenLocked()
	}
	a.mu.Unlock()
	switch {
	case err != nil:
		safe(w, 503, "view_addresses_unavailable")
	case refusal == "view_address_not_found":
		safe(w, 404, refusal)
	case refusal == "view_sharing_off":
		safe(w, 409, refusal)
	case refusal != "":
		safe(w, 429, refusal)
	default:
		a.log.Info("view_address", "outcome", "accepted", "reason", "published", "address", id, "user", s.identity.Username)
		writeJSON(w, map[string]any{"schema_version": 1, "address": a.viewAddressReply(changed)})
	}
}

// changeViewAddress applies one owner change that needs no daemon: a new
// duration for a current publication, or making the address private.
func (a *Auth) changeViewAddress(w http.ResponseWriter, s session, id, reason string, change func(*viewAddress, time.Time) string) {
	var changed viewAddress
	refusal := "view_address_not_found"
	a.mu.Lock()
	// The session may have ended while the body was read.
	if _, live := a.authenticatedLocked(s); !live {
		a.mu.Unlock()
		safe(w, 401, "authentication_required")
		return
	}
	err := a.changeViewAddresses(func(next map[string]viewAddress) bool {
		v, ok := next[id]
		if !ok || !sameOwner(v, s.identity) {
			return false
		}
		if refusal = change(&v, a.now()); refusal != "" {
			return false
		}
		next[id], changed = v, v
		return true
	})
	a.mu.Unlock()
	switch {
	case err != nil:
		safe(w, 503, "view_addresses_unavailable")
	case refusal == "view_address_not_found":
		safe(w, 404, refusal)
	case refusal != "":
		safe(w, 409, refusal)
	default:
		a.log.Info("view_address", "outcome", "accepted", "reason", reason, "address", id, "user", s.identity.Username)
		writeJSON(w, map[string]any{"schema_version": 1, "address": a.viewAddressReply(changed)})
	}
}

// deleteViewAddress ends both the entry and the content address for good.
// A later reservation of the same view gets fresh secrets and starts private.
func (a *Auth) deleteViewAddress(w http.ResponseWriter, owner *session, id string, allowed func(viewAddress) bool, actor string) {
	found := false
	a.mu.Lock()
	if owner != nil {
		if _, live := a.authenticatedLocked(*owner); !live {
			a.mu.Unlock()
			safe(w, 401, "authentication_required")
			return
		}
	}
	entry, entryErr := a.secret()
	token, tokenErr := a.secret()
	err := errors.Join(entryErr, tokenErr)
	if err == nil {
		err = a.changeViewShares(func(next map[string]viewAddress, ended *[]endedViewShare) bool {
			v, ok := next[id]
			if !ok || !allowed(v) {
				return false
			}
			found = true
			if owner != nil && v.Follow != nil && v.Follow.Current != v.item() {
				// The owner deletes this version's address, not the share
				// that began here and shows another version now.
				v.Entry, v.Token = entry, token
				v.unpublish()
				next[id] = v
				return true
			}
			*ended = addEndedShares(*ended, v, v.Recipients, false, a.now())
			delete(next, id)
			return true
		})
	}
	a.mu.Unlock()
	if err != nil {
		safe(w, 503, "view_addresses_unavailable")
		return
	}
	if !found {
		safe(w, 404, "view_address_not_found")
		return
	}
	a.log.Info("view_address", "outcome", "accepted", "reason", "deleted", "address", id, "actor", actor)
	w.WriteHeader(http.StatusNoContent)
}

// adminViewLinksHTTP is the administrator's abuse response: current
// publications' metadata, never an address, secret or private reservation,
// and permanent deletion of any address.
func (a *Auth) adminViewLinksHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !a.exact(r, r.URL.Path) || r.URL.Path != adminPublicationsPath && r.URL.Path != adminPublicationsDelete {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	if r.URL.Path == adminPublicationsPath {
		if r.Method != http.MethodGet || r.ContentLength > 0 {
			safe(w, 405, "method_not_allowed")
			return
		}
		type row struct {
			AddressID   string `json:"address_id"`
			OwnerID     string `json:"owner_id"`
			Username    string `json:"username"`
			Title       string `json:"title"`
			CreatedAt   string `json:"created_at"`
			PublicUntil string `json:"public_until"`
		}
		a.mu.Lock()
		usable := a.viewAddressStoreUsable()
		now := a.now()
		var list []viewAddress
		for _, v := range a.viewAddresses {
			if v.public(now) {
				list = append(list, v)
			}
		}
		a.mu.Unlock()
		if !usable {
			safe(w, 503, "view_addresses_unavailable")
			return
		}
		sort.Slice(list, func(i, j int) bool { return list[i].Created.After(list[j].Created) })
		rows := []row{}
		for _, v := range list {
			rows = append(rows, row{v.ID, v.Owner.Subject, v.Owner.Username, v.Title, v.Created.UTC().Format(time.RFC3339), v.PublicUntil.UTC().Format(time.RFC3339)})
		}
		writeJSON(w, map[string]any{"schema_version": 1, "enabled": a.viewSharingEnabled(), "publications": rows})
		return
	}
	if r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	if reason := a.authorizeWrite(r, s); reason != "" {
		safe(w, 403, reason)
		return
	}
	var body struct {
		AddressID string `json:"address_id"`
	}
	if !jsonBody(w, r, &body) || !viewAddressIDPattern.MatchString(body.AddressID) {
		safe(w, 400, "invalid_request")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	auditTarget(r, body.AddressID)
	a.deleteViewAddress(w, nil, body.AddressID, func(viewAddress) bool { return true }, "administrator")
}

// viewLinkHostServe is the whole of the fixed public link host: every
// published address below its own token, found by the token's hash and
// compared in constant time in viewLinkServe. Unknown, private, expired and
// deleted tokens answer alike, and the host never sets or reads a cookie.
func (a *Auth) viewLinkHostServe(w http.ResponseWriter, r *http.Request) {
	if r.TLS == nil || !a.isViewLinkHost(r.Host) {
		viewFailure(w, r, 400, viewBadRequest)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead || r.Header.Get("Upgrade") != "" || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
		viewFailure(w, r, 405, viewReadOnly)
		return
	}
	token, _, _ := strings.Cut(strings.TrimPrefix(r.URL.Path, "/"), "/")
	id := ""
	if validViewLinkToken(token) {
		a.mu.Lock()
		id = a.viewTokens[viewTokenKey(token)]
		a.mu.Unlock()
	}
	a.viewLinkServe(w, r, id)
}

// viewLinkServe is the whole of a content host: robots.txt, and the
// export's files under the content secret while it is public. Publication,
// expiry, the site's switch and the owner's denial are checked on every
// request, so a cached redirect or a bookmarked content URL bypasses
// nothing. Unknown, private, expired and deleted addresses answer alike; one
// that only the site's rule keeps closed says that it is paused.
func (a *Auth) viewLinkServe(w http.ResponseWriter, r *http.Request, id string) {
	w.Header().Set("X-Robots-Tag", "noindex, nofollow, noarchive")
	if r.URL.Path == "/robots.txt" {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		_, _ = io.WriteString(w, "User-agent: *\nDisallow: /\n")
		return
	}
	token, rel, slash := strings.Cut(strings.TrimPrefix(r.URL.Path, "/"), "/")
	gone := func() { closedPublicLink(w, r) }
	if !validViewLinkToken(token) {
		gone()
		return
	}
	a.mu.Lock()
	l, ok := a.viewAddresses[id]
	var valid, paused bool
	if ok && subtle.ConstantTimeCompare([]byte(token), []byte(l.Token)) == 1 {
		valid, paused, _ = a.publicLinkStatusLocked(l)
	}
	a.mu.Unlock()
	if paused {
		w.Header().Set("Cache-Control", "no-store")
		viewFailure(w, r, http.StatusForbidden, viewLinkPaused)
		return
	}
	if !valid {
		gone()
		return
	}
	// An address's old host keeps answering in place. Views also handle
	// a root without the trailing slash without an HTTP redirect; offer
	// listings still need the slash to resolve their relative links.
	if !slash && l.OfferID != "" {
		w.Header().Set("Location", "/"+token+"/")
		w.WriteHeader(http.StatusFound)
		return
	}
	release, ok := a.acquireViewLinkRelay(id)
	if !ok {
		viewFailure(w, r, 429, viewLinkBusy)
		return
	}
	defer release()
	serve := func(w http.ResponseWriter) {
		rec, ok := a.frozenRecordOf(l)
		if !ok {
			if a.log != nil {
				a.log.Warn("view_relay", "outcome", "failed", "reason", "publication_record_unusable", "link", id)
			}
			viewFailure(w, r, 503, viewUnavailable)
			return
		}
		if l.OfferID != "" {
			a.offerLinkServe(w, r, l, rec, "/"+token)
			return
		}
		a.viewRelay(w, r, l.Owner, l.ViewID, "", "/"+token, rec, func(n int64) bool { return a.chargeViewLink(id, n) }, "link", id)
	}
	if l.ViewID != "" && rel == "" {
		// The landing page only opens the entry. Count the content read,
		// not this intermediate response as well.
		serve(w)
		return
	}
	a.auditPublicRead(r, w, id, serve)
}

func (a *Auth) acquireViewLinkRelay(id string) (func(), bool) {
	return a.acquireViewRelay(&a.viewLinkTraffic, id)
}

func (a *Auth) acquireViewRelay(t *viewLinkTraffic, id string) (func(), bool) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if t.relays == nil {
		t.relays = map[string]int{}
	}
	if t.relaying >= viewLinkRelaysSite || t.relays[id] >= viewLinkRelaysPerLink {
		return nil, false
	}
	t.relaying++
	t.relays[id]++
	return func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		t.relaying--
		if t.relays[id]--; t.relays[id] <= 0 {
			delete(t.relays, id)
		}
	}, true
}

// chargeViewLink takes n bytes from today's budgets, or refuses.
func (a *Auth) chargeViewLink(id string, n int64) bool {
	return a.chargeViewRelay(&a.viewLinkTraffic, id, n)
}

func (a *Auth) chargeViewRelay(t *viewLinkTraffic, id string, n int64) bool {
	if n < 0 {
		return false
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if day := a.now().UTC().Format(time.DateOnly); t.day != day || t.bytes == nil {
		t.day, t.bytes, t.site = day, map[string]int64{}, 0
	}
	if t.site+n > viewLinkDailySite || t.bytes[id]+n > viewLinkDailyPerLink {
		return false
	}
	t.site += n
	t.bytes[id] += n
	return true
}
