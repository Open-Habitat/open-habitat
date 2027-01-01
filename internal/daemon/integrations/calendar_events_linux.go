//go:build linux

package integrations

import (
	"context"
	"crypto/sha256"
	"fmt"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	ical "github.com/emersion/go-ical"
)

const dateLayout = "2006-01-02"

type CalendarEvent struct {
	Account      string               `json:"account"`
	Calendar     string               `json:"calendar"`
	ID           string               `json:"event"`
	UID          string               `json:"uid"`
	Version      string               `json:"version,omitempty"`
	Title        string               `json:"title"`
	Description  string               `json:"description,omitempty"`
	Location     string               `json:"location,omitempty"`
	Start        string               `json:"start"`
	End          string               `json:"end"`
	AllDay       bool                 `json:"all_day"`
	RecurrenceID string               `json:"recurrence_id,omitempty"`
	Recurring    bool                 `json:"recurring,omitempty"`
	Scheduling   bool                 `json:"scheduling,omitempty"`
	Organizer    string               `json:"organizer,omitempty"`
	Attendees    []string             `json:"attendees,omitempty"`
	Status       ical.EventStatus     `json:"status,omitempty"`
	Recurrence   []CalendarRecurrence `json:"recurrence,omitempty"`
}

type CalendarRecurrence struct {
	Property   string      `json:"property"`
	Value      string      `json:"value"`
	Parameters ical.Params `json:"parameters,omitempty"`
}

type CalendarList struct {
	Calendars []CalendarCollection `json:"calendars"`
	Events    []CalendarEvent      `json:"events"`
	Failures  []CalendarFailure    `json:"failures"`
	Complete  bool                 `json:"complete"`
}

func invalidCalendarObject() *CalendarError {
	return calendarError("invalid_calendar_object", "Server returned an unreadable event or a time zone this command cannot interpret.")
}

func strongCalendarVersion(etag string) bool {
	if len(etag) < 2 || len(etag) > 1024 || etag[0] != '"' || etag[len(etag)-1] != '"' {
		return false
	}
	for _, c := range etag[1 : len(etag)-1] {
		if c < 0x21 || c >= 0x7f || c == '"' {
			return false
		}
	}
	return true
}

var recurrenceProperties = []string{"RRULE", "RDATE", "EXDATE", "EXRULE", "RECURRENCE-ID"}

func recurringEvent(e ical.Event) bool {
	for _, p := range recurrenceProperties {
		if p != "RECURRENCE-ID" && e.Props.Get(p) != nil {
			return true
		}
	}
	return false
}

func calendarSchedules(c *ical.Component) bool {
	if c.Props.Get("ATTENDEE") != nil || c.Props.Get("ORGANIZER") != nil || c.Props.Get("METHOD") != nil {
		return true
	}
	if action, _ := c.Props.Text("ACTION"); strings.EqualFold(action, "EMAIL") {
		return true
	}
	for _, child := range c.Children {
		if calendarSchedules(child) {
			return true
		}
	}
	return false
}

func dateProp(p *ical.Prop) bool {
	return p.ValueType() == ical.ValueDate || (p.ValueType() == ical.ValueDefault && len(p.Value) == 8)
}

func calendarViews(cal *ical.Calendar, account, collection, path, etag string, zone *time.Location, expanded bool) ([]CalendarEvent, *CalendarError) {
	if !strongCalendarVersion(etag) {
		etag = ""
	}
	out := []CalendarEvent{}
	seen := map[string]bool{}
	events := cal.Events()
	scheduling := calendarSchedules(cal.Component)
	var uid string
	for _, e := range events {
		v := CalendarEvent{Account: account, Calendar: collection, ID: path, Version: etag,
			Recurring: recurringEvent(e) || e.Props.Get("RECURRENCE-ID") != nil, Scheduling: scheduling}
		v.UID, _ = e.Props.Text("UID")
		if len(e.Props.Values("UID")) != 1 || v.UID == "" || (uid != "" && uid != v.UID) {
			return nil, invalidCalendarObject()
		}
		uid = v.UID
		if expanded && recurringEvent(e) {
			return nil, calendarError("expansion_unsupported", "Calendar server did not expand a recurring event; this calendar's results are incomplete.")
		}
		if rid := e.Props.Get("RECURRENCE-ID"); rid != nil {
			// Use the original scheduled instant, not the overridden DTSTART.
			t, err := rid.DateTime(zone)
			if err != nil {
				return nil, invalidCalendarObject()
			}
			if dateProp(rid) {
				v.RecurrenceID = t.Format(dateLayout)
			} else {
				v.RecurrenceID = t.UTC().Format(time.RFC3339)
			}
		}
		if seen[v.RecurrenceID] {
			return nil, invalidCalendarObject()
		}
		seen[v.RecurrenceID] = true
		var err error
		v.Status, err = e.Status()
		if err != nil {
			return nil, invalidCalendarObject()
		}
		if expanded && v.Status == ical.EventCancelled {
			continue
		}
		if !expanded {
			if p := e.Props.Get("ORGANIZER"); p != nil {
				v.Organizer = p.Value
			}
			for _, p := range e.Props.Values("ATTENDEE") {
				v.Attendees = append(v.Attendees, p.Value)
			}
			for _, name := range recurrenceProperties {
				for _, p := range e.Props.Values(name) {
					v.Recurrence = append(v.Recurrence, CalendarRecurrence{name, p.Value, p.Params})
				}
			}
		}
		p := e.Props.Get("DTSTART")
		if p == nil {
			return nil, invalidCalendarObject()
		}
		v.AllDay = dateProp(p)
		layout, loc := time.RFC3339, zone
		if v.AllDay {
			layout, loc = dateLayout, time.UTC
		} else if duration := e.Props.Get("DURATION"); e.Props.Get("DTEND") == nil && duration != nil && strings.ContainsAny(duration.Value, "WDwd") {
			// go-ical reduces each day to 24 hours, which can return a
			// wrong end for a nominal day across a clock change.
			return nil, calendarError("duration_unsupported", "A timed event specifies its duration in days or weeks without an explicit end; the command cannot safely determine its end time.")
		}
		start, err := e.DateTimeStart(loc)
		end, endErr := e.DateTimeEnd(loc)
		if err != nil || endErr != nil || end.Before(start) {
			return nil, invalidCalendarObject()
		}
		v.Start, v.End = start.In(loc).Format(layout), end.In(loc).Format(layout)
		for k, dest := range map[string]*string{"SUMMARY": &v.Title, "DESCRIPTION": &v.Description, "LOCATION": &v.Location} {
			*dest, err = e.Props.Text(k)
			if err != nil {
				return nil, invalidCalendarObject()
			}
		}
		out = append(out, v)
	}
	if len(events) == 0 {
		return nil, invalidCalendarObject()
	}
	return out, nil
}

func decodeCalendar(data string) (*ical.Calendar, *CalendarError) {
	cal, err := ical.NewDecoder(strings.NewReader(data)).Decode()
	if err != nil {
		return nil, invalidCalendarObject()
	}
	return cal, nil
}

func calendarEventOrder(e CalendarEvent, zone *time.Location) time.Time {
	if e.AllDay {
		if t, err := time.ParseInLocation(dateLayout, e.Start, zone); err == nil {
			return t
		}
	}
	t, _ := time.Parse(time.RFC3339, e.Start)
	return t
}

func sortCalendarEvents(events []CalendarEvent, zone *time.Location) {
	slices.SortFunc(events, func(a, b CalendarEvent) int {
		at, bt := calendarEventOrder(a, zone), calendarEventOrder(b, zone)
		if c := at.Compare(bt); c != 0 {
			return c
		}
		if a.AllDay != b.AllDay {
			if a.AllDay {
				return -1
			}
			return 1
		}
		for _, pair := range [][2]string{
			{a.Account, b.Account},
			{a.Calendar, b.Calendar},
			{a.ID, b.ID},
			{a.RecurrenceID, b.RecurrenceID},
			{a.UID, b.UID},
			{a.Title, b.Title},
		} {
			if c := strings.Compare(pair[0], pair[1]); c != 0 {
				return c
			}
		}
		return 0
	})
}

func ListCalendars(ctx context.Context, env Env, account string, from, to time.Time, zone *time.Location) (CalendarList, *CalendarError) {
	result := CalendarList{Calendars: []CalendarCollection{}, Events: []CalendarEvent{}, Failures: []CalendarFailure{}, Complete: true}
	accounts := []string{account}
	if account == "" {
		var err error
		accounts, err = (&dav{CalDAV}).Accounts(env)
		if err != nil {
			return result, calendarError("connections_unreadable", "CalDAV connections could not be listed; check Settings.")
		}
		slices.Sort(accounts)
	}
	fail := func(account, id string, e *CalendarError) {
		result.Failures = append(result.Failures, CalendarFailure{account, id, e})
	}
	if len(accounts) == 0 {
		return result, nil
	}
	query, e := calendarQuery(from, to, zone, true)
	if e != nil {
		return result, e
	}
	plain, e := calendarQuery(from, to, zone, false)
	if e != nil {
		return result, e
	}
	for _, a := range accounts {
		if ctx.Err() != nil {
			fail(a, "", calendarError("deadline", "Calendar list reached its time limit; query a single account or a shorter period."))
			continue
		}
		c, err := openCalendar(ctx, env, a)
		if err != nil {
			fail(a, "", err)
			continue
		}
		collections, failures, err := c.collections(ctx)
		result.Failures = append(result.Failures, failures...)
		if err != nil {
			fail(a, "", err)
			continue
		}
		result.Calendars = append(result.Calendars, collections...)
		for _, collection := range collections {
			remaining := 5000 - len(result.Events)
			// iCloud can turn expanded DATEs into DATE-TIMEs and filter out
			// moved exceptions by their original date. Ask for originals
			// without a server-side time filter so either quirk cannot hide events.
			host := strings.ToLower(c.base.Hostname())
			local := host == "icloud.com" || strings.HasSuffix(host, ".icloud.com")
			q := query
			if local {
				q = calendarOriginals
			}
			events, err := c.listCalendar(ctx, collection.ID, q, from, to, zone, remaining, local)
			if local && err != nil && err.Code == "response_too_large" {
				err = calendarError("response_too_large", "The original calendar is too large to expand locally; check this calendar in the provider.")
			}
			if !local && expansionMayHaveFailed(err) {
				recovered, recoveryErr := c.listCalendar(ctx, collection.ID, plain, from, to, zone, remaining, true)
				if recoveryErr == nil || len(recovered) > len(events) {
					events = recovered
				}
				if recoveryErr != nil {
					err = calendarError("expansion_incomplete", "Calendar server did not return usable expanded events, and reading and expanding the originals did not complete: "+recoveryErr.Message)
				} else {
					err = nil
				}
			}
			result.Events = append(result.Events, events...)
			if err != nil {
				fail(a, collection.ID, err)
			}
		}
	}
	sortCalendarEvents(result.Events, zone)
	result.Complete = len(result.Failures) == 0
	return result, nil
}

func calendarResultLimit() *CalendarError {
	return calendarError("result_limit", "Calendar list reached 5000 events; query a shorter period or a single account.")
}

func expansionMayHaveFailed(err *CalendarError) bool {
	if err == nil {
		return false
	}
	switch err.Status {
	case 400, 403, 405, 415, 422, 501:
		return true
	}
	return err.Code == "expansion_unsupported" || err.Code == "invalid_calendar_object" || err.Code == "duration_unsupported"
}

func (c *calendarDAV) listCalendar(ctx context.Context, collection, query string, from, to time.Time, zone *time.Location, limit int, local bool) ([]CalendarEvent, *CalendarError) {
	if limit == 0 {
		return nil, calendarResultLimit()
	}
	responses, err := c.multi(ctx, "REPORT", collection, "1", query)
	if err != nil {
		return nil, err
	}
	var out []CalendarEvent
	var first *CalendarError
	for _, r := range responses {
		if ctx.Err() != nil {
			return out, calendarError("deadline", "Calendar list reached its time limit; try a shorter period.")
		}
		if status := davHTTPStatus(r.Status); status >= 400 {
			if first == nil {
				first = calendarHTTP("REPORT", status)
			}
			continue
		}
		events, err := c.queryEvents(ctx, r, collection, from, to, zone, limit-len(out), local)
		if len(events) > limit-len(out) {
			return append(out, events[:limit-len(out)]...), calendarResultLimit()
		}
		out = append(out, events...)
		if err != nil && (first == nil || expansionMayHaveFailed(err)) {
			first = err
		}
		if err != nil && err.Code == "result_limit" {
			break
		}
	}
	return out, first
}

func (c *calendarDAV) queryEvents(ctx context.Context, r calendarResponse, collection string, from, to time.Time, zone *time.Location, limit int, local bool) ([]CalendarEvent, *CalendarError) {
	path, valid := c.href(r.Href)
	if !valid || !calendarMember(collection, path) {
		return nil, calendarError("invalid_event_href", "A calendar event has no usable path in its calendar.")
	}
	var data, etag string
	var denied int
	for _, stat := range r.Properties {
		status := davHTTPStatus(stat.Status)
		if status >= 400 && status != 404 {
			denied = status
		}
		if status == 200 {
			if stat.Props.Data != "" {
				data = stat.Props.Data
			}
			if stat.Props.ETag != "" {
				etag = stat.Props.ETag
			}
		}
	}
	if data == "" && denied != 0 {
		return nil, calendarHTTP("REPORT", denied)
	}
	if local {
		base := CalendarEvent{Account: c.account.Address, Calendar: collection, ID: path, Version: etag}
		return locallyExpanded(ctx, data, base, from, to, zone, limit)
	}
	cal, err := decodeCalendar(data)
	if err != nil {
		return nil, err
	}
	return calendarViews(cal, c.account.Address, collection, path, etag, zone, true)
}

func calendarTarget(ctx context.Context, env Env, account, collection string) (*calendarDAV, *CalendarError) {
	c, err := openCalendar(ctx, env, account)
	if err != nil {
		return nil, err
	}
	collections, failures, err := c.collections(ctx)
	if err != nil {
		return nil, err
	}
	for _, col := range collections {
		if col.ID == collection {
			return c, nil
		}
	}
	for _, f := range failures {
		if f.Calendar == collection {
			return nil, f.CalendarError
		}
	}
	return nil, calendarError("calendar_not_found", "Calendar is not in this connection's list; select an account and calendar together from calendar list.")
}

func (c *calendarDAV) getCalendarEvent(ctx context.Context, path string) (string, string, *CalendarError) {
	status, etag, body, err := c.request(ctx, "GET", path, "", "", "")
	if err != nil {
		return "", "", err
	}
	if status != 200 {
		return "", "", calendarHTTP("GET", status)
	}
	return string(body), etag, nil
}

func (c *calendarDAV) readCalendarEvent(ctx context.Context, path string) (*ical.Calendar, string, *CalendarError) {
	body, etag, err := c.getCalendarEvent(ctx, path)
	if err != nil {
		return nil, "", err
	}
	cal, err := decodeCalendar(body)
	return cal, etag, err
}

func ShowCalendarEvent(ctx context.Context, env Env, account, collection, path string, zone *time.Location) ([]CalendarEvent, *CalendarError) {
	if !calendarMember(collection, path) {
		return nil, calendarError("invalid_resource", "Event is not inside that calendar.")
	}
	c, err := calendarTarget(ctx, env, account, collection)
	if err != nil {
		return nil, err
	}
	cal, etag, err := c.readCalendarEvent(ctx, path)
	if err != nil {
		return nil, err
	}
	return calendarViews(cal, account, collection, path, etag, zone, false)
}

type CalendarInput struct {
	Title, Description, Location string
	Start, End                   time.Time
	AllDay                       bool
	Attendees                    []string
	AllowNotices                 bool
}

func setCalendarTimes(e *ical.Event, input CalendarInput) {
	if input.AllDay {
		e.Props.SetDate("DTSTART", input.Start)
		e.Props.SetDate("DTEND", input.End)
	} else {
		e.Props.SetDateTime("DTSTART", input.Start.UTC())
		e.Props.SetDateTime("DTEND", input.End.UTC())
	}
	e.Props.Del("DURATION")
}

func calendarMailto(address string) string {
	// ValidAddress permits a literal percent in the local part.
	return "mailto:" + strings.ReplaceAll(address, "%", "%25")
}

func sameCalendarGuests(got, intent CalendarEvent) bool {
	if got.Scheduling != intent.Scheduling || got.Organizer != intent.Organizer || len(got.Attendees) != len(intent.Attendees) {
		return false
	}
	a, b := slices.Clone(got.Attendees), slices.Clone(intent.Attendees)
	slices.Sort(a)
	slices.Sort(b)
	return slices.Equal(a, b)
}

func ValidCalendarText(s string, max int, multiline bool) bool {
	if !utf8.ValidString(s) || len(s) > max {
		return false
	}
	for _, r := range s {
		if r == 127 || (r < 32 && !(multiline && (r == '\n' || r == '\t'))) {
			return false
		}
	}
	return true
}

func newCalendar() *ical.Calendar {
	cal := ical.NewCalendar()
	cal.Props.SetText("VERSION", "2.0")
	cal.Props.SetText("PRODID", "-//Open Habitat//Calendar//EN")
	return cal
}

func encodeCalendar(cal *ical.Calendar) (string, *CalendarError) {
	var b strings.Builder
	if ical.NewEncoder(&b).Encode(cal) != nil {
		return "", calendarError("unsupported_calendar_object", "Calendar object cannot be saved safely in iCalendar format.")
	}
	return b.String(), nil
}

type CalendarCreation struct {
	Event    CalendarEvent `json:"event"`
	Key      string        `json:"idempotency_key"`
	Replayed bool          `json:"replayed"`
}

// CreateCalendarEvent binds the key to one collection and uses the same UID
// and object path even after a crash. Neither the preflight GET nor read-back
// of a raced create authorizes replacing an existing resource.
func CreateCalendarEvent(ctx context.Context, env Env, account, collection, key string, input CalendarInput, dry bool, now time.Time) (CalendarCreation, *CalendarError) {
	var result CalendarCreation
	if key == "" || !input.End.After(input.Start) || strings.TrimSpace(input.Title) == "" ||
		!ValidCalendarText(input.Title, 512, false) || !ValidCalendarText(input.Description, 8192, true) || !ValidCalendarText(input.Location, 1024, false) {
		return result, calendarError("invalid_event_input", "Provide a title, an end after the start, and a creation key; text must be bounded and contain no control characters.")
	}
	if len(input.Attendees) > 0 && !input.AllowNotices {
		return result, noticesRequired()
	}
	guests := make(map[string]bool)
	for _, guest := range input.Attendees {
		if !ValidAddress(guest) || guest == account || guests[guest] || len(guests) == 50 {
			return result, calendarError("invalid_attendees", "Supply up to 50 distinct lowercase guest addresses other than the organizer's account.")
		}
		guests[guest] = true
	}
	c, err := calendarTarget(ctx, env, account, collection)
	if err != nil {
		return result, err
	}
	uid := fmt.Sprintf("%x@open-habitat", sha256.Sum256([]byte(key)))
	path := strings.TrimSuffix(collection, "/") + "/" + uid + ".ics"
	cal := newCalendar()
	e := ical.NewEvent()
	e.Props.SetText("UID", uid)
	e.Props.SetDateTime("DTSTAMP", now.UTC())
	e.Props.SetText("SUMMARY", input.Title)
	if input.Description != "" {
		e.Props.SetText("DESCRIPTION", input.Description)
	}
	if input.Location != "" {
		e.Props.SetText("LOCATION", input.Location)
	}
	setCalendarTimes(e, input)
	if len(guests) != 0 {
		e.Props.Set(&ical.Prop{Name: "ORGANIZER", Value: calendarMailto(account)})
		for _, guest := range input.Attendees {
			e.Props.Add(&ical.Prop{Name: "ATTENDEE", Value: calendarMailto(guest), Params: ical.Params{"RSVP": {"TRUE"}}})
		}
	}
	cal.Children = append(cal.Children, e.Component)
	body, err := encodeCalendar(cal)
	if err != nil {
		return result, err
	}
	planned, err := calendarViews(cal, account, collection, path, "", time.UTC, false)
	if err != nil {
		return result, err
	}
	result = CalendarCreation{Event: planned[0], Key: key}
	readBack := func() *CalendarError {
		stored, etag, readErr := c.readCalendarEvent(ctx, path)
		if readErr != nil {
			return readErr
		}
		views, e := calendarViews(stored, account, collection, path, etag, time.UTC, false)
		if e == nil && len(views) == 1 {
			v := views[0]
			intent := result.Event
			if v.UID == intent.UID && v.Title == intent.Title && v.Description == intent.Description && v.Location == intent.Location &&
				v.Start == intent.Start && v.End == intent.End && v.AllDay == intent.AllDay && !v.Recurring && sameCalendarGuests(v, intent) &&
				(v.Status == "" || v.Status == ical.EventConfirmed) {
				result.Event, result.Replayed = v, true
				return nil
			}
		}
		return calendarError("idempotency_conflict", "That creation key already names a different or subsequently edited event in this calendar; no event was written.")
	}
	if err = readBack(); err == nil || err.Status != 404 {
		return result, err
	}
	if dry {
		return result, nil
	}
	status, etag, _, err := c.request(ctx, "PUT", path, "", "text/calendar; charset=utf-8", body, "If-None-Match: *")
	if err != nil {
		return result, err
	}
	switch status {
	case 412:
		if err := readBack(); err != nil && err.Status == 404 {
			return result, calendarHTTP("PUT", 412)
		} else {
			return result, err
		}
	case 200, 201, 204:
		if strongCalendarVersion(etag) {
			result.Event.Version = etag
		}
		return result, nil
	default:
		if status == 202 || status >= 500 {
			e := calendarWriteUnknown()
			e.Status = status
			return result, e
		}
		return result, calendarHTTP("PUT", status)
	}
}
