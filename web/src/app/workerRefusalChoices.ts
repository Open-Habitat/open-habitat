import { type ModelChoice, refused } from "../components/ModelPicker";
import { modelDisplayName } from "../components/modelPresentation";
import { type ModelRoute, routeOf } from "../components/modelRoutes";
import { conversationPager } from "./conversationPager";
import type { HistoryEntry } from "./history";

const pairPattern =
  "[a-z0-9][a-z0-9._-]{0,39}/[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}";
const pairValid = new RegExp(`^${pairPattern}$`);
const receipt = new RegExp(
  `\\n\\n\\[(worker-refusal-[0-9a-z]{26}-(?:create|child|retry|resume)-[0-9]+): (${pairPattern})\\]$`,
);

export const modelPair = (model: ModelChoice) =>
  `${routeOf(model.provider)}/${model.id}`;

export function workerEligibleModels(
  models: ModelChoice[],
  routes: ModelRoute[],
  claudeReady: boolean,
) {
  const allowed = new Set(
    routes
      .filter((r) => !r.unavailable && !r.registered?.interactive_only)
      .map((r) => r.provider),
  );
  return models.filter(
    (model) =>
      allowed.has(routeOf(model.provider)) &&
      (model.provider !== "claude-bridge" || claudeReady) &&
      !refused(model) &&
      pairValid.test(modelPair(model)),
  );
}

// Native answer times are evidence of use. Configured models with no answer
// timestamp follow the dated ones, workspace before account; no other model
// gets a shortcut. Keep identical display names out of the quick choices.
export function recentWorkerModels(models: ModelChoice[], defaults: string[]) {
  const used = models
    .filter(
      (m): m is ModelChoice & { observed_at: string } =>
        m.outcome === "answered" && typeof m.observed_at === "string",
    )
    .sort((a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at));
  const names = new Set<string>();
  const result: ModelChoice[] = [];
  for (const model of [
    ...used,
    ...defaults.flatMap(
      (pair) => models.find((m) => modelPair(m) === pair) ?? [],
    ),
  ]) {
    const name = modelDisplayName(modelPair(model), models);
    if (names.has(name)) continue;
    names.add(name);
    result.push(model);
    if (result.length === 3) break;
  }
  return result;
}

// The choice is a real user message, not a second store of conversation facts.
// A language-independent reference ties it to the exact launch/round and works
// in another window even if the person changes the interface language.
// A refused create's ID did not exist before its request. Replies to the
// same card give the agent the same fresh create key, including in two tabs.
// A blocked helper instead gets a create request distinct from its resume.
export const workerChoiceLaunchKey = (id: string) => `choice-${id}`;

export const workerChoiceReply = (text: string, id: string, pair: string) =>
  `${text}\n\n[${id}: ${pair}]`;

export function workerChoices(entries: HistoryEntry[], pending: string[] = []) {
  const choices = new Map<string, string>();
  for (const text of [
    ...entries.flatMap((e) => (e.kind === "user" ? [e.content.text] : [])),
    ...pending,
  ]) {
    const match = receipt.exec(text);
    if (match && !choices.has(match[1])) choices.set(match[1], match[2]);
  }
  return choices;
}

// A refusal can outlive the paginated conversation tail. Look back only as
// far as its launch, keeping choices rather than a second transcript. A lost
// cursor proves nothing and must not reopen an already answered card.
export async function olderWorkerChoices(
  owner: string,
  before: string,
  targets: Map<string, number>,
  signal: AbortSignal,
) {
  const choices = new Map<string, string>();
  const unresolved = new Map(targets);
  while (before && unresolved.size) {
    const page = await conversationPager.older(owner, before, signal);
    if (!page.entries.some((e) => e.entry_key === before))
      throw new Error("lost worker choice history boundary");
    for (const [id, pair] of workerChoices(page.entries)) {
      if (!targets.has(id)) continue;
      choices.set(id, pair);
      unresolved.delete(id);
    }
    const since = oldestWorkerChoiceTime(page.entries);
    for (const [id, at] of unresolved) if (since <= at) unresolved.delete(id);
    if (page.older_complete) break;
    if (!page.next_before || page.next_before === before)
      throw new Error("unproven worker choice history");
    before = page.next_before;
  }
  return choices;
}

export function oldestWorkerChoiceTime(entries: HistoryEntry[]) {
  return entries.reduce((oldest, entry) => {
    const at = Date.parse(entry.timestamp ?? "");
    return Number.isFinite(at) ? Math.min(at, oldest) : oldest;
  }, Infinity);
}
