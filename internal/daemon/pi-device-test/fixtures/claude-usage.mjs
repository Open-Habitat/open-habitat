#!/usr/bin/env node
// Test-only stream-json peer: no provider, credentials or model calls.
import { createInterface } from 'node:readline';
// The pinned CLI suppresses the explicit /usage fetch under the broad opt-out.
if (process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC ||
    ['DISABLE_TELEMETRY', 'DISABLE_AUTOUPDATER', 'DISABLE_ERROR_REPORTING'].some(key => process.env[key] !== '1')) process.exit(3);
const send = (frame) => process.stdout.write(`${JSON.stringify(frame)}\n`);
for await (const line of createInterface({ input: process.stdin })) {
  const frame = JSON.parse(line);
  if (frame.type === 'control_request') {
    send({ type: 'control_response', response: {
      subtype: 'success', request_id: frame.request_id, response: {},
    } });
    continue;
  }
  if (frame.type === 'user') {
    const content = frame.message?.content;
    if (content !== '/usage' && !(content?.length === 1 && content[0]?.text === '/usage')) process.exit(2);
    send({ type: 'assistant', message: { content: [{ type: 'text', text: 'Not a source of figures' }] },
      usage_report: {
        session: { synthetic_private_value: 'discard' },
        rate_limits: { limits: [
          { kind: 'weekly_scoped', percent: 92, scope: { model: { display_name: 'Fixture model' } }, resets_at: '2026-12-19T04:00:00Z' },
          { kind: 'session', percent: 34, resets_at: '2026-12-17T17:00:00Z' },
        ] },
      },
    });
  }
}
