---
created: 2026-12-10
updated: 2026-12-24
type: improvement
reporter: jari
status: done
priority: normal
provenance: maintainer
source_ref: chat:2026-12-10/chatgpt-device-code
lane: unlaned
closed: 2026-12-24
closed_by: audit
---

# ChatGPT sign-in: explain the device-code security setting when OpenAI refuses it

## Description

Maintainer report (10.12.2026): signing in to ChatGPT again from Habitat failed with OpenAI's message 'Ota Codex-, Excel-, PowerPoint- ja Word-sovellusten laitekoodikirjautuminen käyttöön ChatGPT:n suojausasetuksissa ja suorita sitten komento "codex login --device-auth" uudelleen'. That message tells a Habitat user to run a CLI command they never see. Habitat cannot check the person's ChatGPT setting before sign-in; there is no API for it. When the device-code start or poll is refused for this reason, recognise it and show plain steps: chatgpt.com › Asetukset › Suojaus ja kirjautuminen › Sovellusten suojaus › turn on 'Ota laitekoodilla kirjautuminen käyttöön Codex-, Excel-, PowerPoint- ja Word-sovelluksissa' (for a Business/Enterprise workspace the workspace admin may control it), then Yritä uudelleen in the same dialog. Do not mention codex login. Before the first sign-in, the dialog can say briefly that this setting must be on. Finnish and English.

## Resolution

### 2026-12-24T03:20:30Z · @audit

3c4448d10 maps a refused code to device_code_disabled in pi_device_helper.mjs and gives security-setting and retry instructions in piDeviceSignIn.ts.
