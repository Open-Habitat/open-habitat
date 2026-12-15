//go:build linux

package secrets

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
	"unicode"
	"unicode/utf8"
)

// The Signal adapter is the companion's Signal child (ADR 0043). It speaks
// the adapter pipe protocol on its stdin and stdout and drives the pinned
// signal-cli as its own child, in the private directory the companion
// started it in: a multi-account jsonRpc process only to link by QR into a
// fresh stage, and otherwise one single-account jsonRpc session pinned to
// the linked ACI, with manual receive and no attachment, story, avatar or
// sticker downloads. Nothing from signal-cli is forwarded verbatim: replies
// and notifications are decoded into the fixed frames below, and anything
// the adapter cannot classify is dropped or ends the child.

const (
	signalMaxLine     = 8 << 20
	signalCallTimeout = 30 * time.Second
	signalProbeLimit  = 64 << 10
	signalStopGrace   = 20 * time.Second
	// signalSendBudget is how long after a send frame the adapter may still
	// dispatch, inside the companion's own 8-second window. Checks that run
	// past it end as not sent; a dispatched send's reply that never comes
	// is delivery unknown, never a retry.
	signalSendBudget = 7 * time.Second
	signalMinSend    = 2 * time.Second
	// signalPeerCheck is how long a verified number-to-ACI binding is
	// trusted before the next send checks it again.
	signalPeerCheck = 10 * time.Minute
	// signalPinMark records the signal-cli version that last opened this
	// state. signal-cli migrates its store forward only, so a state opened
	// by a newer release than the pin is relinked, never downgraded.
	signalPinMark = "open-habitat-signal-cli"
)

// signalAdapter holds one adapter run. cli is the verified signal-cli;
// prefix is for tests that run a scripted stand-in, never set in production.
type signalAdapter struct {
	cli     string
	prefix  []string
	version string
	dir     string
	in      io.Reader
	out     io.Writer
	refresh time.Duration

	outMu sync.Mutex

	checkMu sync.Mutex
	checked map[string]time.Time
}

// RunSignalAdapter is the production entry point, run by the companion as
// `open-habitat secrets signal-adapter` in the app's private directory.
func RunSignalAdapter() int {
	cli, err := installedSignalCLI.verify()
	if err != nil {
		return 3
	}
	dir, err := os.Getwd()
	if err != nil {
		return 3
	}
	a := &signalAdapter{cli: cli, version: signalCLIVersion, dir: dir, in: os.Stdin, out: os.Stdout, refresh: 2 * time.Minute}
	return a.run()
}

func (a *signalAdapter) emit(f adapterFrame) error {
	b, err := json.Marshal(f)
	if err != nil || len(b) >= maxFrame {
		return ErrRefused
	}
	a.outMu.Lock()
	defer a.outMu.Unlock()
	_, err = a.out.Write(append(b, '\n'))
	return err
}

func (a *signalAdapter) run() int {
	frames := make(chan adapterFrame)
	closed := make(chan struct{})
	go a.readFrames(frames, closed)
	var open adapterFrame
	select {
	case f, ok := <-frames:
		if !ok {
			return 2
		}
		open = f
	case <-closed:
		return 2
	}
	switch open.Op {
	case "link":
		if open.DeviceName == "" || open.ID != 0 || open.Text != "" {
			return 2
		}
		return a.link(open.DeviceName, frames, closed)
	case "run":
		if open.DeviceName != "" || open.ID != 0 || open.Text != "" {
			return 2
		}
		return a.session(frames, closed)
	}
	return 2
}

// readFrames decodes the companion's frames strictly; anything else closes
// the stream, which ends this adapter.
func (a *signalAdapter) readFrames(frames chan<- adapterFrame, closed chan<- struct{}) {
	defer close(closed)
	r := bufio.NewReaderSize(a.in, maxFrame)
	for {
		line, err := r.ReadSlice('\n')
		if err != nil {
			return
		}
		var f adapterFrame
		d := json.NewDecoder(bytes.NewReader(line))
		d.DisallowUnknownFields()
		if d.Decode(&f) != nil || d.Decode(new(json.RawMessage)) != io.EOF || f.Op == "" || f.Event != "" {
			return
		}
		frames <- f
	}
}

func (a *signalAdapter) env() []string {
	return []string{"HOME=" + a.dir, "LANG=C.UTF-8", "PATH=/usr/bin:/bin", "TMPDIR=" + a.dir}
}

func (a *signalAdapter) args(rest ...string) []string {
	args := append(slices.Clone(a.prefix), "-d", a.dir)
	return append(args, rest...)
}

// link stages a new linked device: startLink yields the QR URI, finishLink
// waits for the phone. signal-cli is then stopped gracefully so it has
// written the new account before the companion moves the directory.
func (a *signalAdapter) link(device string, frames <-chan adapterFrame, closed <-chan struct{}) int {
	if !validText(device, 64) {
		return 2
	}
	c, err := startSignalRPC(a.cli, a.args("jsonRpc", "--receive-mode=manual"), a.dir, a.env())
	if err != nil {
		return 1
	}
	defer c.kill()
	go drainFrames(frames)
	var start struct {
		URI string `json:"deviceLinkUri"`
	}
	if c.callInto(signalCallTimeout, "startLink", nil, &start) != nil || !validLinkURI(start.URI) {
		return 1
	}
	if a.emit(adapterFrame{Event: "pairing", Pairing: start.URI}) != nil {
		return 1
	}
	var done struct {
		Number *string `json:"number"`
		ACI    string  `json:"aci"`
	}
	// The companion ends the attempt (and this process) at its own expiry.
	finished := make(chan error, 1)
	go func() {
		finished <- c.callInto(10*time.Minute, "finishLink", map[string]any{"deviceLinkUri": start.URI, "deviceName": device}, &done)
	}()
	select {
	case err := <-finished:
		if err != nil {
			return 1
		}
	case <-closed:
		return 0
	}
	aci, ok := canonicalACI(done.ACI)
	if !ok {
		return 1
	}
	c.stop(signalStopGrace)
	if writePinMark(a.dir, a.version) != nil {
		return 1
	}
	if a.emit(adapterFrame{Event: "linked", Account: aci}) != nil {
		return 1
	}
	<-closed
	return 0
}

func drainFrames(frames <-chan adapterFrame) {
	for range frames {
	}
}

// session opens the linked account and serves sends until the companion
// closes stdin or signal-cli exits. A state that lost its registration, was
// opened by a newer signal-cli than the pin, or holds no single account is
// reported as needing relink; anything transient just exits, and the
// companion restarts this adapter with backoff.
func (a *signalAdapter) session(frames <-chan adapterFrame, closed <-chan struct{}) int {
	if newer, err := pinMarkNewer(a.dir, a.version); err != nil || newer {
		return a.lost(closed)
	}
	account, ok, err := a.probe()
	if err != nil {
		return 1
	}
	if !ok {
		return a.lost(closed)
	}
	if writePinMark(a.dir, a.version) != nil {
		return 1
	}
	c, err := startSignalRPC(a.cli, a.args("-a", account.ACI, "jsonRpc", "--receive-mode=manual",
		"--ignore-attachments", "--ignore-stories", "--ignore-avatars", "--ignore-stickers"), a.dir, a.env())
	if err != nil {
		return 1
	}
	defer c.kill()
	activity := map[string]int64{}
	chats, err := a.chats(c, account.ACI)
	if err != nil {
		return 1
	}
	if a.emit(adapterFrame{Event: "ready", Account: account.ACI, Chats: chats}) != nil {
		return 1
	}
	// The notification reader runs from the start, so subscribing cannot
	// lose what arrives first; text before ready is backlog anyway.
	var sub int
	if c.callInto(signalCallTimeout, "subscribeReceive", nil, &sub) != nil {
		return 1
	}
	// finishLink requests sync in the pin, but the single-account subscriber
	// is the first of our processes to receive it. Request it again here for
	// existing links and for a phone that missed the initial request.
	go func() { _, _ = c.call(signalCallTimeout, "sendSyncRequest", nil) }()
	sends := make(chan string, maxChats)
	tick := time.NewTicker(a.refresh)
	defer tick.Stop()
	// Storage sync may change recipients without an explicit CONTACTS_SYNC
	// notification. Re-read at 5 and 20 seconds, then use the usual tick.
	early := time.NewTimer(5 * time.Second)
	defer early.Stop()
	oneMore := true
	activityTick := time.NewTicker(time.Second)
	defer activityTick.Stop()
	activityChanged := false
	publish := func(rows []adapterRow) error {
		for i := range rows {
			if !rows[i].Group {
				rows[i].LastActivity = activity[rows[i].Peer]
			}
		}
		slices.SortFunc(rows, compareSignalRows)
		activityChanged = false
		if slices.Equal(rows, chats) {
			return nil
		}
		chats = rows
		return a.emit(adapterFrame{Event: "chats", Account: account.ACI, Chats: chats})
	}
	type chatRefresh struct {
		rows []adapterRow
		err  error
	}
	refreshed := make(chan chatRefresh, 1)
	inFlight, refreshAgain := false, false
	refreshChats := func() {
		if inFlight {
			refreshAgain = true
			return
		}
		inFlight = true
		go func() {
			rows, err := a.chats(c, account.ACI)
			refreshed <- chatRefresh{rows, err}
		}()
	}
	for {
		select {
		case f, ok := <-frames:
			if !ok {
				return 0
			}
			if f.Op != "send" || f.ID == 0 || f.DeviceName != "" {
				return 2
			}
			go func() {
				if a.send(c, account.ACI, f) == MessageAccepted {
					select {
					case sends <- f.Peer:
					default:
					}
				}
			}()
		case <-closed:
			return 0
		case peer := <-sends:
			if aci, ok := canonicalACI(peer); ok {
				recordSignalActivity(activity, aci, time.Now().UnixMilli())
				activityChanged = true
			}
		case params := <-c.notes:
			if m, ok := signalMessage(params, sub, account); ok {
				// An unsolicited inbound message must not put someone in the
				// picker. Only update already-listed direct conversations.
				if slices.ContainsFunc(chats, func(r adapterRow) bool { return !r.Group && r.Peer == m.Peer }) {
					recordSignalActivity(activity, m.Peer, m.SentAt)
					activityChanged = true
				}
				if a.emit(m) != nil {
					return 1
				}
			} else if peer, at, sync := signalPickerSync(params, sub, account); sync {
				if peer != "" {
					recordSignalActivity(activity, peer, at)
					activityChanged = true
				} else {
					refreshChats()
				}
			}
		case <-early.C:
			refreshChats()
			if oneMore {
				early.Reset(15 * time.Second)
				oneMore = false
			}
		case <-activityTick.C:
			// Message traffic changes ordering only, not membership or provider I/O.
			if activityChanged && publish(slices.Clone(chats)) != nil {
				return 1
			}
		case <-tick.C:
			refreshChats()
		case next := <-refreshed:
			inFlight = false
			if next.err != nil || publish(next.rows) != nil {
				return 1
			}
			if refreshAgain {
				refreshAgain = false
				refreshChats()
			}
		case <-c.done:
			return 1
		}
	}
}

func (a *signalAdapter) lost(closed <-chan struct{}) int {
	if a.emit(adapterFrame{Event: "lost", Reason: "relink"}) != nil {
		return 1
	}
	<-closed
	return 0
}

type signalAccount struct {
	ACI string
	// Self is how signal-cli names this account in receive notifications:
	// the number for a numbered account, otherwise the ACI.
	Self string
}

// probe lists the accounts signal-cli can load from this state. It loads
// only registered accounts, so a device the phone unlinked (signal-cli then
// records it as unregistered) lists none. Exactly one account is a device;
// none, several or a malformed reply needs relink. A failed run is
// transient (for example no network while signal-cli checks the account).
func (a *signalAdapter) probe() (signalAccount, bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*signalCallTimeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, a.cli, a.args("-o", "json", "listAccounts")...)
	cmd.Dir, cmd.Env = a.dir, a.env()
	cmd.SysProcAttr = &syscall.SysProcAttr{Pdeathsig: syscall.SIGKILL}
	out := &limitedBuffer{limit: signalProbeLimit}
	cmd.Stdout = out
	if err := cmd.Run(); err != nil || out.over {
		return signalAccount{}, false, ErrRefused
	}
	var accounts []struct {
		Number *string `json:"number"`
		ACI    string  `json:"aci"`
	}
	if json.Unmarshal(out.Bytes(), &accounts) != nil || len(accounts) != 1 {
		// An empty list after a link means the device was unlinked.
		return signalAccount{}, false, nil
	}
	aci, ok := canonicalACI(accounts[0].ACI)
	if !ok {
		return signalAccount{}, false, nil
	}
	self := aci
	if n := accounts[0].Number; n != nil {
		if !validNumber(*n) {
			return signalAccount{}, false, nil
		}
		self = *n
	}
	return signalAccount{ACI: aci, Self: self}, true, nil
}

type limitedBuffer struct {
	bytes.Buffer
	limit int
	over  bool
}

func (b *limitedBuffer) Write(p []byte) (int, error) {
	if b.Len()+len(p) > b.limit {
		b.over = true
		return len(p), nil
	}
	return b.Buffer.Write(p)
}

// chats reads native recipient metadata, not message history. The pin's
// contacts predicate includes sharing and archived records. Either flag is a
// better hint of a conversation than being in the phone's address book alone.
func (a *signalAdapter) chats(c *signalRPC, self string) ([]adapterRow, error) {
	var contacts []signalContact
	if err := c.callInto(signalCallTimeout, "listContacts", nil, &contacts); err != nil {
		return nil, err
	}
	var groups []struct {
		ID           string `json:"id"`
		Name         string `json:"name"`
		IsMember     bool   `json:"isMember"`
		IsBlocked    bool   `json:"isBlocked"`
		IsTerminated bool   `json:"isTerminated"`
		Members      []struct {
			UUID string `json:"uuid"`
		} `json:"members"`
	}
	if err := c.callInto(signalCallTimeout, "listGroups", nil, &groups); err != nil {
		return nil, err
	}
	seen := map[string]int{}
	var direct []adapterRow
	for _, ct := range contacts {
		aci, ok := canonicalACI(ct.UUID)
		if !ok || aci == self || ct.IsBlocked || ct.IsHidden || ct.Unregistered {
			continue
		}
		seen[aci]++
		if !ct.ProfileSharing && !ct.IsArchived {
			continue
		}
		if label := ct.label(); label != "" {
			direct = append(direct, adapterRow{Peer: aci, Label: label, ChatHints: ct.hints()})
		}
	}
	// Two records for one ACI are ambiguous; neither is offered.
	direct = slices.DeleteFunc(direct, func(r adapterRow) bool { return seen[r.Peer] > 1 })
	directIndex := make(map[string]int, len(direct))
	for i, row := range direct {
		directIndex[row.Peer] = i
	}
	var group []adapterRow
	for _, g := range groups {
		if !g.IsMember || g.IsBlocked || !validText(g.ID, 128) {
			continue
		}
		label := cleanLabel(g.Name)
		// Use only current membership of the verified ACI. A phone number
		// can be reassigned, and pending members are not in the group.
		if label != "" && !g.IsTerminated {
			for _, member := range g.Members {
				if aci, ok := canonicalACI(member.UUID); ok {
					if i, known := directIndex[aci]; known && (direct[i].SharedGroup == "" || label < direct[i].SharedGroup) {
						direct[i].SharedGroup = label
					}
				}
			}
		}
		if label == "" {
			label = "Signal group"
		}
		group = append(group, adapterRow{Peer: "group:" + g.ID, Label: label, Group: true})
	}
	// Pick the bounded window before applying activity; messaging a peer may
	// reorder the rows but must not evict another peer's existing grant.
	slices.SortFunc(direct, compareSignalRows)
	slices.SortFunc(group, compareSignalRows)
	rows := append(direct, group...)
	if len(rows) > maxChats {
		rows = rows[:maxChats]
	}
	if rows == nil {
		rows = []adapterRow{}
	}
	return rows, nil
}

func compareSignalRows(x, y adapterRow) int {
	if c := signalChatOrder(x.Group, x.LastActivity, x.Label, y.Group, y.LastActivity, y.Label); c != 0 {
		return c
	}
	return strings.Compare(x.Peer, y.Peer)
}

type signalContact struct {
	UUID           string `json:"uuid"`
	Number         string `json:"number"`
	Name           string `json:"name"`
	NickName       string `json:"nickName"`
	NickGiven      string `json:"nickGivenName"`
	NickFamily     string `json:"nickFamilyName"`
	Username       string `json:"username"`
	GivenName      string `json:"givenName"`
	FamilyName     string `json:"familyName"`
	IsArchived     bool   `json:"isArchived"`
	IsBlocked      bool   `json:"isBlocked"`
	IsHidden       bool   `json:"isHidden"`
	Unregistered   bool   `json:"unregistered"`
	ProfileSharing bool   `json:"profileSharing"`
	Profile        *struct {
		GivenName  string `json:"givenName"`
		FamilyName string `json:"familyName"`
	} `json:"profile"`
}

func (c signalContact) hints() ChatHints {
	var hints ChatHints
	if validNumber(c.Number) {
		hints.Number = c.Number
	}
	if c.Profile != nil {
		hints.ProfileName = cleanLabel(c.Profile.GivenName + " " + c.Profile.FamilyName)
	}
	return hints
}

// label is never a routing identity. Prefer the name from the person's own
// contact information before a nickname, the Signal profile or the number.
func (c signalContact) label() string {
	candidates := []string{c.Name, strings.TrimSpace(c.GivenName + " " + c.FamilyName), c.NickName, strings.TrimSpace(c.NickGiven + " " + c.NickFamily)}
	if c.Profile != nil {
		candidates = append(candidates, strings.TrimSpace(c.Profile.GivenName+" "+c.Profile.FamilyName))
	}
	if validNumber(c.Number) {
		candidates = append(candidates, c.Number)
	} else {
		// A numberless recipient may have only a public Signal username.
		candidates = append(candidates, c.Username)
	}
	for _, s := range candidates {
		if l := cleanLabel(s); l != "" {
			return l
		}
	}
	return ""
}

// cleanLabel drops control and format characters (bidirectional overrides
// included) and bounds the length at a rune boundary.
func cleanLabel(s string) string {
	if !utf8.ValidString(s) {
		return ""
	}
	var b strings.Builder
	for _, r := range s {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) {
			continue
		}
		if b.Len()+utf8.RuneLen(r) > 256 {
			break
		}
		b.WriteRune(r)
	}
	return strings.TrimSpace(b.String())
}

// send dispatches one text to one ACI and reports what signal-cli observed.
// It is called once per companion frame and never retried.
func (a *signalAdapter) send(c *signalRPC, account string, f adapterFrame) (outcome MessageOutcome) {
	deadline := time.Now().Add(signalSendBudget)
	outcome = MessageUnknown
	defer func() {
		_ = a.emit(adapterFrame{Event: "sent", ID: f.ID, Outcome: string(outcome)})
	}()
	peer, ok := canonicalACI(f.Peer)
	if f.Account != account || !ok || peer == account || !validText(f.Text, maxText) {
		outcome = MessageRejected
		return
	}
	if !a.peerStillOwnsNumber(c, peer, deadline) || time.Until(deadline) < signalMinSend {
		outcome = MessageRejected
		return
	}
	reply, err := c.call(time.Until(deadline), "send", map[string]any{"recipient": []string{peer}, "message": f.Text})
	switch {
	case errors.Is(err, errSignalNotWritten):
		outcome = MessageRejected
	case err != nil:
		outcome = MessageUnknown
	default:
		outcome = signalSendOutcome(reply, peer)
	}
	return outcome
}

// peerStillOwnsNumber guards against signal-cli's own fallback: when the
// server calls an ACI unregistered, the pinned send re-resolves the
// recipient's stored phone number and sends again to whoever holds it now.
// Before dispatch the adapter therefore refreshes the peer's row, and if it
// carries a number, checks through contact discovery that the number still
// belongs to this ACI. Anything unclear refuses the send; nothing has been
// dispatched yet. A small window between check and send remains, as does
// the cached result's lifetime.
func (a *signalAdapter) peerStillOwnsNumber(c *signalRPC, peer string, deadline time.Time) bool {
	a.checkMu.Lock()
	at, ok := a.checked[peer]
	a.checkMu.Unlock()
	if ok && time.Since(at) < signalPeerCheck {
		return true
	}
	remaining := func() time.Duration { return time.Until(deadline) - signalMinSend }
	if remaining() <= 0 {
		return false
	}
	var rows []signalContact
	if c.callInto(remaining(), "listContacts", map[string]any{"recipient": []string{peer}}, &rows) != nil {
		return false
	}
	var number string
	found := 0
	for _, r := range rows {
		if got, ok := canonicalACI(r.UUID); ok && got == peer {
			found++
			number = r.Number
			if r.Unregistered {
				return false
			}
		}
	}
	if found != 1 {
		return false
	}
	if number != "" {
		if !validNumber(number) || remaining() <= 0 {
			return false
		}
		var status []struct {
			Recipient    string  `json:"recipient"`
			UUID         *string `json:"uuid"`
			IsRegistered bool    `json:"isRegistered"`
		}
		if c.callInto(remaining(), "getUserStatus", map[string]any{"recipient": []string{number}}, &status) != nil || len(status) != 1 {
			return false
		}
		st := status[0]
		if st.Recipient != number || !st.IsRegistered || st.UUID == nil {
			return false
		}
		if got, ok := canonicalACI(*st.UUID); !ok || got != peer {
			return false
		}
	}
	a.checkMu.Lock()
	if a.checked == nil {
		a.checked = map[string]time.Time{}
	}
	a.checked[peer] = time.Now()
	a.checkMu.Unlock()
	return true
}

// signalSendOutcome classifies a send reply from the pinned signal-cli.
// Accepted needs exactly one result, for this recipient, of type SUCCESS.
// Not sent is claimed only where signal-cli refused before dispatch (a
// request or user error that carries no send results) or every result is a
// failure the server or local identity check decided. A network failure,
// an internal error or anything unrecognized is delivery unknown.
func signalSendOutcome(reply signalReply, peer string) MessageOutcome {
	type result struct {
		Recipient struct {
			UUID string `json:"uuid"`
		} `json:"recipientAddress"`
		Type string `json:"type"`
	}
	var body struct {
		Timestamp int64    `json:"timestamp"`
		Results   []result `json:"results"`
	}
	if reply.Error == nil {
		if json.Unmarshal(reply.Result, &body) != nil || len(body.Results) != 1 || body.Timestamp <= 0 {
			return MessageUnknown
		}
		r := body.Results[0]
		got, ok := canonicalACI(r.Recipient.UUID)
		if ok && got == peer && r.Type == "SUCCESS" {
			return MessageAccepted
		}
		return MessageUnknown
	}
	var data struct {
		Response *struct {
			Results []result `json:"results"`
		} `json:"response"`
	}
	if len(reply.Error.Data) > 0 && !bytes.Equal(reply.Error.Data, []byte("null")) {
		if json.Unmarshal(reply.Error.Data, &data) != nil {
			return MessageUnknown
		}
	}
	if data.Response == nil {
		switch reply.Error.Code {
		case -1, -32600, -32601, -32602:
			// Refused while parsing or resolving the request, before any
			// message was built; a dispatched send always carries results.
			return MessageRejected
		}
		return MessageUnknown
	}
	switch reply.Error.Code {
	case -1, -4, -5:
	default:
		return MessageUnknown
	}
	if len(data.Response.Results) == 0 {
		return MessageUnknown
	}
	for _, r := range data.Response.Results {
		switch r.Type {
		case "UNREGISTERED_FAILURE", "IDENTITY_FAILURE", "RATE_LIMIT_FAILURE", "INVALID_PRE_KEY_FAILURE":
		default:
			return MessageUnknown
		}
	}
	return MessageRejected
}

// Keep only bounded, in-memory timestamps. A clock supplied by a peer or
// a linked phone cannot pin a row in the future.
func recordSignalActivity(activity map[string]int64, peer string, at int64) {
	if at <= 0 {
		return
	}
	activity[peer] = max(activity[peer], min(at, time.Now().UnixMilli()))
	if len(activity) > 8*maxChats {
		var oldest string
		for k, v := range activity {
			if oldest == "" || v < activity[oldest] {
				oldest = k
			}
		}
		delete(activity, oldest)
	}
}

// signalPickerSync recognizes contact/group sync and plain outgoing direct
// messages from our own account. It never forwards sync message content.
func signalPickerSync(params json.RawMessage, sub int, account signalAccount) (peer string, at int64, refresh bool) {
	raw := signalEnvelope(params, sub, account)
	var env struct {
		SourceUUID string `json:"sourceUuid"`
		Sync       *struct {
			Type string `json:"type"`
			Sent *struct {
				Destination string          `json:"destinationUuid"`
				Timestamp   int64           `json:"timestamp"`
				Text        *string         `json:"message"`
				Group       json.RawMessage `json:"groupInfo"`
			} `json:"sentMessage"`
		} `json:"syncMessage"`
	}
	if json.Unmarshal(raw, &env) != nil || env.Sync == nil {
		return "", 0, false
	}
	if from, ok := canonicalACI(env.SourceUUID); !ok || from != account.ACI {
		return "", 0, false
	}
	if env.Sync.Type == "CONTACTS_SYNC" || env.Sync.Type == "GROUPS_SYNC" {
		return "", 0, true
	}
	s := env.Sync.Sent
	if s == nil || s.Timestamp <= 0 || s.Text == nil || *s.Text == "" || len(s.Group) != 0 {
		return "", 0, false
	}
	if aci, ok := canonicalACI(s.Destination); ok && aci != account.ACI {
		return aci, s.Timestamp, true
	}
	return "", 0, false
}

func signalEnvelope(params json.RawMessage, sub int, account signalAccount) json.RawMessage {
	var n struct {
		Subscription *int `json:"subscription"`
		Result       *struct {
			Account   string          `json:"account"`
			Envelope  json.RawMessage `json:"envelope"`
			Exception json.RawMessage `json:"exception"`
		} `json:"result"`
	}
	if json.Unmarshal(params, &n) != nil || n.Subscription == nil || *n.Subscription != sub || n.Result == nil {
		return nil
	}
	if n.Result.Account != account.Self || len(n.Result.Exception) > 0 && !bytes.Equal(n.Result.Exception, []byte("null")) {
		return nil
	}
	return n.Result.Envelope
}

// signalMessage turns one receive notification into a message frame, or
// drops it. Only a plain direct text from an ACI, for this account, under
// this subscription, with no attachment, group, sticker, reaction, edit,
// expiry or view-once, is eligible; any field the pinned schema does not
// list as harmless drops the envelope.
func signalMessage(params json.RawMessage, sub int, account signalAccount) (adapterFrame, bool) {
	raw := signalEnvelope(params, sub, account)
	var env map[string]json.RawMessage
	if json.Unmarshal(raw, &env) != nil {
		return adapterFrame{}, false
	}
	for k := range env {
		switch k {
		case "source", "sourceNumber", "sourceUuid", "sourceName", "sourceDevice", "timestamp",
			"serverReceivedTimestamp", "serverDeliveredTimestamp", "isUnidentifiedSender", "dataMessage":
		default:
			return adapterFrame{}, false
		}
	}
	var head struct {
		SourceUUID string `json:"sourceUuid"`
		Received   int64  `json:"serverReceivedTimestamp"`
	}
	if json.Unmarshal(raw, &head) != nil || head.Received <= 0 {
		return adapterFrame{}, false
	}
	peer, ok := canonicalACI(head.SourceUUID)
	if !ok || peer == account.ACI {
		return adapterFrame{}, false
	}
	var data map[string]json.RawMessage
	if raw, ok := env["dataMessage"]; !ok || json.Unmarshal(raw, &data) != nil {
		return adapterFrame{}, false
	}
	for k, v := range data {
		switch k {
		case "timestamp", "message", "hasProfileKey", "textStyles", "quote", "previews":
		case "expiresInSeconds":
			if string(v) != "0" {
				return adapterFrame{}, false
			}
		case "viewOnce", "isExpirationUpdate", "isEndSession", "isProfileKeyUpdate":
			if string(v) != "false" {
				return adapterFrame{}, false
			}
		case "mentions", "attachments", "contacts":
			if string(v) != "[]" && string(v) != "null" {
				return adapterFrame{}, false
			}
		default:
			return adapterFrame{}, false
		}
	}
	var text *string
	if json.Unmarshal(data["message"], &text) != nil || text == nil || !validText(*text, maxText) {
		return adapterFrame{}, false
	}
	return adapterFrame{Event: "message", Account: account.ACI, Peer: peer, Text: *text, SentAt: head.Received}, true
}

// canonicalACI accepts a UUID in either case and returns it lower-case with
// dashes; the ACI is the only routing identity for a Signal chat.
func canonicalACI(s string) (string, bool) {
	if len(s) != 36 {
		return "", false
	}
	b := []byte(strings.ToLower(s))
	for i, c := range b {
		switch i {
		case 8, 13, 18, 23:
			if c != '-' {
				return "", false
			}
		default:
			if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
				return "", false
			}
		}
	}
	if string(b) == "00000000-0000-0000-0000-000000000000" {
		return "", false
	}
	return string(b), true
}

func validNumber(s string) bool {
	if len(s) < 4 || len(s) > 20 || s[0] != '+' {
		return false
	}
	for _, c := range s[1:] {
		if c < '0' || c > '9' {
			return false
		}
	}
	return true
}

func validLinkURI(s string) bool {
	return strings.HasPrefix(s, "sgnl://linkdevice?") && validText(s, 2048) && !strings.ContainsFunc(s, func(r rune) bool {
		return r <= ' ' || r == 0x7f
	})
}

// writePinMark records the signal-cli version that opened this state.
func writePinMark(dir, version string) error {
	tmp := filepath.Join(dir, signalPinMark+".tmp")
	_ = os.Remove(tmp)
	f, err := os.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL|syscall.O_NOFOLLOW, 0o600)
	if err != nil {
		return err
	}
	_, werr := f.WriteString(version + "\n")
	serr := f.Sync()
	cerr := f.Close()
	if werr != nil || serr != nil || cerr != nil {
		_ = os.Remove(tmp)
		return ErrRefused
	}
	return os.Rename(tmp, filepath.Join(dir, signalPinMark))
}

// pinMarkNewer reports whether this state was last opened by a signal-cli
// newer than version. A missing mark is a state never opened by a session
// yet; an unreadable one is uncertain and is treated as newer.
func pinMarkNewer(dir, version string) (bool, error) {
	f, err := os.OpenFile(filepath.Join(dir, signalPinMark), os.O_RDONLY|syscall.O_NOFOLLOW, 0)
	if errors.Is(err, os.ErrNotExist) {
		return false, nil
	}
	if err != nil {
		return true, nil
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, 64))
	if err != nil {
		return true, nil
	}
	got, ok := parseVersion(strings.TrimSuffix(string(b), "\n"))
	want, wok := parseVersion(version)
	if !ok || !wok {
		return true, nil
	}
	return slices.Compare(got, want) > 0, nil
}

func parseVersion(s string) ([]int, bool) {
	parts := strings.Split(s, ".")
	if len(parts) < 3 || len(parts) > 4 {
		return nil, false
	}
	out := make([]int, 4)
	for i, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 || strconv.Itoa(n) != p {
			return nil, false
		}
		out[i] = n
	}
	return out, true
}

// signalRPC is one signal-cli jsonRpc child. Requests are matched to
// replies by id, because signal-cli answers concurrently and out of order,
// and interleaves receive notifications with replies.
type signalRPC struct {
	cmd   *exec.Cmd
	stdin io.WriteCloser
	notes chan json.RawMessage
	done  chan struct{}

	mu      sync.Mutex
	next    int64
	pending map[int64]chan signalReply
	dead    bool
}

type signalReply struct {
	Result json.RawMessage
	Error  *signalError
}

type signalError struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Data    json.RawMessage `json:"data"`
}

var (
	errSignalNotWritten = errors.New("request not written")
	errSignalLost       = errors.New("signal-cli ended or timed out")
)

func startSignalRPC(cli string, args []string, dir string, env []string) (*signalRPC, error) {
	cmd := exec.Command(cli, args...)
	cmd.Dir, cmd.Env = dir, env
	// signal-cli stays in the adapter's process group, so the companion's
	// group kill reaches it; the death signal covers an adapter crash.
	cmd.SysProcAttr = &syscall.SysProcAttr{Pdeathsig: syscall.SIGKILL}
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		return nil, err
	}
	c := &signalRPC{cmd: cmd, stdin: stdin, notes: make(chan json.RawMessage, 256), done: make(chan struct{}), pending: map[int64]chan signalReply{}}
	go c.read(stdout)
	return c, nil
}

func (c *signalRPC) read(stdout io.Reader) {
	defer func() {
		c.mu.Lock()
		c.dead = true
		pending := c.pending
		c.pending = map[int64]chan signalReply{}
		c.mu.Unlock()
		for _, ch := range pending {
			close(ch)
		}
		_ = c.cmd.Process.Kill()
		_ = c.cmd.Wait()
		close(c.done)
	}()
	s := bufio.NewScanner(stdout)
	s.Buffer(make([]byte, 64<<10), signalMaxLine)
	for s.Scan() {
		var msg struct {
			ID     json.RawMessage `json:"id"`
			Method string          `json:"method"`
			Params json.RawMessage `json:"params"`
			Result json.RawMessage `json:"result"`
			Error  *signalError    `json:"error"`
		}
		if json.Unmarshal(s.Bytes(), &msg) != nil {
			continue
		}
		if msg.Method != "" {
			if msg.Method == "receive" && len(msg.ID) == 0 {
				select {
				case c.notes <- append(json.RawMessage(nil), msg.Params...):
				default:
					// A full window drops text rather than stalling replies.
				}
			}
			continue
		}
		id, err := strconv.ParseInt(string(msg.ID), 10, 64)
		if err != nil {
			continue
		}
		c.mu.Lock()
		ch := c.pending[id]
		delete(c.pending, id)
		c.mu.Unlock()
		if ch != nil {
			ch <- signalReply{Result: msg.Result, Error: msg.Error}
		}
	}
	// EOF, a read error or an over-long line all end this child.
}

// call writes one request and waits for its reply. errSignalNotWritten
// means no byte of the request reached signal-cli.
func (c *signalRPC) call(timeout time.Duration, method string, params any) (signalReply, error) {
	req := map[string]any{"jsonrpc": "2.0", "method": method}
	if params != nil {
		req["params"] = params
	}
	ch := make(chan signalReply, 1)
	c.mu.Lock()
	if c.dead {
		c.mu.Unlock()
		return signalReply{}, errSignalNotWritten
	}
	c.next++
	id := c.next
	req["id"] = id
	b, err := json.Marshal(req)
	if err != nil {
		c.mu.Unlock()
		return signalReply{}, errSignalNotWritten
	}
	c.pending[id] = ch
	n, err := c.stdin.Write(append(b, '\n'))
	c.mu.Unlock()
	if err != nil {
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		if n == 0 {
			return signalReply{}, errSignalNotWritten
		}
		c.kill()
		return signalReply{}, errSignalLost
	}
	t := time.NewTimer(timeout)
	defer t.Stop()
	select {
	case r, ok := <-ch:
		if !ok {
			return signalReply{}, errSignalLost
		}
		return r, nil
	case <-t.C:
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		return signalReply{}, errSignalLost
	}
}

// callInto is call for requests whose error needs no classification.
func (c *signalRPC) callInto(timeout time.Duration, method string, params any, into any) error {
	r, err := c.call(timeout, method, params)
	if err != nil {
		return err
	}
	if r.Error != nil {
		return ErrRefused
	}
	return json.Unmarshal(r.Result, into)
}

// stop closes stdin so signal-cli finishes and saves, then kills it if it
// has not ended within grace.
func (c *signalRPC) stop(grace time.Duration) {
	_ = c.stdin.Close()
	select {
	case <-c.done:
	case <-time.After(grace):
		c.kill()
		<-c.done
	}
}

func (c *signalRPC) kill() {
	_ = c.cmd.Process.Kill()
}
