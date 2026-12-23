//go:build linux

package provision

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"golang.org/x/sys/unix"
)

func TestSiteRuleBrokerGrammar(t *testing.T) {
	good := `{"version":1,"operation":"site_rule_edit","provider":"github","id":"0","actor":"42","site_rule":{"revision":2,"for":"everyone","id":"scheduled_runs","value":0}}`
	if _, err := ParseRequest([]byte(good)); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{
		`{"revision":2,"for":"everyone","id":"scheduled_runs","value":null}`,
		`{"revision":2,"for":"everyone","id":"scheduled_runs","value":101}`,
		`{"revision":2,"for":"everyone","id":"scheduled_runs","by":"42","value":0}`,
		`{"revision":2,"for":"everyone","id":"scheduled_runs","at":"2026-01-02T03:04:05Z"}`,
		`{"revision":2,"for":"group","id":"scheduled_runs"}`,
		`{"revision":2,"for":"everyone","id":"ai.providers","value":["example"]}`,
		`{"revision":2,"for":"everyone","id":"scheduled_runs","value":1,"value":2}`,
	} {
		var envelope map[string]json.RawMessage
		_ = json.Unmarshal([]byte(good), &envelope)
		envelope["site_rule"] = json.RawMessage(bad)
		if _, err := ParseRequest(marshal(envelope)); err == nil {
			t.Fatalf("accepted %s", bad)
		}
	}
}

func TestSiteRuleEditApplyResetAndFailedPublication(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	ctx := t.Context()
	empty := siterules.EmptyDeclarations()
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, 1, 2, 3, 4, 5, 0, time.FixedZone("test", 3600))
	edit := siterules.Edit{Revision: 1, Key: siterules.Key{For: siterules.Everyone, ID: siterules.ScheduledRuns}, Value: json.RawMessage(`0`)}
	first, err := s.list()
	if err != nil {
		t.Fatal(err)
	}
	if value, narrow, err := first.Preview(edit); err != nil || !narrow || string(value) != "0" {
		t.Fatalf("%s %v %v", value, narrow, err)
	}
	obstruction := filepath.Join(filepath.Dir(s.publicPath), rulesPublicStage)
	if err := os.Mkdir(obstruction, 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := s.editRule(ctx, edit, "42", now); err == nil {
		t.Fatal("failed publication reported success")
	}
	readRuleSnapshot(t, s, 1)
	if marker, err := os.ReadFile(filepath.Join(filepath.Dir(s.publicPath), siterules.RequiredName)); err != nil || string(marker) != rulesRequiredBody {
		t.Fatalf("rules-awareness marker: %q, %v", marker, err)
	}
	if err := os.Remove(obstruction); err != nil {
		t.Fatal(err)
	}
	// Reopen by path; the interrupted candidate was not published. Recovery
	// drops it before the new transaction and uses the new actor and time.
	restarted := rulesStore{privateDir: s.privateDir, publicPath: s.publicPath, owner: s.owner}
	out, err := restarted.editRule(ctx, edit, "43", now)
	if err != nil || out.Revision != 2 || !out.Valid() {
		t.Fatalf("%+v %v", out, err)
	}
	public := string(readRuleSnapshot(t, s, 2))
	snap, err := siterules.ParseSnapshot([]byte(public))
	if err != nil {
		t.Fatal(err)
	} // closed public schema contains no actors
	if value, source, err := siterules.Value[int](snap, siterules.ScheduledRuns); value != 0 || source != siterules.FromBrowser || err != nil {
		t.Fatal(value, source, err)
	}
	assertRead := func(revision uint64, source siterules.Source, by, at string) {
		t.Helper()
		list, err := s.list()
		if err != nil || list.Revision != revision {
			t.Fatalf("%+v %v", list, err)
		}
		for _, row := range list.Rows {
			if row.Key == edit.Key {
				if row.Source != source || row.By != by || row.At != at {
					t.Fatalf("%+v", row)
				}
				return
			}
		}
		t.Fatal("missing schedule row")
	}
	assertRead(2, siterules.FromBrowser, "43", "2026-01-02T02:04:05Z")
	// The operator applies after a browser has previewed revision 2.
	edit.Revision = 2
	if _, _, err := out.Preview(edit); err != nil {
		t.Fatal(err)
	}
	if err := s.publish(ctx, scheduleRules(7)); err != nil {
		t.Fatal(err)
	}
	if _, err := s.editRule(ctx, edit, "43", now); !errors.Is(err, siterules.ErrConflict) {
		t.Fatalf("stale edit: %v", err)
	}
	edit.Revision, edit.Value = 3, nil
	if _, err := s.editRule(ctx, edit, "43", now); !errors.Is(err, siterules.ErrDeclared) {
		t.Fatalf("declared reset: %v", err)
	}
	assertRead(3, siterules.Declared, "", "")
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	assertRead(4, siterules.FromBrowser, "43", "2026-01-02T02:04:05Z")
	edit.Revision = 4
	if _, err := s.editRule(ctx, edit, "43", now); err != nil {
		t.Fatal(err)
	}
	assertRead(5, siterules.Default, "", "")
}
