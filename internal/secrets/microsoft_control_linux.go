//go:build linux

package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"time"
)

const (
	microsoftControlPrefix   = "/v1/microsoft/"
	microsoftControlDeadline = 75 * time.Second
)

// Connection states for Settings.
const (
	MicrosoftReady          = "ready"
	MicrosoftSignInRequired = "sign_in_required"
	// MicrosoftBlocked is a connection whose state could not be read or
	// stored. It does nothing until the person changes or disconnects it.
	MicrosoftBlocked = "blocked"
)

// MicrosoftConnectionView is a connection as the gateway sees it. Client is
// an application identifier, for comparing with the operator's current one.
type MicrosoftConnectionView struct {
	ID         string   `json:"id"`
	Tenant     string   `json:"tenant_id"`
	Client     string   `json:"client_id"`
	Address    string   `json:"address"`
	State      string   `json:"state"`
	Granted    []string `json:"granted"`
	Allowed    []string `json:"allowed"`
	New        []string `json:"new"` // came after the person last chose
	Generation string   `json:"generation"`
}

// MicrosoftCall is one typed Settings operation on person's companion.
type MicrosoftCall struct {
	Operation string `json:"-"` // status | begin | complete | allow | disconnect
	// begin and complete
	Session  string `json:"session,omitempty"`
	Tenant   string `json:"tenant_id,omitempty"`
	Client   string `json:"client_id,omitempty"`
	Redirect string `json:"redirect_uri,omitempty"`
	Flow     string `json:"flow,omitempty"`
	Code     string `json:"code,omitempty"`
	// allow and disconnect
	Connection string   `json:"connection,omitempty"`
	Generation string   `json:"generation,omitempty"`
	Allowed    []string `json:"allowed,omitempty"`
}

// MicrosoftReply is the companion's control answer: connections, or what the
// gateway needs to send the browser to Microsoft, or why a sign-in failed.
type MicrosoftReply struct {
	Connections []MicrosoftConnectionView `json:"connections"`
	Flow        string                    `json:"flow,omitempty"`
	Challenge   string                    `json:"challenge,omitempty"`
	Nonce       string                    `json:"nonce,omitempty"`
	Reason      string                    `json:"reason,omitempty"`
}

// shape is the one set of fields each operation carries.
func (c MicrosoftCall) shape() bool {
	want := MicrosoftCall{Operation: c.Operation}
	switch c.Operation {
	case "status":
	case "begin":
		want.Session, want.Tenant, want.Client, want.Redirect = c.Session, c.Tenant, c.Client, c.Redirect
	case "complete":
		want.Session, want.Flow, want.Code = c.Session, c.Flow, c.Code
		if !validSession(c.Session) || !hexID(c.Flow) || len(c.Code) > 8<<10 || !microsoftCode.MatchString(c.Code) {
			return false
		}
	case "allow":
		want.Connection, want.Generation, want.Allowed = c.Connection, c.Generation, c.Allowed
		if !hexID(c.Connection) || !hexID(c.Generation) {
			return false
		}
	case "disconnect":
		want.Connection = c.Connection
		if !hexID(c.Connection) {
			return false
		}
	default:
		return false
	}
	return c.Session == want.Session && c.Tenant == want.Tenant && c.Client == want.Client && c.Redirect == want.Redirect && c.Flow == want.Flow &&
		c.Code == want.Code && c.Connection == want.Connection && c.Generation == want.Generation && slices.Equal(c.Allowed, want.Allowed)
}

var (
	microsoftCode   = regexp.MustCompile(`^[\x21-\x7e]+$`)
	microsoftSecret = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
)

func (h *MicrosoftHost) controlHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		var c MicrosoftCall
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
		d.DisallowUnknownFields()
		if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.ForceQuery || d.Decode(&c) != nil || d.Decode(new(json.RawMessage)) != io.EOF {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		c.Operation = strings.TrimPrefix(r.URL.Path, microsoftControlPrefix)
		if !c.shape() {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		extendDeadlines(w, microsoftControlDeadline)
		ctx, cancel := context.WithTimeout(r.Context(), microsoftControlDeadline-5*time.Second)
		defer cancel()
		var reply MicrosoftReply
		var err error
		switch c.Operation {
		case "begin":
			reply.Flow, reply.Challenge, reply.Nonce, err = h.begin(c.Session, c.Tenant, c.Client, c.Redirect)
		case "complete":
			err = h.complete(ctx, c.Session, c.Flow, c.Code)
			var reason microsoftSignInError
			if errors.As(err, &reason) {
				reply.Reason, err = string(reason), nil
			}
		case "allow":
			if c.Allowed == nil {
				c.Allowed = []string{} // everything off arrives as an absent list
			}
			err = h.allow(c.Connection, c.Generation, c.Allowed)
		case "disconnect":
			err = h.disconnect(c.Connection)
		}
		switch {
		case errors.Is(err, errMicrosoftUnavailable):
			// The change could not be stored; the connection is blocked.
			http.Error(w, "not stored", http.StatusServiceUnavailable)
			return
		case err != nil:
			http.Error(w, "refused", http.StatusConflict)
			return
		}
		reply.Connections = h.views()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(reply)
	})
}

// ErrMicrosoftRefused is the companion's answer that a change was not
// applied because the view it was made from is out of date.
var ErrMicrosoftRefused = errors.New("microsoft change refused")

// CallMicrosoftControl performs c on person's companion and returns its
// bounded, validated answer.
func CallMicrosoftControl(ctx context.Context, person string, personUID int, c MicrosoftCall) (MicrosoftReply, error) {
	if !c.shape() {
		return MicrosoftReply{}, ErrRefused
	}
	body, err := json.Marshal(c)
	if err != nil {
		return MicrosoftReply{}, ErrRefused
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://companion"+microsoftControlPrefix+c.Operation, bytes.NewReader(body))
	if err != nil {
		return MicrosoftReply{}, ErrRefused
	}
	resp, err := controlRoundTrip(ctx, person, personUID, req)
	if err != nil {
		return MicrosoftReply{}, ErrRefused
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusConflict {
		return MicrosoftReply{}, ErrMicrosoftRefused
	}
	if resp.StatusCode != http.StatusOK {
		return MicrosoftReply{}, ErrRefused
	}
	return decodeMicrosoftReply(resp.Body, c.Operation)
}

func decodeMicrosoftReply(r io.Reader, operation string) (MicrosoftReply, error) {
	const limit = 256 << 10
	b, err := io.ReadAll(io.LimitReader(r, limit+1))
	var reply MicrosoftReply
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if err != nil || len(b) > limit || d.Decode(&reply) != nil || reply.Connections == nil || len(reply.Connections) > maxMicrosoftConns {
		return MicrosoftReply{}, ErrRefused
	}
	begun := hexID(reply.Flow) && microsoftSecret.MatchString(reply.Challenge) && microsoftSecret.MatchString(reply.Nonce)
	if operation == "begin" && !begun || operation != "begin" && reply.Flow+reply.Challenge+reply.Nonce != "" {
		return MicrosoftReply{}, ErrRefused
	}
	switch reply.Reason {
	case "":
	case MicrosoftSignInExpired, MicrosoftSignInApplication, MicrosoftSignInMismatch, MicrosoftSignInUnavailable, MicrosoftSignInFailed, MicrosoftSignInSiteLimit:
		if operation != "complete" {
			return MicrosoftReply{}, ErrRefused
		}
	default:
		return MicrosoftReply{}, ErrRefused
	}
	for _, c := range reply.Connections {
		unreadable := c.State == MicrosoftBlocked && c.Tenant == "" && c.Client == "" && c.Address == "" && c.Generation == ""
		if !hexID(c.ID) || !validMicrosoftSwitches(c.Granted) || !validMicrosoftChoice(c.Allowed) || !validMicrosoftSwitches(c.New) || !slices.Contains([]string{MicrosoftReady, MicrosoftSignInRequired, MicrosoftBlocked}, c.State) ||
			!unreadable && (!microsoftGUID.MatchString(c.Tenant) || !microsoftGUID.MatchString(c.Client) || !microsoftText(c.Address) || len(c.Address) > 254 || !hexID(c.Generation)) {
			return MicrosoftReply{}, ErrRefused
		}
	}
	return reply, nil
}
