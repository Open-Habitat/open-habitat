package daemon

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func switchWorktreeRule(t *testing.T, home string, on bool) {
	t.Helper()
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{worktreeRuleFeature: on}}); err != nil {
		t.Fatal(err)
	}
}

func TestWorktreeRuleOptInAndConditions(t *testing.T) {
	f := newWorktreeFixture(t)
	f.add("ready", false)
	f.add("ignored", false)
	f.add("dirty", false)
	f.add("ahead", true)
	f.add("locked", false)
	f.add("hidden-index", false)
	f.add("owned", false)
	f.add("in-use", false)
	f.add("gone", false)
	f.git(f.src("app"), "worktree", "remove", f.wt("gone"))
	// Leave a Git registry entry whose checkout is absent.
	f.git(f.src("app"), "worktree", "add", "-q", f.wt("gone"), "gone")
	if err := os.Rename(f.wt("gone"), f.src("moved-elsewhere")); err != nil {
		t.Fatal(err)
	}
	write(t, f.src("app/.git/info/exclude"), "node_modules/\n")
	write(t, filepath.Join(f.wt("ignored"), "node_modules", "only-copy"), "save me")
	write(t, filepath.Join(f.wt("dirty"), "untracked"), "save me")
	f.git(f.src("app"), "worktree", "lock", f.wt("locked"))
	f.git(f.wt("hidden-index"), "update-index", "--assume-unchanged", "README")
	write(t, filepath.Join(f.wt("hidden-index"), "README"), "hidden change")
	fakeProc := filepath.Join(f.proc, "2000000000")
	write(t, filepath.Join(fakeProc, "cmdline"), "test-writer\x00")
	if err := os.Symlink(f.wt("in-use"), filepath.Join(fakeProc, "cwd")); err != nil {
		t.Fatal(err)
	}
	// Use a terminal run with only preserved evidence, not a path that
	// would also have blocked the existing manual worktree action.
	const ownerID = "01m53433zdhmcc9q1spepb30gz"
	path, _ := json.Marshal(f.wt("owned"))
	script := filepath.Join(f.cfg.Home, ".local", "bin", "taskfleet")
	write(t, script, "#!/bin/sh\ncat <<'EOF'\n{\"schema_version\":1,\"data\":{\"runs\":[{\"run_id\":\""+ownerID+"\",\"status\":\"done\",\"preserved_work\":[{\"worktree_path\":"+string(path)+"}]}]}}\nEOF\n")
	if err := os.Chmod(script, 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("OH_TASKFLEET_ROUTER", "")
	request := func(action string, code int, fields ...string) map[string]any {
		t.Helper()
		body := map[string]any{"action": "worktree_rule_" + action}
		for i := 0; i < len(fields); i += 2 {
			body[fields[i]] = fields[i+1]
		}
		actual, reply := f.request(body)
		if actual != code {
			t.Fatalf("%s: %d %v", action, actual, reply)
		}
		return reply
	}
	request("enable", 409)
	switchWorktreeRule(t, f.cfg.Home, true)
	request("enable", 400, "workspace_id", f.id)
	request("restore", 400, "entry", "../ready")
	if r := request("status", 200); r["enabled"] != false || r["automatic"] != false {
		t.Fatal(r)
	}
	preview := request("preview", 200)
	if preview["preview"] != true || preview["enabled"] != false {
		t.Fatal(preview)
	}
	if r := request("status", 200); r["checked_at"] != nil {
		t.Fatal("preview persisted consent or timing")
	}
	report := request("enable", 200)
	rows := map[string]map[string]any{}
	for _, v := range report["rows"].([]any) {
		r := v.(map[string]any)
		rows[r["name"].(string)] = r
	}
	for name, reason := range map[string]string{"ready": "review_only", "ignored": "ignored", "dirty": "changes", "ahead": "not_merged", "locked": "locked", "hidden-index": "git_state", "gone": "missing", "owned": "taskfleet", "in-use": "in_use"} {
		if r := rows[name]; r["reason"] != reason || (r["review_on"] != nil) != (name == "ready") {
			t.Errorf("%s: %v", name, r)
		}
	}
	if rows["owned"]["run_id"] != ownerID {
		t.Fatal(rows["owned"])
	}
	request("keep", 409, "entry", rows["owned"]["id"].(string))
	id := rows["ready"]["id"].(string)
	report = request("keep", 200, "entry", id)
	policy, err := readRulePolicy(f.cfg.Home)
	if err != nil || !policy.Keep[id] {
		t.Fatalf("keep not saved: %v %v", report, err)
	}
	request("undo", 200, "entry", id)
	policy, err = readRulePolicy(f.cfg.Home)
	if err != nil || policy.Keep[id] {
		t.Fatalf("undo not saved: %v", err)
	}
	request("restore", 409, "entry", id) // A scan never creates a removal receipt.
	switchWorktreeRule(t, f.cfg.Home, false)
	request("status", 409)
	switchWorktreeRule(t, f.cfg.Home, true)
	if r := request("status", 200); r["enabled"] != false || r["checked_at"] != nil {
		t.Fatal(r)
	}
}

func TestWorktreeRuleSwitchInvalidatesInFlightEnable(t *testing.T) {
	f := newWorktreeFixture(t)
	switchWorktreeRule(t, f.cfg.Home, true)
	pending, code := loadEnabledRule(f.cfg.Home)
	if code != "" || pending.Enabled {
		t.Fatalf("before enable: %q %+v", code, pending)
	}
	switchWorktreeRule(t, f.cfg.Home, false)
	switchWorktreeRule(t, f.cfg.Home, true)
	latest, code := commitWorktreeRuleScan(f.cfg.Home, pending)
	if code != "worktree_changed" || latest.Enabled {
		t.Fatalf("stale enable committed: %q %+v", code, latest)
	}
}

func TestWorktreeRuleDoesNotRunConfiguredCleanFilter(t *testing.T) {
	f := newWorktreeFixture(t)
	f.add("filter", false)
	write(t, f.src("app/.git/info/attributes"), "README filter=marker\n")
	f.git(f.src("app"), "config", "filter.marker.clean", "touch marker; cat")
	setWorktreeRuleFilterCollision(t, filepath.Join(f.wt("filter"), "README"))
	ctx, cancel := context.WithTimeout(context.Background(), deletionCheckLimit)
	defer cancel()
	rows, _ := ruleObservations(ctx, f.cfg, f.c)
	if len(rows) != 1 || rows[0].Row.Reason != "check_incomplete" || exists(filepath.Join(f.wt("filter"), "marker")) {
		t.Fatalf("advisory status ran the filter or used a check that it skipped: %v", rows)
	}
	_ = f.row("filter")
	if !exists(filepath.Join(f.wt("filter"), "marker")) {
		t.Fatal("control: the interactive status did not invoke the configured filter")
	}
}

func setWorktreeRuleFilterCollision(t *testing.T, path string) {
	t.Helper()
	// Force Git to hash the file, rather than detecting its change by size.
	write(t, path, "HELLO\n")
	older := time.Now().Add(-1 * time.Hour)
	if err := os.Chtimes(path, older, older); err != nil {
		t.Fatal(err)
	}
}

func TestWorktreeRuleDoesNotRunSubmoduleFilter(t *testing.T) {
	f := newWorktreeFixture(t)
	remote := f.pushedClone("library")
	f.git(f.src("app"), "submodule", "add", remote, "library")
	f.git(f.src("app"), "commit", "-qm", "Add synthetic library")
	f.add("nested", false)
	f.git(f.wt("nested"), "submodule", "update", "--init")
	module := filepath.Join(f.wt("nested"), "library")
	attrs := f.git(module, "rev-parse", "--path-format=absolute", "--git-path", "info/attributes")
	write(t, attrs, "README filter=marker\n")
	f.git(module, "config", "--local", "filter.marker.clean", "touch marker; cat")
	setWorktreeRuleFilterCollision(t, filepath.Join(module, "README"))
	ctx, cancel := context.WithTimeout(context.Background(), deletionCheckLimit)
	defer cancel()
	rows, _ := ruleObservations(ctx, f.cfg, f.c)
	if len(rows) != 1 || rows[0].Row.Reason != "nested" || exists(filepath.Join(module, "marker")) {
		t.Fatalf("advisory status ran a submodule filter or missed the submodule: %v", rows)
	}
	_ = f.row("nested")
	if !exists(filepath.Join(module, "marker")) {
		t.Fatal("control: the interactive status did not invoke the submodule filter")
	}
}

func TestWorktreeRuleTimingAndTaskfleet(t *testing.T) {
	p := defaultRulePolicy()
	now := time.Date(2026, 12, 22, 12, 0, 0, 0, time.UTC)
	id := opaque("wr_", "example")
	row := func(id, tip string) ruleObservation {
		return ruleObservation{Row: ruleRow{ID: id, Outcome: "waiting", Reason: "review_only"}, Tip: tip, Base: "main1"}
	}
	observe := func(at time.Time, tip string, complete bool) ruleObservation {
		p = reconcileWorktreeRule(p, []ruleObservation{row(id, tip)}, complete, at, false)
		return p.Rows[0]
	}
	first := observe(now, "tip1", true)
	if expected := now.Add(worktreeReviewWeek); first.Row.ReviewOn == nil || !first.Row.ReviewOn.Equal(expected) {
		t.Fatal(first)
	}
	if next := observe(now.Add(24*time.Hour), "tip1", true); !next.First.Equal(first.First) {
		t.Fatal(next)
	}
	if moved := observe(now.Add(48*time.Hour), "tip2", true); moved.First.Equal(first.First) {
		t.Fatal(moved)
	}
	if late := observe(now.Add(3*24*time.Hour+3*time.Hour), "tip2", true); !late.First.Equal(p.Checked) {
		t.Fatal(late)
	}
	if err := observe(now.Add(4*24*time.Hour), "tip2", false); err.Row.ReviewOn != nil {
		t.Fatal(err)
	}
	p.Keep[id] = true
	owned := row(id, "tip2")
	owned.Row.RunID, owned.Row.Outcome, owned.Row.Reason = "01m53433zdhmcc9q1spepb30gz", "kept", "taskfleet"
	p = reconcileWorktreeRule(p, []ruleObservation{owned}, true, now.Add(5*24*time.Hour), false)
	if p.Rows[0].Row.Reason != "taskfleet" {
		t.Fatal(p.Rows)
	}
	for _, role := range []string{"helper", "worker", "ended"} {
		o := worktreeObs{view: worktreeView{Owner: &worktreeOwner{Role: role}}}
		if _, reason := ruleLocalReason(&o, o.view.Owner != nil, false, true); reason != "taskfleet" {
			t.Fatal(role, reason)
		}
	}
}

func TestWorktreeRuleNeverUnlinksAfterObservation(t *testing.T) {
	f := newWorktreeFixture(t)
	f.add("race", false)
	switchWorktreeRule(t, f.cfg.Home, true)
	ctx, cancel := context.WithTimeout(context.Background(), deletionCheckLimit)
	defer cancel()
	rows, complete := ruleObservations(ctx, f.cfg, f.c)
	if !complete || len(rows) != 1 || rows[0].Row.Outcome != "waiting" {
		t.Fatalf("observation: %v %v", complete, rows)
	}
	now := time.Now()
	p := defaultRulePolicy()
	p.Enabled = true
	for n := 0; n < 7; n++ {
		observed := append([]ruleObservation{}, rows...)
		p = reconcileWorktreeRule(p, observed, true, now.Add(time.Duration(n-7)*24*time.Hour), false)
	}
	// A native writer lands after the last advisory observation, just as the
	// seventh day elapses. There is deliberately no removal path to race.
	late := filepath.Join(f.wt("race"), "late.txt")
	write(t, late, "only copy")
	p = reconcileWorktreeRule(p, rows, true, now, false)
	if err := saveRulePolicy(f.cfg.Home, p); err != nil {
		t.Fatal(err)
	}
	b, err := os.ReadFile(late)
	if err != nil || string(b) != "only copy" || !f.branchExists("race") || len(p.Receipts) != 0 {
		t.Fatalf("write or branch was lost: %q %v", b, err)
	}
	updated, code := scanWorktreeRule(ctx, f.cfg, f.c, "daily", now.Add(time.Hour))
	if code != "" || len(updated.Rows) != 1 || updated.Rows[0].Row.Reason != "changes" || updated.Rows[0].Row.ReviewOn != nil {
		t.Fatalf("new check: %s %v", code, updated.Rows)
	}
}

func TestWorktreeRuleRestoreNativeBranch(t *testing.T) {
	f := newWorktreeFixture(t)
	f.add("restore", true)
	tip := f.git(f.wt("restore"), "rev-parse", "HEAD")
	f.git(f.src("app"), "worktree", "remove", f.wt("restore"))
	write(t, filepath.Join(f.wt("restore"), "replacement.txt"), "do not touch")
	switchWorktreeRule(t, f.cfg.Home, true)
	id := opaque("wr_", "receipt")
	p := defaultRulePolicy()
	for _, entry := range Discover(f.cfg).Entries {
		if entry.Name == "app" {
			var git unix.Stat_t
			if err := unix.Stat(f.src("app/.git"), &git); err != nil {
				t.Fatal(err)
			}
			p.Receipts[id] = ruleReceipt{Row: ruleRow{ID: id, WorkspaceID: f.id, Entry: "restore", Name: "restore", Branch: "restore", Outcome: "removed", Reason: "removed"}, Dev: entry.dev, Ino: entry.ino, GitDev: uint64(git.Dev), GitIno: git.Ino, Tip: tip}
		}
	}
	if err := saveRulePolicy(f.cfg.Home, p); err != nil {
		t.Fatal(err)
	}
	body := map[string]any{"action": "worktree_rule_restore", "entry": id}
	if status, result := f.request(body); status != 200 {
		t.Fatalf("restore: %d %v", status, result)
	}
	entries, err := os.ReadDir(f.src("app__worktrees"))
	if err != nil {
		t.Fatal(err)
	}
	var restored string
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), "restored-") {
			restored = f.wt(e.Name())
		}
	}
	if restored == "" {
		t.Fatal("no fresh checkout")
	}
	if b, err := os.ReadFile(filepath.Join(restored, "restore.txt")); err != nil || string(b) != "restore\n" {
		t.Fatalf("content: %q %v", b, err)
	}
	if b, err := os.ReadFile(filepath.Join(f.wt("restore"), "replacement.txt")); err != nil || string(b) != "do not touch" {
		t.Fatalf("old path: %q %v", b, err)
	}
	if got := f.git(restored, "symbolic-ref", "HEAD"); got != "refs/heads/restore" {
		t.Fatal(got)
	}
	if status, result := f.request(body); status != 409 || errorCode(result) != "worktree_restore_unavailable" {
		t.Fatalf("repeated restore: %d %v", status, result)
	}
}

func TestWorktreeRuleRestoreDoesNotOverwriteLateFile(t *testing.T) {
	f := newWorktreeFixture(t)
	f.git(f.src("app"), "worktree", "add", "--no-checkout", "-qb", "restore", f.wt("new"))
	tip := f.git(f.wt("new"), "rev-parse", "HEAD")
	fd, err := openCheckout(f.cfg.Home, f.wt("new"))
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(fd)
	// This file arrives after Git registered the checkout, but before fill.
	path := filepath.Join(f.wt("new"), "README")
	write(t, path, "only copy")
	ctx, cancel := context.WithTimeout(context.Background(), worktreeAddLimit)
	defer cancel()
	if fillRestoredRuleCheckout(ctx, f.cfg.Home, fd, "refs/heads/restore", tip) {
		t.Fatal("restore should refuse a collision")
	}
	if b, err := os.ReadFile(path); err != nil || string(b) != "only copy" {
		t.Fatalf("late write lost: %q %v", b, err)
	}
}
