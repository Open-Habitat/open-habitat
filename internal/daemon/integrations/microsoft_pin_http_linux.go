package integrations

import (
	jsonv2 "encoding/json/v2"
	"errors"
	"io"
	"net/http"
	"net/url"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const MicrosoftPinPath = "/api/v1/integrations/microsoft-pin"

type microsoftPinRequest struct {
	Account     string
	Action      string
	Choice      *string
	Transaction *string
	Mode        *microsoftPinStopMode
}

// MicrosoftPinHandler belongs only on the browser's own daemon transport.
// The experiment gates the controls, not jobs the person already confirmed. While
// a site rule pauses those, only their status is read.
func (c *Catalog) MicrosoftPinHandler(authorized func(*http.Request) bool, enabled func() bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !authorized(r) {
			fail(w, http.StatusForbidden, "cross_user_denied")
			return
		}
		paused := c.env.pinsPaused()
		if !enabled() {
			fail(w, http.StatusNotFound, "not_found")
			return
		}
		if r.URL.Path != MicrosoftPinPath || r.URL.RawPath != "" || r.RequestURI != r.URL.RequestURI() {
			fail(w, http.StatusBadRequest, "invalid_request")
			return
		}
		var in microsoftPinRequest
		switch r.Method {
		case http.MethodGet:
			q, err := url.ParseQuery(r.URL.RawQuery)
			if err != nil || len(q) != 1 || len(q["account"]) != 1 || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
				fail(w, http.StatusBadRequest, "invalid_request")
				return
			}
			in.Account, in.Action = q.Get("account"), "status"
		case http.MethodPost:
			if r.RequestURI != MicrosoftPinPath || !in.read(r) || !in.validAction() {
				fail(w, http.StatusBadRequest, "invalid_request")
				return
			}
			if paused || validMicrosoftName(in.Account) && microsoftRulePauses(c.env, in.Account) {
				// A stop uploads what is not in the cloud yet. Removing the
				// account ends the sync without that and keeps the copy.
				fail(w, http.StatusConflict, siterules.CapabilityOff)
				return
			}
		default:
			fail(w, http.StatusMethodNotAllowed, "method_not_allowed")
			return
		}
		if !validMicrosoftName(in.Account) {
			fail(w, http.StatusBadRequest, "invalid_request")
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(60 * time.Second))
		c.microsoftPinReply(w, r, in)
	})
}

func (in *microsoftPinRequest) read(r *http.Request) bool {
	const limit = 4096
	if len(r.Header.Values("Content-Type")) != 1 || r.Header.Get("Content-Type") != "application/json" ||
		r.ContentLength < 1 || r.ContentLength > limit || len(r.TransferEncoding) != 0 {
		return false
	}
	var fields map[string]*string
	body, err := io.ReadAll(io.LimitReader(r.Body, limit+1))
	if err != nil || int64(len(body)) != r.ContentLength || jsonv2.Unmarshal(body, &fields) != nil {
		return false
	}
	for name, value := range fields {
		if value == nil {
			return false
		}
		switch name {
		case "account":
			in.Account = *value
		case "action":
			in.Action = *value
		case "choice":
			in.Choice = value
		case "transaction":
			in.Transaction = value
		case "mode":
			mode := microsoftPinStopMode(*value)
			in.Mode = &mode
		default:
			return false
		}
	}
	return true
}

func (in microsoftPinRequest) validAction() bool {
	token := in.Choice != nil && microsoftPinToken.MatchString(*in.Choice)
	transaction := in.Transaction != nil && microsoftPinToken.MatchString(*in.Transaction)
	switch in.Action {
	case "browse":
		return in.Mode == nil && in.Transaction == nil && (in.Choice == nil || token)
	case "quote", "quote_child", "confirm":
		return in.Mode == nil && in.Transaction == nil && token
	case "stop":
		return in.Choice == nil && transaction && in.Mode != nil && in.Mode.valid()
	case "archive", "resume_copy", "check_write":
		return in.Mode == nil && in.Choice == nil && transaction
	case "archives":
		return in.Mode == nil && in.Choice == nil && in.Transaction == nil
	}
	return false
}

func (c *Catalog) microsoftPinReply(w http.ResponseWriter, r *http.Request, in microsoftPinRequest) {
	ctx, key := r.Context(), in.Account
	var err error
	var out any
	switch in.Action {
	case "browse":
		choice := ""
		if in.Choice != nil {
			choice = *in.Choice
		}
		out, err = c.browseMicrosoftPin(ctx, key, choice)
	case "quote":
		out, err = c.quoteMicrosoftPin(ctx, key, *in.Choice)
	case "quote_child":
		out, err = c.quoteMicrosoftPinChild(ctx, key, *in.Choice)
	case "confirm":
		err = c.confirmMicrosoftPinChoice(ctx, key, *in.Choice)
	case "stop":
		err = c.stopMicrosoftPin(ctx, key, *in.Mode, *in.Transaction)
	case "archive":
		out, err = c.archiveMicrosoftPin(ctx, key, *in.Transaction)
	case "resume_copy":
		err = c.retryMicrosoftPinCopy(ctx, key, *in.Transaction)
	case "check_write":
		err = c.checkMicrosoftPinWrite(ctx, key, *in.Transaction)
	case "archives":
		out, err = c.listMicrosoftPinArchives(key)
	case "status":
		out, err = c.microsoftPinLifecycle(key)
	}
	if errors.Is(err, errMicrosoftPinPaused) {
		fail(w, http.StatusConflict, siterules.CapabilityOff)
		return
	}
	if err != nil {
		fail(w, http.StatusConflict, "pin_"+microsoftPinStatusIssue(err))
		return
	}
	reply(w, struct {
		SchemaVersion int    `json:"schema_version"`
		Action        string `json:"action"`
		Result        any    `json:"result,omitempty"`
	}{1, in.Action, out})
}
