# Dependency and license boundary

The Go modules are pinned in `go.mod`/`go.sum`. Conversation search
(ADR 0036) uses `modernc.org/sqlite` (BSD-3-Clause; SQLite itself is in the
public domain), pure Go so the release builds without cgo, with its
`modernc.org/libc`, `modernc.org/mathutil` and `modernc.org/memory`
(BSD-3-Clause), `github.com/dustin/go-humanize`, `github.com/mattn/go-isatty`,
`github.com/ncruces/go-strftime` (MIT), `github.com/google/uuid` and
`github.com/remyoudompheng/bigfft` (BSD-3-Clause). Passkey verification
(ADR 0041) uses `github.com/go-webauthn/webauthn` (BSD-3-Clause), chosen over
a hand-written verifier because parsing attestation objects and COSE keys is
where WebAuthn defects live, with its module graph:
`github.com/go-webauthn/x` and `golang.org/x/crypto` (BSD-3-Clause),
`github.com/fxamacker/cbor/v2`, `github.com/x448/float16`,
`github.com/go-viper/mapstructure/v2`, `github.com/golang-jwt/jwt/v5`,
`github.com/tinylib/msgp` and `github.com/philhofer/fwd` (MIT) and
`github.com/google/go-tpm` (Apache-2.0). The gateway asks for no
attestation and configures no metadata service; an attestation an
authenticator sends anyway is parsed and checked by the library, and nothing
is decided from it. OIDC sign-in uses `github.com/coreos/go-oidc/v3` and
`github.com/go-jose/go-jose/v4` (Apache-2.0) for ID token verification and
signing-key rotation, and `golang.org/x/oauth2` (BSD-3-Clause) for the code
exchange. These libraries run only in the gateway's sign-in flow. Calendar
commands use `github.com/emersion/go-ical` and `github.com/robinvdvleuten/tzatziki`
(both MIT; both use `github.com/teambition/rrule-go`, MIT) to parse and encode
calendar data and export the system time zone for CalDAV queries.
`github.com/aanelson/iCalendar` (BSD-3-Clause) edits stored calendar objects
and expands recurrence locally when server expansion is not usable. These
libraries do no network or credential work. Browser runtime and build
dependencies are exact pins in `web/package-lock.json`.
`scripts/check-licenses.py` requires every direct package to declare license
metadata and rejects AGPL/GPL dependencies. Transitive notices remain available
from the lockfile/package artifacts; adding a dependency requires review of its
source, authority boundary, maintenance status and license before lockfile
commit. The chosen public distribution license is MIT, but until the root
`LICENSE` file exists no script may imply permission beyond dependency
licenses.

The optional native Pi process owner is `@aliou/pi-processes` 0.10.9 (MIT),
pinned and installed through the host's native runtime, not bundled JavaScript
in the browser. Its parser is overridden to `@aliou/sh` 0.3.4 (MIT AND
BSD-3-Clause), retaining upstream attribution; 0.2.2 declares UNLICENSED and is
not shipped. The synthetic Pi integration-test lockfile mirrors that override.
The product companion itself is original code embedded in the Go binary.
The protected calendar's Windows-to-IANA zone table is derived from
`common/supplemental/windowsZones.xml` in Unicode CLDR release-48
(`acd6d88ae493633240e19a87a721076a8a75c310`), territory `001`.
It is static data, under the following licence:

```text
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 2004-2025 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.

SPDX-License-Identifier: Unicode-3.0
```

The core runtime's web search extension is `@open-habitat/pi-web-search`
(MIT), released from `Open-Habitat/pi-web-search` and integrity-pinned in the
core npm lock. Its LICENSE stays in the runtime closure. The original code's
provider tool shapes follow `pi-web-search` 1.7.0 (ttttmr,
MIT) and `pi-web-access` 0.47.0 (Nico Bailon, MIT), which it credits; no code is
copied from either and neither is installed. The core runtime build patches
`pi-claude-bridge` (Eli Dickinson, MIT) to allow WebSearch and WebFetch only in
all-tools turns, and to pass structured rate-limit information to the companion.
The package keeps its LICENSE in the closure.

The core runtime's page reader is `@open-habitat/pi-page-reader` (MIT),
released from `Open-Habitat/pi-page-reader` and integrity-pinned in the core
npm lock, with its LICENSE in the closure. The product's loader selects the
host's Google Chrome, which Habitat does not redistribute. The original code's
extraction follows `pi-web-access` 0.47.0 (Nico Bailon, MIT): Mozilla
Readability, then Turndown. No code is copied from it, and it is not
installed. The core runtime installs `playwright-core` 1.66.0 (Microsoft,
Apache-2.0), `@mozilla/readability` 0.6.0 (Apache-2.0) and `turndown` 7.2.0
(Dom Christie, MIT), with Turndown's Node DOM `@mixmark-io/domino` 2.2.0
(BSD-2-Clause), which the reader does not load. All of them keep their licence
files in the closure. Only the optional `browser` profile for QA distributes
the locked Chromium headless shell. Both architecture archives carry their
own `LICENSE.headless_shell`.

The daemon's Palaa tähän extension (`internal/daemon/rewind-extension.mjs`,
embedded in the Go binary) adapts the checkpoint capture, tracked-path rules
and restore of better-pi-rewind (raine, MIT, commit e42fa9c). Nothing is
installed from npm; the extension carries the upstream copyright and
permission notice in its header, and the Go preview's line count names it.
The turn-snapshot recorder beside it (`internal/daemon/turn-snapshots/`,
embedded in the Go binary and loaded only while Palaa tähän is on) is
better-pi-rewind's code at e42fa9c with Habitat's own contribution to it
(`extensions/snapshots.ts`, `src/turn-snapshots/`), kept as the upstream pull
request will carry it; its `LICENSE` is upstream's MIT notice.

CodeMirror 6 and its Lezer parser/highlighter packages are MIT-licensed upstream
modules from the maintained CodeMirror project. They run as bundled browser
text-editing libraries only, with no repository plugins, preview execution,
network loader or language-server process. The selected grammars load on demand;
versions and transitive artifacts are pinned in the web lockfile.

The browser editor's three-way line merge is `node-diff3` 3.2.1 (MIT, no
dependencies, about 12 kB unminified), the diff3 implementation maintained by
OpenStreetMap iD's author. It only compares strings already in the browser;
it has no I/O. The concurrent-edit design Jari chose on 2026-10-24 asked for
a mature library rather than our own algorithm; it is pinned exactly in the
web lockfile.

Attachment previews render documents in the person's own tab from bytes the
app has already fetched with their session, loaded only when a document is
opened. `pdfjs-dist` 6.4.299 (Apache-2.0, Mozilla's pdf.js) draws PDF pages
onto canvases; only its core library and worker ship, not its viewer, so a
document's JavaScript has nothing to run in. Its optional `@napi-rs/canvas`
dependency serves Node only and never reaches the browser bundle.
`docx-preview` 0.4.1 (Apache-2.0, with `jszip`, MIT OR GPL-3.0-or-later used
under MIT) lays out Word documents; it builds into an inert document with
altChunk rendering off, and the result is cleaned and shown in a sandboxed
frame with no scripts, origin or network. `fflate` 0.8.3 (MIT, no
dependencies) unzips Excel and PowerPoint files for the app's own small
readers of cell values and slide text. No maintained, permissively licensed
library lays out slides in the browser, and SheetJS's maintained releases are
not on the npm registry, which is why those two formats use our readers.
