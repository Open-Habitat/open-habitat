//go:build linux

package integrations

import (
	"bytes"
	"context"
	"encoding/xml"
	"errors"
	"fmt"
	"net/url"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"

	ical "github.com/emersion/go-ical"
	"github.com/robinvdvleuten/tzatziki"
)

// CalendarError is safe to show to the person: no transport, parser or server
// response text leaves this adapter.
type CalendarError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Status  int    `json:"http_status,omitempty"`
}

func (e *CalendarError) Error() string { return e.Message }

func calendarError(code, message string) *CalendarError {
	return &CalendarError{Code: code, Message: message}
}

func calendarHTTP(method string, code int) *CalendarError {
	e := &CalendarError{Code: "provider_refused", Status: code, Message: fmt.Sprintf("Calendar server refused %s (HTTP %d).", method, code)}
	switch code {
	case 401:
		e.Code, e.Message = "sign_in_required", "Calendar sign-in was rejected; renew the connection in Settings."
	case 403:
		e.Code, e.Message = "provider_refused", fmt.Sprintf("Calendar server did not permit %s (HTTP 403); check calendar access or provider support.", method)
	case 404, 410:
		e.Code, e.Message = "not_found", "The calendar resource was not found; list calendars or events again."
	case 412:
		e.Code, e.Message = "version_conflict", "The calendar server refused the resource version; read it again before deciding whether to write."
	}
	return e
}

type CalendarCollection struct {
	Account string `json:"account"`
	ID      string `json:"calendar"`
	Name    string `json:"name"`
}

type CalendarFailure struct {
	Account  string `json:"account"`
	Calendar string `json:"calendar,omitempty"`
	*CalendarError
}

type calendarDAV struct {
	env       Env
	account   PasswordAccount
	base      *url.URL
	tool, pin string
}

func openCalendar(ctx context.Context, env Env, account string) (*calendarDAV, *CalendarError) {
	d := &dav{CalDAV}
	if !ValidAddress(account) {
		return nil, calendarError("invalid_account", "Select a connected CalDAV account by its address.")
	}
	a, err := d.read(env, account)
	if errors.Is(err, os.ErrNotExist) {
		return nil, calendarError("account_not_found", "No CalDAV connection with that address; check Settings.")
	}
	if err != nil {
		return nil, calendarError("connection_unreadable", "CalDAV connection could not be read; check Settings.")
	}
	tool, ok := env.Tool("curl")
	if !ok {
		return nil, calendarError("curl_unavailable", "The installed curl is unavailable; ask the operator to check the installation.")
	}
	base, _ := url.Parse(a.URL) // dav.read validates the stored URL.
	pin, err := davPin(ctx, env, a.URL)
	if errors.Is(err, errDAVDestination) {
		return nil, calendarError("destination_refused", "Calendar server resolves to a destination not permitted for this connection.")
	}
	if err != nil {
		return nil, calendarError("server_unreachable", "Calendar server address could not be resolved.")
	}
	return &calendarDAV{env: env, account: a, base: base, tool: tool, pin: pin}, nil
}

// CalendarPath accepts only an escaped absolute path, not a URL, query or
// traversal. A path is bound to the selected, discovered collection below.
func CalendarPath(path string) bool {
	if len(path) > 2048 || !strings.HasPrefix(path, "/") || strings.HasPrefix(path, "//") || strings.ContainsAny(path, "?#") {
		return false
	}
	for _, part := range strings.Split(path, "/") {
		decoded, err := url.PathUnescape(part)
		if err != nil || decoded == "." || decoded == ".." || strings.ContainsAny(decoded, `/\`) {
			return false
		}
		for _, c := range decoded {
			if c < 32 || c == 127 {
				return false
			}
		}
	}
	for _, c := range path {
		if c <= 32 || c >= 127 {
			return false
		}
	}
	return true
}

func (c *calendarDAV) href(ref string) (string, bool) {
	u, err := url.Parse(ref)
	if err != nil || u.Opaque != "" || u.User != nil || u.ForceQuery || u.RawQuery != "" || strings.Contains(ref, "#") ||
		!CalendarPath(u.EscapedPath()) || (!u.IsAbs() && !strings.HasPrefix(ref, "/")) || strings.HasPrefix(ref, "//") {
		return "", false
	}
	if u.IsAbs() && (u.Scheme != "https" || !strings.EqualFold(u.Hostname(), c.base.Hostname()) || calendarPort(u) != calendarPort(c.base)) {
		return "", false
	}
	return u.EscapedPath(), true
}

func calendarPort(u *url.URL) string {
	if u.Port() == "" {
		return "443"
	}
	return u.Port()
}

func calendarMember(collection, resource string) bool {
	rest, ok := strings.CutPrefix(resource, strings.TrimSuffix(collection, "/")+"/")
	return CalendarPath(resource) && ok && rest != "" && !strings.Contains(rest, "/")
}

func calendarWriteUnknown() *CalendarError {
	return calendarError("write_outcome_unknown", "The calendar server did not confirm creation; read back or retry only with the same account, calendar, key and event fields.")
}

func (c *calendarDAV) request(ctx context.Context, method, path, depth, mime, body string, headers ...string) (int, string, []byte, *CalendarError) {
	if !CalendarPath(path) {
		return 0, "", nil, calendarError("invalid_resource", "Use the calendar resource path from a list result.")
	}
	// Keep both the password and event contents out of argv. curl's quoted
	// config strings understand these escapes; the body never starts with @.
	config := string(davConfig(c.account))
	if body != "" {
		escaped := strings.NewReplacer(`\`, `\\`, `"`, `\"`, "\r", `\r`, "\n", `\n`, "\t", `\t`).Replace(body)
		config += `data-binary = "` + escaped + "\"\n"
	}
	args := []string{"--disable", "--config", "-", "--globoff", "--silent", "--max-time", "12", "--resolve", c.pin, "--request", method, "--request-target", path,
		"--write-out", `\n` + davStatusMark + ` %{http_code} %header{etag}`}
	if depth != "" {
		args = append(args, "--header", "Depth: "+depth)
	}
	if mime != "" {
		args = append(args, "--header", "Content-Type: "+mime)
	}
	for _, h := range headers {
		args = append(args, "--header", h)
	}
	out, err := c.env.runBounded(ctx, Command{Path: c.tool, Args: args}, strings.NewReader(config), 8<<20)
	if err != nil {
		if method == "PUT" || method == "DELETE" {
			return 0, "", nil, calendarWriteUnknown()
		}
		if errors.Is(err, ToolFailed) {
			return 0, "", nil, calendarError("response_too_large", "Calendar response is too large; try a shorter period or a single account.")
		}
		return 0, "", nil, calendarError("server_unreachable", "Calendar server did not return a usable reply.")
	}
	i := bytes.LastIndex(out, []byte("\n"+davStatusMark+" "))
	if i >= 0 {
		code, etag, _ := strings.Cut(string(out[i+len(davStatusMark)+2:]), " ")
		if status, e := strconv.Atoi(code); e == nil && status >= 100 && status <= 599 {
			return status, strings.TrimSpace(etag), out[:i], nil
		}
	}
	if method == "PUT" || method == "DELETE" {
		return 0, "", nil, calendarWriteUnknown()
	}
	return 0, "", nil, calendarError("invalid_reply", "Calendar server did not return a usable HTTP status.")
}

const calendarNS = "urn:ietf:params:xml:ns:caldav"
const calendarDiscovery = `<d:propfind xmlns:d="DAV:" xmlns:c="` + calendarNS + `"><d:prop><d:resourcetype/><d:displayname/><c:supported-calendar-component-set/></d:prop></d:propfind>`
const calendarOriginals = `<c:calendar-query xmlns:d="DAV:" xmlns:c="` + calendarNS + `"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"/></c:comp-filter></c:filter></c:calendar-query>`

type calendarResourceType struct {
	Names []xml.Name
}

func (t *calendarResourceType) UnmarshalXML(d *xml.Decoder, start xml.StartElement) error {
	for {
		tok, err := d.Token()
		if err != nil {
			return err
		}
		switch tok := tok.(type) {
		case xml.StartElement:
			t.Names = append(t.Names, tok.Name)
			if err := d.Skip(); err != nil {
				return err
			}
		case xml.EndElement:
			if tok.Name == start.Name {
				return nil
			}
		}
	}
}

type calendarPropstat struct {
	Status string `xml:"DAV: status"`
	Props  struct {
		Type       *calendarResourceType `xml:"DAV: resourcetype"`
		Name       string                `xml:"DAV: displayname"`
		Components *struct {
			Names []struct {
				Name string `xml:"name,attr"`
			} `xml:"urn:ietf:params:xml:ns:caldav comp"`
		} `xml:"urn:ietf:params:xml:ns:caldav supported-calendar-component-set"`
		Data string `xml:"urn:ietf:params:xml:ns:caldav calendar-data"`
		ETag string `xml:"DAV: getetag"`
	} `xml:"DAV: prop"`
}

type calendarResponse struct {
	Href       string             `xml:"DAV: href"`
	Status     string             `xml:"DAV: status"`
	Properties []calendarPropstat `xml:"DAV: propstat"`
}

func davHTTPStatus(s string) int {
	fields := strings.Fields(s)
	if len(fields) < 2 || !strings.HasPrefix(fields[0], "HTTP/") {
		return 0
	}
	code, _ := strconv.Atoi(fields[1])
	return code
}

func (c *calendarDAV) multi(ctx context.Context, method, path, depth, body string) ([]calendarResponse, *CalendarError) {
	status, _, data, err := c.request(ctx, method, path, depth, "application/xml; charset=utf-8", body)
	if err != nil {
		return nil, err
	}
	if status != 207 {
		return nil, calendarHTTP(method, status)
	}
	var result struct {
		XMLName   xml.Name           `xml:"DAV: multistatus"`
		Responses []calendarResponse `xml:"DAV: response"`
	}
	if xml.Unmarshal(data, &result) != nil {
		return nil, calendarError("invalid_reply", "Calendar server returned an invalid DAV response.")
	}
	return result.Responses, nil
}

func (c *calendarDAV) collections(ctx context.Context) ([]CalendarCollection, []CalendarFailure, *CalendarError) {
	responses, err := c.multi(ctx, "PROPFIND", c.base.RequestURI(), "1", calendarDiscovery)
	if err != nil {
		return nil, nil, err
	}
	out := []CalendarCollection{}
	var failed []CalendarFailure
	seen := map[string]bool{}
	for _, r := range responses {
		path, valid := c.href(r.Href)
		if status := davHTTPStatus(r.Status); status >= 400 {
			failed = append(failed, CalendarFailure{c.account.Address, path, calendarHTTP("PROPFIND", status)})
			continue
		}
		calendar, event, deleted, name, refused := false, true, false, "", 0
		for _, p := range r.Properties {
			if status := davHTTPStatus(p.Status); status != 200 {
				if p.Props.Type != nil {
					refused = status
				}
				continue
			}
			if p.Props.Type != nil {
				for _, kind := range p.Props.Type.Names {
					local := strings.ToLower(kind.Local)
					switch {
					case kind.Space == calendarNS && kind.Local == "calendar":
						calendar = true
					case strings.Contains(local, "trash") || strings.Contains(local, "deleted"):
						deleted = true
					}
				}
			}
			if p.Props.Name != "" {
				name = p.Props.Name
			}
			if p.Props.Components != nil {
				event = false
				for _, comp := range p.Props.Components.Names {
					event = event || comp.Name == "VEVENT"
				}
			}
		}
		if refused >= 400 {
			failed = append(failed, CalendarFailure{c.account.Address, path, calendarHTTP("PROPFIND", refused)})
		}
		if !calendar || deleted || !event {
			continue
		}
		if !valid {
			failed = append(failed, CalendarFailure{Account: c.account.Address, CalendarError: calendarError("invalid_calendar_href", "A discovered calendar has no usable path on the connected server.")})
		} else if !seen[path] {
			out = append(out, CalendarCollection{c.account.Address, path, name})
			seen[path] = true
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	return out, failed, nil
}

func calendarQuery(from, to time.Time, zone *time.Location, expand bool) (string, *CalendarError) {
	// UTC bounds alone leave DATE and floating DATE-TIME matching in the
	// server's default zone. Supply the person's zone and its transitions
	// around the window, using the system IANA data, not a fixed offset.
	vtz, err := tzatziki.FromLocation(zone, from.AddDate(0, 0, -2), to.AddDate(0, 0, 2))
	if err != nil {
		return "", calendarError("timezone_unsupported", "The requested time zone could not be encoded for CalDAV.")
	}
	cal := newCalendar()
	cal.Children = []*ical.Component{vtz}
	data, encodeErr := encodeCalendar(cal)
	if encodeErr != nil {
		return "", encodeErr
	}
	var escaped bytes.Buffer
	_ = xml.EscapeText(&escaped, []byte(data))
	start, end := from.UTC().Format("20060102T150405Z"), to.UTC().Format("20060102T150405Z")
	var expansion string
	if expand {
		expansion = fmt.Sprintf(`<c:expand start="%s" end="%s"/>`, start, end)
	}
	const query = `<c:calendar-query xmlns:d="DAV:" xmlns:c="` + calendarNS + `"><d:prop><d:getetag/><c:calendar-data>%[4]s</c:calendar-data></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="%[1]s" end="%[2]s"/></c:comp-filter></c:comp-filter></c:filter><c:timezone>%[3]s</c:timezone></c:calendar-query>`
	return fmt.Sprintf(query, start, end, escaped.String(), expansion), nil
}
