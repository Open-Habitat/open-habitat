// Test-only: a scripted provider, a tool with a visible side effect and an
// extension command that starts a run with pi.sendUserMessage.
import { appendFileSync } from 'node:fs';

export default function (pi) {
  if (process.env.FIXTURE_REAL_PROCESSES !== '1') pi.events.on('processes:request:list', ({ reply }) => reply([]));
  pi.registerProvider('fixture', {
    baseUrl: process.env.FIXTURE_URL, api: 'openai-completions', apiKey: 'synthetic', authHeader: true,
    models: [{ id: 'fixture-model', name: 'fixture-model', reasoning: false, input: ['text', 'image'], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 65536, maxTokens: 1024 }],
  });
  pi.registerTool({
    name: 'mark', label: 'Mark', description: 'Append a label to the mark file.',
    parameters: { type: 'object', properties: { label: { type: 'string' } }, required: ['label'], additionalProperties: false },
    async execute(_id, params) {
      appendFileSync(process.env.MARK_FILE, `${params.label}\n`);
      return { content: [{ type: 'text', text: `marked ${params.label}` }], details: {} };
    },
  });
  pi.on('agent_before_settle', async (event, ctx) => {
    if (event.outcome !== 'completed') return;
    const last = ctx.sessionManager.getBranch().at(-1)?.message;
    if (process.env.FIXTURE_HOLD_SETTLE === '1' && last?.role === 'assistant') {
      pi.appendEntry('fixture-reply-written', {});
      await new Promise(() => {}); // test kills Pi at the native write boundary
    }
    if (process.env.FIXTURE_SILENT_CONTINUATION !== '1') return;
    if (last?.role !== 'toolResult' || last.toolName !== 'no_reply' || last.isError) return;
    pi.sendUserMessage('A continuation still needs a reply.', { deliverAs: 'followUp' });
    return { continue: true };
  });
  pi.registerCommand('ext-send', { description: 'send a user message as an extension', handler: async () => { pi.sendUserMessage('message from an extension'); } });
}
