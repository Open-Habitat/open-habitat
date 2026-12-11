package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"strconv"
	"time"

	"github.com/open-habitat/open-habitat/internal/udssecure"
)

// controlRoundTrip sends one new request to the person's fixed,
// systemd-owned control listener. No headers, cookies, selectors or body
// from a browser cross this boundary; callers build every request here.
func controlRoundTrip(ctx context.Context, person string, personUID int, req *http.Request) (*http.Response, error) {
	account := Account(person)
	if account == "" || personUID <= 0 {
		return nil, ErrRefused
	}
	owner, err := lookup(account)
	if err != nil {
		return nil, ErrRefused
	}
	uid, err := strconv.Atoi(owner.Uid)
	path := SocketPath(person)
	if err != nil || uid == personUID || udssecure.Companion(path, uid) != nil {
		return nil, ErrRefused
	}
	dialer := net.Dialer{}
	transport := &http.Transport{
		DisableKeepAlives:      true,
		DisableCompression:     true,
		MaxResponseHeaderBytes: maxHeaders,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			conn, err := dialer.DialContext(ctx, "unix", path)
			if err != nil {
				return nil, ErrRefused
			}
			// PID 1 binds this listener, even though its pathname is chowned to
			// the companion. Do not speak HTTP to a person-owned replacement.
			if peerUID(conn.(*net.UnixConn)) != 0 {
				conn.Close()
				return nil, ErrRefused
			}
			return conn, nil
		},
	}
	resp, err := transport.RoundTrip(req.WithContext(ctx))
	if err != nil {
		return nil, ErrRefused
	}
	return resp, nil
}

// ReadControlStatus reads the companion's status.
func ReadControlStatus(ctx context.Context, person string, personUID int) (ControlStatus, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://companion/v1/status", nil)
	if err != nil {
		return ControlStatus{}, ErrRefused
	}
	resp, err := controlRoundTrip(ctx, person, personUID, req)
	if err != nil {
		return ControlStatus{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ControlStatus{}, ErrRefused
	}
	return DecodeStatus(resp.Body, true)
}

// ReadMicrosoftPending lists the guarded Microsoft calls waiting for the
// person's decision in their companion. The gateway, not the companion,
// decides which of them the asking session may see.
func ReadMicrosoftPending(ctx context.Context, person string, personUID int) ([]MicrosoftPending, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://companion/v1/microsoft/pending", nil)
	if err != nil {
		return nil, ErrRefused
	}
	resp, err := controlRoundTrip(ctx, person, personUID, req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, ErrRefused
	}
	return DecodePending(resp.Body)
}

// DecodePending bounds the listing and admits only well-formed entries.
func DecodePending(r io.Reader) ([]MicrosoftPending, error) {
	b, err := io.ReadAll(io.LimitReader(r, maxPendingReply+1))
	if err != nil || len(b) > maxPendingReply {
		return nil, ErrRefused
	}
	var list MicrosoftPendingList
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&list) != nil || dec.More() || list.Version != 1 || list.Pending == nil || len(list.Pending) > maxPending {
		return nil, ErrRefused
	}
	for _, p := range list.Pending {
		if p.ID == "" || p.Account == "" || p.Generation == "" || p.Conversation == "" || p.Tool == "" || p.Digest == "" || !json.Valid(p.Params) || p.Expires.IsZero() {
			return nil, ErrRefused
		}
	}
	return list.Pending, nil
}

// DecideMicrosoft sends one decision. Only nil means the companion took it;
// ErrDecisionExpired and ErrDecisionRefused mean the call was not made.
func DecideMicrosoft(ctx context.Context, person string, personUID int, d MicrosoftDecision) error {
	body, err := json.Marshal(d)
	if err != nil || len(body) > maxDecision {
		return ErrRefused
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://companion/v1/microsoft/decide", bytes.NewReader(body))
	if err != nil {
		return ErrRefused
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := controlRoundTrip(ctx, person, personUID, req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	var reply struct {
		Version int    `json:"version"`
		Outcome string `json:"outcome"`
	}
	if json.NewDecoder(io.LimitReader(resp.Body, 1024)).Decode(&reply) != nil || reply.Version != 1 {
		return ErrRefused
	}
	switch {
	case resp.StatusCode == http.StatusOK && reply.Outcome == DecisionDone:
		return nil
	case resp.StatusCode == http.StatusConflict && reply.Outcome == DecisionExpired:
		return ErrDecisionExpired
	case resp.StatusCode == http.StatusConflict && reply.Outcome == DecisionRefused:
		return ErrDecisionRefused
	}
	return ErrRefused
}

// ErrMessagingRefused is the companion's answer that a link or selection
// change was not applied: a replaced device, a stale Settings view or an
// app without a qualified adapter. The caller re-reads status.
var ErrMessagingRefused = errors.New("messaging change refused")

// MessagingCall is one typed Settings operation on person's companion.
// Session is the gateway's opaque binding of the Settings session.
type MessagingCall struct {
	App        MessagingApp
	Operation  string // status | link | pairing | cancel | select | disconnect | session-end
	Session    string
	Generation string
	Chats      []string
}

// CallMessagingControl performs c and returns the companion's bounded,
// validated view. session-end returns a zero reply.
func CallMessagingControl(ctx context.Context, person string, personUID int, c MessagingCall) (MessagingControlReply, error) {
	path := messagingControlPrefix + string(c.App) + "/" + c.Operation
	switch c.Operation {
	case "status", "link", "pairing", "cancel", "disconnect":
		if c.Generation != "" || c.Chats != nil {
			return MessagingControlReply{}, ErrRefused
		}
	case "select":
		if c.Chats == nil {
			c.Chats = []string{}
		}
	case "session-end":
		path = messagingControlPrefix + "session-end"
	default:
		return MessagingControlReply{}, ErrRefused
	}
	if c.Operation != "session-end" && c.App != Signal && c.App != WhatsApp || !validSession(c.Session) {
		return MessagingControlReply{}, ErrRefused
	}
	body, err := json.Marshal(messagingControlRequest{Session: c.Session, Generation: c.Generation, Chats: c.Chats})
	if err != nil {
		return MessagingControlReply{}, ErrRefused
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://companion"+path, bytes.NewReader(body))
	if err != nil {
		return MessagingControlReply{}, ErrRefused
	}
	resp, err := controlRoundTrip(ctx, person, personUID, req)
	if err != nil {
		return MessagingControlReply{}, ErrRefused
	}
	defer resp.Body.Close()
	switch {
	case c.Operation == "session-end" && resp.StatusCode == http.StatusNoContent:
		return MessagingControlReply{}, nil
	case resp.StatusCode == http.StatusConflict:
		return MessagingControlReply{}, ErrMessagingRefused
	case resp.StatusCode != http.StatusOK || c.Operation == "session-end":
		return MessagingControlReply{}, ErrRefused
	}
	return DecodeMessagingReply(resp.Body, c.App)
}

// DecodeMessagingReply bounds and validates a companion reply so only the
// closed vocabulary reaches the browser.
func DecodeMessagingReply(r io.Reader, app MessagingApp) (MessagingControlReply, error) {
	// 128 bounded labels can triple (or more) when JSON escapes them.
	const limit = 256 << 10
	b, err := io.ReadAll(io.LimitReader(r, limit+1))
	if err != nil || len(b) > limit {
		return MessagingControlReply{}, ErrRefused
	}
	var reply MessagingControlReply
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&reply) != nil || reply.Version != 1 || reply.App != app || len(reply.Chats) > maxChats {
		return MessagingControlReply{}, ErrRefused
	}
	switch reply.State {
	case MessagingDisabled, MessagingUnsupported, MessagingUnlinked, MessagingLinking, MessagingEmpty, MessagingReady, MessagingUnavailable, MessagingRelink, MessagingConflict:
	default:
		return MessagingControlReply{}, ErrRefused
	}
	if reply.Generation != "" && !hexID(reply.Generation) || (reply.Pairing == "") != (reply.ExpiresAt == nil) || reply.Pairing != "" && (!validText(reply.Pairing, 2048) || reply.State != MessagingLinking) {
		return MessagingControlReply{}, ErrRefused
	}
	if reply.ExpiresAt != nil && reply.ExpiresAt.After(time.Now().Add(linkTTL+time.Minute)) {
		return MessagingControlReply{}, ErrRefused
	}
	for _, c := range reply.Chats {
		if !hexID(c.ID) || !validText(c.Label, 256) || !validChatActivity(c.LastActivity) || reply.Generation == "" {
			return MessagingControlReply{}, ErrRefused
		}
	}
	if reply.Chats == nil {
		reply.Chats = []SettingsChat{}
	}
	return reply, nil
}

func hexID(s string) bool {
	if len(s) != 32 {
		return false
	}
	for _, c := range s {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return false
		}
	}
	return true
}

// ErrMicrosoftRefused is the companion's answer that a connection change was
// not made: another session's sign-in runs, a cache is being written, or the
// request named nothing it holds. The caller re-reads status.
var ErrMicrosoftRefused = errors.New("microsoft change refused")

// MicrosoftCall is one Settings operation on the person's held Microsoft
// connections. Session is the gateway's opaque binding of the Settings
// session.
type MicrosoftCall struct {
	Operation  string // status | signin | cancel | disconnect | session-end
	Session    string
	Connection string
	Level      string
}

// CallMicrosoftControl performs c and returns the companion's bounded,
// validated view. session-end returns a zero reply.
func CallMicrosoftControl(ctx context.Context, person string, personUID int, c MicrosoftCall) (MicrosoftControlReply, error) {
	switch c.Operation {
	case "status", "cancel", "session-end":
		if c.Connection != "" || c.Level != "" {
			return MicrosoftControlReply{}, ErrRefused
		}
	case "signin":
		if _, _, ok := splitMicrosoftName(c.Connection); !ok || !validMicrosoftLevel(c.Level) {
			return MicrosoftControlReply{}, ErrRefused
		}
	case "disconnect":
		if _, _, ok := splitMicrosoftName(c.Connection); !ok || c.Level != "" {
			return MicrosoftControlReply{}, ErrRefused
		}
	default:
		return MicrosoftControlReply{}, ErrRefused
	}
	if !validSession(c.Session) {
		return MicrosoftControlReply{}, ErrRefused
	}
	body, err := json.Marshal(microsoftControlRequest{Session: c.Session, Connection: c.Connection, Level: c.Level})
	if err != nil {
		return MicrosoftControlReply{}, ErrRefused
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://companion"+microsoftControlPrefix+c.Operation, bytes.NewReader(body))
	if err != nil {
		return MicrosoftControlReply{}, ErrRefused
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := controlRoundTrip(ctx, person, personUID, req)
	if err != nil {
		return MicrosoftControlReply{}, ErrRefused
	}
	defer resp.Body.Close()
	switch {
	case c.Operation == "session-end" && resp.StatusCode == http.StatusNoContent:
		return MicrosoftControlReply{}, nil
	case resp.StatusCode == http.StatusConflict:
		return MicrosoftControlReply{}, ErrMicrosoftRefused
	case resp.StatusCode != http.StatusOK || c.Operation == "session-end":
		return MicrosoftControlReply{}, ErrRefused
	}
	return DecodeMicrosoftReply(resp.Body)
}

// maxMicrosoftConnections bounds the connections a reply may list.
const maxMicrosoftConnections = maxHeldConnections

// DecodeMicrosoftReply bounds and validates a companion reply so only the
// closed vocabulary, names and the sign-in code reach the browser.
func DecodeMicrosoftReply(r io.Reader) (MicrosoftControlReply, error) {
	const limit = 64 << 10
	b, err := io.ReadAll(io.LimitReader(r, limit+1))
	if err != nil || len(b) > limit {
		return MicrosoftControlReply{}, ErrRefused
	}
	var reply MicrosoftControlReply
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&reply) != nil || d.More() || reply.Version != 1 || reply.Connections == nil || len(reply.Connections) > maxMicrosoftConnections {
		return MicrosoftControlReply{}, ErrRefused
	}
	for _, c := range reply.Connections {
		if _, _, ok := splitMicrosoftName(c.Name); !ok || !validMicrosoftLevel(c.Level) || c.State != ConnectionReady && c.State != ConnectionUnavailable && c.State != ConnectionSignInRequired {
			return MicrosoftControlReply{}, ErrRefused
		}
	}
	if s := reply.SignIn; s != nil {
		switch s.State {
		case SignInBusy:
			if *s != (MicrosoftSignInView{State: SignInBusy}) {
				return MicrosoftControlReply{}, ErrRefused
			}
			return reply, nil
		case SignInStarting, SignInWaiting, SignInCompleting, SignInDone, SignInFailed:
		default:
			return MicrosoftControlReply{}, ErrRefused
		}
		if _, _, ok := splitMicrosoftName(s.Connection); !ok || !validMicrosoftLevel(s.Level) {
			return MicrosoftControlReply{}, ErrRefused
		}
		waiting := s.State == SignInWaiting
		if waiting != (s.UserCode != "") || waiting != (s.URI != "") || waiting != (s.ExpiresAt != nil) || (s.Reason != "") != (s.State == SignInFailed) {
			return MicrosoftControlReply{}, ErrRefused
		}
		if waiting && (!microsoftUserCode.MatchString(s.UserCode) || !microsoftVerification[s.URI] || s.ExpiresAt.After(time.Now().Add(16*time.Minute))) {
			return MicrosoftControlReply{}, ErrRefused
		}
		switch s.Reason {
		case "", ReasonDeclined, ReasonExpired, ReasonConsentRequired, ReasonAccountMismatch, ReasonNothingGranted, ReasonApplication, ReasonFailed:
		default:
			return MicrosoftControlReply{}, ErrRefused
		}
	}
	return reply, nil
}

// CallEgressControl performs one static-key route operation on person's
// companion: "status", "disconnect", or "key" with the new key, which
// travels only in this request's body and is never returned.
func CallEgressControl(ctx context.Context, person string, personUID int, route, op, key string) (EgressState, error) {
	if route != braveSearch.Name {
		return "", ErrRefused
	}
	var body []byte
	switch op {
	case "status", "disconnect":
		if key != "" {
			return "", ErrRefused
		}
	case "key":
		if !staticKeyShape.MatchString(key) {
			return "", ErrRefused
		}
		var err error
		if body, err = json.Marshal(egressKeyRequest{Key: key}); err != nil {
			return "", ErrRefused
		}
	default:
		return "", ErrRefused
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://companion"+egressPrefix+route+"/"+op, bytes.NewReader(body))
	if err != nil {
		return "", ErrRefused
	}
	resp, err := controlRoundTrip(ctx, person, personUID, req)
	if err != nil {
		return "", ErrRefused
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", ErrRefused
	}
	var reply EgressReply
	d := json.NewDecoder(io.LimitReader(resp.Body, 4<<10))
	d.DisallowUnknownFields()
	if d.Decode(&reply) != nil || reply.Version != 1 || reply.Route != route {
		return "", ErrRefused
	}
	switch reply.State {
	case EgressAbsent, EgressReady, EgressUnavailable:
		return reply.State, nil
	}
	return "", ErrRefused
}
