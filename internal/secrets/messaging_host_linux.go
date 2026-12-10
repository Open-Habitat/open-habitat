//go:build linux

package secrets

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"golang.org/x/sys/unix"
)

const (
	// pendingMark beside live marks a new link Messaging has not accepted
	// yet. The device's directory is never renamed while its adapter runs:
	// a native client may hold absolute paths into it.
	pendingMark    = "live.pending"
	deviceName     = "Open Habitat"
	installTimeout = 30 * time.Second
	maxBackoff     = time.Minute
)

// MessagingHost supervises each enabled app's adapter children under the
// companion's own UID. Native device state lives only below the companion's
// state directory, one 0700 directory per app: a short-lived stage-* during
// a link attempt and live for the installed device. Policy and message text
// stay in Messaging, in memory.
type MessagingHost struct {
	m    *Messaging
	uid  int
	apps map[MessagingApp]*appHost
}

type appHost struct {
	h   *MessagingHost
	app MessagingApp
	rt  MessagingRuntime
	dir string

	mu         sync.Mutex
	attempt    *linkAttempt
	installing *liveDevice
	live       *liveDevice
}

type linkAttempt struct {
	stage   *MessagingStage
	session string
	dir     string
	child   *adapterChild
	pairing string
	until   time.Time
}

// NewMessagingHost prepares enabled apps and restores a device found in
// native state. Leftover stage directories from an interrupted attempt are
// discarded: staged keys never outlive their attempt.
func NewMessagingHost(ctx context.Context, state string, uid int, runtimes map[MessagingApp]MessagingRuntime) (*MessagingHost, error) {
	_, signal := runtimes[Signal]
	_, whatsapp := runtimes[WhatsApp]
	h := &MessagingHost{m: NewMessaging(signal, whatsapp), uid: uid, apps: map[MessagingApp]*appHost{}}
	if len(runtimes) == 0 {
		return h, nil
	}
	base := filepath.Join(state, "messaging")
	if err := privateDir(base, uid); err != nil {
		return nil, err
	}
	// Validate every app before starting any child, so a refusal leaves
	// nothing running behind a host that was never returned.
	var restore []*appHost
	for app, rt := range runtimes {
		if h.m.slot(app) == nil {
			return nil, ErrRefused
		}
		a := &appHost{h: h, app: app, rt: rt, dir: filepath.Join(base, string(app))}
		if err := privateDir(a.dir, uid); err != nil {
			return nil, err
		}
		entries, err := os.ReadDir(a.dir)
		if err != nil {
			return nil, ErrRefused
		}
		// An install the companion stopped before committing it leaves
		// its mark beside live; that device is discarded with the mark.
		uncommitted := false
		for _, e := range entries {
			if e.Name() == pendingMark {
				uncommitted = true
			}
		}
		if uncommitted {
			if os.RemoveAll(filepath.Join(a.dir, "live")) != nil || os.Remove(filepath.Join(a.dir, pendingMark)) != nil {
				return nil, ErrRefused
			}
		}
		for _, e := range entries {
			// A stage and a retired device are discarded too: only a
			// committed live directory is a device.
			if name := e.Name(); strings.HasPrefix(name, "stage-") || strings.HasPrefix(name, "retired-") || name == "pending" {
				if os.RemoveAll(filepath.Join(a.dir, name)) != nil {
					return nil, ErrRefused
				}
			}
		}
		h.apps[app] = a
		var st unix.Stat_t
		switch err := unix.Lstat(filepath.Join(a.dir, "live"), &st); {
		case err == unix.ENOENT:
		case err == nil && st.Mode&unix.S_IFMT == unix.S_IFDIR && int(st.Uid) == uid && st.Mode&07777 == 0700:
			restore = append(restore, a)
		default:
			return nil, ErrRefused
		}
	}
	for _, a := range restore {
		a.mu.Lock()
		a.restore()
		a.mu.Unlock()
	}
	context.AfterFunc(ctx, h.halt)
	return h, nil
}

// unusableMessagingHost stands in when offered apps' native state cannot be
// opened. Settings sees runtime_unavailable (operator action) rather than a
// failed read it could not tell from a disabled app; every change is refused
// and nothing runs.
func unusableMessagingHost(runtimes map[MessagingApp]MessagingRuntime) *MessagingHost {
	_, signal := runtimes[Signal]
	_, whatsapp := runtimes[WhatsApp]
	h := &MessagingHost{m: NewMessaging(signal, whatsapp), apps: map[MessagingApp]*appHost{}}
	h.m.signal.state, h.m.whatsapp.state = MessagingUnsupported, MessagingUnsupported
	return h
}

// markUnusable offers apps whose runtime is installed but does not verify:
// Settings shows them as needing an operator, and nothing can link or run.
func (h *MessagingHost) markUnusable(apps []MessagingApp) {
	for _, app := range apps {
		s := h.m.slot(app)
		if s == nil || h.apps[app] != nil {
			continue
		}
		s.mu.Lock()
		s.supported, s.state = true, MessagingUnsupported
		s.mu.Unlock()
	}
}

// privateDir creates or verifies a real 0700 directory owned by uid; it
// never follows a symlink.
func privateDir(path string, uid int) error {
	if err := unix.Mkdir(path, 0700); err != nil && err != unix.EEXIST {
		return ErrRefused
	}
	var st unix.Stat_t
	if unix.Lstat(path, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != uid || st.Mode&07777 != 0700 {
		return ErrRefused
	}
	return nil
}

func (h *MessagingHost) app(app MessagingApp) *appHost { return h.apps[app] }

// halt stops every child at companion shutdown. A committed device keeps
// its state; an attempt or uncommitted install is discarded.
func (h *MessagingHost) halt() {
	for _, a := range h.apps {
		a.mu.Lock()
		a.dropAttempt()
		a.dropInstalling()
		if a.live != nil {
			a.live.halt()
		}
		a.mu.Unlock()
	}
}

// MessagingControl is what one Settings session may see of an app. Pairing
// material is set only for the session that began the attempt.
type MessagingControl struct {
	MessagingSettings
	Pairing string
	Expires time.Time
}

func (h *MessagingHost) Control(app MessagingApp, session string) MessagingControl {
	a := h.app(app)
	if a == nil {
		return MessagingControl{MessagingSettings: h.m.Settings(app)}
	}
	// a.mu before the slot, as commit takes them.
	a.mu.Lock()
	defer a.mu.Unlock()
	view := MessagingControl{MessagingSettings: h.m.Settings(app)}
	if view.State == MessagingUnlinked && a.live != nil && a.live.pending() {
		// A committed device is on disk but not yet verified after a
		// restart. It is not unlinked: Settings must keep Disconnect.
		view.State = MessagingUnavailable
		return view
	}
	if view.State != MessagingLinking {
		return view
	}
	if at := a.attempt; at != nil && at.session == session && session != "" && at.pairing != "" && time.Now().Before(at.until) {
		view.Pairing, view.Expires = at.pairing, at.until
	}
	return view
}

// Begin starts a link attempt for session in a fresh stage directory. A new
// attempt replaces and discards the previous one; it never replaces a link.
func (h *MessagingHost) Begin(app MessagingApp, session string) error {
	a := h.app(app)
	if a == nil {
		return ErrRefused
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.live != nil && !a.live.isClosed() && a.live.pending() {
		// A device being restored holds no link yet but owns live.
		return ErrRefused
	}
	stage, err := h.m.Begin(app, session)
	if err != nil {
		return err
	}
	a.dropAttempt()
	a.dropInstalling()
	var name [8]byte
	if _, err := rand.Read(name[:]); err != nil {
		h.m.CancelStage(app, session, stage)
		return ErrRefused
	}
	at := &linkAttempt{stage: stage, session: session, dir: filepath.Join(a.dir, "stage-"+hex.EncodeToString(name[:])), until: time.Now().Add(linkTTL)}
	if unix.Mkdir(at.dir, 0700) != nil {
		h.m.CancelStage(app, session, stage)
		return ErrRefused
	}
	child, err := startAdapter(a.rt, at.dir, adapterFrame{Op: "link", DeviceName: deviceName}, func(f adapterFrame) { a.attemptEvent(at, f) }, func() { a.attemptExit(at) })
	if err != nil {
		h.m.CancelStage(app, session, stage)
		_ = os.RemoveAll(at.dir)
		return ErrRefused
	}
	at.child = child
	a.attempt = at
	time.AfterFunc(linkTTL, func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.attempt == at {
			a.dropAttempt()
		}
	})
	return nil
}

// dropAttempt runs under a.mu: stop and reap the stage child, then discard
// its staged keys. Late frames from it find no current attempt.
func (a *appHost) dropAttempt() {
	at := a.attempt
	if at == nil {
		return
	}
	a.attempt = nil
	a.h.m.CancelStage(a.app, at.session, at.stage)
	at.child.Close()
	_ = os.RemoveAll(at.dir)
}

func (a *appHost) dropInstalling() {
	if d := a.installing; d != nil {
		a.installing = nil
		d.refuse()
	}
}

func (a *appHost) attemptExit(at *linkAttempt) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.attempt == at {
		a.dropAttempt()
	}
}

func (a *appHost) attemptEvent(at *linkAttempt, f adapterFrame) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.attempt != at {
		return
	}
	switch f.Event {
	case "pairing":
		if !validText(f.Pairing, 2048) {
			a.dropAttempt()
			return
		}
		at.pairing = f.Pairing
	case "linked":
		if !validText(f.Account, 256) {
			a.dropAttempt()
			return
		}
		a.install(at, f.Account)
	default:
		a.dropAttempt()
	}
}

// install runs under a.mu once the stage adapter reports a verified link.
// The stage child is stopped and reaped before its directory becomes live,
// marked uncommitted, and the long-lived session opens it there; Complete
// then checks the attempt is still current and the session reports the
// same account. Any refusal discards the state.
func (a *appHost) install(at *linkAttempt, account string) {
	a.attempt = nil
	at.child.Close()
	live, mark := filepath.Join(a.dir, "live"), filepath.Join(a.dir, pendingMark)
	var st unix.Stat_t
	if unix.Lstat(live, &st) != unix.ENOENT {
		a.h.m.CancelStage(a.app, at.session, at.stage)
		_ = os.RemoveAll(at.dir)
		return
	}
	// live is absent, so a mark left by an earlier failure guards nothing.
	_ = os.Remove(mark)
	if markPending(mark) != nil {
		a.h.m.CancelStage(a.app, at.session, at.stage)
		_ = os.RemoveAll(at.dir)
		return
	}
	if unix.Renameat2(unix.AT_FDCWD, at.dir, unix.AT_FDCWD, live, unix.RENAME_NOREPLACE) != nil {
		_ = os.Remove(mark)
		a.h.m.CancelStage(a.app, at.session, at.stage)
		_ = os.RemoveAll(at.dir)
		return
	}
	d := &liveDevice{a: a, dir: live, stageSession: at.session, stage: at.stage, marked: true}
	d.install = func(verified string, chats []DirectChat) (*MessagingLink, error) {
		if verified != account {
			d.refuse()
			return nil, ErrRefused
		}
		link, err := a.h.m.Complete(at.stage, at.session, verified, chats, d)
		if err != nil {
			d.refuse()
		}
		return link, err
	}
	a.installing = d
	if !d.start() {
		a.installing = nil
		d.refuse()
		return
	}
	time.AfterFunc(installTimeout, func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.installing == d {
			a.dropInstalling()
		}
	})
}

// restore runs under a.mu for a committed live directory.
func (a *appHost) restore() {
	d := &liveDevice{a: a, dir: filepath.Join(a.dir, "live")}
	d.install = func(verified string, chats []DirectChat) (*MessagingLink, error) {
		return a.h.m.Restore(a.app, verified, chats, d)
	}
	a.live = d
	if !d.start() {
		d.retry()
	}
}

// commit runs d's install from its first ready under a.mu, so it is ordered
// against cancel, logout, disconnect, timeout and shutdown: either they win
// and nothing installs, or the install wins and they see an installed device.
// A new link's uncommitted mark is removed only once Messaging accepted it,
// so a companion stopped earlier restores nothing.
func (a *appHost) commit(d *liveDevice, account string, chats []DirectChat) {
	a.mu.Lock()
	defer a.mu.Unlock()
	d.mu.Lock()
	install, fresh := d.install, d.stageSession != ""
	d.mu.Unlock()
	if install == nil || d.isClosed() || fresh && a.installing != d || !fresh && a.live != d {
		return
	}
	next, err := install(account, chats)
	if err != nil {
		if a.installing == d {
			a.installing = nil
		}
		if a.live == d {
			a.live = nil
		}
		return
	}
	if fresh {
		if commitPending(a.dir) != nil {
			a.installing = nil
			a.h.m.Disconnect(a.app)
			return
		}
		d.mu.Lock()
		d.marked = false
		d.mu.Unlock()
	}
	d.mu.Lock()
	d.install, d.link, d.backoff = nil, next, 0
	d.mu.Unlock()
	a.installing = nil
	a.live = d
}

// terminal handles provider evidence that a device cannot be used before it
// was installed: an install is refused, a restore is discarded and the app
// asks for relink. It runs under a.mu like commit.
func (a *appHost) terminal(d *liveDevice, state MessagingState) {
	a.mu.Lock()
	defer a.mu.Unlock()
	switch {
	case a.installing == d:
		a.dropInstalling()
	case a.live == d && d.pending():
		a.live = nil
		d.Close()
		a.h.m.markLost(a.app, state)
	}
}

// Cancel ends session's attempt; another session's attempt is untouched.
func (h *MessagingHost) Cancel(app MessagingApp, session string) {
	a := h.app(app)
	if a == nil || session == "" {
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.attempt != nil && a.attempt.session == session {
		a.dropAttempt()
	}
	if d := a.installing; d != nil && d.session() == session {
		a.dropInstalling()
	}
	h.m.CancelStage(app, session, nil)
}

// EndSession is the gateway's signal that a Settings session ended.
func (h *MessagingHost) EndSession(session string) {
	for app := range h.apps {
		h.Cancel(app, session)
	}
}

// Disconnect invalidates every attempt, fences use, stops and reaps the
// device and deletes its native state and picks.
func (h *MessagingHost) Disconnect(app MessagingApp) error {
	a := h.app(app)
	if a == nil {
		return ErrRefused
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	a.dropAttempt()
	a.dropInstalling()
	h.m.Disconnect(app)
	if a.live != nil {
		// A restore still waiting for its adapter holds no link yet.
		a.live.Close()
		a.live = nil
	}
	return nil
}

func (h *MessagingHost) Select(app MessagingApp, generation string, ids []string) error {
	if h.app(app) == nil {
		return ErrRefused
	}
	return h.m.SelectSettings(app, generation, ids)
}

// liveDevice is the MessagingDevice for an installed link. It survives
// adapter restarts during a transient outage; Close is final and deletes the
// native state, while halt only stops the child for companion shutdown.
type liveDevice struct {
	a   *appHost
	dir string

	mu      sync.Mutex
	child   *adapterChild
	link    *MessagingLink
	install func(string, []DirectChat) (*MessagingLink, error)
	// stageSession is set only for a new link, never for a restore.
	stageSession string
	stage        *MessagingStage
	// marked is set while this new link's uncommitted mark exists.
	marked bool
	closed bool
	backoff      time.Duration
}

func (d *liveDevice) pending() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.install != nil && !d.closed
}

// session names the attempt an install in flight belongs to; an installed
// or restored device belongs to no session.
func (d *liveDevice) session() string {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.install == nil || d.closed {
		return ""
	}
	return d.stageSession
}

// refuse discards an install that cannot complete and frees its stage.
func (d *liveDevice) refuse() {
	if s := d.session(); s != "" {
		d.a.h.m.CancelStage(d.a.app, s, d.stage)
	}
	d.Close()
}

func (d *liveDevice) start() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.closed {
		return false
	}
	var c *adapterChild
	// The callbacks may run before startAdapter returns; reading c under
	// d.mu orders them after the assignment below.
	self := func() *adapterChild {
		d.mu.Lock()
		defer d.mu.Unlock()
		return c
	}
	c, err := startAdapter(d.a.rt, d.dir, adapterFrame{Op: "run"}, func(f adapterFrame) { d.event(self(), f) }, func() { d.exited(self()) })
	if err != nil {
		return false
	}
	d.child = c
	return true
}

func (d *liveDevice) Send(ctx context.Context, account, peer, text string) MessageOutcome {
	d.mu.Lock()
	c := d.child
	d.mu.Unlock()
	if c == nil {
		return MessageRejected
	}
	return c.Send(ctx, account, peer, text)
}

// Close is called by Messaging under its slot lock, so it takes no host
// lock. The live directory is renamed aside before deletion so a later
// install can never lose its state to this removal.
func (d *liveDevice) Close() {
	d.mu.Lock()
	if d.closed {
		d.mu.Unlock()
		return
	}
	d.closed = true
	c, dir, marked := d.child, d.dir, d.marked
	d.child = nil
	d.mu.Unlock()
	if c != nil {
		c.Close()
	}
	var name [8]byte
	_, _ = rand.Read(name[:])
	retired := filepath.Join(d.a.dir, "retired-"+hex.EncodeToString(name[:]))
	gone := unix.Renameat2(unix.AT_FDCWD, dir, unix.AT_FDCWD, retired, unix.RENAME_NOREPLACE) == nil
	if gone {
		_ = os.RemoveAll(retired)
	}
	if marked && gone {
		// Only after the state is gone: a mark without live is harmless.
		_ = os.Remove(filepath.Join(d.a.dir, pendingMark))
	}
}

// markPending creates the uncommitted mark durably before the state it
// guards appears at live.
func markPending(mark string) error {
	f, err := os.OpenFile(mark, os.O_WRONLY|os.O_CREATE|os.O_EXCL|unix.O_NOFOLLOW, 0o600)
	if err != nil {
		return err
	}
	serr := f.Sync()
	if cerr := f.Close(); serr != nil || cerr != nil {
		_ = os.Remove(mark)
		return ErrRefused
	}
	if err := syncDir(filepath.Dir(mark)); err != nil {
		_ = os.Remove(mark)
		return err
	}
	return nil
}

// commitPending removes the mark durably, which makes live the device.
func commitPending(dir string) error {
	if err := os.Remove(filepath.Join(dir, pendingMark)); err != nil {
		return err
	}
	return syncDir(dir)
}

func syncDir(dir string) error {
	f, err := os.Open(dir)
	if err != nil {
		return err
	}
	defer f.Close()
	return f.Sync()
}

func (d *liveDevice) isClosed() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.closed
}

func (d *liveDevice) halt() {
	d.mu.Lock()
	d.closed = true
	c := d.child
	d.child = nil
	d.mu.Unlock()
	if c != nil {
		c.Close()
	}
}

func (d *liveDevice) current(c *adapterChild) (*MessagingLink, func(string, []DirectChat) (*MessagingLink, error), bool) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.link, d.install, d.child == c && !d.closed
}

func (d *liveDevice) setLink(c *adapterChild, link *MessagingLink) {
	if link == nil {
		return
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.child == c {
		d.link = link
	}
}

// event handles one frame from the current child, outside d.mu: Messaging
// may close d while it runs. Every Messaging call carries the token this
// device last received, so a frame from a stale epoch changes nothing.
func (d *liveDevice) event(c *adapterChild, f adapterFrame) {
	link, install, ok := d.current(c)
	if !ok {
		return
	}
	m := d.a.h.m
	switch f.Event {
	case "ready":
		if install != nil {
			d.a.commit(d, f.Account, rows(f.Chats))
			return
		}
		// A reconnect without a preceding outage still renews the epoch, so
		// backlog delivered by this connection is dropped.
		if paused := m.Pause(link); paused != nil {
			link = paused
		}
		next := m.Recover(link, f.Account, rows(f.Chats))
		d.setLink(c, next)
		if next != nil {
			d.mu.Lock()
			d.backoff = 0
			d.mu.Unlock()
		}
	case "chats":
		m.UpdateChats(link, f.Account, rows(f.Chats))
	case "message":
		// Provider time, not arrival time, decides eligibility: text sent
		// before the chat was picked or before this connection is backlog.
		if f.SentAt <= 0 {
			return
		}
		// The end of the provider's millisecond: a message in the same
		// millisecond as a pick or reconnect is not called backlog.
		observed := time.UnixMilli(f.SentAt + 1).Add(-time.Nanosecond)
		if now := time.Now(); observed.After(now) {
			observed = now
		}
		m.Ingest(link, f.Account, f.Peer, f.Text, observed)
	case "unavailable":
		d.setLink(c, m.Pause(link))
	case "lost":
		state := MessagingRelink
		switch f.Reason {
		case "relink":
		case "conflict":
			state = MessagingConflict
		default:
			c.Close()
			return
		}
		if install != nil {
			d.a.terminal(d, state)
			return
		}
		m.Lost(link, state)
	default:
		c.Close()
	}
}

// exited fences use and restarts the adapter on the same state after a
// bounded backoff. A send in flight was already settled as delivery unknown.
func (d *liveDevice) exited(c *adapterChild) {
	d.mu.Lock()
	if d.child != c || d.closed {
		d.mu.Unlock()
		return
	}
	d.child = nil
	link, install, fresh := d.link, d.install, d.stageSession != ""
	d.mu.Unlock()
	if install != nil && fresh {
		// A new link that cannot open its own state is not installed.
		d.a.mu.Lock()
		if d.a.installing == d {
			d.a.dropInstalling()
		} else {
			d.refuse()
		}
		d.a.mu.Unlock()
		return
	}
	if link != nil {
		d.setLinkAny(d.a.h.m.Pause(link))
	}
	d.retry()
}

func (d *liveDevice) setLinkAny(link *MessagingLink) {
	if link == nil {
		return
	}
	d.mu.Lock()
	d.link = link
	d.mu.Unlock()
}

func (d *liveDevice) retry() {
	d.mu.Lock()
	if d.closed {
		d.mu.Unlock()
		return
	}
	d.backoff = min(max(2*d.backoff, time.Second), maxBackoff)
	wait := d.backoff
	d.mu.Unlock()
	time.AfterFunc(wait, func() {
		if !d.start() {
			d.retry()
		}
	})
}
