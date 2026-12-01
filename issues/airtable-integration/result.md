# Airtable design result

## Delivered

[design.md](design.md) proposes the connection, native credential ownership,
agent transport, permission levels, guarded calls, failure handling and six
prototype surfaces. It begins with a Finnish summary and ends with five
explicit decisions for Jari. The issue remains open; no implementation,
provider login, installation configuration or authority change was made.

The main finding is that Airtable already provides an official remote MCP
server with dynamic OAuth client registration. The proposed transport still
needs new adapter work: the existing direct Atlassian connection does not
provide Microsoft's guarded-worker refusal, and the Microsoft multiplexer
is not already a remote Airtable client. Native Pi OAuth/transport reuse is
an explicit qualification prerequisite rather than a claimed capability.

## Decisions for later review

These are recommendations in a design artifact, not accepted architecture:

| Question | Recommendation | Alternative and reason |
| --- | --- | --- |
| Server and agent route | Official MCP through a narrow own-UID, area-filtered adapter | Our Web API MCP/CLI would duplicate provider functions and authentication; direct remote access alone does not satisfy the requested worker guard |
| Authentication/operator setup | OAuth/DCR first; no PAT form or mandatory operator app | PAT needs manual secret management and cannot expose scopes through whoami; static public-client registration is useful when an organization actually requires one |
| Default permissions/base choice | Read only; separate record/schema write opt-ins; choose bases in Airtable | Edit by default is faster but grants more; a local checkbox cannot constrain the native token |
| Approval frequency | Ask before every first-slice mutation, including a single record | Only guarding bulk updates needs a fragile threshold and can be bypassed by splitting calls; ordinary edits may also have workflow side effects |
| First-slice extent | Records and optional table/field schema work; defer base creation, comment writes, interfaces, automations, webhooks and sync | Broad support adds permissions and operational state; comment tools need qualification because the overview and tool reference differ |

No parent decision was requested or received, and no timed-out decision was
taken by default. Security/authority changes remain proposals for approval;
this run only records the requested design.

## Review and validation

Documentation-only change based on source revision
`93f2c79fb2ec9b4368cd1bc06ebb8325ff8b22e5`. Chosen review: source-grounded
self-review of the design, checking native-store ownership, shared-UID guard
limits, scope claims, remote-tool drift, worker denial, token rotation and
partial writes against repository code and Airtable primary sources. No
independent model review was run: this diff changes no session, contract,
daemon state or implemented authorization boundary. Such review is required
for the later transport/permission implementation.

Checks for the final documentation tree:

- `python3 scripts/validate-project-view.py` — passed.
- `issuectl doctor --json` — passed, no broken references/schema violations.
- `git diff --check` — passed.

An earlier validation correctly caught the item link to this result before
the file was written; the final checks above were rerun with both artifacts
present. The installed issuectl is 0.23.1 while the repository skill describes
0.21.0; mutation syntax was read from the installed CLI's JSON help. No skill
installation or unrelated generated files were changed.

No Go/browser suite, live OAuth, real credential refresh, native MCP adapter,
remote tool invocation, distinct-UID test or prototype was run. Those are
future implementation evidence, not required checks of a design-only change;
the design names them explicitly. No test-server change or screenshot was
produced. Primary-source URLs and qualifications are retained in the design;
no private installation data, credentials or provider records were collected.

## Handoff

Prototype: integration tile/card; connect and level-change dialog; accessible
bases detail; recovery/disconnect and organizational approval; owner-only
conversation permission question including worker refusal and unknown outcome;
agent-information/Explain cards. Use synthetic data, not a live account.

Approve the five decisions before building the transport. If native Pi
OAuth/transport reuse cannot satisfy single-owner refresh without duplicating
credentials, return with the demonstrated limitation rather than silently
choosing a new token store or unguarded write path.
