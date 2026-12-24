# Result

The broker answers `site_rules_apply_required` when its record is sound but `host apply` has not published it for this release: nothing published yet, an earlier release's catalog, or a public file that apply rebuilds from the private record. The gateway passes the code on, and the Rules page shows the command with a copy button. `admin rules list` fails with the same code and command. `host check` and a completed `host upgrade` add a warning of that name with the site file they were given; `host upgrade` also prints it on stderr, outside its JSONL stream.

A record that does not verify still reads as `site_rules_unavailable` with no command.

## Proof

- `TestSiteRulesSayWhenHostApplyIsNeeded` failed before the fix with `site rules unavailable`; it covers never applied, earlier catalog, an edit in that state, after apply, and a mismatched snapshot.
- `TestAdminSiteRuleRoutes`, `TestSiteRulesWarningNamesApplyForThisSiteOnly`, `SiteRulesSettings.test.tsx`.
- Go packages provision, siterules, cli, gateway and host pass.

## Limits

- No real upgrade was run, so the warning at the end of `host upgrade` waits for a trial on a disposable server.
- Saving the site text for people and agents is refused in the same state and still says only that it could not be saved.
- The page names the conventional site path; the gateway does not know another one.

## Decisions for later review

- `host upgrade` warns and does not publish the rules itself. Publishing there would make the upgrade change policy files it promises to preserve; an explicit apply keeps that approval separate.
- The warning does not make `host check` fail, because the rules in force stay in force.
