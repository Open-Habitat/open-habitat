# Result

The archive check did not refuse an incomplete `site.json` on its own. In a networkless Ubuntu 24.04 container, the original binary authenticated a synthetic release with `uv` → `native-build` and `documents` → `media`. With all six archives present at their declared sizes but both dependencies left out of `site.json`, check, plan and both forms of apply proceeded to package qualification and reported its unrelated package blocker. Doctor had no release finding. Nothing was installed in that trial because the container was otherwise unqualified.

The existing host release inspection now checks the declared profiles against the transitive selection from the authenticated manifest before looking at archives. It names each missing dependency and what requires it, and prints the full replacement entry for `site.json`:

```json
"profiles": ["core", "documents", "integrations", "media", "native-build", "uv"]
```

A declaration that already includes its dependencies still gets a distinct diagnostic if an archive is missing. The operator guide and companion skill distinguish the two repairs. Neither release verification nor archive selection changed.

## Proof and limits

- Repeated the container trial with the repaired binary. `host check`, `host plan`, `host apply --dry-run`, live `host apply` using the blocked plan ID, and `doctor --host` exited 1 and reported the dependency omissions and the replacement entry. The live apply JSONL result did not have an operation, and no install or journal files appeared. Doctor also showed the fix in text mode.
- Repeated the trial with the replacement entry in place; the dependency blockers disappeared. The container still had unrelated host qualification blockers. Its archives were size-matched placeholders, not installable release payloads.
- Focused Go tests passed for transitive selection, archive diagnostics, blocked CLI output, apply revalidation, and the verification contract. The release-download tests and project-view validation also passed. No production host was touched; no whole Go or browser suite was run.
