---
created: 2026-12-20
updated: 2026-12-21
type: improvement
reporter: jari
status: testing
preparation: ready
priority: normal
lane: worker-adoption
---

# Worker row request: let the agent handle the worker instead of asking

## Description


Jari (20.12.2026): the ended worker row's request ("Käsittele worker … Tarkista sen tila ja suosittele … Älä muuta mitään ennen kuin vastaan", `web/src/text/workerRequests.ts`) makes the person answer something the agent can settle itself. Expected: the request asks the agent to handle the worker: check its state, harvest work that belongs, discard copies whose work is already landed or published, merge a clean finished branch that belongs on its source, continue an unfinished one, and ask the person only when unique, unlanded work needs a judgment they would care about. Drop "Don't change anything until I answer". Both languages; one-worker and many-worker forms. Copy change Jari requested directly; no prototype.
