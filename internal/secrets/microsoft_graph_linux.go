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
	errMicrosoftReadRefused = errors.New("Microsoft library read not allowed")
	errMicrosoftGraph       = errors.New("Microsoft Graph request failed")
	microsoftGUID           = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
	microsoftDriveID        = regexp.MustCompile(`^[a-zA-Z0-9!_-]{1,256}$`)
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

// microsoftLibraryRead is resolved from companion-owned state. A future use
// listener must supply it only under the connection's serialization boundary,
// with a fresh effective app lookup, and check FilesRead before even acquiring
// a token. The dispatch check below still runs with the actual adapter result.
type microsoftLibraryRead struct {
	pin                     microsoftIdentity
	effectiveTenant, client string
	drive                   string
	filesRead               bool
}

func (a microsoftLibraryRead) allowed() bool {
	return a.filesRead && a.pin.valid() && a.effectiveTenant == a.pin.Tenant &&
		a.client == a.pin.Client && microsoftDriveID.MatchString(a.drive)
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

// microsoftGraph has no general-purpose request surface. The companion's
// Graph methods construct the whole effect; even provider-issued redirects
// and next links are not additional destinations for this first operation.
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

func (g microsoftGraph) listLibraryRoot(ctx context.Context, read microsoftLibraryRead, token microsoftToken) (microsoftLibraryPage, error) {
	if ctx.Err() != nil || !read.allowed() || token.identity != read.pin || token.audience != "https://"+microsoftGraphHost ||
		!slices.Contains(token.scopes, "Files.Read.All") || !slices.Contains(token.scopes, "User.Read") ||
		!token.expires.After(time.Now()) || len(token.bearer) > 32<<10 || !microsoftBearer.MatchString(token.bearer) {
		return microsoftLibraryPage{}, errMicrosoftReadRefused
	}

	if g.transport == nil {
		return microsoftLibraryPage{}, errMicrosoftGraph
	}
	q := url.Values{"$select": {"name,file,folder,remoteItem"}, "$top": {strconv.Itoa(microsoftGraphPageSize)}}
	target := url.URL{Scheme: "https", Host: microsoftGraphHost,
		Path: "/v1.0/drives/" + read.drive + "/root/children", RawQuery: q.Encode()}
	var wire struct {
		Value *[]struct {
			Name   string          `json:"name"`
			File   json.RawMessage `json:"file"`
			Folder json.RawMessage `json:"folder"`
			Remote json.RawMessage `json:"remoteItem"`
		} `json:"value"`
		Next string `json:"@odata.nextLink"`
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		return microsoftLibraryPage{}, errMicrosoftGraph
	}
	req.Header.Set("Authorization", "Bearer "+token.bearer)
	req.Header.Set("Accept", "application/json")
	// RoundTrip, not Client.Do: a redirect is a provider failure, never an
	// invitation to build a second request or send the authorization again.
	res, err := g.transport.RoundTrip(req)
	if err != nil {
		return microsoftLibraryPage{}, errMicrosoftGraph
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return microsoftLibraryPage{}, errMicrosoftGraph // never return provider error bodies or headers
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, microsoftGraphBodyLimit+1))
	if err != nil || len(body) > microsoftGraphBodyLimit || json.Unmarshal(body, &wire) != nil ||
		wire.Value == nil || len(*wire.Value) > microsoftGraphPageSize {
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
	return len(s) > 0 && len(s) <= 1024 && utf8.ValidString(s) &&
		s != "." && s != ".." && !strings.ContainsAny(s, `/\`) && !strings.ContainsFunc(s, func(r rune) bool {
		return unicode.In(r, unicode.Cc, unicode.Zl, unicode.Zp, unicode.Bidi_Control)
	})
}
