//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	microsoftGraphHost      = "graph.microsoft.com"
	microsoftGraphPageSize  = 100
	microsoftGraphBodyLimit = 256 << 10
)

var (
	errMicrosoftReadRefused = errors.New("Microsoft operation not allowed")
	errMicrosoftGraph       = errors.New("Microsoft Graph request failed")
	microsoftGUID           = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
	microsoftDriveID        = regexp.MustCompile(`^[a-zA-Z0-9!_-]{1,256}$`)
	microsoftSiteID         = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252},[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12},[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)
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

// microsoftOperation is one row of the closed table of effects (ADR 0049):
// the personal switch and the Graph permissions it needs, the only target it
// takes, and the whole request. Nothing else the companion can send exists.
type microsoftOperation struct {
	need   string // personal switch; empty only for the sign-in's own /me
	scopes []string
	target *regexp.Regexp // nil: no target
	path   string         // %s is the target
	search bool           // takes the one free-text search value
	query  url.Values
}

var microsoftPage = strconv.Itoa(microsoftGraphPageSize)

var (
	microsoftReadMe = &microsoftOperation{scopes: []string{"User.Read"}, path: "/v1.0/me",
		query: url.Values{"$select": {"id,mail,userPrincipalName"}}}
	microsoftFindSites = &microsoftOperation{need: MicrosoftFilesRead, scopes: []string{"User.Read", "Sites.Read.All"}, search: true, path: "/v1.0/sites",
		query: url.Values{"$select": {"id,displayName,name"}, "$top": {microsoftPage}}}
	microsoftListLibraries = &microsoftOperation{need: MicrosoftFilesRead, scopes: []string{"User.Read", "Files.Read.All", "Sites.Read.All"}, target: microsoftSiteID, path: "/v1.0/sites/%s/drives",
		query: url.Values{"$select": {"id,name,driveType"}, "$top": {microsoftPage}}}
	microsoftListLibrary = &microsoftOperation{need: MicrosoftFilesRead, scopes: []string{"User.Read", "Files.Read.All"}, target: microsoftDriveID, path: "/v1.0/drives/%s/root/children",
		query: url.Values{"$select": {"name,file,folder,remoteItem"}, "$top": {microsoftPage}}}
)

// microsoftAuthority is resolved from companion-owned state and the
// gateway's current application lookup, under the connection's serialization
// boundary. The switch is also checked before a token is even acquired; the
// check here still runs with the actual adapter result.
type microsoftAuthority struct {
	pin                     microsoftIdentity
	effectiveTenant, client string
	allowed                 []string
}

func (a microsoftAuthority) permits(op *microsoftOperation) bool {
	return a.pin.valid() && a.effectiveTenant == a.pin.Tenant && a.client == a.pin.Client &&
		(op.need == "" || slices.Contains(a.allowed, op.need))
}

type microsoftLibraryEntry struct {
	Name string `json:"name"`
	Kind string `json:"kind"`
}

type microsoftLibraryPage struct {
	Entries []microsoftLibraryEntry `json:"entries"`
	More    bool                    `json:"more"`
	Omitted bool                    `json:"omitted"`
}

// microsoftPlace is a site or library with its provider identifier, which
// stays in the companion: the use plane exchanges it for an opaque handle.
type microsoftPlace struct{ id, name string }

type microsoftPlaces struct {
	places        []microsoftPlace
	more, omitted bool
}

// microsoftGraph has no general-purpose request surface. The companion's
// Graph methods construct the whole effect; even provider-issued redirects
// and next links are not additional destinations.
type microsoftGraph struct{ transport *http.Transport }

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

// get dispatches op once and decodes the bounded answer into wire.
func (g microsoftGraph) get(ctx context.Context, a microsoftAuthority, token microsoftToken, op *microsoftOperation, target, search string, wire any) error {
	if ctx.Err() != nil || !a.permits(op) || token.identity != a.pin || token.audience != "https://"+microsoftGraphHost ||
		(op.target == nil) != (target == "") || op.target != nil && !op.target.MatchString(target) || op.search != (search != "") ||
		!token.expires.After(time.Now()) || len(token.bearer) > 32<<10 || !microsoftBearer.MatchString(token.bearer) {
		return errMicrosoftReadRefused
	}
	for _, scope := range op.scopes {
		if !slices.Contains(token.scopes, scope) {
			return errMicrosoftReadRefused
		}
	}
	if g.transport == nil {
		return errMicrosoftGraph
	}
	q := url.Values{}
	for k, v := range op.query {
		q[k] = v
	}
	if op.search {
		q.Set("search", search)
	}
	destination := url.URL{Scheme: "https", Host: microsoftGraphHost, Path: strings.Replace(op.path, "%s", target, 1), RawQuery: q.Encode()}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, destination.String(), nil)
	if err != nil {
		return errMicrosoftGraph
	}
	req.Header.Set("Authorization", "Bearer "+token.bearer)
	req.Header.Set("Accept", "application/json")
	// RoundTrip, not Client.Do: a redirect is a provider failure, never an
	// invitation to build a second request or send the authorization again.
	res, err := g.transport.RoundTrip(req)
	if err != nil {
		return errMicrosoftGraph
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return errMicrosoftGraph // never return provider error bodies or headers
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, microsoftGraphBodyLimit+1))
	if err != nil || len(body) > microsoftGraphBodyLimit || json.Unmarshal(body, wire) != nil {
		return errMicrosoftGraph
	}
	return nil
}

// me is the sign-in's verification of the account the token belongs to. The
// address is a label only.
func (g microsoftGraph) me(ctx context.Context, a microsoftAuthority, token microsoftToken) (address string, err error) {
	var wire struct {
		ID   string `json:"id"`
		Mail string `json:"mail"`
		UPN  string `json:"userPrincipalName"`
	}
	if err := g.get(ctx, a, token, microsoftReadMe, "", "", &wire); err != nil {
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
	if err := g.get(ctx, a, token, microsoftFindSites, "", search, &wire); err != nil {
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
		out.add(microsoftSiteID, site.ID, name)
	}
	return out, nil
}

func (g microsoftGraph) listLibraries(ctx context.Context, a microsoftAuthority, token microsoftToken, site string) (microsoftPlaces, error) {
	var wire struct {
		Value *[]struct{ ID, Name, DriveType string } `json:"value"`
		Next  string                                  `json:"@odata.nextLink"`
	}
	if err := g.get(ctx, a, token, microsoftListLibraries, site, "", &wire); err != nil {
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
		out.add(microsoftDriveID, drive.ID, drive.Name)
	}
	return out, nil
}

func (p *microsoftPlaces) add(id *regexp.Regexp, value, name string) {
	if !id.MatchString(value) || len(name) > 1024 || !microsoftText(name) {
		p.omitted = true
		return
	}
	p.places = append(p.places, microsoftPlace{id: value, name: name})
}

func (g microsoftGraph) listLibraryRoot(ctx context.Context, a microsoftAuthority, token microsoftToken, drive string) (microsoftLibraryPage, error) {
	var wire struct {
		Value *[]struct {
			Name   string          `json:"name"`
			File   json.RawMessage `json:"file"`
			Folder json.RawMessage `json:"folder"`
			Remote json.RawMessage `json:"remoteItem"`
		} `json:"value"`
		Next string `json:"@odata.nextLink"`
	}
	if err := g.get(ctx, a, token, microsoftListLibrary, drive, "", &wire); err != nil {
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
		kind := "file"
		if folder {
			kind = "folder"
		}
		out.Entries = append(out.Entries, microsoftLibraryEntry{Name: entry.Name, Kind: kind})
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
