# Result

Both failures were in the lab fixtures. Since `5ac7c4fd67`, the browser uses the provider from a saved assistant reply to qualify its model ID. That is necessary when two providers offer the same ID and the retained history no longer has the model-change marker.

- The desktop spec copied the first catalog row, including its `openai-codex` provider, while fake Pi's reply used `synthetic/fake-pi`. The catalog row now uses the reply's provider, and the test checks both the qualified identity and the shortened name.
- The model-menu spec put `claude-bridge/claude-opus-5-5` in the assistant entry's `model` field and left `model_provider` as `synthetic`. It now supplies the two fields separately, matching the catalog. The model-change marker still carries the qualified string.

Production model and thinking-level handling are unchanged. The menu still tests reload, model names, capability order, thinking options, responsive layout and accessibility.

## Verification

On AMD64 Chromium, `npm run test:browser:lab --prefix web -- --spec lab-desktop-header.spec.ts --spec lab-model-menu.spec.ts` reproduced all five failures with the same browser and host inputs as `15db2abb8`. All five passed after the fixture fix, including the four desktop widths (860, 1000, 1280 and 1600 px). The second run reused the unchanged web bundle and host binary (`OH_WEB_PREBUILT=1 OH_BROWSER_HOST_PREBUILT=1`).

`./scripts/test-focused.sh --area browser --spec context-ring-catalog.spec.ts` passed both Chromium cases, including disambiguation of providers that offer the same model ID after a daemon restart and reload. `npm test --prefix web -- src/app/contextUsage.test.ts src/components/modelPresentation.test.ts` passed eight tests. This was focused verification, not a clean release gate.
