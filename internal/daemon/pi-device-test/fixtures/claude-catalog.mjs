#!/usr/bin/env node
// Synthetic Claude CLI behind the real pinned SDK. This command can answer
// only initialization and fails if asked to send a message or spend a turn.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || !process.argv.includes('--no-session-persistence')) process.exit(1);
const catalog = JSON.parse(readFileSync(join(process.env.HOME, '.fixture-claude-models.json'), 'utf8'));
const { models, account } = Array.isArray(catalog)
  ? { models: catalog, account: { apiProvider: 'firstParty', subscriptionType: 'pro' } }
  : catalog;
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line);
  if (message.type !== 'control_request' || message.request?.subtype !== 'initialize') process.exit(1);
  const response = {
    subtype: 'success', request_id: message.request_id,
    response: { commands: [], agents: [], output_style: 'default', available_output_styles: ['default'], models, account },
  };
  process.stdout.write(JSON.stringify({ type: 'control_response', response }) + '\n');
}
