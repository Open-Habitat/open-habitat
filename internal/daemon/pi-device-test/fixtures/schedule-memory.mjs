// Proof extension only. Never loaded by Habitat. The smoke recipe also uses
// the harmless mark tool and the same persistent result replacement.
export const omitted = '[Earlier tool output omitted; original remains in history.]';
export const note = 'Workshop memory: the spare key is in the blue drawer.';

export function replaceResults(sm) {
  const branch = sm.getBranch();
  const edits = new Map(branch.filter(e => e.type === 'context_edit').map(e => [e.targetId, e.replacement]));
  for (const e of branch) {
    if (e.type === 'message' && e.message.role === 'toolResult' && !edits.has(e.id)) {
      sm.appendContextEdit(e.id, { content: [{ type: 'text', text: omitted }] });
    }
  }
}

export default function proof(pi) {
  pi.registerTool({
    name: 'mark', label: 'Mark', description: 'Return synthetic workshop data without changing anything.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    execute: async () => ({ content: [{ type: 'text', text: process.env.MEMORY_TOOL_TEXT ?? 'OLD_SPOKE_DATA: red rim' }], details: {} }),
  });
  pi.on('session_start', (_event, { sessionManager }) => {
    if (process.env.MEMORY_CLEAN) replaceResults(sessionManager);
  });
  if (process.env.MEMORY_AUTO) {
    pi.on('session_before_compact', (event, { sessionManager: sm }) => {
      if (event.reason !== 'threshold' || !event.preparation.previousSummary?.includes(note)) {
        throw new Error('proof expected threshold compaction carrying the existing note');
      }
      // The exact cut is a fixture, not a production policy. Retain the active
      // scheduled turn, including its whole tool batch and its live result.
      const start = sm.getBranch().find(e => e.type === 'message' && e.message.role === 'user' &&
        (e.message.content === 'Day 4 scheduled prompt' || e.message.content?.some?.(b => b.text === 'Day 4 scheduled prompt')));
      if (!start) throw new Error('proof requires an already-started run');
      return { compaction: {
        summary: `${event.preparation.previousSummary}\nCondensed the older reports under window pressure.`,
        firstKeptEntryId: start.id, tokensBefore: event.preparation.tokensBefore,
        details: { proof: 'automatic' },
      } };
    });
  }
}
