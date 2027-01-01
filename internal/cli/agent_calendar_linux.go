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
	dry                                   bool
}

func parseCalendarCommand(args []string) (calendarCLIRequest, error) {
	r := calendarCLIRequest{}
	if len(args) == 0 {
		return r, usage("expected agent calendar list, show or create; see agent calendar --help")
	}
	r.verb = args[0]
	flags := map[string]string{}
	for i := 1; i < len(args); i++ {
		flag := args[i]
		if _, ok := flags[flag]; ok {
			return r, usage("calendar flags must not be repeated")
		}
		switch flag {
		case "--dry-run":
			if r.verb != "create" {
				return r, usage("only calendar create accepts --dry-run")
			}
			r.dry, flags[flag] = true, ""
		case "--account", "--calendar", "--event", "--from", "--to", "--timezone", "--title", "--description", "--location", "--start", "--end", "--idempotency-key":
			i++
			if i >= len(args) || strings.HasPrefix(args[i], "--") {
				return r, usage("a calendar flag is missing its value; see agent calendar --help")
			}
			flags[flag] = args[i]
		default:
			return r, usage("unknown calendar flag; see agent calendar --help (no credentials or attendees accepted)")
		}
	}
	r.account, r.collection, r.event, r.key = flags["--account"], flags["--calendar"], flags["--event"], flags["--idempotency-key"]
	allowed := map[string]string{
		"list":   "--account --from --to --timezone",
		"show":   "--account --calendar --event --timezone",
		"create": "--account --calendar --title --description --location --start --end --idempotency-key --dry-run",
	}
	if allowed[r.verb] == "" {
		return r, usage("expected agent calendar list, show or create; see agent calendar --help")
	}
	for k := range flags {
		if !strings.Contains(" "+allowed[r.verb]+" ", " "+k+" ") {
			return r, usage("flag does not apply to this calendar command; see its --help")
		}
	}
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
	switch r.verb {
	case "list":
		var fromOK, toOK bool
		r.from, fromOK = parseCalendarTime(flags["--from"], r.zone)
		r.to, toOK = parseCalendarTime(flags["--to"], r.zone)
		if !fromOK || !toOK || !r.to.After(r.from) || r.to.Sub(r.from) > 366*24*time.Hour {
			return r, usage("--from and --to must be increasing dates or RFC3339 times at most 366 days apart")
		}
	case "show":
		if !integrations.CalendarPath(r.event) {
			return r, usage("--event must be an event path from calendar list")
		}
	case "create":
		if !calendarKey.MatchString(r.key) {
			return r, usage("--idempotency-key must be 1–128 ASCII letters, digits or ._:-, starting with a letter or digit; do not use a secret")
		}
		s, e := flags["--start"], flags["--end"]
		start, sOK := parseCalendarTime(s, time.UTC)
		end, eOK := parseCalendarTime(e, time.UTC)
		if !sOK || !eOK || !end.After(start) || (len(s) == 10) != (len(e) == 10) {
			return r, usage("--start and --end must be increasing RFC3339 times with offsets or both dates (exclusive end)")
		}
		title, desc, loc := flags["--title"], flags["--description"], flags["--location"]
		if strings.TrimSpace(title) == "" || !integrations.ValidCalendarText(title, 512, false) || !integrations.ValidCalendarText(desc, 8192, true) || !integrations.ValidCalendarText(loc, 1024, false) {
			return r, usage("supply a nonempty --title up to 512 bytes, optional --description up to 8192 bytes and --location up to 1024 bytes; no control characters")
		}
		r.input = integrations.CalendarInput{Title: title, Description: desc, Location: loc, Start: start, End: end, AllDay: len(s) == 10}
	}
	return r, nil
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
		return nil, &cliError{code: e.Code, message: e.Message, exit: 2, details: details}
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
				"known_effects": map[string]string{"status": status}, "unknown_until_apply": unknown}
			return map[string]any{"schema_version": schemaVersion, "dry_run": true, "would": []any{plan}}, nil
		}
		return envelope(created), nil
	}
	return nil, usage("unknown calendar command; see agent calendar --help")
}
