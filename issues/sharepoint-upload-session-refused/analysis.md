# SharePoint upload-session triage

## 1. What reached the agent

Examined `00d15dca8c8e614db7a1782544780081cac69bb2`; the report was against 0.5.0 (`cd5287a8afa34cbcdfb01a940337c7c7d0ef9474`). Both pin the same Microsoft server and Pi, and the intervening changes do not change this tool's Graph or MCP path. I unpacked the [locked npm tarball for 0.207.4](https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.207.4.tgz), checked its SHA-512 against `runtime/profiles/integrations/package-lock.json`, and compared it recursively against the installed package. The only differing file was `dist/endpoints.json`. The build patch in `runtime/profiles/integrations/ms-365-mcp-server-scopes.json` changes the file-write tools' eligibility to `Files.ReadWrite.All` or `Sites.ReadWrite.All`; it does not change ingress, response format, URL handling, or tokens. See `scripts/integrations-runtime-build.py` for how the patch is applied.

1. **Graph body → Softeria client.** In the pinned `dist/graph-client.js`, `makeRequestWithMetadata` reads the response bytes, decodes UTF-8 and parses JSON. `graphRequest`/`formatJsonResponse` strip selected OData keys, not `uploadUrl` or any part of its value. This operation is not binary, raw, paginated, or a selected-field projection; `excludeResponse: true` would omit the whole body, not shorten the URL. In `dist/graph-tools.js`, the registered handler returns the text block unchanged; structured output is for eligible read tools, not this POST. JSON uses `JSON.stringify`; optional `--toon` uses `@toon-format/toon` with JSON fallback. Neither format decodes `%` escapes, reorders query keys, or HTML-escapes `&`. Diagnostic guards redact the Graph bearer and log request/response shape and size, not the contents of the upload URL; the successful tool result itself **does disclose the entire preauthenticated URL**. Its presence in tool context/history is not prevented by telling the agent not to repeat it.
2. **SDK stdio → Open Habitat mux → stdio relay.** `internal/msmcp/areas.go` allows this tool in files, and `client_linux.go` only delegates the `download-bytes` special handler. `mux_linux.go:routeResponse` restores the JSON-RPC ID and marshals the response; the special outcome-marker handling does not change successful `content`. Go's `encoding/json` emits `\u0026` for `&` in the outer JSON envelope, not `&amp;` and not a literal backslash in the decoded text. `relay_linux.go` copies the stream. The child line limit (64 MiB by default) fails an oversized response rather than forwarding a cut URL.
3. **Pi MCP client → agent and display.** The pinned Pi/`@earendil-works/pi-mcp` 1.11.0 client parses JSON-RPC; Pi's `convertMcpResult` uses `toMcpModelContent` and `limitMcpContent`. Text blocks pass intact when under the 20,480-byte text budget. Over the budget Pi explicitly marks truncation and spills full text, so a long result is not guaranteed intact in model-facing text. The ordinary Pi TUI `renderResult` styles/wraps the text and collapses the preview by visual lines; expanding it changes presentation, not agent input. Habitat's live progress projection separately bounds text to 4,096 bytes (`internal/daemon/pi_events_linux.go:liveText`); it is not Pi's tool result. Neither preview should be used to recover an opaque URL. TUI/browser rendering was checked in source, not by opening a UI.

### Offline byte comparison

A focused Go overlay test used the real `internal/msmcp.Server` and `Relay`, with a Node child running the actual pinned `registerGraphTools`, `GraphClient`, and SDK `serveStdio`. Only the bearer source and `globalThis.fetch` were replaced; `fetch` asserted the method, v1.0 route, authorization and JSON request body, then returned a synthetic Graph `Response`. No request hit Microsoft. The probe tapped the parsed client data, the formatted client result, the registered handler's result, SDK stdout, the relay's stdout, and the actual Pi MCP-to-model conversion helpers. No auth, live browser, or model call was involved. Fixture construction:

```js
const uploadUrl = 'https://tenant.sharepoint.com/_api/v2.0/drives/drive-A/items/item-A/uploadSession?guid=%27abc%27&path=%27test%2Etxt%27&overwrite=False&tempauth=v1%2E' +
  'aBcD0123_-'.repeat(300) + '%2B9==&tail=%2E%2B%3D';
const rawGraphBody = JSON.stringify({ '@odata.context': 'synthetic', uploadUrl,
  expirationDateTime: '2030-01-01T00:15:00Z', nextExpectedRanges: ['0-'] }).replaceAll('&', '\\u0026');
```

Each entry below passed `Buffer.from(expected).equals(Buffer.from(extracted))`, not just equal length or a prefix check. All were 3,170 bytes with synthetic SHA-256 `78029ece8a89184a6c0ee67df311f373da3a441c2ef8e1cd33e483398ea58840`. The comparison is of the URL **string value**, not the enclosing JSON/TOON bytes.

| Stage (decoded as appropriate) | Normal JSON | Forced TOON control |
| --- | --- | --- |
| Graph response JSON and GraphClient parsed value | Exact | Exact |
| GraphClient encoded response and registered tool's text | Exact | Exact |
| SDK stdio reply after JSON-RPC decode | Exact | Exact |
| Production Go mux and stdio relay after JSON-RPC decode | Exact | Exact |
| Pi MCP model-facing text after content conversion/limit | Exact | Exact |

The tool text itself also compared byte-for-byte before and after the mux. An oversized synthetic Pi control gave a truncation warning and spilled the original text. The managed child does not set `--toon` or `MS365_MCP_OUTPUT_FORMAT`, so TOON is a control, not the configured path. The probe used Node 22.23.2. For the final network hop, a loopback HTTP server captured raw request targets: Node `fetch` and `curl --http1.1 --path-as-is --globoff` both preserved the already-encoded fixture. Replacing the query's `%27` with literal apostrophes made Node percent-encode them again; curl preserved the apostrophes. Thus neither this fixture nor the lack of a static transform proves the reported request reached SharePoint unmodified: agent copying, a URL parser, a redirect or intermediary can still matter. Do not round-trip the query through `URLSearchParams`, HTML, whole-URL percent decoding, or a shell that interprets `&`.

## 2. Which endpoint rejected which credential?

**Initial POST.** `microsoftBinding` (`internal/daemon/integrations/microsoft_server_linux.go`) reconstructs a stdio child from the registered tenant, client ID, allowed scopes and pinned account/cache. `microsoftMCPCommand` runs `--org-mode --enabled-tools … --allowed-scopes …`; it does not set app-only mode, a supplied OAuth bearer, OBO, or a Graph base override. The pinned `dist/auth.js:AuthManager.getToken` uses the ordinary MSAL public-client delegated access token from the pinned user/cache, returning the cached bearer or doing `acquireTokenSilent` with the server/account's Graph scopes. `GraphClient` has overrides for other deployments (`options.accessToken` or HTTP request context), not this managed invocation. This is delegated access but **not** the OAuth on-behalf-of exchange. `dist/cloud-config.js` defaults to global Graph (`https://graph.microsoft.com`); sovereign cloud config is a distinct option and no base override is passed by the managed binding. The session endpoint has no beta override (`dist/endpoints.json`, `dist/graph-client.js:performRequest`). `/_api/v2.0` in the response URL is the SharePoint transfer API, not the Graph or Entra token version. The probe saw a v1.0 POST to `/drives/drive-A/items/parent-A%3A%2Ftest%20file.txt%3A/createUploadSession`: the pinned tool encodes the whole `driveItemId`, including the `:/…:` syntax. Microsoft's [path-addressing guidance](https://learn.microsoft.com/en-us/graph/onedrive-addressing-driveitems) and [session example](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0) use literal delimiters and encode the filename separately. The fact that Graph accepted the POST is not proof both path forms mint an equivalent capability; this is a concrete difference to hold apart from response serialization and token acquisition.

**Transfer.** In the reported response the host capability was `tempauth`, not the original Graph bearer. Microsoft documents [POST with the Graph bearer; PUT without it for a preauthenticated session](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0). The reported 200 on POST and successful simple uploads make a missing Graph scope, tenant consent or blanket inability to write less likely. The same 401 on a GET and tiny PUTs weakens theories about body, range, file size or chunk alignment. Correct-looking `aud` and a future `exp` do not establish that the exact endpoint can redeem the token. **Best current diagnosis (medium confidence): an upload-session-specific endpoint binding or redemption mismatch.** A SharePoint minting/validation problem (potentially triggered by the POST route shape), or a change to the request target after the tool result, fits. The synthetic trace makes a rewrite by the pinned response path unlikely (high confidence for the tested case); it cannot choose between the other causes. Two independent clients and repeated attempts make a one-off client glitch less likely, but both can consume the same already-altered URL.

First-hand precedents: [OneDrive API #920](https://github.com/OneDrive/onedrive-api-docs/issues/920) has the same 401 / `invalidToken` / message; the responder compared the actual incoming target with the minted one and found a double-encoded `path` parameter. A [OneDrive for Business report](https://stackoverflow.com/questions/56286478/error-uploading-file-using-msgraph-in-onedrive-business-account) has the identical tuple, working simple uploads, and a self-reported fix for reordered query arguments. An [older upload-session report](https://stackoverflow.com/questions/45543938/microsoft-graph-resumable-upload-doesnt-work-if-the-file-name-contains-norwegia) has the same message in a different envelope; the answer attributes it to a Microsoft regression in the generated URL format. These are precedent for both branches, not evidence that either historical bug has returned.

**Policy is possible, not demonstrated.** The [Microsoft claims-challenge contract](https://learn.microsoft.com/en-us/entra/identity-platform/claims-challenge) uses `WWW-Authenticate` with `insufficient_claims` and a claims directive, typically negotiated with `cp1`; [CAE](https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-continuous-access-evaluation) can reject Entra tokens before nominal expiration. The normal managed flow does not advertise `cp1` or have a challenge/reacquisition loop for Graph calls; nothing in the report captures the challenge header or shows a Graph bearer rejection. The transfer request did not present an Entra bearer at all. [App-enforced restrictions](https://learn.microsoft.com/en-us/entra/identity/conditional-access/howto-policy-app-enforced-restriction) and [tenant/site unmanaged-device policies](https://learn.microsoft.com/en-us/sharepoint/control-access-from-unmanaged-devices) can affect SharePoint/OneDrive selectively. No sign-in or policy evidence ties them to this 401; ordinary write success weakens a blanket restriction, not a feature-specific one.

The most relevant documented policy is [SharePoint's per-app/per-feature preauthentication control](https://learn.microsoft.com/en-us/powershell/module/microsoft.online.sharepoint.powershell/set-spotenantpreauthsettings?view=sharepoint-ps): `UploadSession` and `Download` can differ, so a working download is not conclusive. Microsoft's [migration announcement and upload example](https://devblogs.microsoft.com/microsoft365dev/pre-authenticated-tempauth-urls-are-retiring-move-to-microsoft-entra-id-tokens-before-april-1-2027/) says behavior changes begin **April 1, 2027**; it shows an upload URL **without** `tempauth` and requires an Entra token for the SharePoint hostname, not a Graph bearer. This is a material upcoming compatibility requirement, not evidence the reported URL (which did include `tempauth`) was already in that mode. If an exact replay fails, ask an administrator privately for the app's `UploadSession` and `Download` preauth settings and the sign-in/Conditional Access outcomes; ask Microsoft to correlate the transfer request ID and UTC time. Don't infer policy from the status string, grant broader scopes, or attach Graph credentials to SharePoint.

## 3. Native pin route

`runtime/profiles/integrations/microsoft-native.mjs:pinAccess` uses the same connection's app, tenant and pinned delegated account in the MSAL cache, but forces a fresh token with Graph `/.default`, verifies account/write scopes, then hands off so MCP can resume. `pinCreate` checks the selected folder and sends v1.0 directly, with literal `:/…:` and a separately encoded filename; it includes `item.name` as well as `conflictBehavior: fail`. It reads up to 8,192 bytes of response JSON and never returns `uploadUrl`. `pinTransferURL` checks HTTPS, no credentials/nondefault port/fragment, and a SharePoint or OneDrive hostname suffix; it returns WHATWG `URL.href`, not necessarily the original byte sequence (see the apostrophe control). It sends sequential 10 MiB ranges with no bearer and no redirects. After a successful final PUT it reads back the item and verifies its parent, name, size and version. `pinCreate` does not cancel the session on failure, and a 401 becomes an `incomplete` result. Do not use the CLI adapter standalone as a live test: the daemon's handoff and durable committing-range protocol are part of that path.

It avoids model extraction and differs in the minting request. It can therefore succeed if those are the problem; it should fail too if SharePoint refuses both minting forms for the same app/account/drive, or requires a SharePoint bearer on the returned URL. It is not an independent transfer API or a guaranteed fallback. Isolate path and token differences before treating a native success as proof of which mattered.

## 4. Small files: condition on the server, not a preflight read

- **OneDrive for Business.** The [Graph `PUT /content` method](https://learn.microsoft.com/en-us/graph/api/driveitem-put-content?view=graph-rest-1.0) documents a binary upload (up to 250 MB) that creates or replaces. The [DriveItem contract](https://learn.microsoft.com/en-us/graph/api/resources/driveitem?view=graph-rest-1.0#instance-attributes) documents `@microsoft.graph.conflictBehavior` in the URL, with `fail`, `rename` and `replace` (`replace` is the PUT default). The [Microsoft Graph .NET SDK guide](https://github.com/microsoftgraph/msgraph-sdk-dotnet/blob/main/docs/upgrade-to-v5.md#upload-a-small-file-with-conflictbehavior-set) shows the exact query mechanism for small `/content` uploads, using `rename`. That supports trying `fail`; the method reference does not specify concurrency, pending-session or failure/reconciliation semantics. A [first-hand Business report](https://learn.microsoft.com/en-us/answers/questions/6031836/microsoft-graph-onedrive-for-business-does-put-con) describes a pending-session 409 and seeks, but does not establish, an atomic create-only contract for this alternative.
- **SharePoint Online document libraries.** They also use Graph Drive/DriveItem ([Graph files overview](https://learn.microsoft.com/en-us/graph/api/resources/onedrive?view=graph-rest-1.0)), so the same generic documentation applies. I found no separate SharePoint promise for `fail` on this specific simple PUT with simultaneous creators or an active session. Do not infer SharePoint behavior from a Business-drive check. SharePoint's [native REST file API](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/working-with-folders-and-files-with-rest) is a separate add-file operation with an `overwrite` argument and SharePoint authorization, not a switch the current Graph tool can send.
- **`If-None-Match: *`.** The `/content` method's header table does not document it for either backend. The session-creation method documents `if-none-match` with an ETag, a different method; neither that nor the reported stale `If-Match` returning 412 proves `If-None-Match: *` works for simple create-by-path. Do not rely on it without a separate contract and test.
- **Pinned server: neither guard goes out.** `upload-file-content` exposes the base64 body, path identifiers, `If-Match`, and generic response/confirmation controls, not arbitrary headers or this query flag. The real schema and outgoing request were checked: passing both `@microsoft.graph.conflictBehavior: 'fail'` and `If-None-Match: '*'` as tool arguments returned synthetic success but emitted no query and no `If-None-Match`. It did send the `If-Match` control and the decoded byte. Appending a query to `driveItemId` does not work: it is a percent-encoded path parameter before `/content`. Strict-parameter mode would reject unknown arguments rather than make them work. `graph-batch` is not exposed by the Habitat files area. **There is no verified safe small-new-file fallback in the current tools.** A dedicated simple PUT with the explicit query is worth testing on disposable Business and SharePoint files: first PUT new, second PUT different bytes to the same name must conflict, read back the unchanged first bytes, then race two different bodies at a fresh name and verify there is one winner. A preflight lookup alone never protects against an intervening writer.

## 5. Name hold and cleanup

The report observed a same-name `409 nameAlreadyExists` with no item in the listing; this is consistent with a pending name hold, not proof of an existing file or proof of the hold's exact duration. Check by exact destination path as well as listing; if no item is readable, report a possible active reservation (or delayed visibility), not success or a collision with a known file. [Microsoft's session docs](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0) say a session expires at its returned `expirationDateTime`, each accepted fragment extends it, and temporary files may survive expiration before cleanup. The report's roughly 15-minute window is one observation, not a fixed TTL, a name-release SLA, or the token's separate expiry.

Best effort: send `DELETE` to the same URL with the applicable auth mode and a separate bounded timeout; the documented successful cancellation returns `204` and cleans up the temporary upload. A GET/PUT refusal makes a DELETE refusal likely if it uses the same invalid capability, but no DELETE result is known here. If DELETE is refused or unconfirmed, don't promise the name is free or keep opening sessions; keep expiry and cleanup status, re-check the exact path after expiry/cleanup and only then consider a new attempt. To measure release, create a disposable session, record expiry, confirm a conflict (and no committed item) at the same path, then cancel and try one same-name create after a 204, or after expiry if cancellation failed. Cancel the probe session too. Use no other file's name.

## Fix sketch

Put a single create-only save operation in the managed Microsoft files area, using the existing delegated connection and the native pin implementation as a starting point for the transfer, not weakening the pin's folder or commit checks. Accept a resolved drive and parent ID, a filename, and bounded local bytes; validate/stage them before minting the session. Use the documented POST path with `fail`, preserve the returned request target, validate the transfer destination against the authorized drive/tenant, and do not follow redirects with credentials. Use the documented auth mode for the returned URL: legacy preauthenticated or explicitly supported SharePoint-audience token flow when `tempauth` is absent. The latter requires appropriate SharePoint permissions, consent and challenge handling; if unavailable, fail closed. Keep URL and both kinds of bearer out of model context, arguments, logs, receipts, and errors. Stop on 401, attempt bounded cancellation, and report a possible name hold and expiry if cancellation is not confirmed. For ambiguous final outcomes, reconcile by reading back before retrying. Assert the final item is the expected parent/name and has the intended bytes. Test success/read-back, existing name, refused transfer, cleanup failure and an uncertain final response. Owning the transfer eliminates accidental URL handling and credential disclosure; it does not repair a SharePoint capability that cannot be redeemed.

Smallest immediate guidance change in `internal/daemon/integrations/microsoft_linux.go` in `microsoftSearchSkill`'s upload paragraph (around line 2007): say to stop on the first `401 invalidToken`, not recreate a session or fall back to `upload-file-content` for a new file, and report that an unconfirmed failed session may temporarily hold the name. If the caller already has a legacy preauthenticated URL in a private helper, try cancellation there without exposing it; distinguish confirmed cancellation from possible hold. Keep `upload-file-content` limited to an explicitly requested replacement. Do not prescribe an auth header for every returned URL.

## Shortest live discriminator (not run)

With permission to create a disposable file, use the same connected **files** entry, same site/library/folder and machine/egress, with one unique ASCII name. Bypass Pi's model-facing tool invocation: call the registered stdio relay using `initialize` and `tools/call` in a local script, parse the returned JSON **in memory**, and immediately PUT a single 13-byte range to the exact path and query over TLS without a bearer for a legacy `tempauth` URL. Disable tracing, do not put the URL on a command line or in an environment variable, do not follow redirects, and do not print raw errors, responses, `Location` or `WWW-Authenticate`. Print only POST/PUT/DELETE statuses, allowlisted error codes and a claims-header flag; preserve request IDs only privately if support is needed. Example (run as `timeout 45s python3 probe.py FILES_ENTRY EXPECTED_HOST DRIVE_ID FOLDER_ID`, using the actual connected file entry and a known SharePoint host, not a URL):

```python
import http.client, json, os, sys, uuid
from pathlib import Path
from subprocess import DEVNULL, PIPE, Popen
from urllib.parse import urlsplit


def probe(entry, expected, drive, folder):
    cfg = json.loads((Path.home() / '.pi/agent/mcp.json').read_text())['mcpServers'][entry]
    if cfg['args'][:2] != ['mcp-relay', 'microsoft'] or cfg['args'][-2:] != ['--area', 'files']:
        raise ValueError()
    name = 'upload-probe-' + uuid.uuid4().hex + '.txt'
    print('Probe filename:', name, flush=True)  # for read-back even after an uncertain result
    data = b'probe-bytes!\n'
    p = Popen([cfg['command'], *cfg['args']], stdin=PIPE, stdout=PIPE,
              stderr=DEVNULL, env={**os.environ, **cfg.get('env', {})}, text=True)
    def rpc(i, method, params):
        p.stdin.write(json.dumps({'jsonrpc':'2.0', 'id':i, 'method':method, 'params':params})+'\n')
        p.stdin.flush()
        for line in p.stdout:
            reply = json.loads(line)
            if reply.get('id') == i:
                return reply['result']
        raise RuntimeError()
    try:
        rpc(1, 'initialize', {'protocolVersion':'2025-06-18', 'capabilities':{},
                              'clientInfo':{'name':'upload-probe', 'version':'1'}})
        result = rpc(2, 'tools/call', {'name':'create-upload-session', 'arguments':{
            'driveId':drive, 'driveItemId':f'{folder}:/{name}:',
            'body':{'item':{'@microsoft.graph.conflictBehavior':'fail'}}}})
        status = result.get('_meta', {}).get('http_status')
        print('POST', status if type(status) is int else 'unknown', flush=True)
        raw = json.loads(result['content'][0]['text'])['uploadUrl']
        if not raw.isascii() or any(not 33 <= ord(c) <= 126 for c in raw):
            raise ValueError()
        u = urlsplit(raw)
        expected = expected.lower()
        if (not raw.startswith('https://') or u.netloc.lower() != expected or
            u.hostname != expected or not expected.endswith('.sharepoint.com') or
            not u.path.startswith('/') or '#' in raw):
            raise ValueError()
        if not any(k.startswith('tempauth=') and len(k) > 9 for k in u.query.split('&')):
            print('not a legacy preauthenticated session', flush=True)
            return
        target = raw[len('https://' + u.netloc):]  # no query parsing/re-encoding for the request
        def transfer(method, **kwargs):
            c = http.client.HTTPSConnection(expected, timeout=7)
            try:
                c.request(method, target, **kwargs)
                r = c.getresponse()
                h = r.getheader('WWW-Authenticate') or ''
                return r.status, 'insufficient_claims' in h.lower(), r.read(8192)
            finally:
                c.close()
        committed = False
        try:
            status, challenge, reply = transfer('PUT', body=data, headers={
                'Content-Length':str(len(data)), 'Content-Range':f'bytes 0-{len(data)-1}/{len(data)}'})
            committed = status in (200, 201)
            code = '-'
            if status == 401:
                try:
                    e = json.loads(reply)['error']
                    if e.get('innerError', {}).get('code') == 'invalidToken':
                        code = 'invalidToken'
                except (KeyError, ValueError, AttributeError, TypeError):
                    pass
            print('PUT', status, code, 'claims-challenge', challenge, flush=True)
        finally:
            if not committed:
                try:
                    print('DELETE', transfer('DELETE')[0], flush=True)
                except Exception:
                    print('DELETE unconfirmed', flush=True)
    finally:
        p.terminate()
        try:
            p.wait(timeout=2)
        except Exception:
            p.kill()
            p.wait()


try:
    probe(*sys.argv[1:])
except Exception:
    print('Probe stopped; no raw diagnostics emitted', flush=True)
    sys.exit(1)
```

- **Relay + exact PUT works:** read back the bytes. The affected path can mint a usable capability; compare the reported client's request-target construction or rerun with the original filename class if permitted. If needed, use private instrumentation to compare source/reply/target byte equality for *one* session, emitting only equality flags and lengths. Different sessions' URLs are not comparable.
- **Relay + exact PUT still gets `invalidToken`:** on the same connection in an authorized diagnostic process, use the **same delegated Graph bearer** in memory and make a direct v1.0 POST with literal `:/…:` and the same body, at a fresh name. Use the same exact transfer and cancellation. Obtain the bearer inside the pinned auth process or an approved serialized cache handoff, not by exporting it or signing into a different app. If canonical POST succeeds end-to-end, repeat once changing only the POST path encoding to the captured MCP request shape. If both get the same 401 using the raw Graph URL, the MCP/display path and Graph path encoding are not needed to reproduce it. Inspect the feature policy and correlate the SharePoint request privately; a second authorized SharePoint site and a Business drive distinguish site-specific from wider failure. If instead the URL lacks `tempauth`, verify whether the documented Entra-authenticated SharePoint mode applies; do not retry it with the Graph bearer.
