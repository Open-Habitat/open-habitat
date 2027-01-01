//go:build linux

package integrations

import (
	"crypto/tls"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"strings"
	"sync"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestCalendarWholeSeriesRetimeKeepsWallClock(t *testing.T) {
	const data = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Synthetic//Calendar//EN\nBEGIN:VEVENT\nUID:series\nDTSTAMP:20270101T120000Z\n" +
		"DTSTART;TZID=Europe/Helsinki:20270321T090000\nDTEND;TZID=Europe/Helsinki:20270321T100000\nRRULE:FREQ=WEEKLY;COUNT=2\nEND:VEVENT\nEND:VCALENDAR\n"
	cal, e := parseStoredCalendar(data)
	if e != nil {
		t.Fatal(e)
	}
	zone, err := time.LoadLocation("Europe/Helsinki")
	if err != nil {
		t.Fatal(err)
	}
	start := time.Date(2027, 3, 21, 8, 30, 0, 0, time.UTC)
	input := CalendarInput{Start: start, End: start.Add(time.Hour)}
	if e := changeCalendarTimes(cal, cal.Children[0], input, true, zone); e != nil {
		t.Fatal(e)
	}
	got, e := calendarStoredText(cal)
	if e != nil {
		t.Fatal(e)
	}
	rows, e := locallyExpanded(t.Context(), got, CalendarEvent{}, start, start.AddDate(0, 0, 8), zone, 10)
	if e != nil || len(rows) != 2 || rows[0].Start != "2027-03-21T10:30:00+02:00" || rows[1].Start != "2027-03-28T10:30:00+03:00" {
		t.Fatalf("whole series lost its original wall clock: %+v, %v", rows, e)
	}
}

func TestCalendarChangeDAV(t *testing.T) {
	curl, err := exec.LookPath("curl")
	if err != nil {
		t.Fatal(err)
	}
	ca, cert := syntheticTLS(t, t.TempDir())
	extraToolEnv = []string{"CURL_CA_BUNDLE=" + ca}
	t.Cleanup(func() { extraToolEnv = nil })
	const account, collection = "person@example.test", "/calendars/test/"
	const path = collection + "series.ics"
	const weekly = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Synthetic//Calendar//EN
X-CALENDAR-TAG:keep
BEGIN:VEVENT
UID:series
DTSTAMP:20270101T120000Z
DTSTART;TZID=Europe/Helsinki:20270321T090000
DTEND;TZID=Europe/Helsinki:20270321T100000
RRULE:FREQ=WEEKLY;COUNT=4
EXDATE;TZID=Europe/Helsinki:20270404T090000
SUMMARY;X-SUMMARY-PARAM=preserve:Weekly
X-DETAIL;X-PARAM="a,b":preserve this
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Reminder
TRIGGER:-PT15M
END:VALARM
END:VEVENT
BEGIN:VEVENT
UID:series
DTSTAMP:20270101T120000Z
RECURRENCE-ID;TZID=Europe/Helsinki:20270411T090000
DTSTART;TZID=Europe/Helsinki:20270418T110000
DTEND;TZID=Europe/Helsinki:20270418T120000
SUMMARY:Different occurrence
X-OVERRIDE:keep
END:VEVENT
END:VCALENDAR
`
	var mu sync.Mutex
	var puts, deletes int
	var race, lose, changeAfterWrite bool
	body, etag := weekly, `"v1"`
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		if r.Method == "PROPFIND" && r.URL.Path == "/calendars/" {
			w.WriteHeader(207)
			fmt.Fprintf(w, `<d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:response><d:href>%s</d:href><d:propstat><d:prop><d:resourcetype><c:calendar/></d:resourcetype></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>`, collection)
			return
		}
		if r.URL.Path != path {
			t.Errorf("unexpected resource %s", r.URL.Path)
			http.NotFound(w, r)
			return
		}
		if r.Method == http.MethodGet {
			if body == "" {
				http.NotFound(w, r)
			} else {
				w.Header().Set("ETag", etag)
				fmt.Fprint(w, body)
			}
			return
		}
		if r.Method == http.MethodPut {
			puts++
		} else if r.Method == http.MethodDelete {
			deletes++
		} else {
			t.Errorf("unexpected method %s", r.Method)
			w.WriteHeader(405)
			return
		}
		given := r.Header.Get("If-Match")
		if given == "" || given == "*" {
			t.Errorf("missing or wildcard If-Match: %q", given)
		}
		if race {
			body = strings.Replace(body, "X-CALENDAR-TAG:keep", "X-CALENDAR-TAG:competing", 1)
			etag = `"raced"`
			race = false
		}
		if given != etag {
			w.WriteHeader(412)
			return
		}
		if r.Method == http.MethodPut {
			b, _ := io.ReadAll(r.Body)
			body = string(b)
		} else {
			body = ""
		}
		etag = fmt.Sprintf(`"v-after-%d-%d"`, puts, deletes)
		if changeAfterWrite {
			body = strings.Replace(body, "X-CALENDAR-TAG:keep", "X-CALENDAR-TAG:later", 1)
			etag = `"later"`
			changeAfterWrite = false
		}
		if lose {
			lose = false
			conn, _, err := w.(http.Hijacker).Hijack()
			if err != nil {
				t.Error(err)
				return
			}
			conn.Close()
			return
		}
		w.Header().Set("ETag", etag)
		w.WriteHeader(204)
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
	a := PasswordAccount{Address: account, Username: "synthetic", Password: "synthetic-only", URL: strings.Replace(srv.URL, "127.0.0.1", "localhost", 1) + "/calendars/"}
	if err := writeNewFileAt(dir, account+".conf", davConfig(a), 0600); err != nil {
		t.Fatal(err)
	}
	zone, err := time.LoadLocation("Europe/Helsinki")
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2027, 3, 21, 9, 0, 0, 0, zone)
	invoke := func(c CalendarChange) (CalendarChangeResult, *CalendarError) {
		return ChangeCalendarEvent(t.Context(), env, account, collection, path, zone, c, now)
	}
	check := func(c CalendarChange, code string) {
		t.Helper()
		if got, e := invoke(c); e == nil || e.Code != code {
			t.Fatalf("want %s, got %+v and %v", code, got, e)
		}
	}
	read := func(wantPut, wantDelete int) (string, string) {
		t.Helper()
		mu.Lock()
		defer mu.Unlock()
		if puts != wantPut || deletes != wantDelete {
			t.Fatalf("got %d PUT and %d DELETE, want %d and %d", puts, deletes, wantPut, wantDelete)
		}
		return body, etag
	}
	title := "Only this occurrence"
	update := CalendarChange{IfMatch: `"v1"`, Patch: CalendarPatch{Title: &title}}
	mu.Lock()
	body = strings.Replace(weekly, "X-CALENDAR-TAG:keep", `X-LEGACY;X-PARAM="unterminated:value`, 1)
	mu.Unlock()
	check(CalendarChange{IfMatch: update.IfMatch, Series: true, Patch: update.Patch}, "invalid_calendar_object")
	if got, _ := read(0, 0); !strings.Contains(got, `X-LEGACY;X-PARAM="unterminated:value`) {
		t.Fatal("an unreadable extension was lost")
	}
	mu.Lock()
	body = strings.Replace(weekly[:strings.Index(weekly, "BEGIN:VEVENT\nUID:series\nDTSTAMP:20270101T120000Z\nRECURRENCE-ID")]+"END:VCALENDAR\n",
		"EXDATE;TZID=Europe/Helsinki:20270404T090000", "RDATE;VALUE=PERIOD:20270322T070000Z/20270322T080000Z", 1)
	mu.Unlock()
	check(CalendarChange{IfMatch: update.IfMatch, Series: true, Patch: CalendarPatch{Times: &CalendarInput{Start: now, End: now.Add(2 * time.Hour)}}}, "series_time_unsupported")
	read(0, 0)
	mu.Lock()
	body = weekly
	mu.Unlock()
	check(update, "recurrence_scope_required")
	check(CalendarChange{IfMatch: update.IfMatch, Delete: true}, "recurrence_scope_required")
	update.Occurrence = "2027-04-04T06:00:00Z"
	check(update, "occurrence_not_found")
	update.Occurrence = "2027-03-28T06:00:00Z"
	update.DryRun = true
	if result, err := invoke(update); err != nil || result.Scope != "occurrence" {
		t.Fatalf("preview: %+v, %v", result, err)
	}
	if got, _ := read(0, 0); got != weekly {
		t.Fatal("preview changed the resource")
	}
	update.DryRun = false
	mu.Lock()
	lose = true
	mu.Unlock()
	if result, err := invoke(update); err != nil || !result.ReadBack || result.Version == update.IfMatch {
		t.Fatalf("lost update reply: %+v, %v", result, err)
	}
	got, current := read(1, 0)
	if !strings.Contains(got, "X-CALENDAR-TAG:keep") || strings.Count(got, "RRULE:") != 1 ||
		strings.Count(got, "X-DETAIL;X-PARAM=\"a,b\":preserve this") != 2 || strings.Count(got, "BEGIN:VALARM") != 2 ||
		!strings.Contains(got, "SUMMARY;X-SUMMARY-PARAM=preserve:Only this occurrence") || !strings.Contains(got, "X-OVERRIDE:keep") {
		t.Fatalf("rewriting or materializing an exception dropped unrelated properties:\n%s", got)
	}
	rows, e := ShowCalendarEvent(t.Context(), env, account, collection, path, zone)
	if e != nil || len(rows) != 3 || rows[0].Title != "Weekly" || rows[2].Start != "2027-03-28T09:00:00+03:00" ||
		rows[2].End != "2027-03-28T10:00:00+03:00" || rows[2].RecurrenceID != update.Occurrence {
		t.Fatalf("exception did not inherit the original local slot: %+v, %v", rows, e)
	}
	check(update, "version_conflict") // stale before the request: zero additional writes
	read(1, 0)
	update.IfMatch, update.Occurrence = current, "2027-04-11T06:00:00Z" // not the moved DTSTART
	mu.Lock()
	race = true
	mu.Unlock()
	check(update, "version_conflict") // a race between GET and PUT reaches the server's fence
	got, current = read(2, 0)
	if !strings.Contains(got, "X-CALENDAR-TAG:competing") || !strings.Contains(got, "SUMMARY:Different occurrence") {
		t.Fatalf("racing update was not preserved:\n%s", got)
	}
	remove := CalendarChange{IfMatch: current, Occurrence: update.Occurrence, Delete: true}
	if _, e := invoke(remove); e != nil {
		t.Fatal(e)
	}
	got, current = read(3, 0)
	if strings.Contains(got, "X-OVERRIDE:keep") || !strings.Contains(got, "EXDATE;TZID=Europe/Helsinki:20270411T090000") ||
		!strings.Contains(got, "EXDATE;TZID=Europe/Helsinki:20270404T090000") || !strings.Contains(got, "Only this occurrence") {
		t.Fatalf("removing the moved occurrence affected something else:\n%s", got)
	}
	seriesTitle := "Whole series"
	whole := CalendarChange{IfMatch: current, Series: true, Patch: CalendarPatch{Title: &seriesTitle}}
	if _, e := invoke(whole); e != nil {
		t.Fatal(e)
	}
	got, current = read(4, 0)
	if strings.Count(got, "Whole series") != 2 {
		t.Fatalf("whole series update did not include its exception:\n%s", got)
	}
	mu.Lock()
	body = strings.Replace(got, "X-CALENDAR-TAG:competing", "X-CALENDAR-TAG:keep", 1)
	body = strings.Replace(body, "X-CALENDAR-TAG:keep", "X-CALENDAR-TAG:keep\r\nORGANIZER:mailto:person@example.test", 1)
	etag = `"guest-version"`
	mu.Unlock()
	whole.IfMatch = `"guest-version"`
	check(whole, "notices_not_allowed")
	remove = CalendarChange{IfMatch: whole.IfMatch, Series: true, Delete: true}
	check(remove, "notices_not_allowed")
	read(4, 0)
	whole.AllowNotices = true
	mu.Lock()
	lose, changeAfterWrite = true, true
	mu.Unlock()
	check(whole, "write_outcome_unknown") // do not claim this later object is ours or retry
	got, current = read(5, 0)
	if !strings.Contains(got, "X-CALENDAR-TAG:later") {
		t.Fatal("unconfirmed write lost a later change")
	}
	remove.IfMatch, remove.AllowNotices, remove.DryRun = current, true, true
	if result, e := invoke(remove); e != nil || !result.Scheduling {
		t.Fatalf("delete preview: %+v, %v", result, e)
	}
	read(5, 0)
	remove.DryRun = false
	mu.Lock()
	race = true
	mu.Unlock()
	check(remove, "version_conflict")
	_, remove.IfMatch = read(5, 1)
	mu.Lock()
	lose = true
	mu.Unlock()
	if result, e := invoke(remove); e != nil || result.Status != "deleted" || !result.ReadBack {
		t.Fatalf("lost delete reply: %+v, %v", result, e)
	}
	if got, _ := read(5, 2); got != "" {
		t.Fatalf("resource remains after deletion: %s", got)
	}
}
