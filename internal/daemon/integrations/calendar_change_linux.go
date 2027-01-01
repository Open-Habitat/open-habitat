//go:build linux

package integrations

import (
	"context"
	"slices"
	"strconv"
	"strings"
	"time"

	ical "github.com/aanelson/iCalendar"
	"github.com/aanelson/iCalendar/civil"
)

// A nil field is not a request to change it. An empty description or
// location explicitly clears that property.
type CalendarPatch struct {
	Title, Description, Location *string
	Times                        *CalendarInput
}

type CalendarChange struct {
	IfMatch, Occurrence  string
	Series, AllowNotices bool
	Delete, DryRun       bool
	Patch                CalendarPatch
}

type CalendarChangeResult struct {
	Account      string `json:"account"`
	Calendar     string `json:"calendar"`
	Event        string `json:"event"`
	UID          string `json:"uid"`
	Version      string `json:"version,omitempty"`
	Scope        string `json:"scope"`
	RecurrenceID string `json:"recurrence_id,omitempty"`
	Scheduling   bool   `json:"scheduling"`
	Status       string `json:"status"`
	ReadBack     bool   `json:"read_back,omitempty"`
}

func ValidCalendarVersion(s string) bool { return strongCalendarVersion(s) }

func noticesRequired() *CalendarError {
	return calendarError("notices_not_allowed", "Saving or deleting this event can notify other people. Use --allow-notices only if the person asked for this exact invitation or change.")
}

func calendarStoredText(cal *ical.Calendar) (string, *CalendarError) {
	var b strings.Builder
	if ical.NewEncoder(&b).Encode(cal) != nil {
		return "", calendarError("unsupported_calendar_object", "Calendar object cannot be saved safely in iCalendar format.")
	}
	return b.String(), nil
}

// Find an existing override by its original start, even when it moved far
// away. Otherwise expand the recurrence at the requested original instant;
// do not create an override for an invented or excluded instance.
func selectOccurrence(ctx context.Context, cal *ical.Calendar, master *ical.Component, events []*ical.Component, id string, zone *time.Location) (*ical.Component, ical.Occurrence, *CalendarError) {
	var selected *ical.Component
	var occurrence ical.Occurrence
	for _, c := range events {
		if c == master {
			continue
		}
		rid, _, err := storedEvent(c, cal).RecurrenceID()
		if err != nil {
			return nil, occurrence, invalidCalendarObject()
		}
		if occurrenceID(rid, zone) == id {
			if selected != nil {
				return nil, occurrence, invalidCalendarObject()
			}
			selected, occurrence.RecurrenceID = c, rid
		}
	}
	if selected != nil {
		if storedEvent(selected, cal).Status() == "CANCELLED" {
			return nil, occurrence, calendarError("occurrence_not_found", "That occurrence is already cancelled.")
		}
		return selected, occurrence, nil
	}
	if master != nil && storedEvent(master, cal).Status() != "CANCELLED" {
		from, err := time.Parse(time.RFC3339, id)
		to := from.Add(time.Second)
		if len(id) == len(dateLayout) {
			from, err = time.ParseInLocation(dateLayout, id, zone)
			to = from.AddDate(0, 0, 1)
		}
		if err != nil {
			return nil, occurrence, calendarError("invalid_occurrence", "Use the original recurrence ID from calendar list or show.")
		}
		x := ical.Expander{Floating: zone}
		for i, err := range x.Occurrences(cal, from, to) {
			if err != nil {
				return nil, occurrence, invalidCalendarObject()
			}
			if ctx.Err() != nil {
				return nil, occurrence, calendarError("deadline", "The occurrence could not be found before the calendar command timed out.")
			}
			if i.Component == master && occurrenceID(i.RecurrenceID, zone) == id {
				return nil, i, nil
			}
		}
	}
	return nil, occurrence, calendarError("occurrence_not_found", "That original start is not an occurrence of this event; read the series or list the period again.")
}

func setStoredTime(c *ical.Component, name string, value ical.DateTime) {
	p := ical.NewProperty(name, "")
	if old := c.Get(name); old != nil {
		p.Params = slices.Clone(old.Params)
	}
	p.SetDateTime(value)
	c.Props.Set(p)
}

func applyCalendarPatch(c *ical.Component, p CalendarPatch) {
	for name, text := range map[string]*string{"SUMMARY": p.Title, "DESCRIPTION": p.Description, "LOCATION": p.Location} {
		if text == nil {
			continue
		}
		if *text == "" {
			c.Props.Del(name)
			continue
		}
		prop := ical.NewProperty(name, "")
		if old := c.Get(name); old != nil {
			prop.Params = old.Params
		}
		prop.SetText(*text)
		c.Props.Set(prop)
	}
}

func changeCalendarTimes(cal *ical.Calendar, c *ical.Component, input CalendarInput, series bool, zone *time.Location) *CalendarError {
	original, err := storedEvent(c, cal).Start()
	if err != nil {
		return invalidCalendarObject()
	}
	start, end := ical.NewDateTime(input.Start.UTC()), ical.NewDateTime(input.End.UTC())
	if input.AllDay {
		start, end = ical.NewDate(civil.DateOf(input.Start)), ical.NewDate(civil.DateOf(input.End))
	}
	if series {
		if original.IsDate != input.AllDay {
			return calendarError("series_time_unsupported", "A whole-series time change cannot switch between all-day and timed events.")
		}
		// Keep the master on its original clock; changing its TZID to UTC
		// would move future occurrences when daylight saving changes.
		if !input.AllDay && !original.UTC {
			loc := original.Loc
			if loc == nil {
				loc = zone
			}
			start.DateTime, end.DateTime = civil.DateTimeOf(input.Start.In(loc)), civil.DateTimeOf(input.End.In(loc))
			start.UTC, start.TZID, start.Loc = false, original.TZID, original.Loc
			end.UTC, end.TZID, end.Loc = false, original.TZID, original.Loc
			if !start.In(zone).Equal(input.Start) || !end.In(zone).Equal(input.End) {
				return calendarError("series_time_unsupported", "The series time cannot be represented unambiguously in its original time zone.")
			}
		}
		for p := range c.Props.All("RDATE") {
			if strings.EqualFold(p.Params.Get("VALUE"), "PERIOD") {
				return calendarError("series_time_unsupported", "This series has explicit occurrence durations; change their times one occurrence at a time.")
			}
		}
		if start.Date != original.Date {
			return calendarError("series_time_unsupported", "A whole-series time change must keep its first date; use an occurrence edit to move a single date.")
		}
		if start.DateTime != original.DateTime {
			for _, name := range []string{"RDATE", "EXDATE", "EXRULE"} {
				if c.Get(name) != nil {
					return calendarError("series_time_unsupported", "Moving the whole series would also change explicit recurrence dates; edit an occurrence instead.")
				}
			}
			if p := c.Get("RRULE"); p != nil {
				for _, part := range strings.Split(strings.ToUpper(p.Value), ";") {
					key, value, _ := strings.Cut(part, "=")
					switch key {
					case "UNTIL", "BYHOUR", "BYMINUTE", "BYSECOND", "BYSETPOS", "RSCALE", "SKIP":
						return calendarError("series_time_unsupported", "The recurrence rule constrains the old time; edit an occurrence instead.")
					case "FREQ":
						if value == "HOURLY" || value == "MINUTELY" || value == "SECONDLY" {
							return calendarError("series_time_unsupported", "This series repeats more often than daily; edit an occurrence instead.")
						}
					}
				}
			}
		}
	}
	setStoredTime(c, "DTSTART", start)
	setStoredTime(c, "DTEND", end)
	c.Props.Del("DURATION")
	return nil
}

func touchCalendarEvent(c *ical.Component, now time.Time) *CalendarError {
	var seq int64
	if p := c.Get("SEQUENCE"); p != nil {
		var err error
		seq, err = strconv.ParseInt(p.Value, 10, 32)
		if err != nil || seq < 0 || seq == 1<<31-1 {
			return invalidCalendarObject()
		}
	}
	c.Props.Set(ical.NewProperty("SEQUENCE", strconv.FormatInt(seq+1, 10)))
	setStoredTime(c, "DTSTAMP", ical.NewDateTime(now.UTC()))
	return nil
}

func ChangeCalendarEvent(ctx context.Context, env Env, account, collection, path string, zone *time.Location, change CalendarChange, now time.Time) (CalendarChangeResult, *CalendarError) {
	out := CalendarChangeResult{Account: account, Calendar: collection, Event: path, Scope: "event"}
	if !calendarMember(collection, path) || !strongCalendarVersion(change.IfMatch) {
		return out, calendarError("invalid_calendar_target", "Use the event path and strong version from calendar show.")
	}
	c, err := calendarTarget(ctx, env, account, collection)
	if err != nil {
		return out, err
	}
	data, etag, err := c.getCalendarEvent(ctx, path)
	if err != nil {
		return out, err
	}
	if etag != change.IfMatch {
		return out, calendarHTTP("GET", 412)
	}
	cal, err := parseStoredCalendar(data)
	if err != nil {
		return out, err
	}
	master, events, err := storedEvents(cal)
	if err != nil {
		return out, err
	}
	out.UID = events[0].Get("UID").Text()
	out.Scheduling = storedSchedules(cal.Component)
	recurring := master == nil || len(events) > 1 || hasCalendarRule(master)
	if recurring && !change.Series && change.Occurrence == "" {
		return out, calendarError("recurrence_scope_required", "This event recurs. Choose one occurrence with --occurrence RECURRENCE_ID or the whole series with --series.")
	}
	if (!recurring && (change.Series || change.Occurrence != "")) || (change.Series && change.Occurrence != "") {
		return out, calendarError("invalid_recurrence_scope", "Use either --series or --occurrence for a recurring event, and neither for a standalone event.")
	}
	if out.Scheduling && !change.AllowNotices {
		return out, noticesRequired()
	}
	if change.Series {
		out.Scope = "series"
	}
	method, mime := "PUT", "text/calendar; charset=utf-8"
	out.Status = "updated"
	if change.Delete {
		out.Status = "deleted"
		if change.Occurrence == "" {
			method, mime = "DELETE", ""
		}
	}
	if change.Occurrence != "" {
		out.Scope, out.RecurrenceID = "occurrence", change.Occurrence
		if err := checkExpansion(events); err != nil {
			return out, err
		}
		target, instance, err := selectOccurrence(ctx, cal, master, events, change.Occurrence, zone)
		if err != nil {
			return out, err
		}
		if change.Delete {
			if master == nil && len(events) == 1 {
				method, mime = "DELETE", ""
			} else {
				cal.Children = slices.DeleteFunc(cal.Children, func(child *ical.Component) bool { return child == target })
				if master != nil {
					p := ical.NewProperty("EXDATE", "")
					p.SetDateTime(instance.RecurrenceID)
					master.Props.Add(p)
					if err := touchCalendarEvent(master, now); err != nil {
						return out, err
					}
				}
			}
		} else {
			if target == nil {
				copy := *master
				copy.Props = slices.Clone(master.Props)
				target = &copy
				for _, name := range recurrenceProperties {
					target.Props.Del(name)
				}
				setStoredTime(target, "RECURRENCE-ID", instance.RecurrenceID)
				setStoredTime(target, "DTSTART", instance.Start)
				setStoredTime(target, "DTEND", instance.End)
				target.Props.Del("DURATION")
				cal.Add(target)
			}
			events = []*ical.Component{target}
		}
	}
	if !change.Delete {
		if change.Patch.Times != nil && change.Series && (master == nil || len(events) != 1) {
			return out, calendarError("series_time_unsupported", "This series has separate exceptions; change their times one occurrence at a time.")
		}
		for _, target := range events {
			if change.Patch.Times != nil {
				if err := changeCalendarTimes(cal, target, *change.Patch.Times, change.Series, zone); err != nil {
					return out, err
				}
			}
			applyCalendarPatch(target, change.Patch)
			if err := touchCalendarEvent(target, now); err != nil {
				return out, err
			}
		}
	}
	var body string
	if method == "PUT" {
		body, err = calendarStoredText(cal)
		if err != nil {
			return out, err
		}
	}
	if change.DryRun {
		out.Version, out.Status = etag, "would_update"
		if change.Delete {
			out.Status = "would_delete"
		}
		return out, nil
	}
	status, version, _, writeErr := c.request(ctx, method, path, "", mime, body, "If-Match: "+etag)
	if writeErr == nil {
		switch status {
		case 200, 201, 204:
			if method == "PUT" && strongCalendarVersion(version) {
				out.Version = version
			}
			return out, nil
		case 202, 408:
			// The server may finish or have finished the operation.
		default:
			if status < 500 {
				return out, calendarHTTP(method, status)
			}
		}
	}
	// Never repeat an ambiguous write. Compare the entire object so a
	// competing edit of an untouched field is not mistaken for our write.
	got, version, readErr := c.getCalendarEvent(ctx, path)
	if method == "DELETE" && readErr != nil && (readErr.Status == 404 || readErr.Status == 410) {
		out.ReadBack = true
		return out, nil
	}
	if method == "PUT" && readErr == nil {
		if stored, parseErr := parseStoredCalendar(got); parseErr == nil {
			if normalized, encodeErr := calendarStoredText(stored); encodeErr == nil && normalized == body {
				out.ReadBack = true
				if strongCalendarVersion(version) {
					out.Version = version
				}
				return out, nil
			}
		}
	}
	return out, &CalendarError{Code: "write_outcome_unknown", Status: status, Message: "The server did not confirm the write and a read could not verify the intended result. Read the event again before deciding; no write was retried."}
}
