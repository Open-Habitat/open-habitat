# Upstream status of the iron-proxy findings

Status on 2026-12-02. Nothing has been reported, filed or commented upstream
yet. The reproduction recipes, command output, duplicate links and draft
report texts are kept privately by the maintainer, because one finding is
security-relevant and upstream asks for such reports by private email; this
file carries only the outcome.

Each finding of [experiment.md](experiment.md) ("What iron needs") was rerun
on **unmodified** iron-proxy with its ordinary TCP listeners, at the pinned
release v0.61.0 (`0250cd313d24e45a8f244aed14679cab2bf9c6ce`) and at upstream
`main` (`c33848a73cb0156a9549ca37c5a5f30842acde62`), in a disposable
networkless container with synthetic hosts and credentials. Both builds gave
the same result for every check. Upstream's issues and pull requests were
then searched for earlier reports.

| Finding | Unmodified v0.61.0 and main | Ours or upstream's | Already known upstream |
| --- | --- | --- | --- |
| Credential rules do not bind the port | reproduces | upstream | partly: two open, unreviewed pull requests cover parts of it; neither is merged |
| OAuth refresh fails after the first request ends | reproduces | upstream | yes, a duplicate: an open issue and an open fix; the fix works in our lab |
| Rotated refresh token is not persisted | reproduces | upstream, by design | yes, noted in the same issue; upstream places durable rotation in its control plane |
| Fatal listener error exits with status 0 | reproduces | upstream | no |
| File source keeps serving a removed value | reproduces | upstream, intentional behaviour without an opt-out | no |
| Unix-socket listeners with peer-UID admission | unmodified iron-proxy accepts only TCP addresses | ours: a contribution offer, not a defect | no; related work exists in other directions |

No finding depends on the Unix-listener patch in `test/secret-egress/`, and
none is fixed upstream.

Consequences for this issue:

- The OAuth refresh failure is not reported again; keeping OAuth in the
  companion's own owner stays the decision.
- The port finding still blocks a static-key route facing a hostile agent
  (step 4 of the first slice). Upstream has not answered the related pull
  requests in months, so that step should plan on carrying its own port
  binding beside the Unix-listener patch.
- Next, in this order: the maintainer reviews the draft texts, then the
  security report goes by private email and the others as upstream issues.
