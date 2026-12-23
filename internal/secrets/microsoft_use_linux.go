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
	"strconv"
	"strings"
	"time"
)

const (
	microsoftUsePath     = "/v1/microsoft/use"
	microsoftUseDeadline = 75 * time.Second // a token refresh and one request
	// A caller that does not read its answer holds up a policy change no
	// longer than this.
	microsoftAnswerDeadline = 2 * time.Second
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
		reply, lease, err := h.use(ctx, req)
		if lease != nil {
			defer lease.release()
			if !lease.valid() {
				reply, err = microsoftUseReply{}, errMicrosoftNotAllowed
			}
		}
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
		b, _ := json.Marshal(reply)
		rc := http.NewResponseController(w)
		_ = rc.SetWriteDeadline(time.Now().Add(microsoftAnswerDeadline))
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Content-Length", strconv.Itoa(len(b)))
		w.WriteHeader(status)
		_, _ = w.Write(b)
		_ = rc.Flush() // out before the lease goes, not after the handler
	})
}

// use runs one request. A returned lease covers what the reply holds; the
// caller releases it when the reply has been written.
func (h *MicrosoftHost) use(ctx context.Context, r microsoftUseRequest) (microsoftUseReply, *microsoftLease, error) {
	none := microsoftUseReply{}
	if r.Operation == "list_connections" {
		if r.Connection != "" || r.Reference != "" || r.Search != "" {
			return none, nil, ErrRefused
		}
		out := []MicrosoftUseConnection{}
		for _, c := range h.views() {
			if c.Tenant != "" {
				out = append(out, MicrosoftUseConnection{ID: c.ID, Address: c.Address, Tenant: c.Tenant, State: c.State, Allowed: c.Allowed})
			}
		}
		return microsoftUseReply{Connections: &out}, nil, nil
	}
	var op *microsoftOperation
	switch {
	case !hexID(r.Connection):
	case r.Operation == "find_sites" && r.Reference == "" && validMicrosoftSearch(r.Search):
		op = microsoftFindSites
	case r.Operation == "list_libraries" && hexID(r.Reference) && r.Search == "":
		op = microsoftListLibraries
	case r.Operation == "list_library" && hexID(r.Reference) && r.Search == "":
		op = microsoftListLibrary
	}
	if op == nil {
		return none, nil, ErrRefused
	}
	admission, err := h.admit(r.Connection, op)
	if err != nil {
		return none, nil, err
	}
	target := ""
	if op.target != nil {
		if target, err = h.resolve(admission, r.Reference, op); err != nil {
			return none, nil, err
		}
	}
	var places microsoftPlaces
	var page microsoftLibraryPage
	lease, err := h.dispatch(ctx, admission, op, func(ctx context.Context, a microsoftAuthority, t microsoftToken) (err error) {
		switch op {
		case microsoftFindSites:
			places, err = h.graph.findSites(ctx, a, t, r.Search)
		case microsoftListLibraries:
			places, err = h.graph.listLibraries(ctx, a, t, target)
		default:
			page, err = h.graph.listLibraryRoot(ctx, a, t, target)
		}
		return err
	})
	if err != nil {
		return none, nil, err
	}
	switch op {
	case microsoftFindSites:
		sites := h.give(admission, microsoftListLibraries, places.places)
		return microsoftUseReply{Sites: &sites, More: places.more, Omitted: places.omitted}, lease, nil
	case microsoftListLibraries:
		libraries := h.give(admission, microsoftListLibrary, places.places)
		return microsoftUseReply{Libraries: &libraries, More: places.more, Omitted: places.omitted}, lease, nil
	}
	return microsoftUseReply{Entries: &page.Entries, More: page.More, Omitted: page.Omitted}, lease, nil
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
		case !r.readable() || c.closed:
			// Nothing but a disconnect is left to do with it, so it names
			// no generation a change could be made from.
			v = MicrosoftConnectionView{ID: r.ID, State: MicrosoftBlocked, Granted: []string{}, Allowed: []string{}}
		case c.blocked:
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
