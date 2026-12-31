//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"maps"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata" // the companion may run without a system zoneinfo database
)

const (
	microsoftCalendarPageSize  = 25
	microsoftCalendarMaxPages  = 3
	microsoftCalendarMaxPeriod = 31 * 24 * time.Hour
	microsoftCalendarTiming    = "start,end,isAllDay,isCancelled,showAs,originalStartTimeZone,originalEndTimeZone"
	microsoftCalendarRow       = "id,subject,sensitivity,type," + microsoftCalendarTiming
	microsoftEventTextLimit    = 64 << 10
)

var (
	microsoftCalendarScopes = [][]string{{"User.Read", "Calendars.Read"}, {"User.Read", "Calendars.ReadWrite"}}
	microsoftListEvents     = &microsoftOperation{need: MicrosoftCalendarRead, scopes: microsoftCalendarScopes, path: "/v1.0/me/calendarView",
		query: url.Values{"$select": {microsoftCalendarRow}, "$top": {strconv.Itoa(microsoftCalendarPageSize)}}}
	microsoftCalendarAvailability = &microsoftOperation{need: MicrosoftCalendarRead, scopes: microsoftCalendarScopes, path: "/v1.0/me/calendarView",
		query: url.Values{"$select": {microsoftCalendarTiming}, "$top": {strconv.Itoa(microsoftCalendarPageSize)}}}
	microsoftReadEvent = &microsoftOperation{need: MicrosoftCalendarRead, scopes: microsoftCalendarScopes, target: microsoftEvent, path: "/v1.0/me/calendar/events/{id}",
		query: url.Values{"$select": {microsoftCalendarRow + ",body,location"}}, prefer: `outlook.body-content-type="text"`}
	microsoftCalendarZone    = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$`)
	microsoftCalendarInstant = regexp.MustCompile(`^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,9})?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$`)
)

type microsoftCalendarWindow struct {
	start, end time.Time
	zone       *time.Location
}

func parseMicrosoftCalendarWindow(zone, start, end string, period bool) (microsoftCalendarWindow, bool) {
	var w microsoftCalendarWindow
	w.zone = loadMicrosoftCalendarZone(zone)
	if w.zone == nil {
		return w, false
	}
	if !period {
		return w, start == "" && end == ""
	}
	if !microsoftCalendarInstant.MatchString(start) || !microsoftCalendarInstant.MatchString(end) {
		return w, false
	}
	var err error
	w.start, err = time.Parse(time.RFC3339Nano, start)
	if err != nil {
		return w, false
	}
	w.end, err = time.Parse(time.RFC3339Nano, end)
	return w, err == nil && w.start.Before(w.end) && w.end.Sub(w.start) <= microsoftCalendarMaxPeriod &&
		w.start.UTC().Year() >= 2 && w.end.UTC().Year() <= 9998
}

func loadMicrosoftCalendarZone(zone string) *time.Location {
	if len(zone) > 80 || zone == "Local" || !microsoftCalendarZone.MatchString(zone) {
		return nil
	}
	location, _ := time.LoadLocation(zone)
	return location
}

type microsoftCalendarTime struct {
	Start            string `json:"start,omitempty"`
	End              string `json:"end,omitempty"`
	StartDate        string `json:"start_date,omitempty"`
	EndDate          string `json:"end_date_exclusive,omitempty"`
	Status           string `json:"status"`
	startUTC, endUTC time.Time
}

type microsoftCalendarEvent struct {
	microsoftCalendarTime
	Reference   string `json:"reference,omitempty"`
	Subject     string `json:"subject,omitempty"`
	Type        string `json:"type"`
	Sensitivity string `json:"sensitivity"`
	Cancelled   bool   `json:"cancelled"`
	Location    string `json:"location,omitempty"`
	Text        string `json:"text,omitempty"`
	TextOmitted bool   `json:"text_omitted,omitempty"`
	target      microsoftTarget
}

type microsoftCalendarPage struct {
	Start                   string                    `json:"start"`
	End                     string                    `json:"end"`
	Zone                    string                    `json:"time_zone"`
	Complete                bool                      `json:"complete"`
	LimitReached            bool                      `json:"limit_reached,omitempty"`
	Omitted                 bool                      `json:"omitted,omitempty"`
	ContinuationUnavailable bool                      `json:"continuation_unavailable,omitempty"`
	Events                  *[]microsoftCalendarEvent `json:"events,omitempty"`
	Availability            *[]microsoftCalendarTime  `json:"availability,omitempty"`
}

type microsoftWireCalendarTime struct {
	DateTime string `json:"dateTime"`
	Zone     string `json:"timeZone"`
}

// Without an outlook.timezone preference, Graph returns UTC. Convert timed
// events ourselves so every occurrence has the right offset at its instant
// (including ambiguous hours). An all-day date is not a UTC instant.
func (t microsoftWireCalendarTime) utc() (time.Time, bool) {
	if t.Zone != "UTC" {
		return time.Time{}, false
	}
	parsed, err := time.Parse("2006-01-02T15:04:05.999999999", t.DateTime)
	return parsed, err == nil && parsed.Year() >= 2 && parsed.Year() <= 9998
}

type microsoftWireEvent struct {
	ID                string                    `json:"id"`
	Subject           string                    `json:"subject"`
	Type              string                    `json:"type"`
	Sensitivity       string                    `json:"sensitivity"`
	Start             microsoftWireCalendarTime `json:"start"`
	End               microsoftWireCalendarTime `json:"end"`
	AllDay            *bool                     `json:"isAllDay"`
	Cancelled         *bool                     `json:"isCancelled"`
	ShowAs            string                    `json:"showAs"`
	OriginalStartZone string                    `json:"originalStartTimeZone"`
	OriginalEndZone   string                    `json:"originalEndTimeZone"`
	Location          struct {
		Name string `json:"displayName"`
	} `json:"location"`
	Body struct {
		Type    string `json:"contentType"`
		Content string `json:"content"`
	} `json:"body"`
}

func (e microsoftWireEvent) timing(zone *time.Location) (microsoftCalendarTime, bool) {
	start, startOK := e.Start.utc()
	end, endOK := e.End.utc()
	if !startOK || !endOK || end.Before(start) || e.AllDay == nil || e.Cancelled == nil {
		return microsoftCalendarTime{}, false
	}
	out := microsoftCalendarTime{Status: "unknown", startUTC: start, endUTC: end}
	switch e.ShowAs {
	case "free", "tentative", "busy", "oof", "workingElsewhere":
		out.Status = e.ShowAs
	}
	if *e.AllDay {
		var ok bool
		out.StartDate, out.EndDate, ok = e.allDayDates(start, end)
		if !ok {
			return microsoftCalendarTime{}, false
		}
	} else {
		out.Start, out.End = start.In(zone).Format(time.RFC3339Nano), end.In(zone).Format(time.RFC3339Nano)
	}
	return out, true
}

// Graph may return floating dates as UTC midnight, or convert an event's
// original local midnights to UTC. Do not select dates in the caller's zone:
// that can shift a birthday a day. If neither format yields two verified
// midnights, omit the row and tell the caller the window is incomplete.
func (e microsoftWireEvent) allDayDates(start, end time.Time) (string, string, bool) {
	midnight := func(t time.Time) bool {
		return t.Hour() == 0 && t.Minute() == 0 && t.Second() == 0 && t.Nanosecond() == 0
	}
	if !midnight(start) || !midnight(end) {
		zone := e.OriginalStartZone
		if zone == "" || zone != e.OriginalEndZone {
			return "", "", false
		}
		if iana, ok := microsoftCalendarWindowsZones[zone]; ok {
			zone = iana
		}
		location := loadMicrosoftCalendarZone(zone)
		if location == nil {
			return "", "", false
		}
		start, end = start.In(location), end.In(location)
	}
	from, to := start.Format(time.DateOnly), end.Format(time.DateOnly)
	return from, to, midnight(start) && midnight(end) && from < to
}

func (w microsoftCalendarWindow) overlaps(t microsoftCalendarTime) bool {
	if t.StartDate != "" {
		// The end date is exclusive, but a request ending partway through
		// that day's local date still overlaps an event starting that day.
		return t.StartDate <= w.end.Add(-time.Nanosecond).In(w.zone).Format(time.DateOnly) &&
			t.EndDate > w.start.In(w.zone).Format(time.DateOnly)
	}
	start, end := t.startUTC, t.endUTC
	return start.Before(w.end) && (end.After(w.start) || start.Equal(end) && start.Equal(w.start))
}

func (e microsoftWireEvent) event(t microsoftCalendarTime) microsoftCalendarEvent {
	out := microsoftCalendarEvent{microsoftCalendarTime: t, Subject: microsoftLine(e.Subject, 1024),
		Type: "unknown", Sensitivity: "unknown", Cancelled: *e.Cancelled, Location: microsoftLine(e.Location.Name, 1024),
		target: microsoftTarget{kind: microsoftEvent, id: e.ID}}
	switch e.Type {
	case "singleInstance", "occurrence", "exception", "seriesMaster":
		out.Type = e.Type
	}
	switch e.Sensitivity {
	case "normal", "personal", "private", "confidential":
		out.Sensitivity = e.Sensitivity
	}
	if strings.EqualFold(e.Body.Type, "text") {
		out.Text = microsoftBounded(microsoftBody(e.Body.Content), microsoftEventTextLimit)
		out.TextOmitted = len(e.Body.Content) > microsoftEventTextLimit
	} else {
		out.TextOmitted = e.Body.Content != ""
	}
	return out
}

func (w microsoftCalendarWindow) graphRange() (start, end time.Time) {
	// Include the UTC dates corresponding to the requested local dates, so
	// that floating all-day events are not missed at a UTC date boundary.
	// Filter timed events back to the exact interval, and all-day events by
	// local date, below. Do not pull a whole extra day on either side.
	utcDate := func(t time.Time) time.Time {
		y, m, d := t.In(w.zone).Date()
		return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
	}
	start, end = w.start.UTC(), w.end.UTC()
	if first := utcDate(w.start); first.Before(start) {
		start = first
	}
	if last := utcDate(w.end.Add(-time.Nanosecond)).AddDate(0, 0, 1); last.After(end) {
		end = last
	}
	return start, end
}

// A continuation is evidence of a next numeric Outlook page, not a new
// destination. Accept only the same closed request with the next offset;
// rebuild it ourselves. Opaque or changed queries cannot extend the effect.
func microsoftNextCalendarPage(raw, path string, base url.Values, expectedOffset int) bool {
	if len(raw) > 4096 || strings.Contains(raw, "#") {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host != microsoftGraphHost || u.User != nil || u.Path != path || u.RawPath != "" {
		return false
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil || !slices.Equal(q["$skip"], []string{strconv.Itoa(expectedOffset)}) {
		return false
	}
	delete(q, "$skip")
	return maps.EqualFunc(q, base, slices.Equal[[]string, string])
}

func (g microsoftGraph) calendarView(ctx context.Context, a microsoftAuthority, token microsoftToken, op *microsoftOperation, w microsoftCalendarWindow, recheck func(context.Context) error) (microsoftCalendarPage, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	start, end := w.graphRange()
	base := maps.Clone(op.query)
	base.Set("startDateTime", start.Format(time.RFC3339Nano))
	base.Set("endDateTime", end.Format(time.RFC3339Nano))
	out := microsoftCalendarPage{Start: w.start.In(w.zone).Format(time.RFC3339Nano), End: w.end.In(w.zone).Format(time.RFC3339Nano), Zone: w.zone.String()}
	if op == microsoftListEvents {
		out.Events = &[]microsoftCalendarEvent{}
	} else {
		out.Availability = &[]microsoftCalendarTime{}
	}
	offset := 0
	for page := range microsoftCalendarMaxPages {
		q := maps.Clone(base)
		if page > 0 {
			if err := recheck(ctx); err != nil {
				return microsoftCalendarPage{}, err
			}
			q.Set("$skip", strconv.Itoa(offset))
		}
		req, err := g.request(ctx, a, token, op, microsoftTarget{}, "", nil)
		if err != nil {
			return microsoftCalendarPage{}, err
		}
		req.URL.RawQuery = q.Encode()
		var wire struct {
			Rows *[]json.RawMessage `json:"value"`
			Next string             `json:"@odata.nextLink"`
		}
		if err := g.decode(req, op, &wire); err != nil {
			return microsoftCalendarPage{}, err
		}
		if wire.Rows == nil {
			return microsoftCalendarPage{}, errMicrosoftGraph
		}
		rows := *wire.Rows
		out.appendRows(rows[:min(len(rows), microsoftCalendarPageSize)], w)
		switch {
		case len(rows) > microsoftCalendarPageSize || wire.Next != "" && page+1 == microsoftCalendarMaxPages:
			out.LimitReached = true
		case wire.Next == "":
			out.Complete = !out.Omitted
		case len(rows) == 0 || !microsoftNextCalendarPage(wire.Next, op.path, base, offset+len(rows)):
			out.ContinuationUnavailable = true
		default:
			offset += len(rows)
			continue
		}
		return out, nil
	}
	return out, nil
}

func (out *microsoftCalendarPage) appendRows(rows []json.RawMessage, w microsoftCalendarWindow) {
	for _, raw := range rows {
		var e microsoftWireEvent
		if json.Unmarshal(raw, &e) != nil {
			out.Omitted = true
			continue
		}
		if out.Availability != nil && e.Cancelled != nil && *e.Cancelled {
			continue
		}
		timing, ok := e.timing(w.zone)
		if !ok {
			out.Omitted = true
			continue
		}
		if !w.overlaps(timing) {
			continue
		}
		if out.Events != nil {
			row := e.event(timing)
			if !row.target.valid() || row.Type == "seriesMaster" {
				out.Omitted = true
				continue
			}
			// A list row is a preview, even if Graph ignores $select.
			row.Text, row.Location, row.TextOmitted = "", "", false
			*out.Events = append(*out.Events, row)
		} else {
			*out.Availability = append(*out.Availability, timing)
		}
	}
}

func (g microsoftGraph) readEvent(ctx context.Context, a microsoftAuthority, token microsoftToken, target microsoftTarget, zone *time.Location) (microsoftCalendarEvent, error) {
	var wire microsoftWireEvent
	if err := g.do(ctx, a, token, microsoftReadEvent, target, "", nil, &wire); err != nil {
		return microsoftCalendarEvent{}, err
	}
	timing, ok := wire.timing(zone)
	if !ok || wire.ID != target.id || wire.Type == "seriesMaster" {
		return microsoftCalendarEvent{}, errMicrosoftGraph
	}
	return wire.event(timing), nil
}
