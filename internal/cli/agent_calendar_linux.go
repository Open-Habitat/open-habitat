//go:build linux

package cli

import (
	"context"
	"encoding/json"
	"os"
	"os/user"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
)

var calendarKey = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$`)
var calendarTime = regexp.MustCompile(`^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$`)

func parseCalendarTime(s string, loc *time.Location) (time.Time, bool) {
	if len(s) == 10 {
		t, err := time.ParseInLocation("2006-01-02", s, loc)
		return t, err == nil && t.Year() >= 1 && t.Format("2006-01-02") == s
	}
	if calendarTime.MatchString(s) {
		t, err := time.Parse(time.RFC3339, s)
		return t, err == nil && t.UTC().Year() >= 1 && t.UTC().Year() <= 9999
	}
	return time.Time{}, false
}

type calendarCLIRequest struct {
	verb, account, collection, event, key string
	from, to                              time.Time
	zone                                  *time.Location
	input                                 integrations.CalendarInput
	change                                integrations.CalendarChange
	dry                                   bool
}

func parseCalendarCommand(args []string) (calendarCLIRequest, error) {
	var r calendarCLIRequest
	const expected = "expected agent calendar list, show, create, update or delete; see agent calendar --help"
	if len(args) == 0 {
		return r, usage(expected)
	}
	r.verb = args[0]
	const target = "--account --calendar --event --timezone"
	const mutation = target + " --if-match --occurrence --series --allow-notices --dry-run"
	const fields = " --title --description --location --start --end"
	allowed := map[string]string{
		"list":   "--account --from --to --timezone",
		"show":   target,
		"create": "--account --calendar --idempotency-key --dry-run --allow-notices --attendees" + fields,
		"update": mutation + fields,
		"delete": mutation + " --yes",
	}[r.verb]
	if allowed == "" {
		return r, usage(expected)
	}
	flags := map[string]string{}
	for i := 1; i < len(args); i++ {
		flag := args[i]
		if !strings.HasPrefix(flag, "--") || strings.ContainsAny(flag, " \r\n\t") || !strings.Contains(" "+allowed+" ", " "+flag+" ") {
			return r, usage("unknown flag for this calendar command; see its --help (no credentials accepted)")
		}
		if _, ok := flags[flag]; ok {
			return r, usage("calendar flags must not be repeated")
		}
		switch flag {
		case "--dry-run", "--series", "--allow-notices", "--yes":
			flags[flag] = ""
		default:
			i++
			if i >= len(args) || strings.HasPrefix(args[i], "--") {
				return r, usage("a calendar flag is missing its value; see agent calendar --help")
			}
			flags[flag] = args[i]
		}
	}
	r.account, r.collection, r.event, r.key = flags["--account"], flags["--calendar"], flags["--event"], flags["--idempotency-key"]
	if _, has := flags["--account"]; (has || r.verb != "list") && !integrations.ValidAddress(r.account) {
		return r, usage("--account must be a connected CalDAV account address")
	}
	if r.verb != "list" && !integrations.CalendarPath(r.collection) {
		return r, usage("--calendar must be the path from calendar list")
	}
	if r.verb != "create" {
		zone := flags["--timezone"]
		var err error
		r.zone, err = time.LoadLocation(zone)
		if zone == "" || zone == "Local" || zone == "localtime" || err != nil {
			return r, usage("--timezone must name the person's IANA time zone, or UTC")
		}
	}
	_, r.dry = flags["--dry-run"]
	_, r.change.AllowNotices = flags["--allow-notices"]
	r.change.DryRun = r.dry
	switch r.verb {
	case "list":
		var fromOK, toOK bool
		r.from, fromOK = parseCalendarTime(flags["--from"], r.zone)
		r.to, toOK = parseCalendarTime(flags["--to"], r.zone)
		if !fromOK || !toOK || !r.to.After(r.from) || r.to.Sub(r.from) > 366*24*time.Hour {
			return r, usage("--from and --to must be increasing dates or RFC3339 times at most 366 days apart")
		}
	case "show", "update", "delete":
		if !integrations.CalendarPath(r.event) {
			return r, usage("--event must be an event path from calendar list")
		}
	}
	if r.verb == "update" || r.verb == "delete" {
		r.change.IfMatch = flags["--if-match"]
		if !integrations.ValidCalendarVersion(r.change.IfMatch) {
			return r, usage("--if-match must be the strong version from calendar show, including its double quotes")
		}
		_, r.change.Series = flags["--series"]
		if id, present := flags["--occurrence"]; present {
			t, ok := parseCalendarTime(id, time.UTC)
			if !ok || r.change.Series {
				return r, usage("choose --series or --occurrence with the original date or RFC3339 recurrence ID, not both")
			}
			r.change.Occurrence = id
			if len(id) != 10 {
				r.change.Occurrence = t.UTC().Format(time.RFC3339)
			}
		}
		r.change.Delete = r.verb == "delete"
		if r.change.Delete {
			if _, yes := flags["--yes"]; !yes && !r.dry {
				return r, usage("to delete, use --yes; use --dry-run to preview without deleting")
			}
		}
	}
	if r.verb == "update" || r.verb == "create" {
		p, err := parseCalendarPatch(flags, r.verb == "create")
		if err != nil {
			return r, err
		}
		r.change.Patch = p
		if r.verb == "create" {
			if !calendarKey.MatchString(r.key) {
				return r, usage("--idempotency-key must be 1–128 ASCII letters, digits or ._:-, starting with a letter or digit; do not use a secret")
			}
			r.input = *p.Times
			r.input.Title, r.input.Description, r.input.Location = flags["--title"], flags["--description"], flags["--location"]
			r.input.AllowNotices = r.change.AllowNotices
			if value, present := flags["--attendees"]; present {
				r.input.Attendees = strings.Split(value, ",")
				for _, a := range r.input.Attendees {
					if !integrations.ValidAddress(a) {
						return r, usage("--attendees must be a comma-separated list of lowercase email addresses, without spaces")
					}
				}
			}
		}
	}
	return r, nil
}

func parseCalendarPatch(flags map[string]string, create bool) (integrations.CalendarPatch, error) {
	var p integrations.CalendarPatch
	for _, f := range []struct {
		name string
		max  int
		dst  **string
	}{
		{"--title", 512, &p.Title}, {"--description", 8192, &p.Description}, {"--location", 1024, &p.Location},
	} {
		v, present := flags[f.name]
		if (present && !integrations.ValidCalendarText(v, f.max, f.name == "--description")) ||
			(f.name == "--title" && (present || create) && strings.TrimSpace(v) == "") {
			return p, usage("supply a nonempty --title up to 512 bytes, optional --description up to 8192 bytes and --location up to 1024 bytes; no control characters")
		}
		if present {
			*f.dst = &v
		}
	}
	s, hasStart := flags["--start"]
	e, hasEnd := flags["--end"]
	if create || hasStart || hasEnd {
		start, sOK := parseCalendarTime(s, time.UTC)
		end, eOK := parseCalendarTime(e, time.UTC)
		if !sOK || !eOK || !end.After(start) || (len(s) == 10) != (len(e) == 10) {
			return p, usage("--start and --end must both be supplied as increasing RFC3339 times with offsets or both dates (exclusive end)")
		}
		p.Times = &integrations.CalendarInput{Start: start, End: end, AllDay: len(s) == 10}
	}
	if p.Title == nil && p.Description == nil && p.Location == nil && p.Times == nil {
		return p, usage("update needs at least one field to change; see agent calendar update --help")
	}
	return p, nil
}

func agentCalendarCommand(args []string) (any, error) {
	r, err := parseCalendarCommand(args)
	if err != nil {
		return nil, err
	}
	uid := os.Geteuid()
	if uid == 0 {
		return nil, &cliError{code: "peer_not_authorized", message: "calendar commands run as the person's non-root Unix user", exit: 1}
	}
	u, err := user.LookupId(strconv.Itoa(uid))
	if err != nil || u.HomeDir == "" {
		return nil, system("identity_unavailable", "effective Unix account home unavailable")
	}
	cfg, err := integrations.LoadConfig(nil)
	if err != nil {
		return nil, system("integrations_config_unavailable", "installed integrations configuration could not be read; ask the operator to check it")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	return runCalendarCommand(ctx, integrations.Env{Home: u.HomeDir, Config: cfg}, r, time.Now())
}

func runCalendarCommand(ctx context.Context, env integrations.Env, r calendarCLIRequest, now time.Time) (any, error) {
	refused := func(e *integrations.CalendarError) (any, error) {
		details, _ := json.Marshal(e)
		exit := 2
		switch e.Code {
		case "not_found", "account_not_found", "calendar_not_found", "version_conflict", "idempotency_conflict",
			"recurrence_scope_required", "occurrence_not_found", "notices_not_allowed", "series_time_unsupported", "recurrence_range_unsupported":
			exit = 1
		default:
			if strings.HasPrefix(e.Code, "invalid_") && e.Code != "invalid_calendar_object" && e.Code != "invalid_reply" {
				exit = 1
			}
		}
		return nil, &cliError{code: e.Code, message: e.Message, exit: exit, details: details}
	}
	switch r.verb {
	case "list":
		result, e := integrations.ListCalendars(ctx, env, r.account, r.from, r.to, r.zone)
		if e != nil {
			return refused(e)
		}
		out := envelope(result)
		if !result.Complete {
			out["warnings"] = []any{map[string]string{"message": "Some calendar data could not be read; see data.failures."}}
			if len(result.Calendars) == 0 {
				b, _ := json.Marshal(out)
				return nil, &cliError{code: "calendar_list_failed", message: "No calendars could be read; see error.result.data.failures.", exit: 2, result: b}
			}
		}
		return out, nil
	case "show":
		events, e := integrations.ShowCalendarEvent(ctx, env, r.account, r.collection, r.event, r.zone)
		if e != nil {
			return refused(e)
		}
		return envelope(map[string]any{"events": events}), nil
	case "create":
		created, e := integrations.CreateCalendarEvent(ctx, env, r.account, r.collection, r.key, r.input, r.dry, now)
		if e != nil {
			return refused(e)
		}
		if r.dry {
			status := "would_create"
			unknown := []string{"provider_acceptance", "version"}
			if created.Replayed {
				status, unknown = "unchanged", []string{}
			}
			plan := map[string]any{"action": "create", "resource": "calendar_event", "input": created,
				"known_effects": map[string]any{"status": status, "may_send_notices": created.Event.Scheduling && !created.Replayed}, "unknown_until_apply": unknown}
			return map[string]any{"schema_version": schemaVersion, "dry_run": true, "would": []any{plan}}, nil
		}
		return envelope(created), nil
	case "update", "delete":
		changed, e := integrations.ChangeCalendarEvent(ctx, env, r.account, r.collection, r.event, r.zone, r.change, now)
		if e != nil {
			return refused(e)
		}
		if r.dry {
			plan := map[string]any{"action": r.verb, "resource": "calendar_event", "target": changed,
				"known_effects":       map[string]bool{"may_send_notices": changed.Scheduling},
				"unknown_until_apply": []string{"provider_acceptance", "version"}}
			if r.verb == "update" {
				plan["input"] = calendarPatchPreview(r.change.Patch)
			}
			return map[string]any{"schema_version": schemaVersion, "dry_run": true, "would": []any{plan}}, nil
		}
		return envelope(changed), nil
	}
	return nil, usage("unknown calendar command; see agent calendar --help")
}

func calendarPatchPreview(p integrations.CalendarPatch) map[string]any {
	out := map[string]any{}
	for key, value := range map[string]*string{"title": p.Title, "description": p.Description, "location": p.Location} {
		if value != nil {
			out[key] = *value
		}
	}
	if p.Times != nil {
		layout := time.RFC3339
		if p.Times.AllDay {
			layout = "2006-01-02"
		}
		out["start"], out["end"] = p.Times.Start.Format(layout), p.Times.End.Format(layout)
	}
	return out
}
