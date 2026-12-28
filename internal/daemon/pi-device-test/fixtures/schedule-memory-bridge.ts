// Load the actual bridge through Pi's TypeScript extension loader. This
// fixture stops at the SDK hand-off: no Claude Code child or credentials.
import { writeFileSync } from 'node:fs';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { Message } from '@earendil-works/pi-ai';
import { __test as bridge } from '../node_modules/pi-claude-bridge/src/index.ts';
import { compareHistory } from '../node_modules/pi-claude-bridge/src/session-sync.ts';
import { replaceResults } from './schedule-memory.mjs';

export default function proof(pi: ExtensionAPI) {
  pi.on('session_start', (_event, { sessionManager: sm, cwd }) => {
    const id = sm.getSessionId();
    const priors = sm.buildSessionContext().messages;
    const sync = (messages: Message[]) => bridge.syncSharedSession(
      [...messages, { role: 'user', content: 'Next morning', timestamp: Date.now() }],
      cwd, new Map(), 'synthetic', id, undefined, 'fixed-system-prompt',
    );
    // Seed existing state with the production converter and transcript writer,
    // not with a hand-built digest or an already-empty mirror.
    const prior = sync(priors);
    bridge.setSharedSession(id, { ...prior.recorded, ccSessionId: prior.targetSessionId, cwd, model: 'synthetic', promptDigest: 'fixed-system-prompt', dirtyTail: false });
    const clean = sync(priors);
    replaceResults(sm);
    const messages = sm.buildSessionContext().messages;
    const comparison = compareHistory(messages, prior.recorded);
    const edited = sync(messages);
    writeFileSync(process.env.MEMORY_BRIDGE_PROOF!, JSON.stringify({ initial: prior.targetSessionId, clean: clean.targetSessionId, edited: edited.targetSessionId, created: edited.created, comparison }));
  });
}
