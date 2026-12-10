package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"strconv"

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
