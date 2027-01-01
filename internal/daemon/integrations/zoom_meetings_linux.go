//go:build linux

package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"golang.org/x/sys/unix"
)

var (
	zoomMeetingID     = regexp.MustCompile(`^[1-9][0-9]{0,18}$`)
	zoomRequestKey    = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_.:-]{7,127}$`)
	zoomLink          = regexp.MustCompile(`(?i)https?://[^\s<>"']+`)
	errZoomOutcome    = errors.New("Zoom creation outcome is unknown. Use list-meetings and show-meeting to look for the meeting. An empty list does not prove creation failed. Ask the person to identify it if needed; do not create again with a new key.")
	errZoomNotOwned   = errors.New("This meeting is not available as one of your own Zoom meetings.")
	errZoomGuard      = errors.New("Deleting a Zoom meeting needs the person's approval in a Habitat browser conversation. No deletion was made.")
	errZoomInput      = errors.New("Check the Zoom tool's required arguments and their formats.")
	errZoomDenied     = errors.New("Zoom refused this operation. Check your meeting permissions in Zoom before trying again.")
	errZoomBadRequest = errors.New("Zoom rejected the request. Check the meeting details and the account’s meeting limits. No meeting was created by this request.")
	errZoomRate       = errors.New("Zoom is limiting requests. Wait before making another request.")
	errZoomCall       = errors.New("Zoom did not complete the request. Check the connection in Settings and try a read again.")
	errZoomRenew      = errors.New("Renew the Zoom sign-in in Settings → Data for agents before using it again.")
)

func zoomSchema(required []string, stringsNames ...string) map[string]any {
	props := map[string]any{}
	for _, n := range stringsNames {
		props[n] = map[string]string{"type": "string"}
	}
	if _, ok := props["timezone"]; ok {
		props["duration"] = map[string]any{"type": "integer", "minimum": 1, "maximum": 1440}
	}
	return map[string]any{"type": "object", "properties": props, "required": required, "additionalProperties": false}
}

var zoomTools = []msmcp.LocalTool{
	{Name: "create-meeting", Description: "Create one private, one-off Zoom meeting. No invitation is sent. Reuse the same request_key for the same request, including after a lost reply. start_time is RFC3339 with an offset, timezone is an IANA name, duration is minutes.", InputSchema: zoomSchema([]string{"request_key", "topic", "start_time", "timezone", "duration"}, "request_key", "topic", "start_time", "timezone")},
	{Name: "list-meetings", Description: "List your upcoming Zoom meetings. Continue with the returned page token until absent.", InputSchema: zoomSchema([]string{}, "page_token")},
	{Name: "show-meeting", Description: "Show one of your own Zoom meetings, including guest invitation text.", InputSchema: zoomSchema([]string{"meeting_id"}, "meeting_id")},
	{Name: "delete-meeting", Description: "Delete one of your own Zoom meetings. Requires the person's approval in a Habitat browser conversation.", InputSchema: zoomSchema([]string{"meeting_id"}, "meeting_id")},
}

// The provider's host URL has a different authority from the guest URL. Decode
// only what we use, never serialize a provider object to MCP.
type zoomMeeting struct {
	ID       json.Number `json:"id"`
	Host     string      `json:"host_id"`
	Topic    string      `json:"topic"`
	Start    string      `json:"start_time"`
	TZ       string      `json:"timezone"`
	Duration int         `json:"duration"`
	Join     string      `json:"join_url"`
	Password string      `json:"password"`
	StartURL string      `json:"start_url"`
}

type zoomGuestMeeting struct {
	ID         string `json:"meeting_id"`
	Topic      string `json:"topic"`
	Start      string `json:"start_time"`
	TZ         string `json:"timezone"`
	Duration   int    `json:"duration"`
	Join       string `json:"join_url,omitempty"`
	Password   string `json:"passcode,omitempty"`
	Invitation string `json:"invitation,omitempty"`
	Notice     string `json:"notice,omitempty"`
}

func isZoomJoin(s string) bool {
	u, err := url.Parse(s)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Fragment != "" || u.Port() != "" {
		return false
	}
	h := strings.ToLower(u.Hostname())
	if h != "zoom.us" && !strings.HasSuffix(h, ".zoom.us") {
		return false
	}
	if !strings.HasPrefix(u.Path, "/j/") && !strings.HasPrefix(u.Path, "/my/") {
		return false
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil {
		return false
	}
	for k := range q {
		if k != "pwd" && k != "omn" {
			return false
		}
	}
	return true
}

func (m zoomMeeting) guest(g zoomGrant) zoomGuestMeeting {
	r := zoomGuestMeeting{ID: m.ID.String(), Topic: m.safeText(g, m.Topic), Start: m.safeText(g, m.Start), TZ: m.safeText(g, m.TZ), Duration: m.Duration, Password: m.safeText(g, m.Password)}
	if isZoomJoin(m.Join) && m.safeText(g, m.Join) == m.Join {
		r.Join = m.Join
	}
	return r
}

func (m zoomMeeting) safeText(g zoomGrant, s string) string {
	for _, secret := range []string{g.Access, g.Refresh, m.StartURL} {
		if secret != "" {
			s = strings.ReplaceAll(s, secret, "[removed]")
		}
	}
	// Invitation/other free text may embed URLs not in start_url. Only admit
	// recognized guest join links; in particular never pass a host URL or ZAK.
	return zoomLink.ReplaceAllStringFunc(s, func(raw string) string {
		if isZoomJoin(raw) {
			return raw
		}
		return "[link removed]"
	})
}

func (z *zoom) meetingRequest(ctx context.Context, fd int, g zoomGrant, method, path string, body []byte, out any) error {
	var reader *strings.Reader
	if body != nil {
		reader = strings.NewReader(string(body))
	}
	var status int
	var err error
	if reader == nil {
		status, err = z.request(ctx, method, z.api()+path, g.Access, "", nil, out)
	} else {
		status, err = z.request(ctx, method, z.api()+path, g.Access, "application/json", reader, out)
	}
	switch status {
	case 401:
		// A grant the provider rejects needs a new sign-in, not a replay.
		_ = z.invalidate(fd, g)
		return errZoomRenew
	case 400:
		if method == http.MethodPost {
			return errZoomBadRequest
		}
	case 403:
		return errZoomDenied
	case 404:
		return errZoomNotOwned
	case 429:
		return errZoomRate
	}
	if err != nil {
		return errZoomCall
	}
	return nil
}

func (z *zoom) ownedMeeting(ctx context.Context, fd int, g zoomGrant, id string) (zoomMeeting, error) {
	var m zoomMeeting
	if err := z.meetingRequest(ctx, fd, g, http.MethodGet, "/meetings/"+id, nil, &m); err != nil {
		return m, err
	}
	if m.Host != g.Host || m.ID.String() != id {
		return zoomMeeting{}, errZoomNotOwned
	}
	return m, nil
}

func (z *zoom) invitation(ctx context.Context, fd int, g zoomGrant, m zoomMeeting) zoomGuestMeeting {
	r := m.guest(g)
	var text struct {
		Invitation string `json:"invitation"`
	}
	err := z.meetingRequest(ctx, fd, g, http.MethodGet, "/meetings/"+m.ID.String()+"/invitation", nil, &text)
	r.Invitation = m.safeText(g, text.Invitation)
	if err != nil || r.Invitation == "" {
		r.Notice = "The meeting exists but Zoom did not return its invitation text. Use show-meeting to read it again; do not recreate the meeting."
	}
	if r.Join == "" || r.Password == "" {
		if r.Notice != "" {
			r.Notice += " "
		}
		r.Notice += "Zoom did not provide a guest link or passcode in the meeting details. Check the meeting before sharing."
	}
	return r
}

type zoomCreateInput struct {
	Key      string `json:"request_key"`
	Topic    string `json:"topic"`
	Start    string `json:"start_time"`
	TZ       string `json:"timezone"`
	Duration int    `json:"duration"`
}

func (in *zoomCreateInput) normalize() error {
	in.Topic = strings.TrimSpace(in.Topic)
	t, err := time.Parse(time.RFC3339, in.Start)
	if err != nil || !zoomRequestKey.MatchString(in.Key) || in.Topic == "" || utf8.RuneCountInString(in.Topic) > 200 || in.Duration < 1 || in.Duration > 1440 || in.TZ == "" || in.TZ == "Local" {
		return errZoomInput
	}
	if _, err := time.LoadLocation(in.TZ); err != nil {
		return errZoomInput
	}
	in.Start = t.UTC().Format(time.RFC3339)
	return nil
}

type zoomReceipt struct {
	Digest    string `json:"digest"`
	MeetingID string `json:"meeting_id,omitempty"`
	Rejected  bool   `json:"rejected,omitempty"`
}

func zoomHash(s []byte) string { h := sha256.Sum256(s); return hex.EncodeToString(h[:]) }

func (z *zoom) create(ctx context.Context, fd int, g zoomGrant, in zoomCreateInput) (any, error) {
	if err := in.normalize(); err != nil {
		return nil, err
	}
	requestKey := in.Key
	in.Key = ""
	body, _ := json.Marshal([]any{g.ClientID, g.Host, in})
	receipt := zoomReceipt{Digest: zoomHash(body)}
	file := "create-" + zoomHash([]byte(requestKey)) + ".json"
	rejected := false
	if data, err := readFileAt(fd, file, 4096); err == nil {
		var old zoomReceipt
		if json.Unmarshal(data, &old) != nil {
			return nil, errZoomOutcome
		}
		if old.Digest != receipt.Digest {
			return nil, errors.New("This request key is already bound to different meeting details or a different Zoom account. No meeting was created.")
		}
		if old.MeetingID != "" && zoomMeetingID.MatchString(old.MeetingID) {
			m, err := z.ownedMeeting(ctx, fd, g, old.MeetingID)
			if err != nil {
				return zoomGuestMeeting{ID: old.MeetingID, Notice: "This request already created the meeting. Its current details could not be read; a new meeting was not created."}, nil
			}
			return z.invitation(ctx, fd, g, m), nil
		}
		if !old.Rejected || old.MeetingID != "" {
			return nil, errZoomOutcome
		}
		rejected = true
	} else if !errors.Is(err, os.ErrNotExist) {
		return nil, errZoomOutcome
	}
	if ctx.Err() != nil {
		return nil, errZoomCall
	}
	data, _ := json.Marshal(receipt)
	// The directory sync precedes dispatch, even if a process or host dies
	// after the write. A pending receipt is never retried, even after restart.
	if rejected {
		if writeFileAt(fd, file, data, 0600) != nil {
			return nil, errZoomOutcome
		}
	} else if writeNewFileAt(fd, file, data, 0600) != nil || unix.Fsync(fd) != nil {
		return nil, errZoomOutcome
	}
	payload, _ := json.Marshal(map[string]any{"topic": in.Topic, "type": 2, "start_time": in.Start, "timezone": in.TZ, "duration": in.Duration, "settings": map[string]bool{"use_pmi": false}})
	var m zoomMeeting
	err := z.meetingRequest(ctx, fd, g, http.MethodPost, "/users/me/meetings", payload, &m)
	// Known refusals are not lost replies. Allow a later explicit request
	// with the same key and payload, but never retry on our own.
	switch err {
	case errZoomBadRequest, errZoomDenied, errZoomRenew, errZoomRate:
		receipt.Rejected = true
		data, _ = json.Marshal(receipt)
		if writeFileAt(fd, file, data, 0600) != nil {
			return nil, errZoomOutcome
		}
		return nil, err
	}
	if err != nil || !zoomMeetingID.MatchString(m.ID.String()) || m.Host != g.Host {
		return nil, errZoomOutcome
	}
	receipt.MeetingID = m.ID.String()
	data, _ = json.Marshal(receipt)
	if writeFileAt(fd, file, data, 0600) != nil {
		return nil, errZoomOutcome
	}
	return z.invitation(ctx, fd, g, m), nil
}

func (z *zoom) listMeetings(ctx context.Context, fd int, g zoomGrant, page string) (any, error) {
	q := url.Values{"type": {"upcoming"}, "page_size": {"30"}}
	if page != "" {
		q.Set("next_page_token", page)
	}
	var res struct {
		Meetings []zoomMeeting `json:"meetings"`
		Next     string        `json:"next_page_token"`
	}
	if err := z.meetingRequest(ctx, fd, g, http.MethodGet, "/users/me/meetings?"+q.Encode(), nil, &res); err != nil {
		return nil, err
	}
	out := make([]zoomGuestMeeting, 0, len(res.Meetings))
	for _, m := range res.Meetings {
		if m.Host == g.Host && zoomMeetingID.MatchString(m.ID.String()) {
			out = append(out, m.guest(g))
		}
	}
	r := map[string]any{"meetings": out}
	if res.Next != "" && zoomToken(res.Next) && !strings.Contains(res.Next, g.Access) && !strings.Contains(res.Next, g.Refresh) {
		r["next_page_token"] = res.Next
	}
	return r, nil
}

func (z *zoom) toolCall(ctx context.Context, env Env, name string, raw json.RawMessage, asked bool) (any, error) {
	if name == "delete-meeting" && !asked {
		return nil, errZoomGuard
	}
	ctx, cancel := context.WithTimeout(ctx, 40*time.Second)
	defer cancel()
	if env.zoomClientID() == "" {
		return nil, errors.New("Zoom is not enabled on this site.")
	}
	if len(raw) == 0 {
		raw = json.RawMessage(`{}`)
	}
	if len(raw) > 8192 || len(raw) == 0 || raw[0] != '{' {
		return nil, errZoomInput
	}
	var id struct {
		ID string `json:"meeting_id"`
	}
	var page struct {
		Token string `json:"page_token"`
	}
	var create zoomCreateInput
	switch name {
	case "create-meeting":
		if decodeStrict(raw, &create) != nil || create.normalize() != nil {
			return nil, errZoomInput
		}
	case "list-meetings":
		if decodeStrict(raw, &page) != nil || (page.Token != "" && !zoomToken(page.Token)) {
			return nil, errZoomInput
		}
	case "show-meeting", "delete-meeting":
		if decodeStrict(raw, &id) != nil || !zoomMeetingID.MatchString(id.ID) {
			return nil, errZoomInput
		}
	default:
		return nil, errZoomInput
	}
	fd, unlock, err := lockZoom(ctx, env)
	if err != nil {
		return nil, errZoomCall
	}
	defer unlock()
	g, err := z.access(ctx, env, fd)
	if errors.Is(err, CredentialsRejected) {
		return nil, errZoomRenew
	}
	if err != nil {
		return nil, errZoomCall
	}
	switch name {
	case "list-meetings":
		return z.listMeetings(ctx, fd, g, page.Token)
	case "create-meeting":
		return z.create(ctx, fd, g, create)
	}
	m, err := z.ownedMeeting(ctx, fd, g, id.ID)
	if err != nil {
		return nil, err
	}
	if name == "show-meeting" {
		return z.invitation(ctx, fd, g, m), nil
	}
	if err := z.meetingRequest(ctx, fd, g, http.MethodDelete, "/meetings/"+id.ID, nil, nil); err != nil {
		return nil, fmt.Errorf("Zoom did not confirm deletion. Use show-meeting to check its state; do not retry deletion automatically. %w", err)
	}
	return map[string]string{"deleted_meeting_id": id.ID}, nil
}
