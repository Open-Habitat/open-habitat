// Loaded only for a continued schedule on the generation-bound Pi socket.
import { readFileSync } from 'node:fs';
import { findPackageJSON } from 'node:module';
import { pathToFileURL } from 'node:url';
import { prepareScheduleMemory } from './schedule-memory.mjs';

export async function scheduleMemoryRuntime() {
  // The companion lives in a temporary directory, outside the installed
  // runtime's module tree. Resolve beside the actual Pi entry instead.
  const from = pathToFileURL(process.argv[1]);
  const load = (name, entry) => {
    const manifest = findPackageJSON(name, from);
    const target = JSON.parse(readFileSync(manifest, 'utf8')).exports[entry].import;
    return import(new URL(target, pathToFileURL(manifest)).href);
  };
  const [pi, ai] = await Promise.all([load('@earendil-works/pi-coding-agent', '.'), load('@earendil-works/pi-ai', './compat')]);
  return { estimateTokens: pi.estimateTokens, SettingsManager: pi.SettingsManager, isContextOverflow: ai.isContextOverflow };
}

const same = (left, right) => left?.schema_version === 1 && right?.schema_version === 1 &&
  left.admission_id === right.admission_id && left.schedule_id === right.schedule_id &&
  left.run === right.run && left.attempt === right.attempt;

export function earlierScheduleMemory(branch, admission) {
  const spans = [];
  let pending;
  for (const entry of branch) {
    if (entry.type === 'message' && entry.message?.role === 'user') {
      const a = entry.message.oh_schedule_admission;
      pending = a?.schema_version === 1 && a.schedule_id === admission.schedule_id && a.run < admission.run ? entry : undefined;
      continue;
    }
    if (!pending || entry.type !== 'custom' || entry.customType !== 'oh-schedule-settled') continue;
    const start = pending;
    pending = undefined;
    if (same(start.message.oh_schedule_admission, entry.data) && start.id === entry.data.start_entry) spans.push({ start: start.id, end: entry.id });
  }
  return spans;
}

export async function prepareAdmittedScheduleMemory(pi, ctx, request, additions, runtime, admitted) {
  const { estimateTokens: estimate, SettingsManager } = runtime;
  const { model, sessionManager: sm } = ctx;
  if (!model || model.provider !== request.provider || model.id !== request.model) return { state: 'route_changed' };
  const settings = SettingsManager.create(ctx.cwd);
  const routes = [model];
  if (request.other_route) {
    // An otherwise eligible fallback can be absent from this writer's
    // registry. It cannot run here; a later selection is checked again.
    const other = ctx.modelRegistry.find(request.other_route.provider, request.other_route.model);
    if (other) routes.push(other);
  }
  const active = new Set(pi.getActiveTools());
  const tools = pi.getAllTools().filter(t => active.has(t.name)).map(({ name, description, parameters }) => ({ name, description, parameters }));
  // Two thousand tokens on a large window; a ten-percent allowance on
  // smaller windows, capped at 4,000. Small windows have less slack for a
  // changed tool set or a tokenizer that counts more than this estimator.
  const window = model.contextWindow;
  const fitMargin = window < 100_000 ? Math.min(4000, Math.ceil(window / 10)) : 2000;
  const { providerError: _private, ...result } = await prepareScheduleMemory(ctx, {
    continuing: true,
    occurrence: request.admission.admission_id,
    route: 0,
    routes: routes.map(model => ({ model, reserve: settings.getCompactionSettings(model).reserveTokens })),
    system: ctx.getSystemPrompt(),
    tools,
    prompt: { role: 'user', content: request.prompt, timestamp: request.now },
    now: request.now,
    zone: request.zone,
    questions: additions.questions,
    additions: additions.messages.filter(Boolean).reduce((sum, m) => sum + estimate({ ...m, role: 'custom' }), 0),
    fitMargin,
    checkOnly: request.admission.attempt > 1,
    earlierSpans: earlierScheduleMemory(sm.getBranch(), request.admission),
    growthSamples: request.growth_samples,
    priorLoadout: request.prior_loadout,
  }, { estimate, admitted });
  return { ...result, leaf: sm.getLeafId() };
}

export function firstScheduleRequestOverflow(branch, admission, isContextOverflow) {
  const start = branch.findIndex(e => same(e.message?.oh_schedule_admission, admission));
  if (start < 0) return false;
  const replies = branch.slice(start + 1).filter(e => e.type === 'message' && e.message?.role === 'assistant');
  return replies.length === 1 && replies[0].message.stopReason === 'error' && isContextOverflow(replies[0].message);
}
