//go:build linux

package secrets

import (
	"context"
	"encoding/json"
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
	microsoftCalendarTiming    = "id,start,end,isAllDay,isCancelled,showAs,originalStartTimeZone,originalEndTimeZone"
	microsoftCalendarRow       = "subject,sensitivity,type," + microsoftCalendarTiming
	microsoftEventTextLimit    = 64 << 10
)

var (
	microsoftCalendarScopes = [][]string{{"User.Read", "Calendars.Read"}, {"User.Read", "Calendars.ReadWrite"}}
	microsoftListEvents     = &microsoftOperation{need: MicrosoftCalendarRead, scopes: microsoftCalendarScopes, path: "/v1.0/me/calendarView", calendarPeriod: true,
		query: url.Values{"$select": {microsoftCalendarRow}, "$top": {strconv.Itoa(microsoftCalendarPageSize)}, "$orderby": {"start/dateTime"}}}
	microsoftCalendarAvailability = &microsoftOperation{need: MicrosoftCalendarRead, scopes: microsoftCalendarScopes, path: "/v1.0/me/calendarView", calendarPeriod: true,
		query: url.Values{"$select": {microsoftCalendarTiming}, "$top": {strconv.Itoa(microsoftCalendarPageSize)}, "$orderby": {"start/dateTime"}}}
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
	if len(zone) > 80 || zone != "UTC" && !strings.Contains(zone, "/") || strings.HasPrefix(zone, "posix/") || strings.HasPrefix(zone, "right/") || !microsoftCalendarZone.MatchString(zone) {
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
	zoned            bool // an all-day row has useful instants derived from its original zone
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
		if !e.allDayDates(&out) {
			return microsoftCalendarTime{}, false
		}
	} else {
		out.Start, out.End = start.In(zone).Format(time.RFC3339Nano), end.In(zone).Format(time.RFC3339Nano)
	}
	return out, true
}

// Graph may return floating dates as UTC midnight, or convert an event's
// original local midnights to UTC. Do not select dates in the caller's zone:
// that can shift a birthday a day. If neither format yields two dates,
// omit the row and tell the caller the window is incomplete.
func (e microsoftWireEvent) allDayDates(t *microsoftCalendarTime) bool {
	midnight := func(t time.Time) bool {
		return t.Hour() == 0 && t.Minute() == 0 && t.Second() == 0 && t.Nanosecond() == 0
	}
	start, end := t.startUTC, t.endUTC
	zone := e.OriginalStartZone
	if zone != e.OriginalEndZone {
		zone = ""
	}
	if iana, ok := microsoftCalendarWindowsZones[zone]; ok {
		zone = iana
	}
	original := loadMicrosoftCalendarZone(zone)
	if midnight(start) && midnight(end) {
		if original != nil {
			from, fromOK := microsoftCalendarDayStart(start, original)
			to, toOK := microsoftCalendarDayStart(end, original)
			if fromOK && toOK && from.Before(to) {
				t.startUTC, t.endUTC, t.zoned = from.UTC(), to.UTC(), true
			}
		}
	} else {
		if original == nil {
			return false
		}
		start, end = start.In(original), end.In(original)
		if !microsoftStartsCalendarDate(start) || !microsoftStartsCalendarDate(end) {
			return false
		}
		t.zoned = true // the Graph instants delimit the original dates
	}
	t.StartDate, t.EndDate = start.Format(time.DateOnly), end.Format(time.DateOnly)
	return t.StartDate < t.EndDate
}

func microsoftStartsCalendarDate(t time.Time) bool {
	return t.Format(time.DateOnly) != t.Add(-time.Nanosecond).Format(time.DateOnly)
}

func microsoftCalendarDayStart(date time.Time, zone *time.Location) (time.Time, bool) {
	y, m, d := date.Date()
	local := time.Date(y, m, d, 0, 0, 0, 0, zone)
	prev, next := local.ZoneBounds()
	// Some zones advance the clock over midnight. In that case the start
	// of the new date can be the transition rather than 00:00 local time.
	var start time.Time
	for _, candidate := range []time.Time{local, prev.In(zone), next.In(zone)} {
		if !candidate.IsZero() && candidate.Format(time.DateOnly) == date.Format(time.DateOnly) && microsoftStartsCalendarDate(candidate) &&
			(start.IsZero() || candidate.Before(start)) {
			start = candidate
		}
	}
	return start, !start.IsZero()
}

func (w microsoftCalendarWindow) overlaps(t microsoftCalendarTime) bool {
	start, end := t.startUTC, t.endUTC
	instants := start.Before(w.end) && (end.After(w.start) || start.Equal(end) && start.Equal(w.start))
	if t.StartDate != "" {
		// The end date is exclusive, but a request ending partway through
		// that day's local date still overlaps an event starting that day.
		dates := t.StartDate <= w.end.Add(-time.Nanosecond).In(w.zone).Format(time.DateOnly) &&
			t.EndDate > w.start.In(w.zone).Format(time.DateOnly)
		return dates || t.zoned && instants
	}
	return instants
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

type microsoftCalendarGraphPeriod struct {
	start, end time.Time
	offset     int
}

func (p microsoftCalendarGraphPeriod) valid() bool {
	return p.start.Before(p.end) && p.end.Sub(p.start) <= microsoftCalendarMaxPeriod+3*24*time.Hour &&
		p.offset >= 0 && p.offset < microsoftCalendarMaxPages*microsoftCalendarPageSize
}

func (p microsoftCalendarGraphPeriod) add(q url.Values) {
	q.Set("startDateTime", p.start.Format(time.RFC3339))
	q.Set("endDateTime", p.end.Format(time.RFC3339))
	if p.offset > 0 {
		q.Set("$skip", strconv.Itoa(p.offset))
	}
}

func (w microsoftCalendarWindow) graphRange() microsoftCalendarGraphPeriod {
	// Include UTC dates that can overlap the range as floating dates or as
	// events in their original zone. UTC-12 through UTC+14 bound how far
	// the original midnights can be from their dates stored at UTC midnight.
	// Filter back to the requested window after decoding.
	utcDate := func(t time.Time) time.Time {
		y, m, d := t.In(w.zone).Date()
		return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
	}
	start, end := w.start.UTC().Add(-12*time.Hour), w.end.UTC().Add(14*time.Hour)
	if first := utcDate(w.start); first.Before(start) {
		start = first
	}
	if last := utcDate(w.end.Add(-time.Nanosecond)).AddDate(0, 0, 1); last.After(end) {
		end = last
	}
	// Graph need not accept Go's nanosecond precision; the local filter still
	// uses the caller's exact bounds.
	if end.Nanosecond() != 0 {
		end = end.Truncate(time.Second).Add(time.Second)
	}
	return microsoftCalendarGraphPeriod{start: start.Truncate(time.Second), end: end}
}

// A continuation is evidence of a next numeric Outlook page, not a new
// destination. Accept the next offset for the same route and scope. Graph can
// omit fixed parameters or normalize their spelling without changing the
// effect; the next request still uses our original range and projection.
func microsoftNextCalendarPage(raw, path string, base url.Values, expectedOffset int) bool {
	if len(raw) > 4096 || strings.Contains(raw, "#") {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host != microsoftGraphHost || u.User != nil || !strings.EqualFold(u.Path, path) || u.RawPath != "" {
		return false
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil {
		return false
	}
	seen := map[string]bool{}
	for key, values := range q {
		key = strings.ToLower(key)
		if seen[key] || len(values) != 1 {
			return false
		}
		seen[key] = true
		switch key {
		case "$skip":
			if values[0] != strconv.Itoa(expectedOffset) {
				return false
			}
		case "startdatetime", "enddatetime":
			name := "startDateTime"
			if key == "enddatetime" {
				name = "endDateTime"
			}
			got, parseErr := time.Parse(time.RFC3339Nano, values[0])
			want, _ := time.Parse(time.RFC3339, base.Get(name))
			if parseErr != nil || !got.Equal(want) {
				return false
			}
		case "$select", "$top", "$orderby":
			if !slices.Equal(values, base[key]) {
				return false
			}
		default:
			return false // an opaque cursor or a different query is not this effect
		}
	}
	return seen["$skip"]
}

func (g microsoftGraph) calendarView(ctx context.Context, a microsoftAuthority, token microsoftToken, op *microsoftOperation, w microsoftCalendarWindow, recheck func(context.Context) error) (microsoftCalendarPage, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	period := w.graphRange()
	out := microsoftCalendarPage{Start: w.start.In(w.zone).Format(time.RFC3339Nano), End: w.end.In(w.zone).Format(time.RFC3339Nano), Zone: w.zone.String()}
	if op == microsoftListEvents {
		out.Events = &[]microsoftCalendarEvent{}
	} else {
		out.Availability = &[]microsoftCalendarTime{}
	}
	anchor := ""
	seen := map[string]bool{}
	for page := range microsoftCalendarMaxPages {
		if page > 0 {
			if err := recheck(ctx); err != nil {
				return microsoftCalendarPage{}, err
			}
		}
		req, err := g.requestWithCalendarPeriod(ctx, a, token, op, microsoftTarget{}, "", nil, &period)
		if err != nil {
			return microsoftCalendarPage{}, err
		}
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
		first := 0
		if page > 0 {
			// Offset paging isn't a snapshot. Re-read the preceding row to
			// detect shifts before reporting the next rows as complete.
			if len(rows) == 0 || microsoftCalendarAnchor(rows[0]) != anchor {
				out.ContinuationUnavailable = true
				return out, nil
			}
			first = 1
		}
		selected := rows[first:min(len(rows), microsoftCalendarPageSize)]
		for i, raw := range selected {
			id := microsoftCalendarAnchor(raw)
			if id == "" {
				continue
			}
			if seen[id] {
				// Rows tied on start time can change order without moving
				// the anchor. A repeated row is evidence of a shifted view.
				out.appendRows(selected[:i], w)
				out.ContinuationUnavailable = true
				return out, nil
			}
			seen[id] = true
		}
		out.appendRows(selected, w)
		next := period.offset + len(rows)
		switch {
		case len(rows) > microsoftCalendarPageSize || wire.Next != "" && page+1 == microsoftCalendarMaxPages:
			out.LimitReached = true
		case wire.Next == "":
			out.Complete = !out.Omitted
		case len(rows) < 2 || !microsoftNextCalendarPage(wire.Next, op.path, req.URL.Query(), next):
			out.ContinuationUnavailable = true
		default:
			anchor = microsoftCalendarAnchor(rows[len(rows)-1])
			if anchor != "" {
				period.offset = next - 1
				continue
			}
			out.ContinuationUnavailable = true
		}
		return out, nil
	}
	return out, nil
}

func microsoftCalendarAnchor(raw json.RawMessage) string {
	var row struct {
		ID string `json:"id"`
	}
	if json.Unmarshal(raw, &row) != nil || !validMicrosoftMailID(row.ID) {
		return ""
	}
	return row.ID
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
		if out.Availability != nil && timing.StartDate != "" && !timing.zoned && timing.Status != "free" {
			// Its calendar dates are known, but its actual hours could
			// straddle a date boundary in the requested display zone.
			out.Omitted = true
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
			if timing.StartDate != "" && timing.zoned {
				timing.Start, timing.End = timing.startUTC.In(w.zone).Format(time.RFC3339Nano), timing.endUTC.In(w.zone).Format(time.RFC3339Nano)
			}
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
