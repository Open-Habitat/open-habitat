//go:build linux

package secrets

import (
	"context"
	"crypto/sha256"
	"encoding/binary"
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
	// Draft is what create_draft and edit_draft write.
	Draft    *MicrosoftDraft `json:"draft,omitempty"`
	TimeZone string          `json:"time_zone,omitempty"`
	Start    string          `json:"start,omitempty"`
	End      string          `json:"end,omitempty"`
}

func (r microsoftUseRequest) hasCalendarFields() bool {
	return r.TimeZone != "" || r.Start != "" || r.End != ""
}

// MicrosoftUseConnection is what the person's agent sees of a connection.
type MicrosoftUseConnection struct {
	ID      string   `json:"id"`
	Address string   `json:"address"`
	Tenant  string   `json:"tenant_id"`
	State   string   `json:"state"`
	Allowed []string `json:"allowed"`
	Granted []string `json:"granted"`
}

type MicrosoftPlace struct {
	Reference string `json:"reference"`
	Name      string `json:"name"`
}

type microsoftUseReply struct {
	Connections *[]MicrosoftUseConnection  `json:"connections,omitempty"`
	Sites       *[]MicrosoftPlace          `json:"sites,omitempty"`
	Libraries   *[]MicrosoftPlace          `json:"libraries,omitempty"`
	Entries     *[]microsoftLibraryEntry   `json:"entries,omitempty"`
	Files       *[]microsoftFoundFile      `json:"files,omitempty"`
	Messages    *[]microsoftMailRowReply   `json:"messages,omitempty"`
	Message     *microsoftMail             `json:"message,omitempty"`
	Attachments *[]microsoftMailAttachment `json:"attachments,omitempty"`
	Draft       string                     `json:"draft,omitempty"` // the draft's reference
	Calendar    *microsoftCalendarPage     `json:"calendar,omitempty"`
	Event       *microsoftCalendarEvent    `json:"event,omitempty"`
	TimeZone    string                     `json:"time_zone,omitempty"`
	More        bool                       `json:"more,omitempty"`
	Omitted     bool                       `json:"omitted,omitempty"`
	Error       string                     `json:"error,omitempty"`
}

// errMicrosoftPaused: a site rule, not the person, closed the connections.
var errMicrosoftPaused = errors.New("paused_by_site_rule")

// microsoftUseStatus is the closed set of refusals this route can give. The
// words are the errors'; 0 is an error that has none.
func microsoftUseStatus(err error) int {
	for status, errs := range map[int][]error{
		http.StatusForbidden:             {errMicrosoftNotAllowed, errMicrosoftNotGranted},
		http.StatusConflict:              {errMicrosoftSignIn, errMicrosoftChanged, errMicrosoftNotOurs},
		http.StatusNotFound:              {errMicrosoftUnknown, errMicrosoftNoMailbox},
		http.StatusRequestEntityTooLarge: {errMicrosoftTooLarge, errMicrosoftNotAFile},
		http.StatusBadGateway:            {errMicrosoftOutcome},
		http.StatusServiceUnavailable:    {errMicrosoftUnavailable},
		http.StatusLocked:                {errMicrosoftPaused, errMicrosoftSiteLimit},
	} {
		if slices.ContainsFunc(errs, func(e error) bool { return errors.Is(err, e) }) {
			return status
		}
	}
	return 0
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
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
		d.DisallowUnknownFields()
		if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.ForceQuery || d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		// A site rule that leaves the experiment out pauses every connection
		// from the next call on. The connections and the choices are kept.
		if err := h.ruleFor(""); err != nil {
			answerMicrosoft(w, microsoftUseReply{}, err)
			return
		}
		if req.Operation == "fetch_file" || req.Operation == "fetch_attachment" {
			h.serveContent(w, r, req)
			return
		}
		extendDeadlines(w, microsoftUseDeadline)
		ctx, cancel := context.WithTimeout(r.Context(), microsoftUseDeadline-5*time.Second)
		defer cancel()
		reply, lease, err := h.use(ctx, req)
		if lease != nil {
			defer lease.release()
			if !lease.valid() {
				reply, err = microsoftUseReply{}, lease.refusal()
			}
		}
		answerMicrosoft(w, reply, err)
	})
}

func answerMicrosoft(w http.ResponseWriter, reply microsoftUseReply, err error) {
	status := http.StatusOK
	if err != nil {
		if status = microsoftUseStatus(err); status == 0 {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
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
}

// A file crosses in frames: four bytes of length and that many bytes, then a
// zero length and the receipt, 32 bytes of SHA-256 and eight of size. A
// transfer that was stopped is cut off without one, so half a file can never
// be taken for a whole one, and the receipt is out before the lease goes.
const MicrosoftReceiptSize = sha256.Size + 8

const (
	microsoftTransferDeadline = 10 * time.Minute
	// A reader or a server that stalls this long ends the transfer.
	microsoftTransferIdle = 30 * time.Second
	// How long a transfer runs before the application and the person's
	// admission are asked about again.
	microsoftTransferRecheck = 10 * time.Second
)

// serveContent streams one file or attachment. The lease is held for all of
// it, and a change of the choice cuts it at once: the change cancels the
// transfer from Microsoft and the write to the agent, and waits only for
// those to notice.
func (h *MicrosoftHost) serveContent(w http.ResponseWriter, r *http.Request, req microsoftUseRequest) {
	rc := http.NewResponseController(w)
	extendDeadlines(w, microsoftTransferDeadline)
	ctx, cancel := context.WithTimeout(r.Context(), microsoftTransferDeadline-10*time.Second)
	defer cancel()
	op, open := microsoftFileContent, h.graph.openFile
	if req.Operation == "fetch_attachment" {
		op, open = microsoftAttachmentContent, h.graph.openAttachment
	}
	if !hexID(req.Connection) || !hexID(req.Reference) || req.Search != "" || req.Draft != nil || req.hasCalendarFields() {
		answerMicrosoft(w, microsoftUseReply{}, ErrRefused)
		return
	}
	admission, err := h.admit(req.Connection, op)
	if err != nil {
		answerMicrosoft(w, microsoftUseReply{}, err)
		return
	}
	target, err := h.resolve(admission, req.Reference, op.target)
	if err != nil {
		answerMicrosoft(w, microsoftUseReply{}, err)
		return
	}
	begun := false
	sum, size := sha256.New(), int64(0)
	frame := func(ctx context.Context, b []byte, receipt bool) error {
		// The change that ends ctx also ends the deadline set here, whichever
		// comes first.
		_ = rc.SetWriteDeadline(time.Now().Add(microsoftTransferIdle))
		if ctx.Err() != nil {
			return errMicrosoftUnavailable
		}
		if err := h.ruleFor(op.need); err != nil {
			return err
		}
		length := uint32(len(b))
		if receipt {
			length = 0
		}
		begun = true
		if _, err := w.Write(binary.BigEndian.AppendUint32(nil, length)); err != nil {
			return errMicrosoftUnavailable
		}
		if _, err := w.Write(b); err != nil || rc.Flush() != nil {
			return errMicrosoftUnavailable
		}
		return nil
	}
	lease, err := h.dispatch(ctx, admission, op, func(ctx context.Context, a microsoftAuthority, t microsoftToken) error {
		body, err := open(ctx, a, t, target)
		if err != nil {
			return err
		}
		defer body.Close()
		// A blocked write does not see ctx, so its end moves the deadline.
		stop := context.AfterFunc(ctx, func() { _ = rc.SetWriteDeadline(time.Now()) })
		defer stop()
		idle := time.AfterFunc(microsoftTransferIdle, func() { body.Close() })
		defer idle.Stop()
		w.Header().Set("Content-Type", "application/octet-stream")
		checked := time.Now()
		buf := make([]byte, 64<<10)
		for {
			n, rerr := fill(body, buf)
			last := rerr == io.EOF
			if ctx.Err() != nil || rerr != nil && !last {
				return errMicrosoftUnavailable
			}
			if size += int64(n); size > maxMicrosoftFile {
				return errMicrosoftTooLarge
			}
			// Before the last piece, so that a complete file was allowed to
			// its end, and now and then on the way there.
			if last || time.Since(checked) > microsoftTransferRecheck {
				if client, err := h.apps.App(ctx, a.pin.Tenant); err != nil || client != a.pin.Client {
					return errMicrosoftUnavailable
				}
				checked = time.Now()
			}
			if n > 0 {
				sum.Write(buf[:n])
				if err := frame(ctx, buf[:n], false); err != nil {
					return err
				}
			}
			if last {
				// In the call, so that a change can still cut this off, and
				// waits for it when it cannot.
				return frame(ctx, binary.BigEndian.AppendUint64(sum.Sum(nil), uint64(size)), true)
			}
			idle.Reset(microsoftTransferIdle)
		}
	})
	if err == nil {
		lease.release()
		return
	}
	if begun {
		// Too late for a status: cut the connection, with no receipt.
		panic(http.ErrAbortHandler)
	}
	answerMicrosoft(w, microsoftUseReply{}, err)
}

// fill reads until buf is full or the body ends, and says which end it was.
// io.ReadFull would answer ErrUnexpectedEOF for a complete last piece and for
// a body that was cut, and only the first is a whole file.
func fill(body io.Reader, buf []byte) (n int, err error) {
	for n < len(buf) && err == nil {
		var more int
		more, err = body.Read(buf[n:])
		n += more
	}
	return n, err
}

// use runs one request. A returned lease covers what the reply holds; the
// caller releases it when the reply has been written.
func (h *MicrosoftHost) use(ctx context.Context, r microsoftUseRequest) (microsoftUseReply, *microsoftLease, error) {
	none := microsoftUseReply{}
	if r.Operation == "list_connections" {
		if r.Connection != "" || r.Reference != "" || r.Search != "" || r.Draft != nil || r.hasCalendarFields() {
			return none, nil, ErrRefused
		}
		limit := h.microsoftLimit()
		out := []MicrosoftUseConnection{}
		for _, c := range h.views() {
			if c.Tenant != "" {
				outsideCeiling := func(need string) bool { return !microsoftSwitchAllowed(limit, need) }
				allowed := slices.DeleteFunc(slices.Clone(c.Allowed), outsideCeiling)
				granted := slices.DeleteFunc(slices.Clone(c.Granted), outsideCeiling)
				out = append(out, MicrosoftUseConnection{ID: c.ID, Address: c.Address, Tenant: c.Tenant, State: c.State, Allowed: allowed, Granted: granted})
			}
		}
		if err := h.ruleFor(""); err != nil {
			return none, nil, err
		}
		return microsoftUseReply{Connections: &out}, nil, nil
	}
	if !hexID(r.Connection) || r.Reference != "" && !hexID(r.Reference) {
		return none, nil, ErrRefused
	}
	// Each operation takes exactly its own fields.
	var op *microsoftOperation
	search, draft := false, false
	switch r.Operation {
	case "find_sites":
		op, search = microsoftFindSites, true
	case "list_libraries":
		op = microsoftListLibraries
	case "list_library":
		op = microsoftListLibrary
	case "search_files":
		op, search = microsoftSearchFiles, true
	case "recent_mail":
		op = microsoftRecentMail
	case "search_mail":
		op, search = microsoftSearchMail, true
	case "read_mail":
		op = microsoftReadMail
	case "list_attachments":
		op = microsoftListAttachments
	case "create_draft":
		op, draft = microsoftCreateDraft, true
	case "edit_draft":
		op, draft = microsoftEditDraft, true
	case "list_events":
		op = microsoftListEvents
	case "read_event":
		op = microsoftReadEvent
	case "calendar_availability":
		op = microsoftCalendarAvailability
	default:
		return none, nil, ErrRefused
	}
	if search != (r.Search != "") || search && !validMicrosoftSearch(r.Search) || op.quoted && strings.ContainsAny(r.Search, `"\`) ||
		draft != (r.Draft != nil) || (op.target != microsoftNoTarget) != (r.Reference != "") {
		return none, nil, ErrRefused
	}
	if draft {
		if _, ok := r.Draft.fields(); !ok {
			return none, nil, ErrRefused
		}
	}
	var window microsoftCalendarWindow
	if op.need == MicrosoftCalendarRead {
		var ok bool
		window, ok = parseMicrosoftCalendarWindow(r.TimeZone, r.Start, r.End, op != microsoftReadEvent)
		if !ok {
			return none, nil, ErrRefused
		}
	} else if r.hasCalendarFields() {
		return none, nil, ErrRefused
	}
	admission, err := h.admit(r.Connection, op)
	if err != nil {
		return none, nil, err
	}
	var target microsoftTarget
	if op.target != microsoftNoTarget {
		if target, err = h.resolve(admission, r.Reference, op.target); err != nil {
			return none, nil, err
		}
	}
	var reply microsoftUseReply
	lease, err := h.dispatch(ctx, admission, op, func(ctx context.Context, a microsoftAuthority, t microsoftToken) error {
		var err error
		reply, err = h.perform(ctx, admission, a, t, op, target, r, window)
		return err
	})
	if err != nil {
		return none, nil, err
	}
	return reply, lease, nil
}

// perform makes the requests of one operation and puts references where
// provider identifiers were.
func (h *MicrosoftHost) perform(ctx context.Context, admission microsoftAdmission, a microsoftAuthority, t microsoftToken, op *microsoftOperation, target microsoftTarget, r microsoftUseRequest, window microsoftCalendarWindow) (microsoftUseReply, error) {
	var out microsoftUseReply
	places := func(p microsoftPlaces) *[]MicrosoftPlace {
		out.More, out.Omitted = p.more, p.omitted
		rows := make([]MicrosoftPlace, 0, len(p.places))
		for _, x := range p.places {
			rows = append(rows, MicrosoftPlace{Reference: h.give(admission, x.target), Name: x.name})
		}
		return &rows
	}
	switch op {
	case microsoftFindSites:
		p, err := h.graph.findSites(ctx, a, t, r.Search)
		if err != nil {
			return out, err
		}
		out.Sites = places(p)
	case microsoftListLibraries:
		p, err := h.graph.listLibraries(ctx, a, t, target)
		if err != nil {
			return out, err
		}
		out.Libraries = places(p)
	case microsoftListLibrary:
		page, err := h.graph.listLibraryRoot(ctx, a, t, target)
		if err != nil {
			return out, err
		}
		for i := range page.Entries {
			page.Entries[i].Reference = h.give(admission, page.Entries[i].target)
		}
		out.Entries, out.More, out.Omitted = &page.Entries, page.More, page.Omitted
	case microsoftSearchFiles:
		found, err := h.graph.searchFiles(ctx, a, t, r.Search)
		if err != nil {
			return out, err
		}
		for i := range found.files {
			found.files[i].Reference = h.give(admission, found.files[i].target)
		}
		out.Files, out.More, out.Omitted = &found.files, found.more, found.omitted
	case microsoftRecentMail, microsoftSearchMail:
		rows, more, omitted, err := h.graph.listMail(ctx, a, t, r.Search)
		if err != nil {
			return out, err
		}
		for i := range rows {
			rows[i].Reference = h.give(admission, rows[i].target)
		}
		out.Messages, out.More, out.Omitted = &rows, more, omitted
	case microsoftReadMail:
		message, err := h.graph.readMail(ctx, a, t, target)
		if err != nil {
			return out, err
		}
		message.Reference = h.give(admission, message.target)
		out.Message = &message
	case microsoftListAttachments:
		rows, more, err := h.graph.listAttachments(ctx, a, t, target)
		if err != nil {
			return out, err
		}
		for i := range rows {
			rows[i].Reference = h.give(admission, rows[i].target)
		}
		out.Attachments, out.More = &rows, more
	case microsoftCreateDraft, microsoftEditDraft:
		var made microsoftTarget
		var err error
		if op == microsoftCreateDraft {
			made, err = h.graph.createDraft(ctx, a, t, *r.Draft)
		} else {
			// One at a time, so that of two calls that saw the same draft
			// the second finds it changed.
			select {
			case admission.c.editing <- struct{}{}:
				made, err = admission.c.editDraft(target, func() (microsoftTarget, error) {
					return h.graph.editDraft(ctx, a, t, target, *r.Draft)
				})
				<-admission.c.editing
			case <-ctx.Done():
				err = errMicrosoftUnavailable
			}
		}
		if err != nil {
			return out, err
		}
		out.Draft = h.give(admission, made)
	case microsoftListEvents, microsoftCalendarAvailability:
		page, err := h.graph.calendarView(ctx, a, t, op, window, func(ctx context.Context) error {
			// An operator can remove the application between Graph pages.
			if client, err := h.apps.App(ctx, a.pin.Tenant); err != nil || client != a.pin.Client {
				return errMicrosoftUnavailable
			}
			return nil
		})
		if err != nil {
			return out, err
		}
		if page.Events != nil {
			for i := range *page.Events {
				event := &(*page.Events)[i]
				event.Reference = h.give(admission, event.target)
			}
		}
		out.Calendar = &page
	case microsoftReadEvent:
		event, err := h.graph.readEvent(ctx, a, t, target, window.zone)
		if err != nil {
			return out, err
		}
		event.Reference = r.Reference
		out.Event, out.TimeZone = &event, window.zone.String()
	default:
		return out, ErrRefused
	}
	return out, nil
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
			Granted: grantedMicrosoftSwitches(r.Scopes), Allowed: slices.Clone(r.Allowed), New: r.unseen(), Generation: r.Generation}
		switch {
		case !r.readable() || c.closed:
			// Nothing but a disconnect is left to do with it, so it names
			// no generation a change could be made from.
			v = MicrosoftConnectionView{ID: r.ID, State: MicrosoftBlocked, Granted: []string{}, Allowed: []string{}, New: []string{}}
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
