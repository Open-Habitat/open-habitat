# Independent pins: default-off trial

**What v0.1.26 does differently because of this slice: nothing a person or operator can encounter.** No command, flag, environment switch, publication input or package enables this path. The ordinary build excludes the trial. The released operator still requires the exact named predecessor, and the tests show that it rejects a target-only trial manifest. Publication inputs and code are unchanged. The shared journal driver has one optional pre-publication hook for trial input evidence; the ordinary operator supplies no hook and writes the same intent as before.

## Proof and limits

```sh
(umask 077; GOFLAGS=-tags=newest_release_trial ./scripts/test-focused.sh --area go --go-package ./internal/host)
```

- The trial selects the highest stable numeric tag from mocked official pages before checking readiness. It builds target-only inventory for both platform labels, reads the source's schema-2 manifest with the existing strict reader, and proves independently that the installed manifest and executable are the ones pinned by the source publication. The offline handoff carries the selection time and explicit installed and archive source tags. Tests refuse an incomplete head, downgrade, changed same-tag manifest, wrong architecture, a wrong archive owner, and substitutions of package or reused archive bytes. No live release listing, mirror or operator was used. The digest check is not a native execution trial.
- The synthetic upgrade uses the existing operation journal and lease, with a trial-only receipt binding the pins, both site and selector endpoints, machine identity and observed work. A completed host operation with an old pending admission still blocks a new preview. Stops before and after the site rename and selector switch resume only the recorded owner and staged inputs. The trial receipt is synced before publishing the running operation. A misplaced endpoint or changed staged target refuses before outage without publishing an unresumable journal. Work drift on a recorded but not yet quiescing operation also refuses. A newer selection cannot change a recorded operation. Unknown state and changed original binary or writer bytes refuse continuation. All other site settings remain unchanged; an accepted repeat only reads back its endpoints.
- Independent review found that recording trial inputs after publishing the journal could strand it, and that fresh approval and previous-home checks needed to be tied to the exact observed inputs. The trial now records before journal publication, validates fresh endpoints separately from continuation, checks both staged releases, and refuses a pending old admission after a completed operation. The tagged suite exercises these refusals as well as native reply classification and the inhibit check in a synthetic home.
- The tests do not exercise installed systemd services, a real broker, actual per-UID homes or a live writer. Native home admission, old-owner retry and eligible retained writer paths need the writers slice; the actual published delivery and host path need cutover qualification. The arm64 cases check architecture-specific identities on amd64, not execution on arm64.

## Decisions for later review

- Use a compile-time trial with no operator entrypoint, not a flag exposed by the shipped binary. This makes the production predecessor check impossible to bypass through the trial.
- Bind the publication's packaged source executable separately from the site's manifest pin. A consistent declaration and selector are observations, not proof of publication.
- Record exact before and after endpoints under the existing operation lock. Only an existing matching intent can accept the intermediate endpoints; a fresh operation must start at the approved observation. Preserve unrelated site bytes rather than re-encoding the full declaration.
- Treat a completed host operation and completed home admission as separate facts. The trial refuses an unresolved or unverifiable home; it does not try to finish it on a newer owner's behalf.
