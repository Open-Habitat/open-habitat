package siterules

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestDeclarationsAreStrict(t *testing.T) {
	row := func(id, v string) string { return `{"for":"everyone","id":"` + id + `","value":` + v + `}` }
	tests := []struct {
		rows string
		want error
	}{
		{"", nil},
		{row("scheduled_runs", "0"), nil},
		{row("scheduled_runs", "100"), nil},
		{row("public_links", "365"), nil},
		{row("editor.extensions", `"gallery"`), nil},
		{row("scheduled_runs", "false"), ErrInvalid},
		{row("public_links", "[]"), ErrInvalid},
		{row("public_links", "null"), ErrInvalid},
		{row("scheduled_runs", `"0"`), ErrInvalid},
		{row("scheduled_runs", "0.0"), ErrInvalid},
		{row("scheduled_runs", "-1"), ErrInvalid},
		{row("scheduled_runs", "101"), ErrInvalid},
		{row("public_links", "366"), ErrInvalid},
		{row("editor.extensions", `""`), ErrInvalid},
		{row("editor.extensions", `"none"`), ErrInvalid},
		{row("read_page", "false"), nil},
		{row("server_history", "false"), nil},
		{row("server_history", "true"), nil},
		{row("server_history", `"off"`), ErrInvalid},
		{row("read_page", `"off"`), ErrInvalid},
		{row("server_browser", `"nosave"`), nil},
		{row("server_browser", `"private"`), ErrInvalid},
		{row("editor", `false`), nil},
		{row("editor", `null`), ErrInvalid},
		{row("ai.providers", "[]"), nil},
		{row("scheduled_runs", "20") + "," + row("scheduled_runs", "1"), ErrInvalid},
		{`{"for":"group","id":"scheduled_runs","value":20}`, ErrInvalid},
		{`{"for":"everyone","id":"scheduled_runs"}`, ErrInvalid},
		{`{"For":"everyone","id":"scheduled_runs","value":20}`, ErrInvalid},
		{`{"for":"everyone","id":"scheduled_runs","value":19,"value":20}`, ErrInvalid},
		{`{"for":"everyone","id":"scheduled_runs","value":20,"by":"17"}`, ErrInvalid},
	}
	for _, tc := range tests {
		var d Declarations
		b := []byte(`{"version":1,"entries":[` + tc.rows + `]}`)
		if err := json.Unmarshal(b, &d); !errors.Is(err, tc.want) {
			t.Errorf("%s: %v, want %v", b, err, tc.want)
		}
	}
	for _, b := range []string{`null`, `{}`, `{"version":1}`, `{"version":1,"entries":null}`, `{"version":1,"entries":[],"unknown":true}`} {
		var d Declarations
		if err := json.Unmarshal([]byte(b), &d); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: %v", b, err)
		}
	}
	var d Declarations
	if err := json.Unmarshal([]byte(`{"version":2,"entries":[]}`), &d); !errors.Is(err, ErrVersion) {
		t.Fatal(err)
	}
}

func TestBrowserAttribution(t *testing.T) {
	valid := `{"version":1,"entries":[{"for":"everyone","id":"scheduled_runs","value":0,"by":"local:abcdefghijklmnopqrstuvwxyz","at":"2026-01-02T03:04:05Z"}]}`
	for _, b := range []string{valid,
		strings.Replace(valid, `"by":"local:abcdefghijklmnopqrstuvwxyz",`, "", 1),
		strings.Replace(valid, `"by":"local:abcdefghijklmnopqrstuvwxyz"`, `"by":"root"`, 1),
		strings.Replace(valid, "05Z", "05+00:00", 1),
		strings.Replace(valid, `"value":0`, `"value":false`, 1),
	} {
		var browser Browser
		if err := json.Unmarshal([]byte(b), &browser); (err == nil) != (b == valid) {
			t.Errorf("%s: %v", b, err)
		}
	}
}

func TestResolveLockRestoreAndReset(t *testing.T) {
	key := Key{Everyone, ScheduledRuns}
	actor := "123"
	now := time.Date(2026, 1, 2, 5, 0, 0, 0, time.FixedZone("east", 2*60*60))
	empty := EmptyDeclarations()
	b, err := ChangeChoice(empty, EmptyBrowser(), key, json.RawMessage(`0`), actor, now)
	if err != nil || len(b.Entries) != 1 || b.Entries[0].At != "2026-01-02T03:00:00Z" {
		t.Fatalf("%+v %v", b, err)
	}
	locked := Declarations{Version, []Entry{{key, json.RawMessage(`20`)}}}
	for _, v := range []json.RawMessage{nil, json.RawMessage(`1`)} {
		if _, err := ChangeChoice(locked, b, key, v, actor, now); !errors.Is(err, ErrDeclared) {
			t.Fatal(err)
		}
	}
	check := func(d Declarations, b Browser, want string, src Source) {
		t.Helper()
		facts, err := Resolve(d, b)
		if err != nil {
			t.Fatal(err)
		}
		for _, f := range facts {
			if f.Key == key && string(f.Value) == want && f.Source == src {
				return
			}
		}
		t.Fatalf("wanted %s from %s; got %+v", want, src, facts)
	}
	check(locked, b, "20", Declared)
	check(empty, b, "0", FromBrowser)
	if _, err := ChangeChoice(empty, b, key, json.RawMessage(`null`), actor, now); !errors.Is(err, ErrInvalid) {
		t.Fatal(err)
	}
	b, err = ChangeChoice(empty, b, key, nil, actor, now)
	if err != nil {
		t.Fatal(err)
	}
	check(empty, b, "20", Default)
}

func TestSnapshotRequiresCompleteVersionedFacts(t *testing.T) {
	rows, _ := Resolve(EmptyDeclarations(), EmptyBrowser())
	s := Snapshot{Version: Version, Revision: 3, Entries: rows}
	b, _ := json.Marshal(s)
	if parsed, err := ParseSnapshot(b); err != nil || parsed.Revision != 3 || !EqualFacts(rows, parsed.Entries) {
		t.Fatalf("%+v %v", parsed, err)
	}
	for _, input := range []string{
		strings.Replace(string(b), `"revision":3`, `"revision":0`, 1),
		strings.Replace(string(b), `"version":1`, `"version":2`, 1),
		strings.Replace(string(b), `"source":"default"`, `"source":"default","at":"yesterday"`, 1),
		strings.Replace(string(b), `"public_links"`, `"new_rule"`, 1),
		strings.Replace(string(b), `"public_links"`, `"scheduled_runs"`, 1),
		strings.Replace(string(b), `"value":20`, `"value":100`, 1),
		`{"version":1,"revision":1,"entries":[]}`,
	} {
		if got, err := ParseSnapshot([]byte(input)); err == nil || got.Revision != 0 {
			t.Errorf("%s: %+v %v", input, got, err)
		}
	}
}

func TestServerHistoryCollectionDefault(t *testing.T) {
	on := Snapshot{Revision: 1, Entries: []Fact{{Entry: Entry{Key{Everyone, ServerHistory}, json.RawMessage("true")}, Source: FromBrowser}}}
	off := Snapshot{Revision: 1, Entries: []Fact{{Entry: Entry{Key{Everyone, ServerHistory}, json.RawMessage("false")}, Source: FromBrowser}}}
	if !ServerHistoryCollection(on, nil) || ServerHistoryCollection(off, nil) || ServerHistoryCollection(on, ErrUnavailable) || !ServerHistoryCollection(Snapshot{}, nil) || !ServerHistoryCollection(Snapshot{Revision: 1}, nil) {
		t.Fatal("server history did not use the default or honour the explicit off choice")
	}
}

func TestServerHistoryUpgradeDefault(t *testing.T) {
	rows, err := Resolve(EmptyDeclarations(), EmptyBrowser())
	if err != nil {
		t.Fatal(err)
	}
	for i := range rows {
		if rows[i].ID == ServerHistory {
			rows[i].Value = json.RawMessage(`false`)
		}
		if rows[i].ID == ExperimentSet {
			rows[i].Value = json.RawMessage(`["server-resources"]`)
			rows[i].Source = Declared
		}
	}
	decode := func() Snapshot {
		data, _ := json.Marshal(Snapshot{Version: Version, Revision: 5, Entries: rows})
		parsed, err := ParseSnapshot(data)
		if err != nil {
			t.Fatal(err)
		}
		return parsed
	}
	parsed := decode()
	on, source, err := Value[bool](parsed, ServerHistory)
	if err != nil || !on || source != Default || !ServerHistoryCollection(parsed, nil) {
		t.Fatalf("old default did not upgrade: %v %v %v", on, source, err)
	}
	for i := range rows {
		if rows[i].ID == ServerHistory {
			rows[i].Source = Declared
		}
	}
	if ServerHistoryCollection(decode(), nil) {
		t.Fatal("explicit operator choice was overwritten")
	}
}
