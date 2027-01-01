---
created: 2026-12-31
updated: 2027-01-01
type: bug
reporter: jari
status: open
priority: high
related: ['@sharepoint-write-refused']
lane: unlaned
preparation: ready
---

# SharePoint refuses upload sessions, so agents cannot save new files

## Description

In the Microsoft files connection, `create-upload-session` returns an `uploadUrl`, but SharePoint rejects every PUT to it with 401 `invalidToken`. The generated `personal-data` skill recommends this route for new files, so an agent that follows it cannot save a new file to SharePoint. Reported from one organisation, one site and one account on 0.5.0 (`cd5287a8a`), 2026-12-31. The root cause is not known.

The account is an ordinary work account and a member of the site. The connection level is full, with `Files.ReadWrite.All` and `Sites.ReadWrite.All` granted. The target is a folder in the site's default document library.

### Steps to reproduce

1. Call `create-upload-session` with driveItemId `<parentId>:/<filename>:` and body `{"item":{"@microsoft.graph.conflictBehavior":"fail"}}`. It returns `uploadUrl`, `expirationDateTime` and `nextExpectedRanges`.
2. PUT the bytes to `uploadUrl` without an Authorization header, for example 13 bytes with `Content-Range: bytes 0-12/13`.

Expected: 201 with the new driveItem. Actual: 401 and no file:

```json
{"error":{"code":"unauthenticated","innerError":{"code":"invalidToken"},"message":"This access token is not valid on this endpoint."}}
```

### What the reporter checked

- Five sessions, eight PUTs: all 401, with curl (default and HTTP/1.1) and Node `fetch`. Three PUTs to one session about 3 s apart: all 401. A GET to the session URL: 401. Still 401 after reconnecting the account.
- The URL is on the tenant's SharePoint host, under `/_api/v2.0/drives/.../uploadSession`, with a `tempauth` parameter. Its `exp` was about 24 hours ahead and its `aud` names the same host. The session was valid for about 15 minutes.
- No sign of truncation or redaction in the token, but the URL was not compared with the raw Graph response.
- With the same account, folder and server these work: `upload-file-content` (new file and edit), `download-bytes`, fetching a `get-download-url` URL with curl, and `If-Match` with a stale ETag (412).

### Consequences

1. No route documented as safe remains for new files. `upload-file-content` is documented as silently replacing an existing file, and the skill limits it to content under 2 MiB. The `fail` protection itself works when a session is created: an existing name gave 409 `nameAlreadyExists` and the old file was unchanged.
2. A failed or abandoned session holds the name: a new session for the same name gave 409 `nameAlreadyExists` although the folder listing was empty. For how long is not known. An agent can mistake it for an existing file.

Not tested: other organisations, accounts, sites or OneDrive; `conflictBehavior: rename`; files over a few dozen bytes; Graph without the MCP server.

### Reporter's suggestions

- Compare the `uploadUrl` in the raw Graph response with the one the tool returns.
- Create a session directly through Graph with the same app and account and PUT to it. If that fails too, look at the app registration, token type and tenant policies. Repeat in another tenant and in OneDrive.
- Consider a tool that creates the session and uploads the bytes itself, so the agent never handles the secret URL, and that cancels the session on failure to release the name.
- Until then, give agents a safe route for small new files, if a simple upload can be sent with `conflictBehavior=fail`.

The generated `personal-data` advice now stops on the first `401 invalidToken`, reports the unsaved file and possible temporary name hold, and rules out the overwrite-capable fallback. The generated-text checks passed. There was no connected SharePoint files account available for a live replay; the managed create-only upload tool still needs to be built and tested with a live upload and read-back.

## Acceptance Criteria

- [ ] An agent can save a new file to SharePoint by the route the skill recommends, without replacing an existing file.
- [ ] A failed upload releases the name, or the agent is told that its own unfinished session holds it.
- [ ] An acceptance test uploads a new file through that route and reads it back.

## Triage analysis

- **Verdict / severity:** Credible high-impact product failure for the reported SharePoint library: the recommended route cannot create new files there, and the fallback may overwrite. Not established across SharePoint generally or OneDrive for Business. Leave open.
- **Affected area:** Microsoft files connection, `create-upload-session` and the subsequent SharePoint transfer; generated `personal-data` write guidance; potentially native pin creation, which uses the same transfer mechanism.
- **Reproduction and examined commit:** Reported live on `cd5287a8a`; examined `00d15dca8c8e614db7a1782544780081cac69bb2`. Offline, the actual pinned Softeria 0.207.4 client/tool, SDK stdio, Habitat mux/relay and Pi result conversion preserved a 3,170-byte synthetic URL exactly, in JSON and TOON. The pinned small-file adapter silently dropped both proposed create-only guards. No connected account or tenant was used; the tenant's 401 was not reproduced offline.
- **Likely cause (medium confidence):** SharePoint refuses the upload session's capability at redemption, not the delegated Graph bearer used to create it. The failure could be a mismatch in the URL Microsoft minted (the MCP POST percent-encodes the path delimiters), a change to the final PUT target after the tool result, or SharePoint-side validation/policy. The synthetic trace rules out a rewrite in the tested Graph-to-Pi response path, not a mistake in the original transfer. There is no evidence for beta, OBO, or a CAE/Conditional Access event. The native pin route uses canonical POST path syntax and a fresh delegated token, but would still fail for an equivalent rejected capability; it is not a fallback. A same-name 409 can be an unfinished session, and expiry is not a guaranteed name-release deadline; DELETE was not tested live.
- **Fix sketch:** Immediately tell agents to stop after the first `401 invalidToken`, never fall back to the overwrite-capable route for new files, and report a possible name hold if cancellation is not confirmed. Build one managed create-only tool that keeps the URL out of the conversation, performs the upload, makes a bounded cancellation attempt if needed, and returns a verified item or a cleanup/expiry receipt. That fixes secret handling, not SharePoint's refusal. Treat a guarded simple PUT as a candidate, not an available workaround.
- **Shortest live check:** From a private process on the same connection, create one disposable session and transmit a single range using the exact returned request target, with no bearer for a `tempauth` URL. If 401 persists, repeat via direct v1.0 with the same delegated bearer and literal path delimiters; change only the POST path encoding if the direct request works. Print statuses only, never a URL or token. [Trace, Microsoft sources and runnable probe](analysis.md).

## Later evidence

- The report and a passing scripted check come from the **same organisation**, on different sites and possibly different accounts. The check has run after each upgrade there, last on 0.6.0 on 2026-12-31: it opens a session with the same `create-upload-session` tool through the relay, and an unauthenticated PUT of 3 MB in two ranges to the exact returned URL succeeds. So neither the organisation as a whole, the application nor the missing bearer explains the refusal.
- What differs: the check normally replaces its own existing file, addressed by **item ID** with `conflictBehavior: replace`. The report created a **new file** by `<parentId>:/<filename>:`, a form the pinned tool sends with the delimiters percent-encoded. The check keeps the URL in memory, while the reporting agent copied it from a tool result. The site and perhaps the account differ too.
- The check's passing row therefore does not prove the route for new files. The deciding test is a new name and an existing item side by side on one site, with the URL kept in memory.
- Until 2026-12-10 the same check made a **new** file by the same path form and `fail` on each of several upgrades, from 2026-11-24 on, and every one passed. The new-file form therefore worked there then. What remains: something changed after that date (the tool, Microsoft or a policy), the site or account of the report differs, or the URL changed on its way through the agent.

### Side-by-side check, 2027-01-01, 0.6.0

In the reporting organisation, through the same relay and tool, with the URL kept in memory by a script and another person's account on a test site:

| Target | Session | PUT of 13 bytes, no bearer |
| --- | --- | --- |
| New file, `<parentId>:/<name>:`, `fail` | opened, 1,328-character URL with `tempauth` | 201, listed in the folder |
| Existing file by item ID, `replace` | opened, 1,299-character URL with `tempauth` | 200 |

The percent-encoded path form, the tool, the application and a missing bearer are therefore ruled out as causes on their own. Two explanations remain: the URL was altered when the reporting agent copied more than a thousand opaque characters from the tool result into its own request, or the reporter's account or site is treated differently. The same script with the reporter's account decides between them. In either case a managed upload that never shows the URL to the model is the right repair for the first and harmless for the second.

**Repeated the same day with a second person's account** in the same organisation, through the same script and test site: new file 201 and listed, existing file 200. With the URL kept in memory the route works for both accounts tried. The leading explanation is therefore that the URL was altered when the agent copied it; a difference of the report's own site or folder has not been tested.

## Next action

Build one managed upload in the Microsoft files connection: the agent names a local file and a destination, and Habitat opens the session, sends the bytes, cancels on failure and returns the saved file. The URL never reaches the model.
