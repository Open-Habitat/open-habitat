//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"
)

const (
	microsoftUsePath     = "/v1/microsoft/use"
	microsoftUseDeadline = 75 * time.Second // a token refresh and one request
)

func microsoftUseSocket(person string) string {
	return filepath.Join("/run/oh-egress", person, "microsoft.sock")
}

// serveMicrosoftUse is the person's own route to typed Microsoft operations.
// Like the messaging one it mounts no control, and the kernel peer UID, not
// anything in a request, supplies the authority: a conversation, a worker
// and a shell are the same caller here.
func serveMicrosoftUse(ctx context.Context, ln *net.UnixListener, c Config, h *MicrosoftHost) error {
	if h == nil || !accountName(c.Person) || c.UID <= 0 || os.Geteuid() != c.UID || c.PersonUID < 1000 || c.PersonUID > 60000 || c.PersonUID == c.GatewayUID || c.PersonUID == c.UID || ln == nil || ln.Addr().String() != microsoftUseSocket(c.Person) {
		return ErrRefused
	}
	return servePeer(ctx, ln, c.PersonUID, h.useHandler())
}

type microsoftUseRequest struct {
	Operation  string `json:"operation"`
	Connection string `json:"connection,omitempty"`
	Reference  string `json:"reference,omitempty"`
	Search     string `json:"search,omitempty"`
}

// MicrosoftUseConnection is what the person's agent sees of a connection.
type MicrosoftUseConnection struct {
	ID      string   `json:"id"`
	Address string   `json:"address"`
	Tenant  string   `json:"tenant_id"`
	State   string   `json:"state"`
	Allowed []string `json:"allowed"`
}

type MicrosoftPlace struct {
	Reference string `json:"reference"`
	Name      string `json:"name"`
}

type microsoftUseReply struct {
	Connections *[]MicrosoftUseConnection `json:"connections,omitempty"`
	Sites       *[]MicrosoftPlace         `json:"sites,omitempty"`
	Libraries   *[]MicrosoftPlace         `json:"libraries,omitempty"`
	Entries     *[]microsoftLibraryEntry  `json:"entries,omitempty"`
	More        bool                      `json:"more,omitempty"`
	Omitted     bool                      `json:"omitted,omitempty"`
	Error       string                    `json:"error,omitempty"`
}

// extendDeadlines lets one handler outlast the listener's short defaults. The
// read deadline matters too: when it passes, net/http cancels the request.
func extendDeadlines(w http.ResponseWriter, d time.Duration) {
	rc := http.NewResponseController(w)
	_ = rc.SetReadDeadline(time.Now().Add(d))
	_ = rc.SetWriteDeadline(time.Now().Add(d))
}

func (h *MicrosoftHost) useHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.URL.Path != microsoftUsePath || r.URL.RawPath != "" {
			http.NotFound(w, r)
			return
		}
		var req microsoftUseRequest
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10))
		d.DisallowUnknownFields()
		if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.ForceQuery || d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		extendDeadlines(w, microsoftUseDeadline)
		ctx, cancel := context.WithTimeout(r.Context(), microsoftUseDeadline-5*time.Second)
		defer cancel()
		reply, err := h.use(ctx, req)
		status := http.StatusOK
		switch {
		case err == nil:
		case errors.Is(err, errMicrosoftNotAllowed):
			status = http.StatusForbidden
		case errors.Is(err, errMicrosoftSignIn):
			status = http.StatusConflict
		case errors.Is(err, errMicrosoftUnknown):
			status = http.StatusNotFound
		case errors.Is(err, errMicrosoftUnavailable):
			status = http.StatusServiceUnavailable
		default:
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		if err != nil {
			reply = microsoftUseReply{Error: err.Error()}
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(reply)
	})
}

func (h *MicrosoftHost) use(ctx context.Context, r microsoftUseRequest) (microsoftUseReply, error) {
	if r.Operation == "list_connections" {
		if r.Connection != "" || r.Reference != "" || r.Search != "" {
			return microsoftUseReply{}, ErrRefused
		}
		out := []MicrosoftUseConnection{}
		for _, c := range h.views() {
			if c.Tenant != "" {
				out = append(out, MicrosoftUseConnection{ID: c.ID, Address: c.Address, Tenant: c.Tenant, State: c.State, Allowed: c.Allowed})
			}
		}
		return microsoftUseReply{Connections: &out}, nil
	}
	if !hexID(r.Connection) {
		return microsoftUseReply{}, ErrRefused
	}
	var reply microsoftUseReply
	switch {
	case r.Operation == "find_sites" && r.Reference == "" && validMicrosoftSearch(r.Search):
		var places microsoftPlaces
		generation, err := h.dispatch(ctx, r.Connection, microsoftFindSites, func(ctx context.Context, a microsoftAuthority, t microsoftToken) (err error) {
			places, err = h.graph.findSites(ctx, a, t, r.Search)
			return err
		})
		if err != nil {
			return microsoftUseReply{}, err
		}
		sites := h.give(r.Connection, generation, microsoftListLibraries, places.places)
		reply = microsoftUseReply{Sites: &sites, More: places.more, Omitted: places.omitted}
	case r.Operation == "list_libraries" && hexID(r.Reference) && r.Search == "":
		site, err := h.resolve(r.Connection, r.Reference, microsoftListLibraries)
		if err != nil {
			return microsoftUseReply{}, err
		}
		var places microsoftPlaces
		generation, err := h.dispatch(ctx, r.Connection, microsoftListLibraries, func(ctx context.Context, a microsoftAuthority, t microsoftToken) (err error) {
			places, err = h.graph.listLibraries(ctx, a, t, site)
			return err
		})
		if err != nil {
			return microsoftUseReply{}, err
		}
		libraries := h.give(r.Connection, generation, microsoftListLibrary, places.places)
		reply = microsoftUseReply{Libraries: &libraries, More: places.more, Omitted: places.omitted}
	case r.Operation == "list_library" && hexID(r.Reference) && r.Search == "":
		drive, err := h.resolve(r.Connection, r.Reference, microsoftListLibrary)
		if err != nil {
			return microsoftUseReply{}, err
		}
		var page microsoftLibraryPage
		if _, err := h.dispatch(ctx, r.Connection, microsoftListLibrary, func(ctx context.Context, a microsoftAuthority, t microsoftToken) (err error) {
			page, err = h.graph.listLibraryRoot(ctx, a, t, drive)
			return err
		}); err != nil {
			return microsoftUseReply{}, err
		}
		reply = microsoftUseReply{Entries: &page.Entries, More: page.More, Omitted: page.Omitted}
	default:
		return microsoftUseReply{}, ErrRefused
	}
	return reply, nil
}

// views lists the connections, in a stable order, without a credential,
// provider identifier or token.
func (h *MicrosoftHost) views() []MicrosoftConnectionView {
	h.mu.Lock()
	conns := make([]*microsoftConnection, 0, len(h.conns))
	for _, c := range h.conns {
		conns = append(conns, c)
	}
	h.mu.Unlock()
	out := make([]MicrosoftConnectionView, 0, len(conns))
	for _, c := range conns {
		c.mu.Lock()
		r := c.rec
		v := MicrosoftConnectionView{ID: r.ID, Tenant: r.Tenant, Client: r.Client, Address: r.Address, State: MicrosoftReady,
			Granted: grantedMicrosoftSwitches(r.Scopes), Allowed: slices.Clone(r.Allowed), Generation: r.Generation}
		switch {
		case !r.readable() || c.blocked || c.closed:
			v.State, v.Allowed = MicrosoftBlocked, []string{}
		case r.SignInRequired:
			v.State = MicrosoftSignInRequired
		}
		c.mu.Unlock()
		out = append(out, v)
	}
	slices.SortFunc(out, func(a, b MicrosoftConnectionView) int {
		if n := strings.Compare(a.Address, b.Address); n != 0 {
			return n
		}
		return strings.Compare(a.ID, b.ID)
	})
	return out
}
