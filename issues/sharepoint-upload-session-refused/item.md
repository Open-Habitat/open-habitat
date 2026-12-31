---
created: 2026-12-31
updated: 2026-12-31
type: bug
reporter: jari
status: open
priority: high
related: ['@sharepoint-write-refused']
lane: unlaned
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

## Acceptance Criteria

- [ ] An agent can save a new file to SharePoint by the route the skill recommends, without replacing an existing file.
- [ ] A failed upload releases the name, or the agent is told that its own unfinished session holds it.
- [ ] An acceptance test uploads a new file through that route and reads it back.
