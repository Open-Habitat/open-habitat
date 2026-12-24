//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"syscall"
	"time"
)

// maxMicrosoftFile bounds one file or attachment, by what Microsoft says it
// is and again by what arrives.
const maxMicrosoftFile = 50 << 20

type microsoftFoundFile struct {
	Name      string `json:"name"`
	Size      int64  `json:"size"`
	Modified  string `json:"modified,omitempty"`
	Reference string `json:"reference"`
	target    microsoftTarget
}

type microsoftFiles struct {
	files         []microsoftFoundFile
	more, omitted bool
}

// searchFiles asks for files and keeps only files. Microsoft's answer can
// carry other kinds of hits, and each hit an excerpt, links and the
// identifiers of its surroundings: none of that is passed on.
func (g microsoftGraph) searchFiles(ctx context.Context, a microsoftAuthority, token microsoftToken, search string) (microsoftFiles, error) {
	body := map[string]any{"requests": []any{map[string]any{
		"entityTypes": []string{"driveItem"}, "query": map[string]string{"queryString": search}, "from": 0, "size": microsoftMailPageSize,
	}}}
	var wire struct {
		Value []struct {
			Containers []struct {
				Hits []struct {
					Resource struct {
						Type     string          `json:"@odata.type"`
						ID       string          `json:"id"`
						Name     string          `json:"name"`
						Size     int64           `json:"size"`
						Modified string          `json:"lastModifiedDateTime"`
						Folder   json.RawMessage `json:"folder"`
						Remote   json.RawMessage `json:"remoteItem"`
						Parent   struct {
							Drive string `json:"driveId"`
						} `json:"parentReference"`
					} `json:"resource"`
				} `json:"hits"`
				More bool `json:"moreResultsAvailable"`
			} `json:"hitsContainers"`
		} `json:"value"`
	}
	if err := g.do(ctx, a, token, microsoftSearchFiles, microsoftTarget{}, "", body, &wire); err != nil {
		return microsoftFiles{}, err
	}
	out := microsoftFiles{files: []microsoftFoundFile{}}
	for _, answer := range wire.Value {
		for _, c := range answer.Containers {
			out.more = out.more || c.More
			for _, hit := range c.Hits {
				r := hit.Resource
				t := microsoftTarget{kind: microsoftFile, within: r.Parent.Drive, id: r.ID}
				if strings.TrimPrefix(r.Type, "#") != "microsoft.graph.driveItem" || microsoftObjectFacet(r.Folder) || microsoftObjectFacet(r.Remote) ||
					!t.valid() || !microsoftEntryName(r.Name) || r.Size < 0 || len(out.files) >= microsoftMailPageSize {
					out.omitted = true
					continue
				}
				out.files = append(out.files, microsoftFoundFile{Name: r.Name, Size: r.Size, Modified: microsoftTime(r.Modified), target: t})
			}
		}
	}
	return out, nil
}

// openFile checks what the item is, asks Graph for its bytes, and follows
// the one redirect that answer is. The redirect's address is a capability:
// anyone holding it can fetch the file. It is used here and never returned,
// logged or put in an error.
func (g microsoftGraph) openFile(ctx context.Context, a microsoftAuthority, token microsoftToken, file microsoftTarget) (io.ReadCloser, error) {
	var facts struct {
		Size   int64           `json:"size"`
		File   json.RawMessage `json:"file"`
		Remote json.RawMessage `json:"remoteItem"`
	}
	if err := g.do(ctx, a, token, microsoftFileFacts, file, "", nil, &facts); err != nil {
		return nil, err
	}
	if !microsoftObjectFacet(facts.File) || microsoftObjectFacet(facts.Remote) {
		return nil, errMicrosoftNotAFile
	}
	if facts.Size > maxMicrosoftFile {
		return nil, errMicrosoftTooLarge
	}
	req, err := g.request(ctx, a, token, microsoftFileContent, file, "", nil)
	if err != nil {
		return nil, err
	}
	res, err := g.send(req, microsoftFileContent)
	if err != nil {
		return nil, err
	}
	res.Body.Close()
	to, ok := microsoftTransferURL(res.Header.Get("Location"))
	if !ok {
		return nil, errMicrosoftGraph
	}
	// A new request with nothing of the first: not its token, not a referrer.
	next, err := http.NewRequestWithContext(ctx, http.MethodGet, to.String(), nil)
	if err != nil {
		return nil, errMicrosoftGraph
	}
	if a.rule != nil {
		if err := a.rule(MicrosoftFilesContent); err != nil {
			return nil, err
		}
	}
	return g.stream(g.storage, next)
}

// openAttachment is a file attachment's own bytes, from Graph itself.
func (g microsoftGraph) openAttachment(ctx context.Context, a microsoftAuthority, token microsoftToken, attachment microsoftTarget) (io.ReadCloser, error) {
	req, err := g.request(ctx, a, token, microsoftAttachmentContent, attachment, "", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/octet-stream")
	return g.stream(g.transport, req)
}

func (g microsoftGraph) stream(t *http.Transport, req *http.Request) (io.ReadCloser, error) {
	if t == nil {
		return nil, errMicrosoftGraph
	}
	res, err := t.RoundTrip(req)
	if err != nil {
		return nil, errMicrosoftGraph
	}
	switch {
	case res.StatusCode != http.StatusOK: // another redirect included
		err = errMicrosoftGraph
	case res.ContentLength > maxMicrosoftFile:
		err = errMicrosoftTooLarge
	default:
		return res.Body, nil
	}
	res.Body.Close()
	return nil, err
}

// microsoftTransferURL admits only Microsoft's own file storage over HTTPS.
func microsoftTransferURL(location string) (*url.URL, bool) {
	if location == "" || len(location) > 8<<10 {
		return nil, false
	}
	u, err := url.Parse(location)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Opaque != "" || u.Fragment != "" || u.Host != u.Hostname() {
		return nil, false
	}
	host := strings.ToLower(u.Host)
	for _, storage := range []string{".sharepoint.com", ".1drv.com"} {
		if name, ok := strings.CutSuffix(host, storage); ok && microsoftHostLabels(name) {
			return u, true
		}
	}
	return nil, false
}

func microsoftHostLabels(s string) bool {
	if s == "" || strings.HasPrefix(s, ".") || strings.HasSuffix(s, ".") || strings.Contains(s, "..") {
		return false
	}
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '.') {
			return false
		}
	}
	return true
}

// newMicrosoftStorage dials only public addresses, checked on the address
// actually connected to, so a name that resolves inward leads nowhere.
func newMicrosoftStorage() *http.Transport {
	t := newMicrosoftGraph().transport
	t.DialContext = (&net.Dialer{Timeout: 5 * time.Second, Control: func(_, address string, _ syscall.RawConn) error {
		at, err := netip.ParseAddrPort(address)
		if err != nil || at.Port() != 443 || !publicMicrosoftAddress(at.Addr()) {
			return errMicrosoftGraph
		}
		return nil
	}}).DialContext
	t.DisableCompression = true // the bytes as stored
	t.ResponseHeaderTimeout = 20 * time.Second
	return t
}

func publicMicrosoftAddress(a netip.Addr) bool {
	a = a.Unmap()
	if !a.IsValid() || !a.IsGlobalUnicast() || a.IsPrivate() {
		return false
	}
	for _, p := range []string{"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4",
		"64:ff9b::/96", "64:ff9b:1::/48", "100::/64", "2001::/23", "2001:db8::/32", "2002::/16", "fec0::/10"} {
		if netip.MustParsePrefix(p).Contains(a) {
			return false
		}
	}
	return true
}

// microsoftTime passes on a time only as one.
func microsoftTime(s string) string {
	at, err := time.Parse(time.RFC3339, s)
	if err != nil || at.Year() < 1970 || at.Year() > 9999 {
		return ""
	}
	return at.UTC().Format(time.RFC3339)
}
