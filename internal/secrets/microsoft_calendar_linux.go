//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"net/url"
	"regexp"
	"strings"
	"time"
	_ "time/tzdata" // the companion may run without a system zoneinfo database
)

const (
	microsoftCalendarPageSize  = 25
	microsoftCalendarMaxPeriod = 31 * 24 * time.Hour
	microsoftCalendarTiming    = "start,end,isAllDay,isCancelled,showAs"
	microsoftCalendarRow       = "id,subject,sensitivity,type," + microsoftCalendarTiming
	microsoftEventTextLimit    = 64 << 10
)

var (
	microsoftCalendarScopes = [][]string{{"User.Read", "Calendars.Read"}, {"User.Read", "Calendars.ReadWrite"}}
	microsoftListEvents     = &microsoftOperation{need: MicrosoftCalendarRead, scopes: microsoftCalendarScopes, path: "/v1.0/me/calendarView",
		query: url.Values{"$select": {microsoftCalendarRow}, "$top": {"25"}}}
	microsoftCalendarAvailability = &microsoftOperation{need: MicrosoftCalendarRead, scopes: microsoftCalendarScopes, path: "/v1.0/me/calendarView",
		query: url.Values{"$select": {microsoftCalendarTiming}, "$top": {"25"}}}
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
	if len(zone) > 80 || zone == "Local" || !microsoftCalendarZone.MatchString(zone) {
		return w, false
	}
	var err error
	w.zone, err = time.LoadLocation(zone)
	if err != nil {
		return w, false
	}
	if !period {
		return w, start == "" && end == ""
	}
	if !microsoftCalendarInstant.MatchString(start) || !microsoftCalendarInstant.MatchString(end) {
		return w, false
	}
	w.start, err = time.Parse(time.RFC3339Nano, start)
	if err != nil {
		return w, false
	}
	w.end, err = time.Parse(time.RFC3339Nano, end)
	return w, err == nil && w.start.Before(w.end) && w.end.Sub(w.start) <= microsoftCalendarMaxPeriod &&
		w.start.UTC().Year() >= 2 && w.end.UTC().Year() <= 9998
}

type microsoftCalendarTime struct {
	Start     string `json:"start,omitempty"`
	End       string `json:"end,omitempty"`
	StartDate string `json:"start_date,omitempty"`
	EndDate   string `json:"end_date_exclusive,omitempty"`
	Status    string `json:"status"`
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
	Start        string                    `json:"start"`
	End          string                    `json:"end"`
	Zone         string                    `json:"time_zone"`
	Complete     bool                      `json:"complete"`
	LimitReached bool                      `json:"limit_reached,omitempty"`
	Omitted      bool                      `json:"omitted,omitempty"`
	Events       *[]microsoftCalendarEvent `json:"events,omitempty"`
	Availability *[]microsoftCalendarTime  `json:"availability,omitempty"`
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
	ID          string                    `json:"id"`
	Subject     string                    `json:"subject"`
	Type        string                    `json:"type"`
	Sensitivity string                    `json:"sensitivity"`
	Start       microsoftWireCalendarTime `json:"start"`
	End         microsoftWireCalendarTime `json:"end"`
	AllDay      *bool                     `json:"isAllDay"`
	Cancelled   *bool                     `json:"isCancelled"`
	ShowAs      string                    `json:"showAs"`
	Location    struct {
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
	out := microsoftCalendarTime{Status: "unknown"}
	switch e.ShowAs {
	case "free", "tentative", "busy", "oof", "workingElsewhere":
		out.Status = e.ShowAs
	}
	if *e.AllDay {
		if start != start.Truncate(24*time.Hour) || end != end.Truncate(24*time.Hour) || start == end {
			return microsoftCalendarTime{}, false
		}
		out.StartDate, out.EndDate = start.Format(time.DateOnly), end.Format(time.DateOnly)
	} else {
		out.Start, out.End = start.In(zone).Format(time.RFC3339Nano), end.In(zone).Format(time.RFC3339Nano)
	}
	return out, true
}

func (w microsoftCalendarWindow) overlaps(t microsoftCalendarTime) bool {
	if t.StartDate != "" {
		// The end date is exclusive, but a request ending partway through
		// that day's local date still overlaps an event starting that day.
		return t.StartDate <= w.end.Add(-time.Nanosecond).In(w.zone).Format(time.DateOnly) &&
			t.EndDate > w.start.In(w.zone).Format(time.DateOnly)
	}
	start, _ := time.Parse(time.RFC3339Nano, t.Start)
	end, _ := time.Parse(time.RFC3339Nano, t.End)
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

func (g microsoftGraph) calendarView(ctx context.Context, a microsoftAuthority, token microsoftToken, op *microsoftOperation, w microsoftCalendarWindow) (microsoftCalendarPage, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := g.request(ctx, a, token, op, microsoftTarget{}, "", nil)
	if err != nil {
		return microsoftCalendarPage{}, err
	}
	q := req.URL.Query()
	// Pad the query to include floating all-day dates even when the display
	// zone crosses a UTC date boundary. Filter timed events back to the exact
	// requested interval, and all-day events by local date, below.
	q.Set("startDateTime", w.start.UTC().Add(-24*time.Hour).Format(time.RFC3339Nano))
	q.Set("endDateTime", w.end.UTC().Add(24*time.Hour).Format(time.RFC3339Nano))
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
	out := microsoftCalendarPage{Start: w.start.In(w.zone).Format(time.RFC3339Nano), End: w.end.In(w.zone).Format(time.RFC3339Nano), Zone: w.zone.String(),
		LimitReached: wire.Next != "" || len(*wire.Rows) > microsoftCalendarPageSize}
	if op == microsoftListEvents {
		out.Events = &[]microsoftCalendarEvent{}
	} else {
		out.Availability = &[]microsoftCalendarTime{}
	}
	for _, raw := range (*wire.Rows)[:min(len(*wire.Rows), microsoftCalendarPageSize)] {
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
	out.Complete = !out.LimitReached && !out.Omitted
	return out, nil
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
