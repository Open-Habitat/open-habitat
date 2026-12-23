# Result: a multiplayer conversation names its model from the start

## What changed

- The host states the chosen model as soon as the conversation is started, and again when a failed or stopped first start is retried. Pi's own report replaces it when Pi is ready.
- A Claude model named with its release date is recognised without a catalog entry: `claude-haiku-4-5-20251001` reads *Haiku 4.5*.

## Proof

- `web/tests/multiplayer.spec.ts` holds Pi's start and reads the model from the header meanwhile.
- `web/src/components/modelPresentation.test.ts` covers the dated names.

## Limits

The original report saw the header once and did not say which model the site had declared or how far the conversation had come. Both known causes are fixed; which of them it was is not established.

## Decisions for later review

1. **An unrecognised model name still reads *Model unknown*.** This happens when a site declares a model outside the known families and the person's catalog does not list it. Showing the raw id was the alternative; the product deliberately does not show raw ids as names, so that stays.
