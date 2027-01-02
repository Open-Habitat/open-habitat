import "./ConversationHandoff.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArchiveProcessDialog } from "../components/ArchiveProcessDialog";
import { ControlButton } from "../components/ControlElements";
import { useText } from "../i18n";
import { conversationHandoffText as copy } from "../text/conversationHandoff";
import {
  type ArchiveProcessInstance,
  archiveProcessNames,
  archiveProcessRefusal,
  readArchiveRefusalDetails,
  readStoppedProcesses,
} from "./archiveProcesses";
import {
  type AIRuleRefusal,
  aiRule,
  mutationFetch,
  refusalReason,
} from "./mutations";
import { readJSON } from "./readJSON";
import type { WorkerAttention } from "./snapshot";
import { workerReason } from "./workerAttention";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isConversation = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith("pi:") && uuid.test(v.slice(3));
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
type Phase = "opening" | "archived" | "source_kept" | "continued";
type Problem = Extract<keyof typeof copy.en, `handoff_${string}` | "unknown">;
const phase = (v: unknown): Phase | undefined =>
  v === "opening" ||
  v === "archived" ||
  v === "source_kept" ||
  v === "continued"
    ? v
    : undefined;

type Offer = {
  idempotency_key: string;
  title: string;
  preview: string;
  prompt: string;
  modelName?: string;
};
type Opening = { title: string; prompt: string };
type Read = {
  offer?: Offer;
  /** The successor's prepared opening while its history may lack it. */
  opening?: Opening;
  previous?: string;
  previousState?: Phase;
  previousStopped?: ArchiveProcessInstance[];
  next?: string;
  nextState?: Phase;
  nextTitle?: string;
  nextStopped?: ArchiveProcessInstance[];
  successor?: { agent_id: string; title: string };
  ancestors: string[];
};
const empty: Read = { ancestors: [] };
// A successor's opening, from the start reply or a read during the opening
// phase. It stays until the stored history carries the opening itself, also
// past the phase (the source can be kept while Pi has not yet written it).
const openings = new Map<
  string,
  { csrf: string; from: string; opening: Opening }
>();
const openingOf = (v: unknown): Opening | undefined => {
  const { title, prompt } = record(v);
  return typeof title === "string" &&
    title &&
    typeof prompt === "string" &&
    prompt
    ? { title, prompt }
    : undefined;
};
const endpoint = (id: string) => `/api/v1/conversations/${id.slice(3)}/handoff`;
const href = (workspace: string, id: string) =>
  `/workspaces/${workspace}?conversation=${id}`;

function decodeRead(value: unknown, id: string): Read {
  const body = record(value);
  if (body.schema_version !== 1) return empty;
  const parsed = record(body.offer);
  const { idempotency_key, title, preview, prompt, model_name } = parsed;
  const transition = record(body.transition);
  const to = `pi:${transition.to}`;
  const nextStopped = readStoppedProcesses(transition.stopped_processes);
  const previousStopped = readStoppedProcesses(body.previous_stopped_processes);
  const successor = record(body.successor);
  const successorId = successor.agent_id;
  const successorTitle = successor.title;
  return {
    offer:
      typeof idempotency_key === "string" &&
      uuid.test(idempotency_key) &&
      typeof title === "string" &&
      typeof preview === "string" &&
      typeof prompt === "string"
        ? {
            idempotency_key,
            title,
            preview,
            prompt,
            modelName: typeof model_name === "string" ? model_name : undefined,
          }
        : undefined,
    opening: isConversation(body.previous)
      ? openingOf(body.opening)
      : undefined,
    ancestors: Array.isArray(body.ancestors)
      ? body.ancestors.filter(isConversation)
      : [],
    previous: isConversation(body.previous) ? body.previous : undefined,
    previousState: phase(body.previous_state),
    next:
      `pi:${transition.from}` === id &&
      isConversation(to) &&
      body.next_available === true
        ? to
        : undefined,
    nextState: phase(body.transition_state),
    nextTitle:
      typeof transition.continued_title === "string"
        ? transition.continued_title
        : undefined,
    nextStopped,
    previousStopped,
    successor:
      isConversation(successorId) &&
      typeof successorTitle === "string" &&
      successorTitle
        ? { agent_id: successorId, title: successorTitle }
        : undefined,
  };
}

export function useConversationHandoff(
  id: string | undefined,
  csrf: string | undefined,
  observation?: string,
  onInvalidated?: (recheck: () => void) => () => void,
) {
  const [read, setRead] = useState<{
    id: string;
    csrf: string;
    observation?: string;
    data: Read;
  }>();
  const [revision, setRevision] = useState(0);
  const stored = id ? openings.get(id) : undefined;
  const known = stored && stored.csrf === csrf ? stored : undefined;
  const observed =
    read && read.id === id && read.csrf === csrf
      ? read.data
      : known
        ? { ...empty, previous: known.from, previousState: "opening" as const }
        : empty;
  const current = known ? { ...observed, opening: known.opening } : observed;
  const recheck = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => onInvalidated?.(recheck), [onInvalidated, recheck]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision explicitly requests a new observation after a browser action.
  useEffect(() => {
    if (!isConversation(id) || !csrf) return;
    const controller = new AbortController();
    let next: ReturnType<typeof setTimeout>;
    let transitioning = false;
    async function probe(agent: string, binding: string) {
      try {
        const response = await fetch(endpoint(agent), {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const value = decodeRead(await readJSON(response, 100000), agent);
        // Idle links and offers are read again on a native invalidation or a
        // turn change. Only a transition already under way needs polling.
        transitioning = [value.nextState, value.previousState].some(
          (state) => state === "opening" || state === "source_kept",
        );
        if (!controller.signal.aborted)
          setRead((previous) => ({
            id: agent,
            csrf: binding,
            observation,
            data:
              value.previous &&
              previous?.id === agent &&
              previous.csrf === binding &&
              previous.data.previous === value.previous
                ? { ...value, opening: value.opening ?? previous.data.opening }
                : value,
          }));
      } catch {
        // The last successful observation remains, but start rechecks it.
      } finally {
        if (transitioning && !controller.signal.aborted)
          next = setTimeout(() => void probe(agent, binding), 1800);
      }
    }
    void probe(id, csrf);
    return () => {
      controller.abort();
      clearTimeout(next);
    };
    // revision triggers an immediate read after an action.
  }, [id, csrf, revision, observation]);
  return {
    ...current,
    /** The history now carries the opening; the kept copy is not needed. */
    openingStored: () => {
      if (id && openings.get(id)?.csrf === csrf) openings.delete(id);
    },
    offer: read?.observation === observation ? current.offer : undefined,
    recheck,
  };
}

export function HandoffLinks({
  handoff,
  workspace,
  openingShown = false,
}: {
  handoff: Read;
  workspace: string;
  openingShown?: boolean;
}) {
  const t = useText(copy);
  const state = handoff.nextState ?? handoff.previousState;
  // Once there is a saved opening, its attribution owns the back link.
  // Before that, a link is useful with the pending or source-kept status.
  const previous =
    !openingShown &&
    (handoff.previousState === "opening" ||
      handoff.previousState === "source_kept")
      ? handoff.previous
      : undefined;
  const checking =
    state === "opening" && (!openingShown || !!handoff.nextState);
  const stopped =
    state === "source_kept"
      ? handoff.nextState
        ? handoff.nextStopped
        : handoff.previousStopped
      : undefined;
  if (!previous && !handoff.next && !checking && state !== "source_kept")
    return null;
  return (
    <div className="ah-handoff-links" data-testid="handoff-links">
      {previous ? (
        <Link data-testid="handoff-previous" to={href(workspace, previous)}>
          {t.previous}
        </Link>
      ) : null}
      {handoff.next ? (
        <Link to={href(workspace, handoff.next)}>
          {handoff.nextState === "continued" && handoff.nextTitle
            ? t.continued(handoff.nextTitle)
            : t.next}
        </Link>
      ) : null}
      {stopped?.length ? (
        <span data-testid="handoff-stopped">
          {t.stopped(archiveProcessNames(stopped))}
        </span>
      ) : null}
      {checking || state === "source_kept" ? (
        <span role="status">
          {state === "opening"
            ? t.opening
            : handoff.nextState === "source_kept"
              ? t.sourceKeptHere
              : t.sourceKept}
        </span>
      ) : null}
    </div>
  );
}

export function HandoffOpening({
  text,
  from,
}: {
  text: string;
  from?: { workspace: string; previous: string };
}) {
  const t = useText(copy);
  return (
    <article className="ah-handoff-opening" data-testid="handoff-opening">
      <header>
        <span>{t.openingAuthor}</span>
        {from ? (
          <Link
            data-testid="handoff-previous"
            to={href(from.workspace, from.previous)}
          >
            {t.previous}
          </Link>
        ) : null}
      </header>
      <p>{text}</p>
    </article>
  );
}

export function HandoffCard({
  id,
  csrf,
  offer,
  workerAttention,
  recheck,
  onStarted,
  onStarting,
  disabled,
}: {
  id: string;
  csrf: string;
  offer?: Offer;
  workerAttention?: WorkerAttention;
  recheck: () => void;
  onStarted: (id: string, title: string) => void;
  onStarting?: (pending: boolean) => void;
  disabled?: boolean;
}) {
  const t = useText(copy);
  const [pending, setPending] = useState<"start" | "dismiss">();
  // The press keeps the card's size: one quiet state until the successor
  // replaces this view, never a card that grows, shrinks or comes back.
  const [height, setHeight] = useState<number>();
  const root = useRef<HTMLElement>(null);
  const [dismissed, setDismissed] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [problemStopped, setProblemStopped] = useState<
    ArchiveProcessInstance[]
  >([]);
  const [question, setQuestion] = useState<ArchiveProcessInstance[]>();
  const [rule, setRule] = useState<AIRuleRefusal>();
  const offerKey = offer?.idempotency_key;
  const last = useRef({ id, csrf, onStarted, offerKey });
  last.current = { id, csrf, onStarted, offerKey };
  const shownOffer = useRef(offerKey);
  // A new offer is a new question: the previous card's refusal belongs to
  // the offer it answered, not to the one now showing its working buttons.
  // A poll that momentarily hides the same offer (undefined) keeps it.
  useEffect(() => {
    if (!offerKey || offerKey === shownOffer.current) return;
    shownOffer.current = offerKey;
    setProblem(undefined);
    setProblemStopped([]);
    setRule(undefined);
    setQuestion(undefined);
  }, [offerKey]);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  function handoffProblem(code: unknown): string {
    return typeof code === "string" &&
      code.startsWith("handoff_") &&
      Object.hasOwn(copy.en, code)
      ? t[code as Problem]
      : t.unknown;
  }
  async function act(
    action: "start" | "dismiss",
    key: string,
    stops?: readonly ArchiveProcessInstance[],
  ) {
    setPending(action);
    if (action === "start") {
      setHeight(root.current?.offsetHeight);
      onStarting?.(true);
    }
    setProblem(undefined);
    setProblemStopped([]);
    setRule(undefined);
    let started = false;
    try {
      const response = await mutationFetch(
        "conversation.handoff",
        endpoint(id),
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            "X-Agent-Host-CSRF": csrf,
          },
          body: JSON.stringify({
            action,
            offer_id: key,
            ...(action === "start" && stops?.length
              ? {
                  stop_processes: stops.map(
                    ({ id: processId, process_token }) => ({
                      id: processId,
                      process_token,
                    }),
                  ),
                }
              : {}),
          }),
        },
      );
      // The start reply carries the opening prompt (12000 characters, escaped).
      const body = record(await readJSON(response, 100000));
      if (
        !mounted.current ||
        last.current.id !== id ||
        last.current.csrf !== csrf ||
        (last.current.offerKey !== undefined && last.current.offerKey !== key)
      )
        return;
      if (!response.ok) {
        const { code, details } = record(body.error);
        const refused = code === "capability_off" ? aiRule(details) : undefined;
        if (refused) {
          setRule(refused);
          return;
        }
        if (action === "start" && code === "process_stop_required") {
          const list = readArchiveRefusalDetails(details)?.processes;
          if (list?.length) {
            setQuestion(list);
            return;
          }
        }
        if (action === "start" && typeof code === "string") {
          const processText = archiveProcessRefusal(code, details);
          if (processText !== undefined) {
            setProblem(processText);
            setProblemStopped(
              readArchiveRefusalDetails(details)?.stopped_processes ?? [],
            );
            return;
          }
        }
        setProblemStopped(
          readArchiveRefusalDetails(details)?.stopped_processes ?? [],
        );
        setProblem(handoffProblem(code));
        return;
      }
      setQuestion(undefined);
      if (body.state === "dismissed") {
        setDismissed(key);
        return;
      }
      // A claim without a confirmed dispatch is not a failure to retry.
      // Stay here; the observation below shows the links and eventual outcome.
      if (body.state === "unconfirmed" || body.state === "source_kept") return;
      const link = record(body.transition);
      const to = `pi:${link.to}`;
      if (
        `pi:${link.from}` !== id ||
        link.key !== key ||
        !isConversation(to) ||
        (body.state !== "opening" &&
          body.state !== "archived" &&
          body.state !== "continued")
      ) {
        setProblem("unknown");
        return;
      }
      const opening = openingOf(body.opening);
      if (opening) openings.set(to, { csrf, from: id, opening });
      started = true;
      last.current.onStarted(to, opening?.title ?? offer?.title ?? "");
    } catch {
      if (
        mounted.current &&
        last.current.id === id &&
        last.current.csrf === csrf &&
        (last.current.offerKey === undefined || last.current.offerKey === key)
      )
        setProblem("unknown");
    } finally {
      // A started switch leaves this view; until it does, it stays pending.
      if (mounted.current && !started) {
        if (action === "start") onStarting?.(false);
        setPending(undefined);
        setHeight(undefined);
        recheck();
      }
    }
  }
  const visible = offer && dismissed !== offer.idempotency_key;
  if (!visible && !pending && !problem && !rule) return null;
  if (pending === "start")
    return (
      <section
        ref={root}
        className="ah-handoff-card"
        aria-label={t.label}
        data-testid="handoff-card"
        data-state="opening"
        style={height ? { height } : undefined}
      >
        <p role="status">{t.starting}</p>
      </section>
    );
  return (
    <section
      ref={root}
      className="ah-handoff-card"
      aria-label={t.label}
      data-testid="handoff-card"
      data-offer-id={offer?.idempotency_key}
    >
      {visible ? (
        <>
          <p className="ah-handoff-label">{t.label}</p>
          <div className="ah-handoff-summary">
            <h2 className="ah-handoff-title">{offer.title}</h2>
            <p>{offer.preview}</p>
            {offer.modelName ? <p>{t.continuesOn(offer.modelName)}</p> : null}
          </div>
          {workerAttention?.handoff_id === offer.idempotency_key ? (
            <div
              className="ah-handoff-worker"
              data-testid="handoff-worker-attention"
            >
              <p>
                <strong>{workerReason(workerAttention)}</strong>
              </p>
              <p>{t.workerContinue}</p>
            </div>
          ) : null}
          <details key={offer.idempotency_key}>
            <summary data-testid="handoff-inspect">{t.inspect}</summary>
            <p className="ah-handoff-prompt">{offer.prompt}</p>
          </details>
          <div className="ah-handoff-actions">
            <ControlButton
              variant="primary"
              size="inline"
              isDisabled={!!pending || disabled}
              data-testid="handoff-start"
              onPress={() => void act("start", offer.idempotency_key)}
            >
              {t.start}
            </ControlButton>
            <ControlButton
              variant="quiet"
              size="inline"
              isDisabled={!!pending || disabled}
              data-testid="handoff-dismiss"
              onPress={() => void act("dismiss", offer.idempotency_key)}
            >
              {t.stay}
            </ControlButton>
          </div>
        </>
      ) : null}
      {pending ? <p role="status">{t.starting}</p> : null}
      {problem ? (
        <p role="status" data-testid="handoff-problem">
          {problem}
        </p>
      ) : null}
      {problemStopped.length ? (
        <p data-testid="handoff-stopped">
          {t.stopped(archiveProcessNames(problemStopped))}
        </p>
      ) : null}
      {question ? (
        <ArchiveProcessDialog
          mode="handoff"
          processes={question}
          onCancel={() => setQuestion(undefined)}
          onConfirm={() => {
            const selected = question;
            setQuestion(undefined);
            if (offer) void act("start", offer.idempotency_key, selected);
          }}
        />
      ) : null}
      {rule ? (
        <p role="status" data-testid="handoff-rule">
          {t.ruled(refusalReason("capability_off", 409, rule))}
        </p>
      ) : null}
    </section>
  );
}
