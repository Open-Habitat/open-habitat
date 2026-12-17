package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"time"

	"github.com/open-habitat/open-habitat/internal/udssecure"
)

const serverReleasePath = "/api/v1/server/release"

var errAccountPreferences = errors.New("account preferences unavailable")

func (a *Auth) serverReleaseHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodGet || r.RequestURI != serverReleasePath || !a.exact(r, serverReleasePath) || !browserHTTP(r) || r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	enabled, err := a.serverReleaseEnabled(r.Context(), s.identity)
	if err != nil {
		safe(w, 503, "daemon_unavailable")
		return
	}
	if !enabled {
		safe(w, 403, "feature_disabled")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	reply := a.serverReleases.Compare(r.Context(), a.version, a.now)
	// The role or session may have been withdrawn during the network read.
	current, ok := a.authenticated(r)
	if !ok || current.identity.Subject != s.identity.Subject {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(reply)
}

// The switch is a preference of the signed-in person. Read it via the same
// mapped, peer-checked daemon as the browser's account preferences; neither
// a browser assertion nor a gateway copy of the account file can enable it.
func (a *Auth) serverReleaseEnabled(ctx context.Context, target Identity) (bool, error) {
	return a.accountExperimentEnabled(ctx, target, "server-update-bell")
}

func (a *Auth) accountExperimentEnabled(ctx context.Context, target Identity, experiment string) (bool, error) {
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		return false, errAccountPreferences
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	transport := &http.Transport{
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 16 << 10,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, target)
		},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://unix"+accountPreferencesPath, nil)
	if err != nil {
		return false, err
	}
	res, err := transport.RoundTrip(req)
	if err != nil {
		return false, err
	}
	defer res.Body.Close()
	const capBytes = 16 << 10
	b, err := io.ReadAll(io.LimitReader(res.Body, capBytes+1))
	var prefs struct {
		SchemaVersion int             `json:"schema_version"`
		Experimental  map[string]bool `json:"experimental"`
	}
	if err != nil || res.StatusCode != http.StatusOK || len(b) > capBytes || json.Unmarshal(b, &prefs) != nil || prefs.SchemaVersion != 1 || prefs.Experimental == nil {
		return false, errAccountPreferences
	}
	return prefs.Experimental[experiment], nil
}
