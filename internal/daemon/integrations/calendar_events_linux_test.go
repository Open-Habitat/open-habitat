//go:build linux

package integrations

import (
	"crypto/tls"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/robinvdvleuten/tzatziki"
	"golang.org/x/sys/unix"
)

func TestCalendarCommandRejectsAmbiguousDuration(t *testing.T) {
	zone, err := time.LoadLocation("Europe/Helsinki")
	if err != nil {
		t.Fatal(err)
	}
	for _, start := range []string{"20270327T120000", "20271030T120000"} {
		data := fmt.Sprintf("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Synthetic//Calendar//EN\r\nBEGIN:VEVENT\r\nUID:duration\r\nDTSTAMP:20270101T120000Z\r\nDTSTART;TZID=Europe/Helsinki:%s\r\nDURATION:P1D\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n", start)
		cal, e := decodeCalendar(data)
		if e != nil {
			t.Fatal(e)
		}
		if rows, e := calendarViews(cal, "person@example.test", "/home/", "/home/item.ics", `"1"`, zone, false); e == nil || e.Code != "duration_unsupported" || len(rows) != 0 {
			t.Fatalf("nominal duration returned an invented end: %+v, %v", rows, e)
		}
	}
}

func TestCalendarEventsSortAcrossCalendarsAndZones(t *testing.T) {
	zone, err := time.LoadLocation("Europe/Helsinki")
	if err != nil {
		t.Fatal(err)
	}
	rows := []CalendarEvent{
		{Account: "second@example.test", Calendar: "/a/", ID: "/a/z.ics", UID: "z", Start: "2027-03-28T09:00:00+03:00"},
		{Account: "first@example.test", Calendar: "/b/", ID: "/b/m.ics", UID: "m", Start: "2027-03-28T09:00:00+03:00"},
		{Account: "first@example.test", Calendar: "/a/", ID: "/a/t.ics", UID: "t", Start: "2027-03-28T09:00:00+03:00"},
		{Account: "second@example.test", Calendar: "/a/", ID: "/a/all.ics", UID: "all", Start: "2027-03-28", End: "2027-03-29", AllDay: true},
		{Account: "first@example.test", Calendar: "/a/", ID: "/a/midnight.ics", UID: "midnight", Start: "2027-03-28T00:00:00+02:00"},
		{Account: "first@example.test", Calendar: "/a/", ID: "/a/next.ics", UID: "next", Start: "2027-03-29T00:00:00+03:00"},
		{Account: "first@example.test", Calendar: "/a/", ID: "/a/early.ics", UID: "early", Start: "2027-03-27T23:00:00+02:00"},
	}
	sortCalendarEvents(rows, zone)
	want := []string{"early", "all", "midnight", "t", "m", "z", "next"}
	for i, uid := range want {
		if rows[i].UID != uid {
			t.Fatalf("order = %+v, want UIDs %v", rows, want)
		}
	}
}

func TestCalendarCommandDAV(t *testing.T) {
	curl, err := exec.LookPath("curl")
	if err != nil {
		t.Fatal(err)
	}
	ca, cert := syntheticTLS(t, t.TempDir())
	extraToolEnv = []string{"CURL_CA_BUNDLE=" + ca}
	t.Cleanup(func() { extraToolEnv = nil })
	const account = "person@example.test"
	const secret = `synthetic-"app\password:only`
	const cal = "/calendars/home/"
	const series = cal + "series.ics"
	const version = `"version-1"`
	const xmlStart = `<d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:nc="http://nextcloud.com/ns">`
	resource := func(path, props string) string {
		return `<d:response><d:href>` + path + `</d:href><d:propstat><d:prop>` + props + `</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`
	}
	const calendarProps = `<d:resourcetype><d:collection/><c:calendar/></d:resourcetype>`
	wrap := func(lines ...string) string {
		return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Synthetic//Calendar//EN\r\n" + strings.Join(lines, "\r\n") + "\r\nEND:VCALENDAR\r\n"
	}
	// The stand-in returns the provider's expansion separately from its stored
	// master + exception. The moved occurrence keeps its original recurrence ID.
	expanded := wrap(
		"BEGIN:VEVENT", "UID:weekly-event", "DTSTAMP:20270101T120000Z", "DTSTART:20270321T070000Z", "DTEND:20270321T080000Z", "SUMMARY:Before change", "END:VEVENT",
		"BEGIN:VEVENT", "UID:weekly-event", "DTSTAMP:20270101T120000Z", "RECURRENCE-ID:20270328T060000Z", "DTSTART:20270328T090000Z", "DTEND:20270328T100000Z", "SUMMARY:Moved", "END:VEVENT")
	unexpanded := wrap(
		"BEGIN:VEVENT", "UID:weekly-event", "DTSTAMP:20270101T120000Z", "DTSTART;TZID=Europe/Helsinki:20270321T090000", "DTEND;TZID=Europe/Helsinki:20270321T100000", "RRULE:FREQ=WEEKLY;COUNT=4", "EXDATE;TZID=Europe/Helsinki:20270404T090000", "SUMMARY:Before change", "END:VEVENT",
		"BEGIN:VEVENT", "UID:weekly-event", "DTSTAMP:20270101T120000Z", "RECURRENCE-ID;TZID=Europe/Helsinki:20270328T090000", "DTSTART;TZID=Europe/Helsinki:20270328T120000", "DTEND;TZID=Europe/Helsinki:20270328T130000", "SUMMARY:Moved", "END:VEVENT")
	allDay := wrap("BEGIN:VEVENT", "UID:all-day", "DTSTAMP:20270101T120000Z", "DTSTART;VALUE=DATE:20270328", "SUMMARY:All day", "END:VEVENT")
	floating := wrap("BEGIN:VEVENT", "UID:floating", "DTSTAMP:20270101T120000Z", "DTSTART:20270404T233000", "SUMMARY:Late on the last day", "END:VEVENT")
	var mu sync.Mutex
	var stored, storedVersion string
	var puts, writes int
	loseReply, raceRead, ignoreExpansion, refuseExpansion, refuseOriginals, expectGuests := true, false, false, false, false, false
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		a, p, ok := r.BasicAuth()
		if !ok || (a != "synthetic" && a != "broken") || p != secret || r.Header.Get("Injected") != "" {
			t.Error("request did not use only the configured credentials and headers")
			http.Error(w, secret, http.StatusUnauthorized)
			return
		}
		if a == "broken" {
			http.Error(w, secret, http.StatusUnauthorized)
			return
		}
		switch r.Method {
		case "PROPFIND":
			if r.URL.Path != "/calendars/" || r.Header.Get("Depth") != "1" {
				t.Error("incorrect discovery target or depth")
			}
			w.WriteHeader(207)
			fmt.Fprint(w, xmlStart+resource(cal, calendarProps+`<d:displayname>Home</d:displayname>`)+
				resource("/calendars/fails/", calendarProps)+resource("/calendars/todos/", calendarProps+`<c:supported-calendar-component-set><c:comp name="VTODO"/></c:supported-calendar-component-set>`)+
				resource("/calendars/deleted/", `<d:resourcetype><d:collection/><nc:deleted-calendar/></d:resourcetype><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>`)+
				resource("/calendars/trashed/", `<d:resourcetype><d:collection/><c:calendar/><c:trash/></d:resourcetype><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>`)+
				resource("https://elsewhere.example.test/other/", calendarProps)+`</d:multistatus>`)
		case "REPORT":
			if r.URL.Path != cal {
				http.Error(w, secret, http.StatusForbidden)
				return
			}
			b, _ := io.ReadAll(r.Body)
			asksForExpansion := strings.Contains(string(b), `<c:expand`)
			if !strings.Contains(string(b), `<c:time-range start="20270320T220000Z" end="20270404T210000Z"`) {
				t.Errorf("unexpected query window: %s", b)
			}
			if (asksForExpansion && refuseExpansion) || (!asksForExpansion && refuseOriginals) {
				http.Error(w, secret, http.StatusNotImplemented)
				return
			}
			// With the server's UTC default, this floating event would be after
			// the end bound. Include it only when the REPORT supplies the zone.
			var request struct {
				Timezone string `xml:"urn:ietf:params:xml:ns:caldav timezone"`
			}
			floatingResult := ""
			if xml.Unmarshal(b, &request) == nil {
				if tzcal, err := decodeCalendar(request.Timezone); err == nil && len(tzcal.Children) == 1 {
					loc, err := tzatziki.ToLocation(tzcal.Children[0])
					if err == nil && time.Date(2027, 4, 4, 23, 30, 0, 0, loc).UTC().Hour() == 20 && time.Date(2027, 3, 21, 23, 30, 0, 0, loc).UTC().Hour() == 21 {
						floatingResult = floating
					}
				}
			}
			data := expanded
			if ignoreExpansion || !asksForExpansion {
				data = unexpanded
			}
			w.WriteHeader(207)
			props := func(s string) string {
				return `<d:getetag>` + version + `</d:getetag><c:calendar-data><![CDATA[` + s + `]]></c:calendar-data>`
			}
			fmt.Fprint(w, xmlStart+resource(series, props(data))+resource(cal+"day.ics", props(allDay)))
			if floatingResult != "" {
				fmt.Fprint(w, resource(cal+"floating.ics", props(floatingResult)))
			}
			fmt.Fprint(w, `</d:multistatus>`)
		case "GET":
			if r.URL.Path == series {
				w.Header().Set("ETag", version)
				fmt.Fprint(w, unexpanded)
				return
			}
			if raceRead {
				raceRead = false
				http.NotFound(w, r)
				return
			}
			if stored == "" {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("ETag", storedVersion)
			fmt.Fprint(w, stored)
		case "PUT":
			puts++
			if r.Header.Get("If-None-Match") != "*" {
				t.Error("attempted unconditional create")
				w.WriteHeader(400)
				return
			}
			if stored != "" {
				w.WriteHeader(412)
				return
			}
			b, _ := io.ReadAll(r.Body)
			if !strings.Contains(string(b), "BEGIN:VCALENDAR\r\n") || strings.Contains(string(b), "\r\nORGANIZER:") != expectGuests ||
				strings.Contains(string(b), "\r\nATTENDEE;RSVP=TRUE:mailto:guest@example.test") != expectGuests {
				t.Errorf("bad calendar or guest body: %q", b)
			}
			stored, storedVersion = string(b), version
			writes++
			if loseReply {
				loseReply = false
				conn, _, err := w.(http.Hijacker).Hijack()
				if err != nil {
					t.Error(err)
					return
				}
				conn.Close()
				return
			}
			w.Header().Set("ETag", storedVersion)
			w.WriteHeader(201)
		default:
			t.Errorf("unexpected method %s", r.Method)
			w.WriteHeader(405)
		}
	}))
	srv.TLS = &tls.Config{Certificates: []tls.Certificate{cert}}
	srv.StartTLS()
	t.Cleanup(srv.Close)
	env := Env{Home: newHome(t), FixtureTools: true, Config: Config{Tools: map[string]string{"curl": curl}}}
	dir, err := openHomeDir(env.Home, true, splitPath((&dav{CalDAV}).dir())...)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(dir)
	for addr, user := range map[string]string{account: "synthetic", "broken@example.test": "broken"} {
		a := PasswordAccount{Address: addr, Username: user, Password: secret, URL: strings.Replace(srv.URL, "127.0.0.1", "localhost", 1) + "/calendars/"}
		if err := writeNewFileAt(dir, addr+".conf", davConfig(a), 0600); err != nil {
			t.Fatal(err)
		}
	}
	ctx := t.Context()
	zone, err := time.LoadLocation("Europe/Helsinki")
	if err != nil {
		t.Fatal(err)
	}
	from, to := time.Date(2027, 3, 21, 0, 0, 0, 0, zone), time.Date(2027, 4, 5, 0, 0, 0, 0, zone)
	list, e := ListCalendars(ctx, env, "", from, to, zone)
	if e != nil || list.Complete || len(list.Calendars) != 2 || len(list.Events) != 4 || len(list.Failures) != 3 {
		t.Fatalf("partial list = %+v, %v", list, e)
	}
	if list.Events[0].Start != "2027-03-21T09:00:00+02:00" || list.Events[1].Start != "2027-03-28" || list.Events[1].End != "2027-03-29" || !list.Events[1].AllDay || list.Events[2].Start != "2027-03-28T12:00:00+03:00" || list.Events[2].RecurrenceID != "2027-03-28T06:00:00Z" || list.Events[2].Version != version || list.Events[3].Start != "2027-04-04T23:30:00+03:00" {
		t.Fatalf("bad expansion or dates: %+v", list.Events)
	}
	b, _ := json.Marshal(list)
	if strings.Contains(string(b), "synthetic-") || strings.Contains(string(b), "elsewhere.example") {
		t.Fatal("list disclosed credentials or foreign target")
	}
	shown, e := ShowCalendarEvent(ctx, env, account, cal, series, zone)
	if e != nil || len(shown) != 2 || !shown[0].Recurring || len(shown[0].Recurrence) != 2 || shown[0].Recurrence[0].Value != "FREQ=WEEKLY;COUNT=4" || shown[0].Recurrence[1].Parameters.Get("TZID") != "Europe/Helsinki" || shown[1].RecurrenceID != list.Events[2].RecurrenceID {
		t.Fatalf("show=%+v error=%v", shown, e)
	}
	for _, refuses := range []bool{false, true} {
		mu.Lock()
		ignoreExpansion, refuseExpansion = !refuses, refuses
		mu.Unlock()
		list, e = ListCalendars(ctx, env, account, from, to, zone)
		if e != nil || len(list.Events) != 4 || list.Events[0].RecurrenceID != "2027-03-21T07:00:00Z" ||
			list.Events[2].Start != "2027-03-28T12:00:00+03:00" || list.Events[2].RecurrenceID != "2027-03-28T06:00:00Z" ||
			!list.Events[1].AllDay || list.Events[1].End != "2027-03-29" || list.Events[3].Start != "2027-04-04T23:30:00+03:00" {
			t.Fatalf("fallback (refused=%t): %+v, %v", refuses, list, e)
		}
		for _, f := range list.Failures {
			if f.Calendar == cal {
				t.Fatalf("recovered calendar still listed as failing: %+v", f)
			}
		}
	}
	mu.Lock()
	refuseOriginals = true
	mu.Unlock()
	list, e = ListCalendars(ctx, env, account, from, to, zone)
	if e != nil || list.Complete || len(list.Events) != 0 {
		t.Fatalf("unrecoverable expansion: %+v, %v", list, e)
	}
	found := false
	for _, f := range list.Failures {
		found = found || (f.Calendar == cal && f.Code == "expansion_incomplete")
	}
	if !found {
		t.Fatalf("unrecoverable expansion not named: %+v", list.Failures)
	}
	input := CalendarInput{Title: `Planner: notes; "quoted"`, Description: "Unicode ä, comma; backslash \\\nATTENDEE:mailto:example@example.test", Start: time.Date(2027, 3, 28, 0, 0, 0, 0, time.UTC), End: time.Date(2027, 3, 29, 0, 0, 0, 0, time.UTC), AllDay: true}
	create := func(dry bool) (CalendarCreation, *CalendarError) {
		return CreateCalendarEvent(ctx, env, account, cal, "test-intent", input, dry, from)
	}
	preview, e := create(true)
	mu.Lock()
	p := puts
	mu.Unlock()
	if e != nil || p != 0 || !preview.Event.AllDay {
		t.Fatalf("preview=%+v error=%v PUTs=%d", preview, e, p)
	}
	if _, e := create(false); e == nil || e.Code != "write_outcome_unknown" {
		t.Fatalf("expected uncertain create, got %v", e)
	}
	got, e := create(false)
	if e != nil || !got.Replayed || got.Event.UID != preview.Event.UID || got.Event.Description != input.Description || got.Event.Version != version {
		t.Fatalf("retry=%+v error=%v", got, e)
	}
	mu.Lock()
	raceRead = true
	mu.Unlock()
	if r, e := create(false); e != nil || !r.Replayed {
		t.Fatalf("conditional create race: %+v, %v", r, e)
	}
	mu.Lock()
	original := stored
	stored = strings.Replace(stored, "\r\nEND:VEVENT", "\r\nSTATUS:cancelled\r\nEND:VEVENT", 1)
	mu.Unlock()
	if _, e := create(false); e == nil || e.Code != "idempotency_conflict" {
		t.Fatalf("retry after external cancellation got %v", e)
	}
	cancelled, e := ShowCalendarEvent(ctx, env, account, cal, got.Event.ID, zone)
	if e != nil || len(cancelled) != 1 || cancelled[0].Status != "CANCELLED" {
		t.Fatalf("cancelled event: %+v, %v", cancelled, e)
	}
	mu.Lock()
	stored = strings.Replace(original, "SUMMARY:", "SUMMARY:Changed elsewhere ", 1)
	storedVersion = `"version-2"`
	mu.Unlock()
	if _, e := create(false); e == nil || e.Code != "idempotency_conflict" {
		t.Fatalf("retry after external edit got %v", e)
	}
	newer, e := ShowCalendarEvent(ctx, env, account, cal, got.Event.ID, zone)
	if e != nil || len(newer) != 1 || newer[0].Version != `"version-2"` || !strings.HasPrefix(newer[0].Title, "Changed elsewhere") {
		t.Fatalf("winning later write not preserved: %+v, %v", newer, e)
	}
	mu.Lock()
	if writes != 1 || puts != 2 {
		t.Errorf("got %d writes and %d PUTs; want 1 and 2", writes, puts)
	}
	stored = ""
	mu.Unlock()
	input.AllDay = false
	input.Start = time.Date(2027, 3, 28, 12, 0, 0, 0, zone)
	input.End = input.Start.Add(time.Hour)
	fresh, e := CreateCalendarEvent(ctx, env, account, cal, "other-intent", input, false, from)
	if e != nil || fresh.Replayed || fresh.Event.UID == got.Event.UID || fresh.Event.Version != version || fresh.Event.Start != "2027-03-28T09:00:00Z" {
		t.Fatalf("fresh timed creation = %+v, %v", fresh, e)
	}
	mu.Lock()
	stored, expectGuests = "", true
	mu.Unlock()
	input.Attendees = []string{"guest@example.test"}
	withGuest := func(dry bool) (CalendarCreation, *CalendarError) {
		return CreateCalendarEvent(ctx, env, account, cal, "invite-intent", input, dry, from)
	}
	if _, e := withGuest(false); e == nil || e.Code != "notices_not_allowed" {
		t.Fatalf("creation with a guest was not refused by default: %v", e)
	}
	input.AllowNotices = true
	if preview, e := withGuest(true); e != nil || !preview.Event.Scheduling {
		t.Fatalf("preview of authorized invite: %+v, %v", preview, e)
	}
	mu.Lock()
	if puts != 3 || stored != "" {
		t.Errorf("unapproved or previewed creation sent a PUT")
	}
	mu.Unlock()
	if first, e := withGuest(false); e != nil || first.Replayed || !first.Event.Scheduling {
		t.Fatalf("authorized invite: %+v, %v", first, e)
	}
	if again, e := withGuest(false); e != nil || !again.Replayed {
		t.Fatalf("invite replay: %+v, %v", again, e)
	}
	mu.Lock()
	defer mu.Unlock()
	if puts != 4 {
		t.Errorf("invite replay wrote again: %d PUTs", puts)
	}
}
