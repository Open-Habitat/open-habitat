package secrets

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type fakeMessageDevice struct {
	sends   []string
	closed  bool
	outcome MessageOutcome
}

func (d *fakeMessageDevice) Close() { d.closed = true }
func (d *fakeMessageDevice) Send(_ context.Context, account, peer, text string) MessageOutcome {
	d.sends = append(d.sends, fmt.Sprintf("%s/%s/%s", account, peer, text))
	return d.outcome
}

func setupMessageLink(t *testing.T, m *Messaging, app MessagingApp, device MessagingDevice) *MessagingLink {
	t.Helper()
	stage, err := m.Begin(app, "session")
	if err != nil {
		t.Fatal(err)
	}
	link, err := m.Complete(stage, "session", string(app)+"-account", []DirectChat{{Peer: "selected-peer", Label: "Selected"}, {Peer: "unselected-peer", Label: "Unselected"}}, device)
	if err != nil {
		t.Fatal(err)
	}
	return link
}

func TestMessagingSelectedUse(t *testing.T) {
	m := NewMessaging(true, true)
	signal := &fakeMessageDevice{outcome: MessageUnknown}
	whatsapp := &fakeMessageDevice{outcome: MessageAccepted}
	link := setupMessageLink(t, m, Signal, signal)
	other := setupMessageLink(t, m, WhatsApp, whatsapp)
	if m.Status(Signal) != MessagingEmpty || len(m.List(Signal)) != 0 {
		t.Fatal("link implicitly granted access")
	}
	before := time.Now()
	if err := m.Select(link, []string{"selected-peer"}); err != nil {
		t.Fatal(err)
	}
	if err := m.Select(other, []string{"selected-peer"}); err != nil {
		t.Fatal(err)
	}
	handle := m.List(Signal)[0].Handle
	m.Ingest(link, link.account, "selected-peer", "queued before selection", before)
	m.Ingest(link, link.account, "unselected-peer", "off policy", time.Now())
	m.Ingest(link, link.account, "selected-peer", "new content", time.Now())
	recent, err := m.Read(Signal, handle)
	if err != nil || len(recent) != 1 || recent[0].Text != "new content" || recent[0].Source != "external_message" {
		t.Fatalf("unexpected recent messages: %v %v", recent, err)
	}
	if m.Send(context.Background(), WhatsApp, handle, "hello") != MessageRejected || m.Send(context.Background(), Signal, "unselected-peer", "hello") != MessageRejected {
		t.Fatal("cross-app or raw peer send")
	}
	if m.Send(context.Background(), Signal, handle, "hello") != MessageUnknown || len(signal.sends) != 1 || signal.sends[0] != "signal-account/selected-peer/hello" || len(whatsapp.sends) != 0 {
		t.Fatal("incorrect dispatch or retry")
	}
	if err := m.Select(link, []string{"arbitrary"}); err == nil || len(m.List(Signal)) != 1 {
		t.Fatal("failed update was not atomic")
	}
	if err := m.Select(link, nil); err != nil {
		t.Fatal(err)
	}
	if err := m.Select(link, []string{"selected-peer"}); err != nil {
		t.Fatal(err)
	}
	if _, err := m.Read(Signal, handle); err == nil || m.Send(context.Background(), Signal, handle, "hello") != MessageRejected {
		t.Fatal("revoked handle became active")
	}
	if got, err := m.Read(Signal, m.List(Signal)[0].Handle); err != nil || len(got) != 0 {
		t.Fatal("deselection retained content")
	}
	m.UpdateChats(link, "wrong-account", []DirectChat{{Peer: "selected-peer", Label: "Selected"}})
	if !signal.closed || m.Status(Signal) != MessagingRelink || len(m.List(Signal)) != 0 || whatsapp.closed {
		t.Fatal("account change failed to fence exactly one app")
	}
}

func TestMessagingTransientRecovery(t *testing.T) {
	m := NewMessaging(true, false)
	d := &fakeMessageDevice{outcome: MessageUnknown}
	link := setupMessageLink(t, m, Signal, d)
	if err := m.Select(link, []string{"selected-peer", "unselected-peer"}); err != nil {
		t.Fatal(err)
	}
	handles := map[string]string{}
	for _, chat := range m.List(Signal) {
		handles[chat.Label] = chat.Handle
	}
	handle := handles["Selected"]
	m.Ingest(link, link.account, "selected-peer", "before loss", time.Now())
	if got := m.Send(context.Background(), Signal, handle, "one attempt"); got != MessageUnknown {
		t.Fatal(got)
	}
	paused := m.Pause(link)
	if paused == nil || d.closed || m.Status(Signal) != MessagingUnavailable || len(m.List(Signal)) != 0 {
		t.Fatal("pause did not fence the link without closing it")
	}
	if _, err := m.Read(Signal, handle); err == nil || m.Send(context.Background(), Signal, handle, "offline") != MessageRejected {
		t.Fatal("use survived transport loss")
	}
	chats := []DirectChat{{Peer: "selected-peer", Label: "Latest label"}}
	duringLoss := time.Now()
	if m.Recover(link, link.account, chats) != nil || m.Select(link, nil) == nil {
		t.Fatal("stale recovery or mutation during pause")
	}
	current := m.Recover(paused, link.account, chats)
	if current == nil || m.Status(Signal) != MessagingReady || d.closed || len(d.sends) != 1 {
		t.Fatal("same-account recovery failed or retried a send")
	}
	if chats := m.List(Signal); len(chats) != 1 || chats[0].Handle != handle || chats[0].Label != "Selected" {
		t.Fatal("recovery lost the surviving pick or kept a removed peer")
	}
	if _, err := m.Read(Signal, handles["Unselected"]); err == nil {
		t.Fatal("removed peer remains readable")
	}
	m.Ingest(link, link.account, "selected-peer", "late callback", time.Now())
	m.Ingest(current, link.account, "selected-peer", "outage backlog", duringLoss)
	m.Ingest(current, link.account, "selected-peer", "new content", time.Now())
	recent, err := m.Read(Signal, handle)
	if err != nil || len(recent) != 2 || recent[0].Text != "before loss" || recent[1].Text != "new content" {
		t.Fatalf("wrong recovery content: %v %v", recent, err)
	}
	if m.Send(context.Background(), Signal, handle, "new explicit send") != MessageUnknown || len(d.sends) != 2 {
		t.Fatal("recovered selection did not resume explicit sends")
	}
}

func TestMessagingWithdrawalDuringOutage(t *testing.T) {
	m := NewMessaging(true, false)
	d := &fakeMessageDevice{}
	link := setupMessageLink(t, m, Signal, d)
	if err := m.Select(link, []string{"selected-peer"}); err != nil {
		t.Fatal(err)
	}
	handle := m.List(Signal)[0].Handle
	m.Ingest(link, link.account, "selected-peer", "withdrawn content", time.Now())
	paused := m.Pause(link)
	if m.Select(paused, []string{"unselected-peer"}) == nil || m.Select(paused, nil) != nil {
		t.Fatal("paused link must allow revocation but not new grants")
	}
	chats := []DirectChat{{Peer: "selected-peer", Label: "Selected"}}
	current := m.Recover(paused, link.account, chats)
	if current == nil || d.closed || m.Status(Signal) != MessagingEmpty {
		t.Fatal("recovery restored a withdrawn pick or destroyed the link")
	}
	if err := m.Select(current, []string{"selected-peer"}); err != nil {
		t.Fatal(err)
	}
	picked := m.List(Signal)[0].Handle
	if messages, err := m.Read(Signal, picked); picked == handle || err != nil || len(messages) != 0 {
		t.Fatal("reselection restored a withdrawn handle or content")
	}
	m.Lost(link, MessagingConflict)
	if !d.closed || m.Status(Signal) != MessagingConflict || len(m.List(Signal)) != 0 {
		t.Fatal("late terminal evidence for this device did not revoke recovered access")
	}
}

func TestMessagingRecoveryCannotOverrideAccountOrDisconnect(t *testing.T) {
	for _, disconnect := range []bool{false, true} {
		m := NewMessaging(true, false)
		d := &fakeMessageDevice{}
		link := setupMessageLink(t, m, Signal, d)
		paused := m.Pause(link)
		account, want := "different-account", MessagingRelink
		if disconnect {
			m.Disconnect(Signal)
			account, want = link.account, MessagingUnlinked
		}
		if got := m.Recover(paused, account, nil); got != nil || !d.closed || m.Status(Signal) != want {
			t.Fatalf("recovery crossed withdrawal/account fence (disconnect=%v)", disconnect)
		}
	}
}

func TestMessagingStagedAndLateResults(t *testing.T) {
	m := NewMessaging(true, false)
	if m.Status(WhatsApp) != MessagingUnsupported {
		t.Fatal("unsupported app appeared ready")
	}
	old, err := m.Begin(Signal, "old-session")
	if err != nil {
		t.Fatal(err)
	}
	newer, err := m.Begin(Signal, "new-session")
	if err != nil {
		t.Fatal(err)
	}
	m.CancelStage(Signal, "old-session", old)
	d := &fakeMessageDevice{}
	if _, err := m.Complete(old, "old-session", "account", nil, d); err == nil || !d.closed {
		t.Fatal("stale attempt installed or leaked a device")
	}
	live := &fakeMessageDevice{}
	first, err := m.Complete(newer, "new-session", "account", nil, live)
	if err != nil {
		t.Fatal(err)
	}
	m.Disconnect(Signal)
	if !live.closed {
		t.Fatal("disconnect did not reap")
	}
	second := setupMessageLink(t, m, Signal, &fakeMessageDevice{})
	m.Lost(first, MessagingRelink)
	if m.Status(Signal) != MessagingEmpty || m.Select(first, nil) == nil || m.Select(second, nil) != nil {
		t.Fatal("old generation affected new link")
	}
	stage, err := m.Begin(WhatsApp, "session")
	if stage != nil || err == nil {
		t.Fatal("unsupported app began staging")
	}
}

func TestMessagingUseDoesNotExposeControlOrRawRPC(t *testing.T) {
	m := NewMessaging(true, true)
	link := setupMessageLink(t, m, Signal, &fakeMessageDevice{})
	if err := m.Select(link, []string{"selected-peer"}); err != nil {
		t.Fatal(err)
	}
	handler := m.useHandler()
	for _, tc := range []struct {
		path, body string
		status     int
	}{
		{messagingUsePath, `{"app":"signal","operation":"list_chats"}`, 200},
		{messagingUsePath, `{"app":"signal","operation":"select","handle":"selected-peer"}`, 400},
		{messagingUsePath, `{"app":"signal","operation":"list_chats","account":"spoofed"}`, 400},
		{messagingUsePath, `{"app":"signal","operation":"list_chats"} {}`, 400},
		{"/v1/status", `{}`, 404},
	} {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, tc.path, strings.NewReader(tc.body)))
		if rec.Code != tc.status || strings.Contains(rec.Body.String(), "selected-peer") || strings.Contains(rec.Body.String(), "Unselected") {
			t.Errorf("%s: %d %q", tc.path, rec.Code, rec.Body.String())
		}
	}
}

func TestMessagingInvalidEventCannotConcealAccountMismatch(t *testing.T) {
	m := NewMessaging(true, false)
	d := &fakeMessageDevice{}
	link := setupMessageLink(t, m, Signal, d)
	m.Ingest(link, "different-account", "unselected-peer", "", time.Now())
	if !d.closed || m.Status(Signal) != MessagingRelink {
		t.Fatal("invalid text concealed a different account")
	}
}

type heldMessageDevice struct{ start, release chan struct{} }

func (*heldMessageDevice) Close() {}
func (d *heldMessageDevice) Send(ctx context.Context, _, _, _ string) MessageOutcome {
	select {
	case d.start <- struct{}{}:
	default:
	}
	select {
	case <-d.release:
		return MessageAccepted
	case <-ctx.Done():
		return MessageUnknown
	}
}

func TestMessagingSendRejectsContentionWithoutQueueing(t *testing.T) {
	m := NewMessaging(true, false)
	d := &heldMessageDevice{start: make(chan struct{}, 1), release: make(chan struct{})}
	link := setupMessageLink(t, m, Signal, d)
	if err := m.Select(link, []string{"selected-peer"}); err != nil {
		t.Fatal(err)
	}
	handle := m.List(Signal)[0].Handle
	first := make(chan MessageOutcome, 1)
	go func() { first <- m.Send(context.Background(), Signal, handle, "first") }()
	defer close(d.release)
	select {
	case <-d.start:
	case <-time.After(time.Second):
		t.Fatal("first send never dispatched")
	}
	second := make(chan MessageOutcome, 1)
	go func() { second <- m.Send(context.Background(), Signal, handle, "second") }()
	select {
	case outcome := <-second:
		if outcome != MessageRejected {
			t.Fatal(outcome)
		}
	case <-time.After(time.Second):
		t.Fatal("second send waited instead of refusing contention")
	}
}
