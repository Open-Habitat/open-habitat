//go:build linux

package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptrace"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	microsoftGraphHost      = "graph.microsoft.com"
	microsoftGraphPageSize  = 100
	microsoftGraphBodyLimit = 256 << 10
	microsoftMailBodyLimit  = 4 << 20
)

var (
	errMicrosoftReadRefused = errors.New("Microsoft operation not allowed")
	errMicrosoftGraph       = errors.New("Microsoft Graph request failed")
	errMicrosoftNotGranted  = errors.New("not_granted")
	errMicrosoftOutcome     = errors.New("outcome_unknown")
	errMicrosoftNoMailbox   = errors.New("no_mailbox")
	errMicrosoftTooLarge    = errors.New("too_large")
	errMicrosoftNotAFile    = errors.New("not_a_file")
	errMicrosoftChanged     = errors.New("changed")
	errMicrosoftNotOurs     = errors.New("not_agents_draft")
	microsoftGUID           = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
	microsoftDriveID        = regexp.MustCompile(`^[a-zA-Z0-9!_-]{1,256}$`)
	microsoftSiteID         = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252},[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12},[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)
	microsoftMailID         = regexp.MustCompile(`^[A-Za-z0-9_=-]+$`)
	microsoftBearer         = regexp.MustCompile(`^[A-Za-z0-9._~+/-]+=*$`)
)

// The Settings flow pins the tenant-local object ID only after verification
// with /me. The address and the home account ID alone are not tenant-local
// identities. These are private adapter facts, never decoded from use RPCs.
type microsoftIdentity struct {
	Tenant, Client, HomeAccount, LocalObject string
}

func (i microsoftIdentity) valid() bool {
	return microsoftGUID.MatchString(i.Tenant) && microsoftGUID.MatchString(i.Client) &&
		microsoftGUID.MatchString(i.LocalObject) && i.HomeAccount != ""
}

type microsoftToken struct {
	identity microsoftIdentity
	audience string
	scopes   []string
	expires  time.Time
	bearer   string
}

// microsoftKind is what a reference stands for. A row of the table names the
// kind it takes, so a reference works only where its thing makes sense.
type microsoftKind int

const (
	microsoftNoTarget microsoftKind = iota
	microsoftSite
	microsoftLibrary
	microsoftFile       // library and item
	microsoftMessage    // a message; version is what its reader saw
	microsoftAttachment // message and attachment, a file's own bytes only
	microsoftEvent      // an event from the primary calendar view
)

// microsoftTarget is a provider identifier, or the two that name one thing.
type microsoftTarget struct {
	kind       microsoftKind
	id, within string
	version    string
}

func (t microsoftTarget) valid() bool {
	switch t.kind {
	case microsoftNoTarget:
		return t == microsoftTarget{}
	case microsoftSite:
		return microsoftSiteID.MatchString(t.id) && t.within == ""
	case microsoftLibrary:
		return microsoftDriveID.MatchString(t.id) && t.within == ""
	case microsoftFile:
		return microsoftDriveID.MatchString(t.within) && microsoftDriveID.MatchString(t.id)
	case microsoftMessage:
		return validMicrosoftMailID(t.id) && t.within == ""
	case microsoftAttachment:
		return validMicrosoftMailID(t.within) && validMicrosoftMailID(t.id)
	case microsoftEvent:
		return validMicrosoftMailID(t.id) && t.within == ""
	}
	return false
}

func validMicrosoftMailID(s string) bool { return len(s) <= 512 && microsoftMailID.MatchString(s) }

// microsoftOperation is one row of the closed table of effects (ADR 0049):
// the personal switch and the Graph permissions it needs, the only kind of
// target it takes, and the whole request. Nothing else the companion can
// send exists. There is no row that sends, moves, shares or deletes.
type microsoftOperation struct {
	need string // personal switch; empty only for the sign-in's own /me
	// scopes are alternatives: every permission of one of them is needed.
	scopes         [][]string
	target         microsoftKind
	method         string // GET when empty
	path           string // {id} and {within} are the target's
	query          url.Values
	calendarPeriod bool   // takes the bounded CalendarView range and numeric offset
	search         bool   // takes the one free-text value, as a query parameter
	quoted         bool   // that value is a mail search phrase
	body           bool   // takes a body this file constructed
	prefer         string // fixed Prefer header
	success        int    // 200 when 0
}

var (
	microsoftPage     = strconv.Itoa(microsoftGraphPageSize)
	microsoftMailPage = strconv.Itoa(microsoftMailPageSize)
)

const (
	microsoftMailPageSize = 25
	// Identifiers that survive a message being moved, and text instead of
	// HTML, whose links and images could be a sender's.
	microsoftMailPrefer = `IdType="ImmutableId", outlook.body-content-type="text"`
	// microsoftDraftMark is a property of our own on every draft made here.
	// Only a draft that carries it can be changed: what the person wrote is
	// not the agent's to edit. It lives with the draft at Microsoft, so
	// nothing here has to remember which ones they were.
	microsoftDraftMark = "String {7d1f5a3e-0c84-4b1c-9f52-6a3b1e0d9c47} Name OpenHabitatDraft"
	microsoftMailRow   = "id,subject,from,receivedDateTime,isDraft,hasAttachments,bodyPreview"
)

var microsoftMailRead = [][]string{{"User.Read", "Mail.Read"}, {"User.Read", "Mail.ReadWrite"}}

var (
	microsoftReadMe = &microsoftOperation{scopes: [][]string{{"User.Read"}}, path: "/v1.0/me",
		query: url.Values{"$select": {"id,mail,userPrincipalName"}}}

	microsoftFindSites = &microsoftOperation{need: MicrosoftFilesRead, scopes: [][]string{{"User.Read", "Sites.Read.All"}}, search: true, path: "/v1.0/sites",
		query: url.Values{"$select": {"id,displayName,name"}, "$top": {microsoftPage}}}
	microsoftListLibraries = &microsoftOperation{need: MicrosoftFilesRead, scopes: [][]string{{"User.Read", "Files.Read.All", "Sites.Read.All"}}, target: microsoftSite, path: "/v1.0/sites/{id}/drives",
		query: url.Values{"$select": {"id,name,driveType"}, "$top": {microsoftPage}}}
	microsoftListLibrary = &microsoftOperation{need: MicrosoftFilesRead, scopes: [][]string{{"User.Read", "Files.Read.All"}}, target: microsoftLibrary, path: "/v1.0/drives/{id}/root/children",
		query: url.Values{"$select": {"id,name,file,folder,remoteItem"}, "$top": {microsoftPage}}}

	// Search looks inside files, so it belongs to opening them, not to names.
	microsoftSearchFiles = &microsoftOperation{need: MicrosoftFilesContent, scopes: [][]string{{"User.Read", "Files.Read.All", "Sites.Read.All"}}, method: http.MethodPost, path: "/v1.0/search/query", body: true}
	microsoftFileFacts   = &microsoftOperation{need: MicrosoftFilesContent, scopes: [][]string{{"User.Read", "Files.Read.All"}}, target: microsoftFile, path: "/v1.0/drives/{within}/items/{id}",
		query: url.Values{"$select": {"name,size,file,remoteItem"}}}
	microsoftFileContent = &microsoftOperation{need: MicrosoftFilesContent, scopes: [][]string{{"User.Read", "Files.Read.All"}}, target: microsoftFile, path: "/v1.0/drives/{within}/items/{id}/content", success: http.StatusFound}

	microsoftRecentMail = &microsoftOperation{need: MicrosoftMailRead, scopes: microsoftMailRead, path: "/v1.0/me/mailFolders/inbox/messages", prefer: microsoftMailPrefer,
		query: url.Values{"$select": {microsoftMailRow}, "$top": {microsoftMailPage}, "$orderby": {"receivedDateTime desc"}}}
	microsoftSearchMail = &microsoftOperation{need: MicrosoftMailRead, scopes: microsoftMailRead, path: "/v1.0/me/messages", search: true, quoted: true, prefer: microsoftMailPrefer,
		query: url.Values{"$select": {microsoftMailRow}, "$top": {microsoftMailPage}}}
	microsoftReadMail = &microsoftOperation{need: MicrosoftMailRead, scopes: microsoftMailRead, target: microsoftMessage, path: "/v1.0/me/messages/{id}", prefer: microsoftMailPrefer,
		query: url.Values{"$select": {"subject,from,toRecipients,ccRecipients,receivedDateTime,isDraft,hasAttachments,body,changeKey"}}}
	microsoftListAttachments = &microsoftOperation{need: MicrosoftMailRead, scopes: microsoftMailRead, target: microsoftMessage, path: "/v1.0/me/messages/{id}/attachments", prefer: microsoftMailPrefer,
		query: url.Values{"$select": {"id,name,contentType,size"}, "$top": {microsoftMailPage}}}
	microsoftAttachmentContent = &microsoftOperation{need: MicrosoftMailRead, scopes: microsoftMailRead, target: microsoftAttachment, path: "/v1.0/me/messages/{within}/attachments/{id}/$value", prefer: microsoftMailPrefer}

	microsoftDraftScopes = [][]string{{"User.Read", "Mail.ReadWrite"}}
	microsoftCreateDraft = &microsoftOperation{need: MicrosoftMailDrafts, scopes: microsoftDraftScopes, method: http.MethodPost, path: "/v1.0/me/messages", body: true, prefer: microsoftMailPrefer, success: http.StatusCreated}
	microsoftDraftFacts  = &microsoftOperation{need: MicrosoftMailDrafts, scopes: microsoftDraftScopes, target: microsoftMessage, path: "/v1.0/me/messages/{id}", prefer: microsoftMailPrefer,
		query: url.Values{"$select": {"isDraft,changeKey"}, "$expand": {"singleValueExtendedProperties($filter=id eq '" + microsoftDraftMark + "')"}}}
	microsoftEditDraft = &microsoftOperation{need: MicrosoftMailDrafts, scopes: microsoftDraftScopes, target: microsoftMessage, method: http.MethodPatch, path: "/v1.0/me/messages/{id}", body: true, prefer: microsoftMailPrefer}
)

func (op *microsoftOperation) covered(scopes []string) bool {
	return slices.ContainsFunc(op.scopes, func(all []string) bool {
		return !slices.ContainsFunc(all, func(scope string) bool { return !slices.Contains(scopes, scope) })
	})
}

// writes is whether a lost answer leaves the outcome unknown.
func (op *microsoftOperation) writes() bool {
	return op == microsoftCreateDraft || op == microsoftEditDraft
}

// microsoftAuthority is resolved from companion-owned state and the
// gateway's current application lookup, under the connection's serialization
// boundary. The switch is also checked before a token is even acquired; the
// check here still runs with the actual adapter result.
type microsoftAuthority struct {
	pin                     microsoftIdentity
	effectiveTenant, client string
	allowed                 []string
	rule                    func(string) error
}

func (a microsoftAuthority) permits(op *microsoftOperation) bool {
	return a.pin.valid() && a.effectiveTenant == a.pin.Tenant && a.client == a.pin.Client &&
		(op.need == "" || slices.Contains(a.allowed, op.need))
}

type microsoftLibraryEntry struct {
	Name string `json:"name"`
	Kind string `json:"kind"`
	// Reference opens a file, if the person allows opening files.
	Reference string `json:"reference,omitempty"`
	target    microsoftTarget
}

type microsoftLibraryPage struct {
	Entries []microsoftLibraryEntry `json:"entries"`
	More    bool                    `json:"more"`
	Omitted bool                    `json:"omitted"`
}

// microsoftPlace is a site or library with its provider identifier, which
// stays in the companion: the use plane exchanges it for an opaque handle.
type microsoftPlace struct {
	target microsoftTarget
	name   string
}

type microsoftPlaces struct {
	places        []microsoftPlace
	more, omitted bool
}

// microsoftGraph has no general-purpose request surface. The companion's
// Graph methods construct the whole effect; even provider-issued redirects
// and next links are not additional destinations.
type microsoftGraph struct {
	transport *http.Transport
	storage   *http.Transport // where a file's one redirect leads
}

func newMicrosoftGraph() microsoftGraph {
	// Use a fresh HTTP/1 connection so transport-level replay on a reused
	// connection or refused HTTP/2 stream cannot bypass a dispatch check.
	protocols := new(http.Protocols)
	protocols.SetHTTP1(true)
	return microsoftGraph{transport: &http.Transport{
		DialContext:            (&net.Dialer{Timeout: 5 * time.Second}).DialContext,
		Protocols:              protocols,
		DisableKeepAlives:      true,
		TLSHandshakeTimeout:    5 * time.Second,
		MaxResponseHeaderBytes: 32 << 10,
	}}
}

// request checks everything about one dispatch and constructs it. Nothing
// reaches the network from here.
func (g microsoftGraph) request(ctx context.Context, a microsoftAuthority, token microsoftToken, op *microsoftOperation, target microsoftTarget, search string, body any) (*http.Request, error) {
	return g.requestWithCalendarPeriod(ctx, a, token, op, target, search, body, nil)
}

func (g microsoftGraph) requestWithCalendarPeriod(ctx context.Context, a microsoftAuthority, token microsoftToken, op *microsoftOperation, target microsoftTarget, search string, body any, period *microsoftCalendarGraphPeriod) (*http.Request, error) {
	if a.rule != nil {
		if err := a.rule(op.need); err != nil {
			return nil, err
		}
	}
	if ctx.Err() != nil || !a.permits(op) || token.identity != a.pin || token.audience != "https://"+microsoftGraphHost ||
		target.kind != op.target || !target.valid() || op.search != (search != "") || op.quoted && strings.ContainsAny(search, `"\`) || op.body != (body != nil) ||
		!token.expires.After(time.Now()) || len(token.bearer) > 32<<10 || !microsoftBearer.MatchString(token.bearer) ||
		op.calendarPeriod != (period != nil) || period != nil && !period.valid() {
		return nil, errMicrosoftReadRefused
	}
	if !op.covered(token.scopes) {
		return nil, errMicrosoftNotGranted
	}
	if g.transport == nil {
		return nil, errMicrosoftGraph
	}
	q := url.Values{}
	for k, v := range op.query {
		q[k] = v
	}
	if period != nil {
		period.add(q)
	}
	switch {
	case op.quoted:
		q.Set("$search", `"`+search+`"`)
	case op.search:
		q.Set("search", search)
	}
	var payload io.Reader
	if op.body {
		b, err := json.Marshal(body)
		if err != nil {
			return nil, errMicrosoftReadRefused
		}
		payload = bytes.NewReader(b)
	}
	method := op.method
	if method == "" {
		method = http.MethodGet
	}
	path := strings.NewReplacer("{id}", target.id, "{within}", target.within).Replace(op.path)
	destination := url.URL{Scheme: "https", Host: microsoftGraphHost, Path: path, RawQuery: strings.ReplaceAll(q.Encode(), "+", "%20")}
	req, err := http.NewRequestWithContext(ctx, method, destination.String(), payload)
	if err != nil {
		return nil, errMicrosoftGraph
	}
	req.Header.Set("Authorization", "Bearer "+token.bearer)
	req.Header.Set("Accept", "application/json")
	if op.body {
		req.Header.Set("Content-Type", "application/json")
	}
	if op.prefer != "" {
		req.Header.Set("Prefer", op.prefer)
	}
	return req, nil
}

// send dispatches a constructed request once. RoundTrip, not Client.Do: a
// redirect is a provider failure, never an invitation to build a second
// request or send the authorization again. The one operation whose answer is
// a redirect says so in its row, and transfer decides about its destination.
func (g microsoftGraph) send(req *http.Request, op *microsoftOperation) (*http.Response, error) {
	var sent atomic.Bool // set by the transport's own goroutine
	if op.writes() {
		req = req.WithContext(httptrace.WithClientTrace(req.Context(), &httptrace.ClientTrace{WroteHeaders: func() { sent.Store(true) }}))
	}
	lost := func() error {
		if sent.Load() {
			return errMicrosoftOutcome
		}
		return errMicrosoftGraph
	}
	res, err := g.transport.RoundTrip(req)
	if err != nil {
		return nil, lost()
	}
	want := op.success
	if want == 0 {
		want = http.StatusOK
	}
	if res.StatusCode == want {
		return res, nil
	}
	defer res.Body.Close()
	if op.writes() && (res.StatusCode < 400 || res.StatusCode >= 500) {
		return nil, errMicrosoftOutcome
	}
	// Only a closed set of codes leaves here, never a provider's own text.
	if op.need == MicrosoftMailRead || op.need == MicrosoftMailDrafts || op.need == MicrosoftCalendarRead {
		var wire struct {
			Error struct {
				Code string `json:"code"`
			} `json:"error"`
		}
		body, err := io.ReadAll(io.LimitReader(res.Body, 16<<10))
		if err == nil && json.Unmarshal(body, &wire) == nil && slices.Contains([]string{"MailboxNotEnabledForRESTAPI", "MailboxNotSupportedForRESTAPI", "MailboxNotFound", "ErrorNonExistentMailbox"}, wire.Error.Code) {
			return nil, errMicrosoftNoMailbox
		}
	}
	if op == microsoftReadEvent && res.StatusCode == http.StatusNotFound {
		return nil, errMicrosoftUnknown
	}
	return nil, errMicrosoftGraph
}

// do dispatches op once and decodes the bounded answer into wire.
func (g microsoftGraph) do(ctx context.Context, a microsoftAuthority, token microsoftToken, op *microsoftOperation, target microsoftTarget, search string, body, wire any) error {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := g.request(ctx, a, token, op, target, search, body)
	if err != nil {
		return err
	}
	return g.decode(req, op, wire)
}

func (g microsoftGraph) decode(req *http.Request, op *microsoftOperation, wire any) error {
	res, err := g.send(req, op)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	limit := int64(microsoftGraphBodyLimit)
	if op == microsoftReadMail || op == microsoftReadEvent {
		limit = microsoftMailBodyLimit
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	switch {
	case err == nil && int64(len(b)) <= limit && json.Unmarshal(b, wire) == nil:
		return nil
	case op.writes():
		return errMicrosoftOutcome // it happened; what came of it is unread
	case int64(len(b)) > limit && (op == microsoftReadMail || op == microsoftReadEvent):
		return errMicrosoftTooLarge
	}
	return errMicrosoftGraph
}

// me is the sign-in's verification of the account the token belongs to. The
// address is a label only.
func (g microsoftGraph) me(ctx context.Context, a microsoftAuthority, token microsoftToken) (address string, err error) {
	var wire struct {
		ID   string `json:"id"`
		Mail string `json:"mail"`
		UPN  string `json:"userPrincipalName"`
	}
	if err := g.do(ctx, a, token, microsoftReadMe, microsoftTarget{}, "", nil, &wire); err != nil {
		return "", err
	}
	if strings.ToLower(wire.ID) != a.pin.LocalObject {
		return "", errMicrosoftReadRefused
	}
	for _, address := range []string{wire.Mail, wire.UPN} {
		if address != "" && len(address) <= 254 && microsoftText(address) {
			return address, nil
		}
	}
	return "", errMicrosoftGraph
}

func (g microsoftGraph) findSites(ctx context.Context, a microsoftAuthority, token microsoftToken, search string) (microsoftPlaces, error) {
	var wire struct {
		Value *[]struct{ ID, DisplayName, Name string } `json:"value"`
		Next  string                                    `json:"@odata.nextLink"`
	}
	if err := g.do(ctx, a, token, microsoftFindSites, microsoftTarget{}, search, nil, &wire); err != nil {
		return microsoftPlaces{}, err
	}
	if wire.Value == nil || len(*wire.Value) > microsoftGraphPageSize {
		return microsoftPlaces{}, errMicrosoftGraph
	}
	out := microsoftPlaces{more: wire.Next != ""}
	for _, site := range *wire.Value {
		name := site.DisplayName
		if name == "" {
			name = site.Name
		}
		out.add(microsoftTarget{kind: microsoftSite, id: site.ID}, name)
	}
	return out, nil
}

func (g microsoftGraph) listLibraries(ctx context.Context, a microsoftAuthority, token microsoftToken, site microsoftTarget) (microsoftPlaces, error) {
	var wire struct {
		Value *[]struct{ ID, Name, DriveType string } `json:"value"`
		Next  string                                  `json:"@odata.nextLink"`
	}
	if err := g.do(ctx, a, token, microsoftListLibraries, site, "", nil, &wire); err != nil {
		return microsoftPlaces{}, err
	}
	if wire.Value == nil || len(*wire.Value) > microsoftGraphPageSize {
		return microsoftPlaces{}, errMicrosoftGraph
	}
	out := microsoftPlaces{more: wire.Next != ""}
	for _, drive := range *wire.Value {
		if drive.DriveType != "documentLibrary" {
			out.omitted = true
			continue
		}
		out.add(microsoftTarget{kind: microsoftLibrary, id: drive.ID}, drive.Name)
	}
	return out, nil
}

func (p *microsoftPlaces) add(target microsoftTarget, name string) {
	if !target.valid() || len(name) > 1024 || !microsoftText(name) {
		p.omitted = true
		return
	}
	p.places = append(p.places, microsoftPlace{target: target, name: name})
}

func (g microsoftGraph) listLibraryRoot(ctx context.Context, a microsoftAuthority, token microsoftToken, drive microsoftTarget) (microsoftLibraryPage, error) {
	var wire struct {
		Value *[]struct {
			ID     string          `json:"id"`
			Name   string          `json:"name"`
			File   json.RawMessage `json:"file"`
			Folder json.RawMessage `json:"folder"`
			Remote json.RawMessage `json:"remoteItem"`
		} `json:"value"`
		Next string `json:"@odata.nextLink"`
	}
	if err := g.do(ctx, a, token, microsoftListLibrary, drive, "", nil, &wire); err != nil {
		return microsoftLibraryPage{}, err
	}
	if wire.Value == nil || len(*wire.Value) > microsoftGraphPageSize {
		return microsoftLibraryPage{}, errMicrosoftGraph
	}
	out := microsoftLibraryPage{Entries: make([]microsoftLibraryEntry, 0, len(*wire.Value)), More: wire.Next != ""}
	for _, entry := range *wire.Value {
		file, folder := microsoftObjectFacet(entry.File), microsoftObjectFacet(entry.Folder)
		if file == folder || !microsoftEntryName(entry.Name) || (len(entry.Remote) != 0 && string(entry.Remote) != "null") {
			out.Omitted = true // a shortcut may refer to another library or account
			continue
		}
		row := microsoftLibraryEntry{Name: entry.Name, Kind: "folder"}
		if file {
			row.Kind = "file"
			if t := (microsoftTarget{kind: microsoftFile, within: drive.id, id: entry.ID}); t.valid() {
				row.target = t
			}
		}
		out.Entries = append(out.Entries, row)
	}
	return out, nil
}

func microsoftObjectFacet(raw json.RawMessage) bool {
	return len(raw) != 0 && raw[0] == '{'
}

func microsoftEntryName(s string) bool {
	return len(s) <= 1024 && s != "." && s != ".." && !strings.ContainsAny(s, `/\`) && microsoftText(s)
}

// microsoftText is non-empty provider text without anything that breaks a
// line or reorders what a person reads.
func microsoftText(s string) bool {
	return s != "" && utf8.ValidString(s) && !strings.ContainsFunc(s, func(r rune) bool {
		return unicode.In(r, unicode.Cc, unicode.Zl, unicode.Zp, unicode.Bidi_Control)
	})
}
