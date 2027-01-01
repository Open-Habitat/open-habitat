//go:build linux

package integrations

import (
	"context"
	"io"
	"strings"
	"time"

	ical "github.com/aanelson/iCalendar"
	status "github.com/emersion/go-ical"
)

func parseStoredCalendar(data string) (*ical.Calendar, *CalendarError) {
	// REPORT XML normalizes CRLF to LF. Normalize line endings back, but
	// reject malformed lines rather than silently dropping calendar data.
	data = strings.NewReplacer("\r\n", "\r\n", "\n", "\r\n").Replace(data)
	dec := ical.NewDecoder(strings.NewReader(data))
	dec.Strict = true
	cal, err := dec.Decode()
	if err != nil {
		return nil, invalidCalendarObject()
	}
	if _, err := dec.Decode(); err != io.EOF {
		return nil, invalidCalendarObject()
	}
	return cal, nil
}

func storedEvent(c *ical.Component, cal *ical.Calendar) ical.Event {
	return ical.Event{Item: ical.Item{Component: c, Calendar: cal}}
}

// A DAV calendar object is one event UID, possibly with exceptions. Never
// infer which of several unrelated events the caller meant to change.
func storedEvents(cal *ical.Calendar) (master *ical.Component, events []*ical.Component, err *CalendarError) {
	var uid string
	for _, c := range cal.Children {
		switch c.Name {
		case "VTODO", "VJOURNAL", "VFREEBUSY", "VAVAILABILITY":
			return nil, nil, invalidCalendarObject()
		case "VEVENT":
		default:
			continue // VTIMEZONE and extensions belong to the resource, not the target.
		}
		if c.Get("UID") == nil || c.Get("UID").Text() == "" {
			return nil, nil, invalidCalendarObject()
		}
		for _, name := range []string{"UID", "RECURRENCE-ID", "DTSTART", "RRULE"} {
			n := 0
			for range c.Props.All(name) {
				n++
			}
			if n > 1 {
				return nil, nil, invalidCalendarObject()
			}
		}
		if uid != "" && c.Get("UID").Text() != uid {
			return nil, nil, invalidCalendarObject()
		}
		uid = c.Get("UID").Text()
		if c.Get("RECURRENCE-ID") == nil {
			if master != nil {
				return nil, nil, invalidCalendarObject()
			}
			master = c
		}
		events = append(events, c)
	}
	if len(events) == 0 {
		return nil, nil, invalidCalendarObject()
	}
	return master, events, nil
}

func hasCalendarRule(c *ical.Component) bool {
	for _, name := range recurrenceProperties {
		if name != "RECURRENCE-ID" && c.Get(name) != nil {
			return true
		}
	}
	return false
}

func checkExpansion(events []*ical.Component) *CalendarError {
	for _, c := range events {
		if rid := c.Get("RECURRENCE-ID"); rid != nil && rid.Params.Has("RANGE") {
			return calendarError("recurrence_range_unsupported", "This recurring event uses a change to this and future occurrences; it cannot safely be expanded locally or edited one occurrence at a time.")
		}
	}
	return nil
}

func storedSchedules(c *ical.Component) bool {
	if c.Get("ATTENDEE") != nil || c.Get("ORGANIZER") != nil || c.Get("METHOD") != nil {
		return true
	}
	if p := c.Get("ACTION"); p != nil && strings.EqualFold(p.Text(), "EMAIL") {
		return true
	}
	for _, child := range c.Children {
		if storedSchedules(child) {
			return true
		}
	}
	return false
}

func occurrenceID(dt ical.DateTime, zone *time.Location) string {
	if dt.IsDate {
		return dt.In(zone).Format(dateLayout)
	}
	return dt.In(zone).UTC().Format(time.RFC3339)
}

func locallyExpanded(ctx context.Context, data string, base CalendarEvent, from, to time.Time, zone *time.Location, limit int) ([]CalendarEvent, *CalendarError) {
	cal, err := parseStoredCalendar(data)
	if err != nil {
		return nil, err
	}
	master, events, err := storedEvents(cal)
	if err != nil {
		return nil, err
	}
	if err := checkExpansion(events); err != nil {
		return nil, err
	}
	if !strongCalendarVersion(base.Version) {
		base.Version = ""
	}
	base.Scheduling = storedSchedules(cal.Component)
	base.Recurring = master == nil || len(events) > 1 || hasCalendarRule(master)
	expander := ical.Expander{Floating: zone}
	var out []CalendarEvent
	for i, expandErr := range expander.Occurrences(cal, from, to) {
		if expandErr != nil {
			return out, invalidCalendarObject()
		}
		if ctx.Err() != nil {
			return out, calendarError("deadline", "Calendar expansion reached its time limit; try a shorter period.")
		}
		e := storedEvent(i.Component, cal)
		if strings.EqualFold(e.Status(), "CANCELLED") || (master != nil && storedEvent(master, cal).Status() == "CANCELLED") {
			continue
		}
		if len(out) >= limit {
			return out, calendarResultLimit()
		}
		v := base
		v.UID, v.Title, v.Description, v.Location = e.UID(), e.Summary(), e.Description(), e.Location()
		v.Status = status.EventStatus(e.Status())
		v.AllDay = i.Start.IsDate
		layout := time.RFC3339
		if v.AllDay {
			layout = dateLayout
		}
		v.Start = i.Start.In(zone).In(zone).Format(layout)
		v.End = i.End.In(zone).In(zone).Format(layout)
		if v.Recurring {
			v.RecurrenceID = occurrenceID(i.RecurrenceID, zone)
		}
		out = append(out, v)
	}
	return out, nil
}
