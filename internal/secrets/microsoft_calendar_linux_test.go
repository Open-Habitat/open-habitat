//go:build linux

package secrets

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const syntheticEvent = "AAkSynthetic_event-1="

func calendarQuery(op string) microsoftUseRequest {
	return microsoftUseRequest{Operation: op, TimeZone: "Europe/Helsinki", Start: "2027-03-26T00:00:00+02:00", End: "2027-04-04T00:00:00+03:00"}
}

func calendarRow(id, start, end, extra string) string {
	return fmt.Sprintf(`{"id":%q,"subject":"Synthetic private event","sensitivity":"private","type":"occurrence",
		"start":{"dateTime":%q,"timeZone":"UTC"},"end":{"dateTime":%q,"timeZone":"UTC"}, %s}`, id, start, end, extra)
}

func TestMicrosoftCalendarEventRead(t *testing.T) {
	c := newContentWorldWithScopes(t, nil, append(slices.Clone(mailScopes), "Calendars.Read"), MicrosoftCalendarRead)
	first := calendarRow(syntheticEvent, "2027-03-26T07:00:00.0000000", "2027-03-26T07:30:00", `"isAllDay":false,"isCancelled":false,"showAs":"busy","attendees":[{"address":"never-return@example.test"}]`)
	second := calendarRow("second-event", "2027-04-02T06:00:00", "2027-04-02T06:30:00", `"isAllDay":false,"isCancelled":false,"showAs":"tentative"`)
	allDay := calendarRow("day-event", "2027-03-28T00:00:00", "2027-03-29T00:00:00", `"isAllDay":true,"isCancelled":false,"showAs":"oof"`)
	converted := calendarRow("converted-day", "2027-03-27T22:00:00", "2027-03-28T21:00:00", `"isAllDay":true,"isCancelled":false,"showAs":"busy","originalStartTimeZone":"FLE Standard Time","originalEndTimeZone":"FLE Standard Time"`)
	outside := calendarRow("timed-outside", "2027-03-25T18:00:00", "2027-03-25T19:00:00", `"isAllDay":false,"isCancelled":false,"showAs":"busy"`)
	c.answers["GET /v1.0/me/calendarView"] = func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if len(q) != 5 || q.Get("$select") != microsoftCalendarRow || q.Get("$top") != "25" || q.Get("$orderby") != "start/dateTime" ||
			q.Get("startDateTime") != "2027-03-25T10:00:00Z" || q.Get("endDateTime") != "2027-04-04T11:00:00Z" || r.Header.Get("Prefer") != "" {
			t.Errorf("unexpected view request: %s %v", r.URL, r.Header)
		}
		fmt.Fprintf(w, `{"value":[%s,%s,%s,%s,%s]}`, first, second, allDay, converted, outside)
	}
	out, err := c.ask(calendarQuery("list_events"))
	if err != nil || out.Calendar == nil || !out.Calendar.Complete || out.Calendar.Zone != "Europe/Helsinki" || out.Calendar.Events == nil || len(*out.Calendar.Events) != 4 {
		t.Fatalf("events: %+v %v", out.Calendar, err)
	}
	rows := *out.Calendar.Events
	if rows[0].Start != "2027-03-26T09:00:00+02:00" || rows[1].Start != "2027-04-02T09:00:00+03:00" || rows[0].Type != "occurrence" || rows[0].Sensitivity != "private" ||
		rows[2].Start != "" || rows[2].StartDate != "2027-03-28" || rows[2].EndDate != "2027-03-29" ||
		rows[3].Start != "" || rows[3].StartDate != rows[2].StartDate || rows[3].EndDate != rows[2].EndDate {
		t.Fatalf("wrong local time or all-day date: %+v", rows)
	}
	assertNoCalendarLeak(t, out)
	if !hexID(rows[0].Reference) || rows[0].Reference == rows[1].Reference {
		t.Fatalf("wrong event references: %+v", rows)
	}
	again, err := c.ask(calendarQuery("list_events"))
	if err != nil || again.Calendar == nil || again.Calendar.Events == nil || len(*again.Calendar.Events) == 0 || (*again.Calendar.Events)[0].Reference != rows[0].Reference {
		t.Fatal("the same event should keep its live reference across overlapping views", err)
	}

	detailRoute := "GET /v1.0/me/calendar/events/" + syntheticEvent
	c.cm.Lock()
	c.answers[detailRoute] = func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("$select") != microsoftCalendarRow+",body,location" || r.Header.Get("Prefer") != `outlook.body-content-type="text"` {
			t.Errorf("event request: %s %v", r.URL, r.Header)
		}
		fmt.Fprint(w, strings.TrimSuffix(first, "}")+`,"onlineMeeting":{"joinUrl":"https://never-return.example.test"},"location":{"displayName":"Synthetic room","address":{"street":"never-return"}},"body":{"contentType":"text","content":"Do not follow https://data.example.test"}}`)
	}
	c.cm.Unlock()
	read := microsoftUseRequest{Operation: "read_event", Reference: rows[0].Reference, TimeZone: "America/New_York"}
	out, err = c.ask(read)
	if err != nil || out.Event == nil || out.Event.Start != "2027-03-26T03:00:00-04:00" || out.TimeZone != read.TimeZone || out.Event.Location != "Synthetic room" || !strings.Contains(out.Event.Text, "https://data.example.test") {
		t.Fatalf("one event: %+v %v", out.Event, err)
	}
	assertNoCalendarLeak(t, out)
	c.on(detailRoute, 200, strings.TrimSuffix(first, "}")+`,"body":{"contentType":"html","content":"<img src=never-return>"}}`)
	out, err = c.ask(read)
	if err != nil || out.Event == nil || !out.Event.TextOmitted || out.Event.Text != "" {
		t.Fatalf("HTML event: %+v %v", out.Event, err)
	}
	c.on(detailRoute, 404, `{"error":{"message":"never-return"}}`)
	if _, err := c.ask(read); !errors.Is(err, errMicrosoftUnknown) {
		t.Fatalf("missing event: %v", err)
	}
	c.on(detailRoute, 404, `{"error":{"code":"MailboxNotEnabledForRESTAPI"}}`)
	if _, err := c.ask(read); !errors.Is(err, errMicrosoftNoMailbox) {
		t.Fatalf("missing mailbox: %v", err)
	}
	c.on(detailRoute, 200, strings.Repeat("x", microsoftMailBodyLimit+1))
	if _, err := c.ask(read); !errors.Is(err, errMicrosoftTooLarge) {
		t.Fatalf("oversized event: %v", err)
	}
}

func assertNoCalendarLeak(t *testing.T, out microsoftUseReply) {
	t.Helper()
	encoded, _ := json.Marshal(out)
	for _, forbidden := range []string{syntheticEvent, "second-event", "day-event", "converted-day", "availability-fixture-", "FLE Standard Time", "never-return"} {
		if strings.Contains(string(encoded), forbidden) {
			t.Fatalf("unprojected data %q: %s", forbidden, encoded)
		}
	}
}

func TestMicrosoftCalendarAvailabilityAndPartialAnswers(t *testing.T) {
	c := newContentWorldWithScopes(t, nil, append(slices.Clone(mailScopes), "Calendars.ReadWrite"), MicrosoftCalendarRead)
	statuses := []string{"free", "busy", "tentative", "oof", "workingElsewhere", "unknown"}
	rows := []string{}
	for i, status := range statuses {
		rows = append(rows, calendarRow(fmt.Sprintf("availability-fixture-%d", i), "2027-03-26T07:00:00", "2027-03-26T07:30:00", fmt.Sprintf(`"isAllDay":false,"isCancelled":false,"showAs":%q`, status)))
	}
	rows = append(rows, `{"isCancelled":true}`)
	page := `{"value":[` + strings.Join(rows, ",") + `]`
	c.answers["GET /v1.0/me/calendarView"] = func(w http.ResponseWriter, r *http.Request) {
		if got := r.URL.Query().Get("$select"); got != microsoftCalendarTiming {
			t.Errorf("availability asked for more than timing: %s", got)
		}
		io.WriteString(w, page+`}`)
	}
	req := calendarQuery("calendar_availability")
	out, err := c.ask(req)
	if err != nil || out.Calendar == nil || !out.Calendar.Complete || out.Calendar.Events != nil || out.Calendar.Availability == nil || len(*out.Calendar.Availability) != len(statuses) {
		t.Fatalf("availability: %+v %v", out.Calendar, err)
	}
	for i, row := range *out.Calendar.Availability {
		if row.Status != statuses[i] {
			t.Errorf("status %d: %s", i, row.Status)
		}
	}
	encoded, _ := json.Marshal(out)
	if strings.Contains(string(encoded), "Synthetic private event") {
		t.Fatal("availability leaked event details", string(encoded))
	}
	assertNoCalendarLeak(t, out)

	oversized := make([]string, microsoftCalendarPageSize+1)
	for i := range oversized {
		oversized[i] = strings.Replace(rows[0], "availability-fixture-0", fmt.Sprintf("availability-fixture-%d", i), 1)
	}
	for _, trial := range []struct {
		body                         string
		limit, omitted, continuation bool
	}{
		{page + `,"@odata.nextLink":"https://never-return.example.test/cursor"}`, false, false, true},
		{`{"value":[` + strings.Join(oversized, ",") + `]}`, true, false, false},
		{`{"value":[null,{"start":"wrong"}]}`, false, true, false},
		{`{"value":[` + calendarRow("opaque-event", "2027-03-27T22:00:00", "2027-03-28T22:00:00", `"isAllDay":true,"isCancelled":false,"showAs":"busy","originalStartTimeZone":"tzone://Microsoft/Custom"`) + `]}`, false, true, false},
	} {
		c.on("GET /v1.0/me/calendarView", 200, trial.body)
		before := len(c.seen())
		out, err := c.ask(req)
		if err != nil || out.Calendar == nil || out.Calendar.Complete || out.Calendar.LimitReached != trial.limit || out.Calendar.Omitted != trial.omitted || out.Calendar.ContinuationUnavailable != trial.continuation || len(c.seen()) != before+1 {
			t.Fatalf("partial availability: %+v %v (%v)", out.Calendar, err, c.seen())
		}
		assertNoCalendarLeak(t, out)
	}
	c.on("GET /v1.0/me/calendarView", 200, `{"notACollection":true}`)
	if _, err := c.ask(req); !errors.Is(err, errMicrosoftUnavailable) {
		t.Fatal("no collection is not a free calendar:", err)
	}
}

func TestMicrosoftCalendarAllDayAvailabilityAcrossZones(t *testing.T) {
	c := newContentWorldWithScopes(t, nil, append(slices.Clone(mailScopes), "Calendars.Read"), MicrosoftCalendarRead)
	for _, tc := range []struct{ start, end, zone, windowStart, windowEnd, date, wantStart, status string }{
		{"2027-03-25T22:00:00", "2027-03-26T22:00:00", "FLE Standard Time", "2027-03-25T22:00:00Z", "2027-03-26T00:00:00Z", "2027-03-26", "2027-03-25T22:00:00Z", "oof"},
		{"2027-03-26T00:00:00", "2027-03-27T00:00:00", "Eastern Standard Time", "2027-03-27T00:00:00Z", "2027-03-27T03:00:00Z", "2027-03-26", "2027-03-26T04:00:00Z", "oof"},
		{"2027-03-26T00:00:00", "2027-03-27T00:00:00", "", "2027-03-26T01:00:00Z", "2027-03-26T02:00:00Z", "2027-03-26", "", "oof"},
		{"2027-03-26T00:00:00", "2027-03-27T00:00:00", "", "2027-03-26T01:00:00Z", "2027-03-26T02:00:00Z", "2027-03-26", "", "free"},
		// Egypt's spring transition skips midnight at the start of April 30.
		{"2027-04-30T00:00:00", "2027-05-01T00:00:00", "Africa/Cairo", "2027-04-29T22:00:00Z", "2027-04-29T23:00:00Z", "2027-04-30", "2027-04-29T22:00:00Z", "busy"},
		{"2027-04-29T22:00:00", "2027-04-30T21:00:00", "Egypt Standard Time", "2027-04-29T22:00:00Z", "2027-04-29T23:00:00Z", "2027-04-30", "2027-04-29T22:00:00Z", "busy"},
	} {
		event := calendarRow(syntheticEvent, tc.start, tc.end, fmt.Sprintf(`"isAllDay":true,"isCancelled":false,"showAs":%q,"originalStartTimeZone":%q,"originalEndTimeZone":%q`, tc.status, tc.zone, tc.zone))
		c.on("GET /v1.0/me/calendarView", 200, `{"value":[`+event+`]}`)
		reply, err := c.ask(microsoftUseRequest{Operation: "calendar_availability", TimeZone: "UTC", Start: tc.windowStart, End: tc.windowEnd})
		if err != nil || reply.Calendar == nil || reply.Calendar.Complete != (tc.zone != "" || tc.status == "free") || reply.Calendar.Availability == nil || len(*reply.Calendar.Availability) != 1 {
			t.Fatalf("availability: %+v %v", reply.Calendar, err)
		}
		row := (*reply.Calendar.Availability)[0]
		if row.Start != tc.wantStart || row.StartDate != tc.date || row.Status != tc.status {
			t.Fatalf("availability: %+v", row)
		}
	}
}

func TestMicrosoftCalendarBoundedPaging(t *testing.T) {
	for _, mode := range []string{"complete", "anchor-only", "over-budget", "changed-query", "app-withdrawn", "shifted", "tied-reorder"} {
		t.Run(mode, func(t *testing.T) {
			c := newContentWorldWithScopes(t, nil, append(slices.Clone(mailScopes), "Calendars.Read"), MicrosoftCalendarRead)
			outside := func(i int) string {
				return calendarRow(fmt.Sprintf("padding-row-%d", i), "2027-04-03T22:45:00", "2027-04-03T23:15:00", `"isAllDay":false,"isCancelled":false,"showAs":"busy"`)
			}
			inside := calendarRow(syntheticEvent, "2027-04-02T07:00:00", "2027-04-02T08:00:00", `"isAllDay":false,"isCancelled":false,"showAs":"tentative"`)
			c.answers["GET /v1.0/me/calendarView"] = func(w http.ResponseWriter, r *http.Request) {
				q := r.URL.Query()
				offset, _ := strconv.Atoi(q.Get("$skip"))
				if offset == microsoftCalendarPageSize-1 {
					switch mode {
					case "complete":
						fmt.Fprintf(w, `{"value":[%s,%s]}`, outside(offset), inside)
						return
					case "anchor-only":
						fmt.Fprintf(w, `{"value":[%s]}`, outside(offset))
						return
					case "shifted":
						fmt.Fprintf(w, `{"value":[%s,%s]}`, outside(offset+1), inside)
						return
					case "tied-reorder":
						fmt.Fprintf(w, `{"value":[%s,%s]}`, outside(offset), outside(offset-1))
						return
					}
				}
				q.Set("$skip", strconv.Itoa(offset+microsoftCalendarPageSize))
				path := "/v1.0/me/calendarView"
				if mode == "complete" {
					path = strings.ToLower(path)
					q.Del("$top")
					q.Set("startdatetime", strings.TrimSuffix(q.Get("startDateTime"), "Z")+".0000000Z")
					q.Del("startDateTime")
				}
				if mode == "changed-query" {
					q.Set("$select", "body")
				}
				if mode == "app-withdrawn" {
					c.mu.Lock()
					delete(c.apps, msTenant)
					c.mu.Unlock()
				}
				rows := make([]string, microsoftCalendarPageSize)
				for i := range rows {
					rows[i] = outside(offset + i)
				}
				fmt.Fprintf(w, `{"value":[%s],"@odata.nextLink":%q}`, strings.Join(rows, ","), "https://graph.microsoft.com"+path+"?"+q.Encode())
			}
			out, err := c.ask(calendarQuery("list_events"))
			if mode == "app-withdrawn" {
				if !errors.Is(err, errMicrosoftUnavailable) || len(c.seen()) != 1 || out.Calendar != nil {
					t.Fatalf("application withdrawn: %+v %v %v", out.Calendar, err, c.seen())
				}
				return
			}
			if err != nil || out.Calendar == nil || out.Calendar.Events == nil {
				t.Fatalf("calendar: %+v %v", out.Calendar, err)
			}
			wantCalls, events := 2, 1
			if mode == "over-budget" {
				wantCalls, events = microsoftCalendarMaxPages, 0
			}
			if mode == "changed-query" {
				wantCalls, events = 1, 0
			}
			if mode == "shifted" || mode == "anchor-only" || mode == "tied-reorder" {
				events = 0
			}
			p := out.Calendar
			if len(c.seen()) != wantCalls || len(*p.Events) != events || p.Complete != (mode == "complete" || mode == "anchor-only") || p.LimitReached != (mode == "over-budget") || p.ContinuationUnavailable != (mode == "changed-query" || mode == "shifted" || mode == "tied-reorder") {
				t.Fatalf("%s: %+v %v", mode, p, c.seen())
			}
			assertNoCalendarLeak(t, out)
		})
	}
}

func TestMicrosoftCalendarAuthority(t *testing.T) {
	for _, scope := range []string{"", "Calendars.ReadBasic", "Calendars.Read", "Calendars.ReadWrite"} {
		t.Run(scope, func(t *testing.T) {
			granted := scope == "Calendars.Read" || scope == "Calendars.ReadWrite"
			c := newContentWorldWithScopes(t, nil, append(slices.Clone(mailScopes), scope), MicrosoftFilesRead, MicrosoftMailRead)
			view := c.view()
			if slices.Contains(view.Granted, MicrosoftCalendarRead) != granted || slices.Contains(view.Allowed, MicrosoftCalendarRead) {
				t.Fatalf("wrong new switch: %+v", view)
			}
			want := errMicrosoftNotGranted
			if granted {
				want = errMicrosoftNotAllowed
			}
			before := c.dials.Load()
			if _, err := c.ask(calendarQuery("list_events")); !errors.Is(err, want) || c.dials.Load() != before || len(c.seen()) != 0 {
				t.Fatalf("calendar with %q: %v, %v", scope, err, c.seen())
			}
			c.on("GET /v1.0/me/mailFolders/inbox/messages", 200, `{"value":[]}`)
			if _, err := c.ask(microsoftUseRequest{Operation: "recent_mail"}); err != nil {
				t.Fatal(err)
			}
		})
	}
	c := newContentWorldWithScopes(t, nil, append(slices.Clone(mailScopes), "Calendars.ReadWrite"), MicrosoftCalendarRead)
	good := calendarQuery("list_events")
	for _, change := range []func(*microsoftUseRequest){
		func(r *microsoftUseRequest) { r.TimeZone = "../localtime" },
		func(r *microsoftUseRequest) { r.TimeZone = "Local" },
		func(r *microsoftUseRequest) { r.TimeZone = "localtime" },
		func(r *microsoftUseRequest) { r.TimeZone = "posix/Europe/Helsinki" },
		func(r *microsoftUseRequest) { r.TimeZone = "Outlook Standard Time" },
		func(r *microsoftUseRequest) { r.Start = "2027-03-26T00:00:00" },
		func(r *microsoftUseRequest) { r.Start = r.End },
		func(r *microsoftUseRequest) { r.End = "2027-05-01T00:00:00Z" },
		func(r *microsoftUseRequest) { r.Search = "example.test" },
		func(r *microsoftUseRequest) { r.Operation = "create_event" },
		func(r *microsoftUseRequest) { r.Operation = "edit_event" },
		func(r *microsoftUseRequest) { r.Operation = "delete_event" },
		func(r *microsoftUseRequest) { r.Operation = "list_connections" },
		func(r *microsoftUseRequest) { r.Operation = "recent_mail" },
	} {
		bad := good
		change(&bad)
		if _, err := c.ask(bad); !errors.Is(err, ErrRefused) {
			t.Errorf("malformed request %+v: %v", bad, err)
		}
	}
	if _, err := c.ask(microsoftUseRequest{Operation: "read_event", Reference: syntheticEvent, TimeZone: "UTC"}); !errors.Is(err, ErrRefused) {
		t.Errorf("raw event id: %v", err)
	}
	if _, err := c.ask(microsoftUseRequest{Operation: "read_event", Reference: strings.Repeat("a", 32), TimeZone: "UTC"}); !errors.Is(err, errMicrosoftUnknown) {
		t.Errorf("unissued reference: %v", err)
	}
	conn := c.h.connection(c.id)
	conn.mu.Lock()
	conn.rec.Scopes = mailScopes // a later refresh lost calendar consent
	conn.token = microsoftToken{}
	conn.mu.Unlock()
	before := c.dials.Load()
	if _, err := c.ask(good); !errors.Is(err, errMicrosoftNotGranted) || c.dials.Load() != before {
		t.Fatalf("removed calendar grant: %v", err)
	}
	c.h.ceiling = func() siterules.MicrosoftLevel { return siterules.MicrosoftOff }
	if _, err := c.ask(good); !errors.Is(err, errMicrosoftSiteLimit) {
		t.Error(err)
	}
	if len(c.seen()) != 0 {
		t.Fatal("refused operation reached Graph", c.seen())
	}
}

func TestMicrosoftCalendarUpgradePreservesOnlyOldChoices(t *testing.T) {
	w := newMSWorld(t)
	w.scopes = append(slices.Clone(mailScopes), "Calendars.ReadWrite")
	id := w.connect(MicrosoftFilesRead, MicrosoftMailRead)
	r, ok := w.h.store.read(id)
	if !ok {
		t.Fatal("missing prior record")
	}
	r.Known = []string{MicrosoftFilesRead, MicrosoftFilesContent, MicrosoftMailRead, MicrosoftMailDrafts}
	if err := w.h.store.write(r); err != nil {
		t.Fatal(err)
	}
	w.start()
	if v := w.view(); !slices.Equal(v.New, []string{MicrosoftCalendarRead}) || !slices.Equal(v.Allowed, r.Allowed) {
		t.Fatalf("upgraded record: %+v", v)
	}
}
