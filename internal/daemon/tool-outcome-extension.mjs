// Pi keeps structured MCP results for tool hooks and scripts, but saves only
// content and details in native toolResult messages. Carry bounded outcomes
// in details so live rendering and a later read of the same call agree.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const key = 'open-habitat/tool-outcome';
const microsoft = new Set([
  'microsoft_write_unknown', 'microsoft_read_failed', 'microsoft_start_failed', 'microsoft_queue_full',
]);
const microsoftProtected = new Set([
  'microsoft_not_allowed', 'microsoft_not_granted', 'microsoft_sign_in_required', 'microsoft_write_unknown',
]);
const microsoftServer = /^ms[0-9]*-(mail|calendar|contacts|files|admin|teams)$/;

function entryAt(path, server) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))?.mcpServers?.[server];
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined;
    throw error;
  }
}

function relayArgs(server, ctx) {
  try {
    const dir = process.env.PI_CODING_AGENT_DIR || join(process.env.HOME, '.pi', 'agent');
    const project = ctx.isProjectTrusted() && entryAt(join(ctx.cwd, '.pi', 'mcp.json'), server);
    // Pi allows a project to override exposure without replacing the transport.
    const exposureOnly = project && Object.keys(project).every(k => ['enabled', 'exposure', 'toolExposure'].includes(k));
    const entry = (project && !exposureOnly ? project : undefined) ?? entryAt(join(dir, 'mcp.json'), server);
    if (entry?.url || typeof entry?.command !== 'string' || basename(entry.command) !== 'open-habitat') return undefined;
    return Array.isArray(entry.args) && entry.args[0] === 'mcp-relay' ? entry.args.slice(1) : undefined;
  } catch { return undefined; }
}

function relayOutcome(event, ctx) {
  const result = event.structuredContent;
  const outcome = result?.structuredContent?.[key];
  const { server, tool } = event.details ?? {};
  if (!event.isError || result?.isError !== true || typeof outcome !== 'string' ||
      typeof server !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(server) || typeof tool !== 'string') return;
  if (event.toolName !== `mcp__${server}__${tool}`.replace(/[^a-zA-Z0-9_]/g, '_')) return;
  const args = relayArgs(server, ctx);
  if (!args) return;
  const area = microsoftServer.exec(server)?.[1];
  if (area && microsoft.has(outcome) && args.length === 5 && args[0] === 'microsoft' &&
      args[1] === '--account' && args[3] === '--area' && args[4] === area) {
    return outcome;
  }
  if (args.length === 1 && args[0] === 'microsoft-protected' && microsoftProtected.has(outcome)) return outcome;
  if (args.length === 3 && args[0] === 'messaging' && args[1] === '--app' && tool === 'send_message' &&
      ((args[2] === 'signal' && outcome === 'signal_delivery_unknown') ||
       (args[2] === 'whatsapp' && outcome === 'whatsapp_delivery_unknown'))) {
    return outcome;
  }
}

export default function install(pi) {
  // Pi does not save nested calls to native history. Keep their distinct
  // observations on the owning tool result, even if its script caught the
  // error and completed. A successful script does not confirm a nested send.
  const nested = new Map();
  pi.on('agent_end', () => nested.clear());
  pi.on('tool_result', (event, ctx) => {
    const outcomes = nested.get(event.toolCallId) ?? new Set();
    nested.delete(event.toolCallId);
    const outcome = relayOutcome(event, ctx);
    if (outcome) outcomes.add(outcome);
    if (!outcomes.size) return;

    // Microsoft returned these failures as RPC errors before they carried
    // typed evidence. Remove the script-facing structured result so the
    // existing codemode error still rejects rather than resolving as data.
    let changes = {};
    if (microsoft.has(outcome) && microsoftServer.test(event.details?.server)) changes = { content: event.content };
    else if (outcome) {
      // Messaging and protected Microsoft already returned a tool error as data. Keep that shape too.
      const { structuredContent: _, ...original } = event.structuredContent;
      changes = { structuredContent: original };
    }
    if (event.parentToolCallId) {
      const parent = nested.get(event.parentToolCallId) ?? new Set();
      for (const kind of outcomes) parent.add(kind);
      nested.set(event.parentToolCallId, parent);
      return changes;
    }
    return { ...changes, details: { ...event.details, [key]: [...outcomes] } };
  });
}
