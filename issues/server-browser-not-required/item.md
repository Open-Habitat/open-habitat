---
created: 2026-12-24
updated: 2026-12-24
type: improvement
reporter: jari
status: in-progress
priority: high
preparation: ready
provenance: maintainer
lane: server-browser
lane_seq: 1
---

# An installation succeeds without Google Chrome

## Description

An installation or upgrade ends in `server_browser_required` when Google Chrome cannot be installed, even if nobody uses the server browser. Google's package server can be unreachable, for example from mainland China. Agents, files and conversations need no browser.

Decision, maintainer 24.12.2026: Chrome must not stop an installation. Only the server browser is missing until a browser is there. If another browser is needed, use another.

## Acceptance Criteria

- [ ] With no reachable Chrome source, installation, apply and upgrade complete and report the missing browser as a warning with the exact command that adds it later.
- [ ] The server browser's panel, settings, the agent's browser commands and page reading each say plainly what is missing and who can fix it. Nothing else changes.
- [ ] Adding the browser later needs no reinstallation and no interruption of people's work.
- [ ] A browser that is installed but too old or altered is still refused for use, as today.
