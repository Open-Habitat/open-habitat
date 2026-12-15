package secrets

import (
	"cmp"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

// MessagingApp identifies the two separately staged transports. A wire caller
// cannot choose a binary, RPC method, account, or native state path.
type MessagingApp string

const (
	Signal    MessagingApp = "signal"
	WhatsApp  MessagingApp = "whatsapp"
	maxChats               = 128
	maxText                = 4096
	maxRecent              = 16
	recentTTL              = 15 * time.Minute
	linkTTL                = 2 * time.Minute
)

type MessagingState string

const (
	// MessagingDisabled is an app this installation does not offer; Settings
	// hides it. MessagingUnsupported is an offered app whose runtime or
	// native state cannot be used, which needs an operator.
	MessagingDisabled    MessagingState = "disabled"
	MessagingUnsupported MessagingState = "runtime_unavailable"
	MessagingUnlinked    MessagingState = "unlinked"
	MessagingLinking     MessagingState = "linking"
	MessagingEmpty       MessagingState = "linked_no_chats"
	MessagingReady       MessagingState = "available"
	MessagingUnavailable MessagingState = "unavailable"
	MessagingRelink      MessagingState = "relink_required"
	MessagingConflict    MessagingState = "conflicting_session"
)

type MessageOutcome string

const (
	MessageRejected MessageOutcome = "not_sent"
	MessageAccepted MessageOutcome = "accepted"
	MessageUnknown  MessageOutcome = "delivery_unknown"
)

// MessagingDevice is the private, trusted adapter interface. Close must stop
// and reap the child before returning. Send must honor the deadline and must
// not queue or retry; after dispatch an ambiguous outcome is MessageUnknown.
// Send and Close must not call into Messaging or wait for an event
// consumer that can be inside Messaging. The companion may close a device
// while processing an event from it.
type MessagingDevice interface {
	Send(context.Context, string, string, string) MessageOutcome // verified account, canonical peer, text
	Close()
}

// MessagingStage holds a session-scoped link attempt. The caller that owns
// the adapter hands over the device only when the verified binding is known.
// A stage has no access to the use plane.
type MessagingStage struct {
	app     MessagingApp
	session string
	until   time.Time
}

// DirectChat is verified metadata from a trusted adapter, not user input.
// Unverified and ambiguous identities must not be supplied. Groups are
// Settings-only rows and do not belong to the selectable direct-chat set.
type DirectChat struct {
	Peer         string
	Label        string
	Group        bool
	LastActivity int64 // Unix milliseconds; zero means unknown.
	ChatHints
}

// ChatHints are settings-only display facts, never routing or grant keys.
type ChatHints struct {
	Number      string `json:"number,omitempty"`
	ProfileName string `json:"profile_name,omitempty"`
	SharedGroup string `json:"shared_group,omitempty"`
}

func (h ChatHints) valid(group bool) bool {
	if group {
		return h == (ChatHints{})
	}
	return (h.Number == "" || validNumber(h.Number)) &&
		(h.ProfileName == "" || h.ProfileName == cleanLabel(h.ProfileName)) &&
		(h.SharedGroup == "" || h.SharedGroup == cleanLabel(h.SharedGroup))
}

type SelectedChat struct {
	Handle string `json:"handle"`
	Label  string `json:"label"`
}

type ExternalMessage struct {
	Source     string    `json:"source"`
	Text       string    `json:"text"`
	ReceivedAt time.Time `json:"received_at"`
}

type choice struct {
	peer   string
	chat   SelectedChat
	since  time.Time
	recent []ExternalMessage
	expiry *time.Timer
}

// MessagingLink is an in-process generation token. It is not serialized on
// either listener. Late events for the same account on a stopped generation
// cannot be mistaken for events from a replacement device.
type MessagingLink struct {
	app     MessagingApp
	account string
	device  MessagingDevice
	// origin survives an outage so terminal evidence can still revoke this device.
	origin *MessagingLink
	// Only events observed after this transport became active are eligible.
	activeSince time.Time
	// generation names the linked device to Settings; secret derives its
	// opaque chat ids. Both are set on the origin only.
	generation string
	secret     [32]byte
}

func newOrigin(app MessagingApp, account string, device MessagingDevice) (*MessagingLink, error) {
	link := &MessagingLink{app: app, account: account, device: device, activeSince: time.Now()}
	var g [16]byte
	if _, err := rand.Read(g[:]); err != nil {
		return nil, ErrRefused
	}
	if _, err := rand.Read(link.secret[:]); err != nil {
		return nil, ErrRefused
	}
	link.generation = hex.EncodeToString(g[:])
	link.origin = link
	return link, nil
}

// chatID is a Settings-only name for a peer, stable within one linked device
// and unrelated across devices, so Settings never carries a provider identity.
func (l *MessagingLink) chatID(peer string) string {
	h := sha256.New()
	h.Write(l.origin.secret[:])
	h.Write([]byte(peer))
	return hex.EncodeToString(h.Sum(nil)[:16])
}

type messagingSlot struct {
	mu        sync.Mutex
	supported bool
	state     MessagingState
	stage     *MessagingStage
	link      *MessagingLink
	known     map[string]DirectChat
	chosen    map[string]*choice
}

// Messaging owns only ephemeral policy and message text. Losing it restores
// no grants. It is owned by one person's companion and never a daemon.
type Messaging struct{ signal, whatsapp messagingSlot }

func NewMessaging(signal, whatsapp bool) *Messaging {
	return &Messaging{signal: messagingSlot{supported: signal, state: MessagingUnlinked}, whatsapp: messagingSlot{supported: whatsapp, state: MessagingUnlinked}}
}

func (m *Messaging) slot(app MessagingApp) *messagingSlot {
	switch app {
	case Signal:
		return &m.signal
	case WhatsApp:
		return &m.whatsapp
	}
	return nil
}

func (s *messagingSlot) expire() {
	if s.stage != nil && !time.Now().Before(s.stage.until) {
		s.stage = nil
	}
}

func (m *Messaging) Status(app MessagingApp) MessagingState {
	s := m.slot(app)
	if s == nil || !s.supported {
		return MessagingDisabled
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.status()
}

func (s *messagingSlot) status() MessagingState {
	s.expire()
	switch {
	case s.stage != nil:
		return MessagingLinking
	case s.link == nil || !s.active():
		return s.state
	case len(s.chosen) == 0:
		return MessagingEmpty
	default:
		return MessagingReady
	}
}

// Begin and CancelStage are called only by trusted management code. A new
// attempt cannot silently replace an active link. Logout cancels by session.
func (m *Messaging) Begin(app MessagingApp, session string) (*MessagingStage, error) {
	s := m.slot(app)
	if s == nil || !s.supported || session == "" {
		return nil, ErrRefused
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link != nil {
		return nil, ErrRefused
	}
	stage := &MessagingStage{app: app, session: session, until: time.Now().Add(linkTTL)}
	s.stage = stage
	return stage, nil
}

func (m *Messaging) CancelStage(app MessagingApp, session string, stage *MessagingStage) {
	s := m.slot(app)
	if s == nil {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.stage != nil && s.stage.session == session && (stage == nil || stage == s.stage) {
		s.stage = nil
	}
}

func validText(value string, limit int) bool {
	return len(value) <= limit && strings.TrimSpace(value) != "" && utf8.ValidString(value) && !strings.ContainsRune(value, 0)
}

func chatMap(chats []DirectChat) (map[string]DirectChat, bool) {
	if len(chats) > maxChats {
		return nil, false
	}
	result := make(map[string]DirectChat, len(chats))
	for _, c := range chats {
		if !validText(c.Peer, 256) || !validText(c.Label, 256) || !validChatActivity(c.LastActivity) || !c.ChatHints.valid(c.Group) {
			return nil, false
		}
		if _, ok := result[c.Peer]; ok {
			return nil, false
		}
		result[c.Peer] = c
	}
	return result, true
}

// Complete takes ownership of a device and closes it if installation is
// refused. The staged adapter must not reuse live native state. The
// companion never accepts a caller's asserted account over the wire.
func (m *Messaging) Complete(stage *MessagingStage, session, verifiedAccount string, chats []DirectChat, device MessagingDevice) (*MessagingLink, error) {
	if device == nil {
		return nil, ErrRefused
	}
	accepted := false
	defer func() {
		if !accepted {
			device.Close()
		}
	}()
	if stage == nil || session != stage.session || !validText(verifiedAccount, 256) {
		return nil, ErrRefused
	}
	known, ok := chatMap(chats)
	if !ok {
		return nil, ErrRefused
	}
	s := m.slot(stage.app)
	if s == nil {
		return nil, ErrRefused
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.expire()
	if s.stage != stage || s.link != nil {
		return nil, ErrRefused
	}
	link, err := newOrigin(stage.app, verifiedAccount, device)
	if err != nil {
		return nil, err
	}
	s.stage = nil
	s.link = link
	s.known = known
	s.chosen = make(map[string]*choice)
	accepted = true
	return link, nil
}

// Restore installs a device found in native state at companion start. It
// grants nothing: earlier picks were never persisted, so the person selects
// again. It refuses while an attempt or link exists.
func (m *Messaging) Restore(app MessagingApp, verifiedAccount string, chats []DirectChat, device MessagingDevice) (*MessagingLink, error) {
	if device == nil {
		return nil, ErrRefused
	}
	accepted := false
	defer func() {
		if !accepted {
			device.Close()
		}
	}()
	known, ok := chatMap(chats)
	s := m.slot(app)
	if s == nil || !s.supported || !ok || !validText(verifiedAccount, 256) {
		return nil, ErrRefused
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.expire()
	if s.stage != nil || s.link != nil {
		return nil, ErrRefused
	}
	link, err := newOrigin(app, verifiedAccount, device)
	if err != nil {
		return nil, err
	}
	s.link = link
	s.known = known
	s.chosen = make(map[string]*choice)
	accepted = true
	return link, nil
}

func (s *messagingSlot) stop(state MessagingState) {
	s.stage = nil
	s.known = nil
	for _, c := range s.chosen {
		c.purge()
	}
	s.chosen = nil
	if s.link != nil {
		s.link.device.Close()
		s.link = nil
	}
	s.state = state
}

func (m *Messaging) Disconnect(app MessagingApp) {
	s := m.slot(app)
	if s == nil {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.stop(MessagingUnlinked)
}

func (s *messagingSlot) active() bool {
	return s.link != nil && !s.link.activeSince.IsZero()
}

// Pause fences tool access during transient loss without discarding picks or
// closing the supervisor. Only the returned token can finish this recovery.
func (m *Messaging) Pause(link *MessagingLink) *MessagingLink {
	if link == nil {
		return nil
	}
	s := m.slot(link.app)
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link != link || !s.active() {
		return nil
	}
	s.link = &MessagingLink{app: link.app, account: link.account, device: link.device, origin: link.origin}
	s.state = MessagingUnavailable
	return s.link
}

// Recover requires a fresh adapter-verified account and current peer bindings.
// It preserves the selection-time labels. The supervisor must drop provider
// backlog and sends queued during the outage.
func (m *Messaging) Recover(paused *MessagingLink, account string, chats []DirectChat) *MessagingLink {
	if paused == nil {
		return nil
	}
	s := m.slot(paused.app)
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link != paused || s.active() {
		return nil
	}
	known, ok := chatMap(chats)
	if account != paused.account || !ok {
		s.stop(MessagingRelink)
		return nil
	}
	s.replaceChats(known)
	s.link = &MessagingLink{app: paused.app, account: account, device: paused.device, origin: paused.origin, activeSince: time.Now()}
	return s.link
}

// Lost accepts terminal evidence about the linked device even from an older
// transport epoch. Transient errors must use Pause with the active token.
func (m *Messaging) Lost(link *MessagingLink, state MessagingState) {
	if link == nil || state != MessagingRelink && state != MessagingConflict {
		return
	}
	s := m.slot(link.app)
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link != nil && s.link.origin == link.origin {
		s.stop(state)
	}
}

// markLost records terminal evidence about a restored device that never
// installed a link; there is nothing to revoke but the state to show.
func (m *Messaging) markLost(app MessagingApp, state MessagingState) {
	s := m.slot(app)
	if s == nil || state != MessagingRelink && state != MessagingConflict {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link == nil && s.stage == nil {
		s.state = state
	}
}

// UpdateChats replaces provider Settings metadata. Missing peer bindings
// drop the corresponding choice and all retained text. Invalid account or
// ambiguous metadata fails the entire connection closed.
func (m *Messaging) UpdateChats(link *MessagingLink, account string, chats []DirectChat) {
	if link == nil {
		return
	}
	known, ok := chatMap(chats)
	s := m.slot(link.app)
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link != link || !s.active() {
		return
	}
	if account != link.account || !ok {
		s.stop(MessagingRelink)
		return
	}
	s.replaceChats(known)
}

// replaceChats runs under s.mu. Dropping a choice is a revocation, so it
// invalidates older Settings views as selectPeers does: a view that still
// shows the chat selected must not grant it again if the chat reappears.
func (s *messagingSlot) replaceChats(known map[string]DirectChat) {
	s.known = known
	revoked := false
	for peer, c := range s.chosen {
		if row, present := known[peer]; !present || row.Group {
			c.purge()
			delete(s.chosen, peer)
			revoked = true
		}
	}
	if revoked && s.link != nil {
		var revision [16]byte
		if _, err := rand.Read(revision[:]); err != nil {
			// No generation refuses every Settings selection.
			s.link.origin.generation = ""
			return
		}
		s.link.origin.generation = hex.EncodeToString(revision[:])
	}
}

// Select is a control-plane full replacement, against the current verified
// account and generation. An old Settings view cannot select on a new link.
func (m *Messaging) Select(link *MessagingLink, peers []string) error {
	if link == nil || len(peers) > maxChats {
		return ErrRefused
	}
	s := m.slot(link.app)
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link != link {
		return ErrRefused
	}
	return s.selectPeers(peers)
}

// selectPeers runs under s.mu and invalidates every older Settings view.
func (s *messagingSlot) selectPeers(peers []string) error {
	next := make(map[string]*choice, len(peers))
	for _, peer := range peers {
		row, known := s.known[peer]
		if !known || row.Group || next[peer] != nil {
			return ErrRefused
		}
		if old := s.chosen[peer]; old != nil {
			next[peer] = old
			continue
		}
		// Offline selections can narrow access, but only a verified live
		// transport can authorize a new peer.
		if !s.active() {
			return ErrRefused
		}
		var key [16]byte
		if _, err := rand.Read(key[:]); err != nil {
			return ErrRefused
		}
		next[peer] = &choice{peer: peer, chat: SelectedChat{Handle: hex.EncodeToString(key[:]), Label: row.Label}, since: time.Now()}
	}
	var revision [16]byte
	if _, err := rand.Read(revision[:]); err != nil {
		return ErrRefused
	}
	s.link.origin.generation = hex.EncodeToString(revision[:])
	for peer, c := range s.chosen {
		if next[peer] == nil {
			c.purge()
		}
	}
	s.chosen = next
	return nil
}

func (c *choice) purge() {
	if c.expiry != nil {
		c.expiry.Stop()
		c.expiry = nil
	}
	clear(c.recent)
	c.recent = nil
}

// armExpiry runs under the slot lock. One timer per selected chat suffices;
// it wakes independently of reads and never resurrects a deselected choice.
func (s *messagingSlot) armExpiry(c *choice) {
	if c.expiry != nil || len(c.recent) == 0 {
		return
	}
	c.expiry = time.AfterFunc(time.Until(c.recent[0].ReceivedAt.Add(recentTTL)), func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		if s.chosen[c.peer] == c {
			c.expiry = nil
			trimRecent(c, time.Now())
			s.armExpiry(c)
		}
	})
}

func trimRecent(c *choice, now time.Time) {
	i := 0
	for i < len(c.recent) && now.Sub(c.recent[i].ReceivedAt) >= recentTTL {
		i++
	}
	c.recent = slices.Delete(c.recent, 0, i)
}

// Ingest takes only eligible new plain text already classified by the
// adapter (not history, disappearing/view-once or a group). Observed is the
// time of eligibility at adapter ingress, not when a queued callback ran.
func (m *Messaging) Ingest(link *MessagingLink, account, peer, text string, observed time.Time) {
	if link == nil {
		return
	}
	s := m.slot(link.app)
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.link != link || !s.active() {
		return
	}
	if account != link.account {
		s.stop(MessagingRelink)
		return
	}
	c := s.chosen[peer]
	now := time.Now()
	if c == nil || !validText(text, maxText) || observed.Before(c.since) || observed.Before(link.activeSince) || observed.After(now) || now.Sub(observed) >= recentTTL {
		return
	}
	trimRecent(c, now)
	if len(c.recent) == maxRecent {
		c.recent = slices.Delete(c.recent, 0, 1)
	}
	c.recent = append(c.recent, ExternalMessage{Source: "external_message", Text: text, ReceivedAt: observed})
	slices.SortStableFunc(c.recent, func(a, b ExternalMessage) int { return a.ReceivedAt.Compare(b.ReceivedAt) })
	if c.expiry != nil && c.expiry.Stop() {
		c.expiry = nil
	}
	s.armExpiry(c)
}

// SettingsChat is control-plane metadata: an opaque id, the adapter's label
// and whether the person picked it. It never carries a provider routing key.
type SettingsChat struct {
	ID           string `json:"id"`
	Label        string `json:"label"`
	Selected     bool   `json:"selected"`
	Group        bool   `json:"group,omitempty"`
	LastActivity int64  `json:"last_activity,omitempty"`
	ChatHints
}

func validChatActivity(at int64) bool {
	return at >= 0 && at <= 1<<53-1 // Zero is omitted; otherwise a JSON safe integer.
}

func signalChatOrder(groupA bool, atA int64, labelA string, groupB bool, atB int64, labelB string) int {
	if groupA != groupB {
		if groupA {
			return 1
		}
		return -1
	}
	if c := cmp.Compare(atB, atA); c != 0 {
		return c
	}
	if a, b := validNumber(labelA), validNumber(labelB); a != b {
		if a {
			return 1
		}
		return -1
	}
	return strings.Compare(strings.ToLower(labelA), strings.ToLower(labelB))
}

// MessagingSettings is what Settings may see of one app's link.
type MessagingSettings struct {
	State      MessagingState
	Generation string
	Chats      []SettingsChat
}

func (m *Messaging) Settings(app MessagingApp) MessagingSettings {
	s := m.slot(app)
	if s == nil || !s.supported {
		return MessagingSettings{State: MessagingDisabled, Chats: []SettingsChat{}}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	view := MessagingSettings{State: s.status(), Chats: []SettingsChat{}}
	if s.link == nil {
		return view
	}
	view.Generation = s.link.origin.generation
	for peer, row := range s.known {
		_, selected := s.chosen[peer]
		view.Chats = append(view.Chats, SettingsChat{ID: s.link.chatID(peer), Label: row.Label, Selected: selected, Group: row.Group, LastActivity: row.LastActivity, ChatHints: row.ChatHints})
	}
	slices.SortFunc(view.Chats, func(a, b SettingsChat) int {
		c := strings.Compare(a.Label, b.Label)
		if app == Signal {
			c = signalChatOrder(a.Group, a.LastActivity, a.Label, b.Group, b.LastActivity, b.Label)
		}
		if c != 0 {
			return c
		}
		return strings.Compare(a.ID, b.ID)
	})
	return view
}

// SelectSettings replaces the picks from Settings ids under the generation
// the view was rendered with. A stale view is refused, never applied to a
// replacement device and never reported as a withdrawal.
func (m *Messaging) SelectSettings(app MessagingApp, generation string, ids []string) error {
	s := m.slot(app)
	if s == nil || len(ids) > maxChats {
		return ErrRefused
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	link := s.link
	var peers []string
	if link == nil || generation == "" || link.origin.generation != generation {
		return ErrRefused
	}
	byID := make(map[string]string, len(s.known))
	for peer := range s.known {
		byID[link.chatID(peer)] = peer
	}
	for _, id := range ids {
		peer, ok := byID[id]
		if !ok {
			return ErrRefused
		}
		peers = append(peers, peer)
	}
	return s.selectPeers(peers)
}

func (m *Messaging) List(app MessagingApp) []SelectedChat {
	out := []SelectedChat{}
	s := m.slot(app)
	if s == nil {
		return out
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.active() {
		return out
	}
	for _, c := range s.chosen {
		out = append(out, c.chat)
	}
	slices.SortFunc(out, func(a, b SelectedChat) int { return strings.Compare(a.Handle, b.Handle) })
	return out
}

func (s *messagingSlot) byHandle(handle string) *choice {
	if s.active() && len(handle) == 32 {
		for _, c := range s.chosen {
			if c.chat.Handle == handle {
				return c
			}
		}
	}
	return nil
}

func (m *Messaging) Read(app MessagingApp, handle string) ([]ExternalMessage, error) {
	s := m.slot(app)
	if s == nil {
		return nil, ErrRefused
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	c := s.byHandle(handle)
	if c == nil {
		return nil, ErrRefused
	}
	trimRecent(c, time.Now())
	return append([]ExternalMessage{}, c.recent...), nil
}

// Send performs one bounded dispatch, sequenced with control changes. Once
// dispatched, a cancellation or refusal to receive the result is not proof
// that the provider did not accept the message.
func (m *Messaging) Send(ctx context.Context, app MessagingApp, handle, text string) MessageOutcome {
	s := m.slot(app)
	if s == nil || !validText(text, maxText) {
		return MessageRejected
	}
	// Refuse contention rather than dispatch later after the caller's
	// response window or delay a policy mutation behind queued sends.
	if !s.mu.TryLock() {
		return MessageRejected
	}
	defer s.mu.Unlock()
	c := s.byHandle(handle)
	if c == nil || ctx.Err() != nil {
		return MessageRejected
	}
	// Room for a real provider round trip inside the agent relay's and the
	// use listener's 10-second deadline; a slower result is delivery unknown.
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	switch result := s.link.device.Send(ctx, s.link.account, c.peer, text); result {
	case MessageAccepted, MessageRejected:
		return result
	default:
		return MessageUnknown
	}
}
