package gateway

import (
	"context"
	"net/http"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

func registerSecretsStatus(mux *http.ServeMux, a *Auth) {
	mux.HandleFunc(secrets.StatusPath, a.secretsStatus(secrets.ReadControlStatus))
	mux.HandleFunc(microsoftApprovalsPath, a.microsoftApprovals(secrets.ReadMicrosoftPending))
	mux.HandleFunc(microsoftDecidePath, a.microsoftDecide(secrets.DecideMicrosoft))
	call := secrets.CallMessagingControl
	if a.messagingFixture != nil {
		call = a.messagingFixture
	}
	mux.HandleFunc(messagingPrefix, a.messagingSettings(call))
	microsoft := secrets.CallMicrosoftControl
	if a.microsoftFixture != nil {
		microsoft = a.microsoftFixture
	}
	mux.HandleFunc(microsoftCompanionPrefix, a.microsoftCompanion(microsoft))
	mux.HandleFunc(webSearchProtectedPrefix, a.webSearchProtected())
	cli := newMicrosoftCLI(a, microsoft, nil)
	registerMicrosoftCLI(mux, cli)
	a.endMessaging = func(s session) {
		// A CLI operation the session confirmed ends with it, and so does
		// the sign-in of a move it began.
		cli.endSession(s.id)
		// A Microsoft sign-in the session began ends with it too, first and
		// on its own deadline, so a slow messaging reply cannot hold it off.
		mctx, mcancel := context.WithTimeout(context.Background(), 5*time.Second)
		_, _ = microsoft(mctx, s.identity.Username, s.identity.UID, secrets.MicrosoftCall{Operation: "session-end", Session: microsoftCompanionSession(s)})
		mcancel()
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_, _ = call(ctx, s.identity.Username, s.identity.UID, secrets.MessagingCall{Operation: "session-end", Session: messagingSession(s)})
	}
}

func (a *Auth) secretsStatus(read func(context.Context, string, int) (secrets.ControlStatus, error)) http.HandlerFunc {
	// Leave the broker's shared authorization slots available for sign-in
	// and withdrawal. Reject excess status traffic instead of queueing it.
	slots := make(chan struct{}, 2)
	return func(w http.ResponseWriter, r *http.Request) {
		// POST makes the browser send Origin even though this is a read. No
		// body, query or forwarded metadata can name an operation or target.
		if !a.exact(r, secrets.StatusPath) || r.URL.RawPath != "" || r.URL.ForceQuery || r.URL.RawQuery != "" || r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			safe(w, http.StatusMethodNotAllowed, "method_not_allowed")
			return
		}
		s, ok := a.authenticated(r)
		if !ok {
			safe(w, http.StatusUnauthorized, "authentication_required")
			return
		}
		if code := a.authorizeWrite(r, s); code != "" {
			safe(w, http.StatusForbidden, code)
			return
		}

		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}

		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		authorize := func() (BrokerReply, bool) { return a.companionAuthorize(ctx, w, r, s) }
		before, ok := authorize()
		if !ok {
			return
		}
		status, err := read(ctx, s.identity.Username, s.identity.UID)
		if err != nil {
			a.log.Warn("secrets_status", "outcome", "failed", "reason", "companion_unavailable", "user", s.identity.Username)
			safe(w, http.StatusServiceUnavailable, "companion_unavailable")
			return
		}
		// A withdrawal or rebinding during activation must not return status
		// from that read. This is not a lease for a future mutation.
		after, ok := authorize()
		if !ok {
			return
		}
		if before.Epoch != after.Epoch || before.Generation != after.Generation {
			// These counters are installation-wide; a change can be unrelated
			// to this subject. Refuse this sample without calling it a denial.
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		writeJSON(w, status)
	}
}

// companionAuthorize asks the broker whether the session's person is still
// admitted with the binding the session was issued for, and that the session
// itself is still the same. The companion is derived from that binding only,
// never from the request. A refusal has already been written.
func (a *Auth) companionAuthorize(ctx context.Context, w http.ResponseWriter, r *http.Request, s session) (BrokerReply, bool) {
	if a.broker == nil {
		safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
		return BrokerReply{}, false
	}
	reply, err := a.broker.Exchange(ctx, BrokerRequest{Operation: "authorize", ID: s.identity.Subject})
	m, valid := brokerIdentity(s.identity.Subject, reply)
	if err != nil || !valid || m != s.identity {
		status, code := brokerCallbackCode(brokerReason(err, valid))
		safe(w, status, code)
		return BrokerReply{}, false
	}
	current, alive := a.authenticated(r)
	if !alive || current.id != s.id || current.identity != s.identity {
		safe(w, http.StatusUnauthorized, "authentication_required")
		return BrokerReply{}, false
	}
	return reply, true
}
