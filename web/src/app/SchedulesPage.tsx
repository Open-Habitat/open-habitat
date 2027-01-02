import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Callout } from "../components/Callout";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { UserMessage } from "../components/Conversation";
import { Icon } from "../components/Icon";
import { Markdown } from "../components/Markdown";
import {
  chosenModelName,
  thinkingDisplayName,
} from "../components/modelPresentation";
import { Menu } from "../components/Overlays";
import { PageNotice } from "../components/PageNotice";
import { PlaceHeader } from "../components/PlaceHeader";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { Badge } from "../components/Status";
import { formatNumber, useText } from "../i18n";
import { factSeparator, fullStop, gapAfter } from "../i18n/facts";
import { claudeEndText } from "../text/claudeEnd";
import { schedulesText } from "../text/schedules";
import { useAISignIn } from "./AISignIn";
import { agentTitle } from "./agentTitle";
import { claudeProvider } from "./claudeEnd";
import { claudeEndTitle } from "./claudeEndNotice";
import type { ClaudeEndState } from "./claudeEndState";
import { pickerRoutes, useModelPickerServer } from "./modelPickerRoutes";
import { usePiModels } from "./PiModels";
import {
  useCompactPlace,
  usePlaceNavigation,
  usePlaceSearchParams,
} from "./placeNavigation";
import { ScheduleDeleteDialog } from "./ScheduleLines";
import {
  type SaveChoiceOutcome,
  ScheduleModelSetting,
} from "./ScheduleModelSetting";
import {
  routeMetered,
  scheduleModelFullName,
  scheduleModelRouteLine,
  scheduleSamePlan,
} from "./scheduleModelText";
import {
  failedRunNeedingAttention,
  needsYou,
  refreshSchedules,
  runningRun,
  type Schedule,
  type ScheduleAction,
  type ScheduleList,
  type ScheduleModelChoice,
  type ScheduleRun,
  scheduleAction,
  scheduleDefault,
  useSchedules,
  useSchedulesCount,
} from "./schedules";
import {
  cadenceText,
  clockOf,
  duration,
  failureTimeline,
  failureTitle,
  fallbackBothModelsFailed,
  fallbackCause,
  fallbackFailureCause,
  fullTime,
  health,
  inlineCause,
  noRunsText,
  runStateLabel,
  runsSummary,
  shortDay,
} from "./scheduleWords";
import type { Snapshot } from "./snapshot";
import "../components/Schedules.css";

// The Ajastukset place (scheduled-agent-runs; round 2 direction A, Lista ja
// ajot, with round 4's Avattavat, round 5's Viestinä and round 6's Ajastin):
// every schedule in a list, the chosen one beside it with its cadence and
// next run, the prompt as the message every run starts with, and three
// disclosures for its runs, its origin and its settings. The person runs
// now, pauses, resumes, sets a model and deletes here. Prompt and cadence
// changes go through a conversation.

type Pane = "runs" | "origin" | "settings";
const panes: Pane[] = ["runs", "origin", "settings"];
type Places = Pick<Snapshot, "agents" | "workspaces">;

/** The rail row of the place in the phone drawer and the collapsed rail. */
export function SchedulesRail({
  current,
  collapsed,
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
  current: boolean;
  collapsed: boolean;
}) {
  const t = useText(schedulesText);
  const count = useSchedulesCount(true);
  const name = count ? t.placeSaid(count) : t.place;
  return (
    <div className="ah-rail-home-row">
      <LinkRow
        href="/schedules"
        onNavigate={onNavigate}
        data-testid="rail-schedules"
        kind="home"
        current={current}
        className="ah-rail-home"
        aria-label={name}
        tooltip={collapsed ? name : undefined}
      >
        <Icon name="clock" />
        <span className="ah-rail-home-label">{t.place}</span>
        {count ? (
          <span className="ah-rail-place-count" data-testid="schedules-count">
            {formatNumber(count)}
          </span>
        ) : null}
      </LinkRow>
    </div>
  );
}

const withThinking = (name: string, thinking?: string) =>
  thinking ? `${name} · ${thinkingDisplayName(thinking)}` : name;

const workspaceName = (places: Places, id: string) => {
  const w = places.workspaces.find((x) => x.workspace_id === id);
  return w ? (w.display_name ?? w.name) : id;
};
const conversationTitle = (places: Places, id: string | null | undefined) => {
  if (!id) return undefined;
  const a = places.agents.find((x) => x.agent_id === id);
  return a && a.archive !== "archived" ? agentTitle(a.title) : undefined;
};

export function SchedulesPage({
  snapshot,
  csrf,
  identity,
  onOpenConversation,
}: {
  snapshot: Places;
  csrf?: string;
  identity?: string;
  /** Opens a conversation, optionally at a native history entry. */
  onOpenConversation: (
    agentId: string,
    workspaceId: string,
    entryKey?: string,
  ) => void;
}) {
  const t = useText(schedulesText);
  const models = useProvideScheduleModels();
  const navigatePlace = usePlaceNavigation();
  const [params, setParams] = usePlaceSearchParams();
  const state = useSchedules(true, 20_000);
  const signIn = useAISignIn();
  const claudeTxt = useText(claudeEndText);
  const claude = signIn.claude;
  const risks = new Map(
    claude?.risks.map(({ schedule, risk }) => [schedule.id, risk]),
  );
  // Until measured, don't automatically open (and mark seen) a schedule.
  const [page, narrow] = useCompactPlace(801, true);
  const [said, setSaid] = useState<string>();
  const list = state.kind === "ready" ? state.list : undefined;
  const chosenId = params.get("schedule") ?? undefined;
  const chosen =
    list?.schedules.find((s) => s.id === chosenId) ??
    (narrow ? undefined : list?.schedules[0]);
  const pane = (params.get("pane") ?? undefined) as Pane | undefined;
  // Opening a schedule is enough to have seen it.
  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (!chosen?.new || !csrf || seen.current.has(chosen.id)) return;
    seen.current.add(chosen.id);
    void scheduleAction(csrf, chosen.id, "seen");
  }, [chosen, csrf]);
  const select = (id?: string, p?: Pane) => {
    const next = new URLSearchParams();
    if (id) next.set("schedule", id);
    if (id && p) next.set("pane", p);
    setParams(next);
  };
  const active =
    list?.schedules.filter((s) => s.state === "active").length ?? 0;
  const attention = list?.schedules.filter(needsYou).length ?? 0;
  return (
    <ScheduleModelsContext.Provider value={models}>
      <section
        className="sc-page"
        data-compact={narrow || undefined}
        data-testid="schedules-page"
        ref={page}
      >
        <PlaceHeader
          title={t.title}
          onClose={() => navigatePlace("/schedules")}
        >
          {list?.enabled ? <p>{t.lead(active, attention)}</p> : null}
        </PlaceHeader>
        {claude && risks.size > 0 && (
          <PageNotice
            data-testid="schedules-claude-end"
            tone={claude.ended ? "danger" : "warning"}
            title={
              claude.ended ? claudeTxt.scheduleEnded : claudeTxt.scheduleTitle
            }
            description={claudeEndTitle(claude, claudeTxt)}
            actions={[
              {
                testId: "claude-warning-renew",
                label: claudeTxt.renew,
                availability: { state: "enabled" },
                onPress: () => signIn.open(claudeProvider),
              },
            ]}
          />
        )}
        {said ? (
          <p className="sc-said" role="status" data-testid="schedules-said">
            {said}
          </p>
        ) : null}
        {state.kind === "idle" || state.kind === "loading" ? (
          <p role="status">{t.loading}</p>
        ) : state.kind === "failed" ? (
          <div role="alert">
            <p>{t.loadFailed}</p>
            <ControlButton size="row" onPress={() => void refreshSchedules()}>
              {t.retry}
            </ControlButton>
          </div>
        ) : (
          <>
            {list && !list.enabled && list.disabled_reason ? (
              <p className="sc-off" role="note" data-testid="schedules-off">
                {t.disabled[list.disabled_reason]}
              </p>
            ) : null}
            {!list?.schedules.length ? (
              list?.enabled ? (
                <p className="sc-empty" data-testid="schedules-empty">
                  {t.empty}
                </p>
              ) : null
            ) : (
              <div
                className="sc-layout"
                data-detail={chosenId ? "" : undefined}
              >
                {!narrow || !chosenId ? (
                  <ul
                    className="sc-list"
                    data-testid="schedule-list"
                    aria-label={t.list}
                  >
                    {list.schedules.map((s) => (
                      <ListRow
                        key={s.id}
                        s={s}
                        current={chosen?.id === s.id}
                        enabled={list.enabled}
                        claudeRisk={risks.get(s.id)}
                        workspace={workspaceName(snapshot, s.workspace_id)}
                        onOpen={() => select(s.id)}
                      />
                    ))}
                  </ul>
                ) : null}
                {chosenId && !chosen ? (
                  <p className="sc-empty" role="status">
                    {t.notFound}
                  </p>
                ) : chosen && list && (!narrow || chosenId) ? (
                  <div className="sc-detail-pane">
                    <Detail
                      key={chosen.id}
                      s={chosen}
                      list={list}
                      places={snapshot}
                      csrf={csrf}
                      identity={identity}
                      pane={pane}
                      narrow={narrow}
                      onPane={(p) => select(chosen.id, p)}
                      onBack={() => select()}
                      onSaid={setSaid}
                      onOpenConversation={onOpenConversation}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </>
        )}
      </section>
    </ScheduleModelsContext.Provider>
  );
}

function StateBadges({
  s,
  inDetail = false,
}: {
  s: Schedule;
  inDetail?: boolean;
}) {
  const t = useText(schedulesText);
  const h = health(s);
  const tone =
    h === "ok"
      ? "success"
      : h === "paused"
        ? "neutral"
        : h === "pausedModel"
          ? "warning"
          : "danger";
  const running = !!runningRun(s);
  return (
    <span className="sc-badges" data-testid="schedule-state" data-state={h}>
      {s.new ? (
        <span data-testid="schedule-new">
          <Badge label={t.isNew} tone="info" />
        </span>
      ) : null}
      {running ? <Badge label={t.runningBadge} tone="info" /> : null}
      {(!running || h !== "ok") && !(inDetail && h === "failed") ? (
        <Badge label={t.health[h]} tone={tone} />
      ) : null}
      {!inDetail && h !== "failed" && failedRunNeedingAttention(s) ? (
        <Badge label={t.health.failed} tone="danger" />
      ) : null}
    </span>
  );
}

type ScheduleModelDisplay = {
  name: (pair?: string) => string;
  full: (pair?: string) => string;
  routeLine: (pair?: string) => string;
  metered: (pair?: string) => boolean;
  samePlan: (own?: string, fallback?: string) => string;
};
const ScheduleModelsContext = createContext<ScheduleModelDisplay | null>(null);

function useScheduleModelDisplay(): ScheduleModelDisplay {
  const provided = useContext(ScheduleModelsContext);
  const t = useText(schedulesText);
  const { data } = usePiModels();
  if (provided) return provided;
  return {
    name: (pair) =>
      pair ? chosenModelName(pair, data?.models) : t.defaultModel,
    full: (pair) =>
      pair ? chosenModelName(pair, data?.models) : t.defaultModel,
    routeLine: () => "",
    metered: () => false,
    samePlan: () => "",
  };
}

function useProvideScheduleModels(): ScheduleModelDisplay {
  const t = useText(schedulesText);
  const { data } = usePiModels();
  const { server } = useModelPickerServer();
  const models = data?.models ?? [];
  const routes = server ? pickerRoutes(server) : [];
  return {
    name: (pair) => (pair ? chosenModelName(pair, models) : t.defaultModel),
    full: (pair) => scheduleModelFullName(pair, models, routes),
    routeLine: (pair) => scheduleModelRouteLine(pair, routes),
    metered: (pair) => {
      const provider = pair?.includes("/") ? pair.split("/")[0] : "";
      return !!provider && routeMetered(provider, routes);
    },
    samePlan: (own, fallback) => scheduleSamePlan(own, fallback, routes),
  };
}

function ListRow({
  s,
  current,
  enabled,
  claudeRisk,
  workspace,
  onOpen,
}: {
  s: Schedule;
  current: boolean;
  enabled: boolean;
  claudeRisk?: ClaudeEndState["risks"][number]["risk"];
  workspace: string;
  onOpen: () => void;
}) {
  const t = useText(schedulesText);
  const claudeTxt = useText(claudeEndText);
  const display = useScheduleModelDisplay();
  const latest = s.runs?.[0] ?? s.last_run;
  return (
    <li>
      <button
        type="button"
        className="sc-row"
        data-testid={`schedule-open-${s.id}`}
        data-state={health(s)}
        aria-current={current ? "true" : undefined}
        onClick={onOpen}
      >
        <span className="sc-row-name">{s.name}</span>
        <span className="sc-row-state">
          <StateBadges s={s} />
        </span>
        <span className="sc-row-meta">
          <Icon name="clock" />
          <span>{cadenceText(s)}</span>
          <span aria-hidden="true">·</span>
          <code>{workspace}</code>
        </span>
        <span className="sc-row-meta">
          <span className="sc-row-model-line">
            <span data-testid="schedule-model" title={s.model}>
              {withThinking(display.full(s.model), s.thinking)}
            </span>
            {s.fallback_model ? (
              <>
                <span aria-hidden="true"> · </span>
                <span
                  data-testid="schedule-fallback"
                  data-metered={
                    display.metered(s.fallback_model) ? "" : undefined
                  }
                  title={s.fallback_model}
                >
                  {t.fallbackOnRow(
                    withThinking(
                      display.full(s.fallback_model),
                      s.fallback_thinking,
                    ),
                  )}
                </span>
              </>
            ) : null}
          </span>
        </span>
        {latest?.state === "done" && latest.fallback_model ? (
          <span
            className="sc-row-meta sc-row-fallback"
            data-testid="schedule-row-fallback-used"
          >
            {t.latestFallback(display.full(latest.fallback_model))}
          </span>
        ) : null}
        <span className="sc-row-meta">
          {s.state === "active" && s.next_run_at && enabled
            ? `${t.nextRun} ${fullTime(s.next_run_at)}`
            : s.model_refusal
              ? t.interactiveModel(
                  `${s.model_refusal.choice.provider}/${s.model_refusal.choice.model}`,
                )
              : noRunsText(s, enabled)}
        </span>
        {enabled && claudeRisk && (
          <span
            className="sc-row-meta sc-row-claude"
            data-testid="schedule-claude-end"
            data-state={claudeRisk}
          >
            <Icon name="clock" />
            <span>
              {claudeRisk === "fallback"
                ? claudeTxt.scheduleFallback
                : claudeRisk === "ended"
                  ? claudeTxt.scheduleStopped
                  : claudeTxt.scheduleRisk}
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

function Detail({
  s,
  list,
  places,
  csrf,
  identity,
  pane,
  narrow,
  onPane,
  onBack,
  onSaid,
  onOpenConversation,
}: {
  s: Schedule;
  list: ScheduleList;
  places: Places;
  csrf?: string;
  identity?: string;
  pane?: Pane;
  narrow: boolean;
  onPane: (p?: Pane) => void;
  onBack: () => void;
  onSaid: (text: string) => void;
  onOpenConversation: (
    agentId: string,
    workspaceId: string,
    entryKey?: string,
  ) => void;
}) {
  const t = useText(schedulesText);
  const display = useScheduleModelDisplay();
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState<
    "model" | "fallback" | "conversation"
  >();
  const conversationMode = s.conversation_mode ?? "fresh";
  const conversationButton = useRef<HTMLButtonElement>(null);
  const [acknowledged, setAcknowledged] = useState<number>();
  const [inherited, setInherited] = useState<ScheduleModelChoice | null>();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const modelButton = useRef<HTMLButtonElement>(null);
  const fallbackButton = useRef<HTMLButtonElement>(null);
  const closeModel = (refocus = true) => {
    const kind = editing;
    setEditing(undefined);
    if (refocus)
      // The trigger remains mounted and is the next useful control.
      requestAnimationFrame(() =>
        (kind === "conversation"
          ? conversationButton
          : kind === "fallback"
            ? fallbackButton
            : modelButton
        ).current?.focus(),
      );
  };
  useEffect(() => {
    const controller = new AbortController();
    void scheduleDefault(s.id, controller.signal)
      .then((choice) => {
        if (!controller.signal.aborted) setInherited(choice ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setInherited(null);
      });
    return () => controller.abort();
  }, [s.id]);
  const ownModel =
    s.model ??
    (inherited ? `${inherited.provider}/${inherited.model}` : undefined);
  const running = runningRun(s);
  const failure = failedRunNeedingAttention(s);
  const failedN = s.attention_run?.n;
  const latest = s.runs?.[0] ?? s.last_run;
  const latestFallback =
    failure || latest?.state !== "done" || !latest.fallback_model
      ? undefined
      : latest;
  const workspace = workspaceName(places, s.workspace_id);
  const act = async (action: ScheduleAction): Promise<SaveChoiceOutcome> => {
    if (!csrf || busy) return { ok: false, reason: t.failed.other };
    setBusy(true);
    const outcome = await scheduleAction(csrf, s.id, action);
    setBusy(false);
    if (typeof action === "object" && "acknowledgeRun" in action) {
      if (outcome.kind === "ok") {
        setAcknowledged(action.acknowledgeRun);
        titleRef.current?.focus();
      } else if (outcome.kind !== "login") {
        onSaid(
          outcome.kind === "refused" && outcome.code === "run_not_found"
            ? t.failure.gone
            : t.failure.saveFailed,
        );
      }
      return { ok: true };
    }
    if (outcome.kind === "ok") {
      if (typeof action === "object") {
        if ("setFallbackModel" in action)
          onSaid(action.setFallbackModel ? t.fallbackSaved : t.fallbackRemoved);
        else if ("setConversationMode" in action) onSaid(t.conversation.saved);
        else onSaid(t.modelSaved);
        closeModel();
      }
      if (action === "pause") onSaid(t.paused(s.name));
      if (action === "resume") onSaid(t.resumed(s.name));
      if (action === "delete") {
        onSaid(t.deleted(s.name));
        onBack();
      }
      if (action === "run_now")
        onSaid(
          outcome.run?.state === "failed" && outcome.run.reason
            ? t.runFailed(t.reason[outcome.run.reason].toLowerCase())
            : outcome.run?.state === "waiting"
              ? t.conversation.queued
              : t.runStarted,
        );
      return { ok: true };
    }
    if (outcome.kind === "refused") {
      const reason =
        outcome.code === "model_interactive_only" && outcome.model
          ? t.interactiveModel(outcome.model)
          : outcome.code === "capability_off"
            ? outcome.model
              ? t.reason.capability_off
              : t.disabled.site_disabled
            : outcome.code === "site_rules_unavailable"
              ? t.disabled.site_rules_unavailable
              : (t.failed[outcome.code as keyof typeof t.failed] ??
                t.failed.other);
      onSaid(reason);
      if (
        action === "resume" &&
        [
          "model_interactive_only",
          "schedule_model_required",
          "model_unavailable",
        ].includes(outcome.code)
      )
        setEditing("model");
      return { ok: false, reason };
    }
    if (outcome.kind !== "login") onSaid(t.failed.other);
    return { ok: false, reason: t.failed.other };
  };
  const change = () => {
    const made = s.created_by.agent_id;
    const draft = t.draft(s.name, s.id);
    const live = made && conversationTitle(places, made) !== undefined;
    const key = live
      ? `nah:${identity}:draft:${made}`
      : `nah:${identity}:draft:new:${s.workspace_id}`;
    if (identity && !sessionStorage.getItem(key)?.trim())
      sessionStorage.setItem(key, draft);
    if (live && made) onOpenConversation(made, s.workspace_id);
    else onOpenConversation("new", s.workspace_id);
  };
  const copy = () => {
    void navigator.clipboard?.writeText(s.id);
    onSaid(t.copied(s.id));
  };
  const fallbackSamePlan = display.samePlan(ownModel, s.fallback_model);
  const summaries: Record<Pane, string> = {
    runs: runsSummary(s),
    origin: t.originSummary(
      shortDay(s.created_by.at),
      s.changed_by ? shortDay(s.changed_by.at) : undefined,
    ),
    settings: t.settingsSummary(
      display.name(s.model),
      s.notify === "attention",
    ),
  };
  return (
    <article
      className="sc-detail"
      data-testid="schedule-detail"
      data-schedule={s.id}
      aria-labelledby={`sc-t-${s.id}`}
    >
      {narrow ? (
        <ControlButton
          className="sc-back"
          variant="quiet"
          size="row"
          presentation="back"
          data-testid="schedule-back"
          onPress={onBack}
        >
          {t.back}
        </ControlButton>
      ) : null}
      <header className="sc-detail-head">
        <div className="sc-detail-title">
          <h2 id={`sc-t-${s.id}`} ref={titleRef} tabIndex={-1}>
            {s.name}
          </h2>
          <StateBadges s={s} inDetail />
        </div>
        <div className="sc-actions" data-testid="schedule-actions">
          {list.enabled && (
            <ControlButton
              data-testid="schedule-run-now"
              size="row"
              variant="secondary"
              isDisabled={!!running || busy}
              title={running ? t.runAlready : undefined}
              onPress={() => void act("run_now")}
            >
              <Icon name="run" />
              {t.runNow}
            </ControlButton>
          )}
          {s.state === "active" ? (
            <ControlButton
              data-testid="schedule-pause"
              size="row"
              variant="secondary"
              isDisabled={busy}
              onPress={() => void act("pause")}
            >
              <Icon name="stop" />
              {t.pause}
            </ControlButton>
          ) : list.enabled ? (
            <ControlButton
              data-testid="schedule-resume"
              size="row"
              variant="secondary"
              isDisabled={busy}
              onPress={() => void act("resume")}
            >
              <Icon name="restore" />
              {t.resume}
            </ControlButton>
          ) : null}
          <Menu
            label={t.actions(s.name)}
            trigger={<Icon name="more" />}
            triggerPresentation="icon"
            triggerClassName="ah-rewind-more"
            triggerTestId="schedule-more"
            placement="bottom end"
            items={[
              { id: "change", label: t.change },
              { id: "copy", label: t.copyId(s.id) },
              { id: "delete", label: t.remove, danger: true },
            ]}
            onAction={(k) => {
              // Let the menu close and give focus back before what follows.
              setTimeout(() =>
                k === "change"
                  ? change()
                  : k === "copy"
                    ? copy()
                    : setDeleting(true),
              );
            }}
          />
        </div>
      </header>
      <span className="ah-visually-hidden" role="status">
        {acknowledged ? (
          <span key={acknowledged}>{t.failure.acknowledged}</span>
        ) : null}
      </span>
      {failure ? (
        <FailureNotice
          s={s}
          run={failure}
          enabled={list.enabled}
          busy={busy || !csrf}
          onAcknowledge={
            failedN ? () => void act({ acknowledgeRun: failedN }) : undefined
          }
        />
      ) : latestFallback ? (
        <FallbackUsed
          run={latestFallback}
          onOpen={
            latestFallback.agent_id &&
            (!latestFallback.continued || latestFallback.start_entry_key)
              ? () =>
                  onOpenConversation(
                    latestFallback.agent_id as string,
                    s.workspace_id,
                    latestFallback.start_entry_key,
                  )
              : undefined
          }
        />
      ) : null}
      {list.continuation_enabled && (
        <div
          className="sc-models sc-conversation-setting"
          data-testid="schedule-conversation-setting"
        >
          <div className="sc-model-row">
            <span className="sc-model-label">{t.conversation.label}</span>
            <span className="sc-model-value">
              <strong>{t.conversation[conversationMode].name}</strong>
              <small>{t.conversation[conversationMode].description}</small>
            </span>
            <ControlButton
              ref={conversationButton}
              size="row"
              variant="secondary"
              data-testid="schedule-conversation-edit"
              aria-expanded={editing === "conversation"}
              isDisabled={busy || !csrf}
              onPress={() =>
                editing === "conversation"
                  ? closeModel()
                  : setEditing("conversation")
              }
            >
              {t.conversation.change}
            </ControlButton>
          </div>
          {editing === "conversation" && (
            <fieldset
              className="sc-conversation-choice"
              data-testid="schedule-conversation-choice"
              disabled={busy}
            >
              <legend className="ah-visually-hidden">
                {t.conversation.question}
              </legend>
              <p className="sc-conversation-question" aria-hidden="true">
                {t.conversation.question}
              </p>
              {(["fresh", "continue"] as const).map((mode) => (
                <label key={mode}>
                  <input
                    type="radio"
                    name={`schedule-conversation-${s.id}`}
                    value={mode}
                    data-testid={`schedule-conversation-${mode}`}
                    checked={conversationMode === mode}
                    onChange={() => void act({ setConversationMode: mode })}
                  />
                  <span>
                    <strong>{t.conversation[mode].name}</strong>
                    <small>{t.conversation[mode].description}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
        </div>
      )}
      <div className="sc-model-setting">
        {s.model_refusal ? (
          <ServiceFailureRow
            data-testid="schedule-model-refusal"
            status="waiting"
            message={t.interactiveModel(
              `${s.model_refusal.choice.provider}/${s.model_refusal.choice.model}`,
            )}
            detail={t.modelPaused}
          />
        ) : null}
        <div className="sc-models" data-testid="schedule-models">
          <div className="sc-model-row">
            <span className="sc-model-label">{t.facts.model}</span>
            <span
              className="sc-model-value"
              data-testid="schedule-model-value"
              data-metered={display.metered(s.model) ? "" : undefined}
            >
              <strong title={s.model}>{display.name(s.model)}</strong>
              {s.thinking ? (
                <span data-testid="schedule-model-thinking">
                  {thinkingDisplayName(s.thinking)}
                </span>
              ) : null}
              {display.routeLine(s.model) ? (
                <span>{display.routeLine(s.model)}</span>
              ) : null}
            </span>
            <ControlButton
              ref={modelButton}
              size="row"
              variant="secondary"
              data-testid="schedule-model-edit"
              data-explicit={s.model ? "" : undefined}
              aria-expanded={editing === "model"}
              aria-label={t.rowAction(t.changeValue, t.facts.model)}
              isDisabled={!csrf || busy}
              onPress={() =>
                editing === "model" ? closeModel() : setEditing("model")
              }
            >
              {t.changeValue}
            </ControlButton>
          </div>
          {editing === "model" ? (
            <ScheduleModelSetting
              key={`${s.workspace_id}-model`}
              kind="model"
              schedule={s}
              busy={busy}
              inherited={inherited}
              onClose={closeModel}
              onSave={(model, thinking) =>
                act({ setModel: model, ...(thinking ? { thinking } : {}) })
              }
            />
          ) : null}
          <div className="sc-model-row" data-testid="schedule-fallback-row">
            <span className="sc-model-label">{t.facts.fallback}</span>
            <span
              className="sc-model-value"
              data-testid="schedule-fallback-value"
              data-metered={display.metered(s.fallback_model) ? "" : undefined}
            >
              {s.fallback_model ? (
                <>
                  <strong title={s.fallback_model}>
                    {display.name(s.fallback_model)}
                  </strong>
                  {s.fallback_thinking ? (
                    <span data-testid="schedule-fallback-thinking">
                      {thinkingDisplayName(s.fallback_thinking)}
                    </span>
                  ) : null}
                  {display.routeLine(s.fallback_model) ? (
                    <span>{display.routeLine(s.fallback_model)}</span>
                  ) : null}
                  {fallbackSamePlan ? (
                    <small data-testid="schedule-fallback-same-plan">
                      {t.sameSubscription(fallbackSamePlan)}
                    </small>
                  ) : null}
                </>
              ) : (
                <>
                  <strong>{t.noFallback}</strong>
                  <small>{t.noFallbackDetail}</small>
                </>
              )}
            </span>
            <ControlButton
              ref={fallbackButton}
              size="row"
              variant="secondary"
              data-testid="schedule-fallback-edit"
              aria-expanded={editing === "fallback"}
              aria-label={t.rowAction(
                s.fallback_model ? t.changeValue : t.chooseValue,
                t.facts.fallback,
              )}
              isDisabled={!csrf || busy}
              onPress={() =>
                editing === "fallback" ? closeModel() : setEditing("fallback")
              }
            >
              {s.fallback_model ? t.changeValue : t.chooseValue}
            </ControlButton>
          </div>
          {editing === "fallback" ? (
            <ScheduleModelSetting
              key={`${s.workspace_id}-fallback`}
              kind="fallback"
              schedule={s}
              busy={busy}
              inherited={inherited}
              onClose={closeModel}
              onSave={(model, thinking) =>
                act({
                  setFallbackModel: model,
                  ...(thinking ? { fallbackThinking: thinking } : {}),
                })
              }
            />
          ) : null}
        </div>
      </div>
      <section className="sc-hero" aria-label={t.title}>
        <div
          className="sc-when"
          data-testid="schedule-when"
          data-paused={s.state !== "active" ? "" : undefined}
        >
          <Icon name="clock" className="sc-when-icon" aria-hidden="true" />
          <div>
            <p className="sc-when-main">{cadenceText(s)}</p>
            <p className="sc-when-sub">
              {s.state === "active" && s.next_run_at && list.enabled ? (
                <>
                  {t.nextRun} <strong>{fullTime(s.next_run_at)}</strong>
                </>
              ) : (
                noRunsText(s, list.enabled)
              )}
              <span aria-hidden="true"> · </span>
              {t.inWorkspace} <code>{workspace}</code>
              <span aria-hidden="true"> · </span>
              <code>{s.zone}</code>
            </p>
          </div>
        </div>
        <section className="sc-prompt" aria-labelledby={`sc-p-${s.id}`}>
          <h3 id={`sc-p-${s.id}`} className="sc-label">
            {t.promptLabel}
          </h3>
          <ol className="ah-feed sc-feed">
            <li data-kind="user" data-testid="schedule-prompt">
              <UserMessage
                speaker={t.scheduler}
                sourceText={s.prompt}
                onCopy={() => void navigator.clipboard?.writeText(s.prompt)}
              >
                <Markdown text={s.prompt} />
              </UserMessage>
            </li>
          </ol>
          <ControlButton
            size="inline"
            variant="quiet"
            className="sc-change"
            data-testid="schedule-change"
            onPress={change}
          >
            <Icon name="message" />
            {t.changePrompt}
          </ControlButton>
        </section>
      </section>
      <div className="sc-stack" data-testid="schedule-secondary">
        {panes.map((p) => (
          <details
            key={`${p}-${pane === p}`}
            className="sc-item"
            data-testid={`schedule-pane-${p}`}
            open={pane === p}
            onToggle={(e) => {
              const open = (e.currentTarget as HTMLDetailsElement).open;
              if (open !== (pane === p)) onPane(open ? p : undefined);
            }}
          >
            <summary>
              {t.panes[p]}
              <small>{summaries[p]}</small>
            </summary>
            <div className="sc-panel">
              {p === "runs" ? (
                <RunsPane
                  s={s}
                  places={places}
                  onOpen={(r) =>
                    r.agent_id &&
                    onOpenConversation(
                      r.agent_id,
                      s.workspace_id,
                      r.start_entry_key,
                    )
                  }
                />
              ) : p === "origin" ? (
                <OriginPane
                  s={s}
                  places={places}
                  onOpen={(id) => onOpenConversation(id, s.workspace_id)}
                />
              ) : (
                <SettingsPane s={s} list={list} workspace={workspace} />
              )}
            </div>
          </details>
        ))}
      </div>
      {deleting ? (
        <ScheduleDeleteDialog
          name={s.name}
          runs={(s.runs ?? []).filter((r) => r.agent_id).length}
          workspace={workspace}
          onKeep={() => setDeleting(false)}
          onDelete={() => {
            setDeleting(false);
            void act("delete");
          }}
        />
      ) : null}
    </article>
  );
}

function FallbackUsed({
  run,
  onOpen,
}: {
  run: ScheduleRun;
  onOpen?: () => void;
}) {
  const t = useText(schedulesText);
  const display = useScheduleModelDisplay();
  const fallback = display.full(run.fallback_model);
  const primary = display.full(run.model);
  return (
    <Callout
      tone="neutral"
      heading="h3"
      role="note"
      data-testid="schedule-fallback-used"
      title={t.fallbackUsedTitle(fallback)}
      action={
        onOpen ? (
          <ControlButton
            size="row"
            variant="secondary"
            data-testid="schedule-fallback-open-run"
            onPress={onOpen}
          >
            {t.openRunAction}
          </ControlButton>
        ) : undefined
      }
    >
      <p>
        {t.fallbackUsedBody(
          primary,
          inlineCause(fallbackCause(run.fallback_reason)),
        )}
      </p>
    </Callout>
  );
}

function FailureNotice({
  s,
  run,
  enabled,
  busy,
  onAcknowledge,
}: {
  s: Schedule;
  run: ScheduleRun;
  enabled: boolean;
  busy: boolean;
  onAcknowledge?: () => void;
}) {
  const t = useText(schedulesText);
  const display = useScheduleModelDisplay();
  const f = t.failure;
  const both = fallbackBothModelsFailed(run);
  const { events, order } = failureTimeline(
    run,
    enabled && s.state === "active" ? s.next_run_at : undefined,
  );
  const evidence = run.failure_evidence;
  const advice = both
    ? f.bothAdvice
    : evidence?.cause === "provider_usage_limit"
      ? order === -1
        ? f.beforeReset
        : order === 1
          ? f.afterReset
          : f.usageAdvice
      : evidence?.cause === "provider_rate_limit"
        ? f.rateAdvice
        : evidence?.cause === "provider_access_denied"
          ? f.accessAdvice
          : (run.reason && f.advice[run.reason as keyof typeof f.advice]) ||
            (run.agent_id ? f.runAdvice : f.noRunAdvice);
  const headingId = `sc-failure-${s.id}`;
  const noteId = `${headingId}-note`;
  const title = both ? (
    t.failureNeither
  ) : (
    <>
      {evidence?.model && (
        <>
          <code>{evidence.model}</code>
          {factSeparator()}
        </>
      )}
      {failureTitle(run)}
    </>
  );
  const action = onAcknowledge ? (
    <ControlButton
      variant="secondary"
      size="row"
      data-testid="schedule-acknowledge"
      aria-describedby={`${headingId} ${noteId}`}
      isDisabled={busy}
      onPress={onAcknowledge}
    >
      {f.acknowledge}
    </ControlButton>
  ) : undefined;
  const detail = (
    <>
      {!run.ended_at && <p>{f.timeUnknown}</p>}
      {!both && run.fallback_model && run.agent_id ? (
        <p data-testid="schedule-failure-fallback-did">
          {t.runFallback(display.full(run.fallback_model))}
        </p>
      ) : null}
      {both ? (
        <ul className="sc-failure-both" data-testid="schedule-failure-both">
          <li>
            {t.failureNeitherPrimary(
              display.full(run.model),
              inlineCause(fallbackCause(run.fallback_reason)),
            )}
          </li>
          <li>
            {t.failureNeitherFallback(
              display.full(run.fallback_model),
              inlineCause(fallbackFailureCause(run)),
            )}
          </li>
        </ul>
      ) : null}
      {events.length ? (
        <ol className="sc-failure-timeline">
          {events.map(({ kind, at }) => (
            <li key={kind} data-event={kind}>
              <time dateTime={at}>{fullTime(at)}</time>
              <span>
                {both && kind === "reset" && evidence?.model
                  ? f.resetFor(display.full(evidence.model))
                  : f.event[kind]}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      <p>{advice}</p>
      {onAcknowledge ? (
        <p className="sc-ack-note" id={noteId}>
          {f.note}
        </p>
      ) : null}
    </>
  );
  const modelSelectionFailed =
    run.reason === "model_unavailable" ||
    run.reason === "schedule_model_required" ||
    run.reason === "model_interactive_only";
  // This is a finished run, not evidence that the next run is blocked.
  if (evidence || modelSelectionFailed)
    return (
      <div role="note" data-testid="schedule-run-failed">
        <ServiceFailureRow
          className="sc-failure"
          status="info"
          message={<h3 id={headingId}>{title}</h3>}
          detail={detail}
          action={action}
        />
      </div>
    );
  return (
    <Callout
      className="sc-failure"
      tone="neutral"
      icon="warning"
      heading="h3"
      role="note"
      titleId={headingId}
      data-testid="schedule-run-failed"
      title={title}
      action={action}
    >
      {detail}
    </Callout>
  );
}

function RunsPane({
  s,
  places,
  onOpen,
}: {
  s: Schedule;
  places: Places;
  onOpen: (r: ScheduleRun) => void;
}) {
  const t = useText(schedulesText);
  const display = useScheduleModelDisplay();
  const runs = s.runs ?? [];
  if (!runs.length)
    return (
      <div className="sc-pane" data-testid="schedule-runs">
        <p className="sc-note">
          {t.runsNone(s.next_run_at ? fullTime(s.next_run_at) : undefined)}
        </p>
      </div>
    );
  const grouped = runs.some((r) => r.continued);
  const groups: { agent?: string; rows: ScheduleRun[] }[] = [];
  const byAgent = new Map<string, ScheduleRun[]>();
  if (grouped) {
    for (const r of runs) {
      const agent = r.continued ? r.agent_id : undefined;
      const rows = agent ? byAgent.get(agent) : undefined;
      if (rows) rows.push(r);
      else {
        const first = [r];
        groups.push({ agent, rows: first });
        if (agent) byAgent.set(agent, first);
      }
    }
  }
  const rows = (items: ScheduleRun[]) =>
    items.map((r, i) => {
      const fallbackRun = !!r.fallback_model;
      const bothFailed = fallbackBothModelsFailed(r);
      const showModel =
        !fallbackRun && r.model !== undefined && r.model !== (s.model ?? "");
      const modelId = `sc-run-model-${s.id}-${r.n}`;
      const whatId = `sc-run-what-${s.id}-${r.n ?? i}`;
      const what: ReactNode = r.refusal ? (
        t.interactiveModel(
          `${r.refusal.choice.provider}/${r.refusal.choice.model}`,
        )
      ) : r.state === "skipped" ? (
        `${r.reason ? t.reason[r.reason] : t.state.skipped}; ${r.catch_up_run ? t.catchUp(r.catch_up_run) : t.noConversation}`
      ) : bothFailed ? (
        <>
          <span className="sc-run-fallback" data-testid="schedule-run-neither">
            {t.runNeither}
          </span>
          <span className="sc-run-model">
            {t.runFallbackReason(
              display.full(r.model),
              inlineCause(fallbackCause(r.fallback_reason)),
            )}
          </span>
          <span
            className="sc-run-model"
            data-testid="schedule-run-fallback-both"
          >
            {t.runNeitherFallback(
              display.full(r.fallback_model),
              inlineCause(fallbackFailureCause(r)),
            )}
          </span>
        </>
      ) : r.state === "waiting" ? (
        t.conversation.waiting
      ) : fallbackRun && r.state !== "failed" ? (
        <>
          <span className="sc-run-fallback" data-testid="schedule-run-fallback">
            {t.runFallback(display.full(r.fallback_model))}
          </span>
          <span
            className="sc-run-model"
            data-testid="schedule-run-fallback-reason"
          >
            {t.runFallbackReason(
              display.full(r.model),
              inlineCause(fallbackCause(r.fallback_reason)),
            )}
          </span>
        </>
      ) : r.state === "failed" ? (
        <>
          {`${failureTitle(r)}${duration(r) ? `${factSeparator()}${duration(r)}` : ""}`}
          {fallbackRun && r.agent_id ? (
            <span
              className="sc-run-model"
              data-testid="schedule-run-fallback-did"
            >
              {t.runFallback(display.full(r.fallback_model))}
            </span>
          ) : null}
        </>
      ) : (
        duration(r)
      );
      const body = (
        <>
          <span className="sc-run-icon" aria-hidden="true">
            {r.state === "running" ? (
              <span className="sc-pulse" />
            ) : (
              <Icon name={runIcon[r.state]} />
            )}
          </span>
          <span className="sc-run-when">
            {shortDay(r.started_at ?? r.due_at)}{" "}
            {clockOf(r.started_at ?? r.due_at)}
          </span>
          <span className="sc-run-state">
            {runStateLabel(r)}
            {r.refusal && r.trigger === "person" ? ` · ${t.runNow}` : ""}
          </span>
          <span className="sc-run-what" id={whatId}>
            {what}
            {r.continued &&
              r.agent_id &&
              !r.start_entry_key &&
              r.state !== "waiting" && (
                <span className="sc-run-model">{t.conversation.noStart}</span>
              )}
            {r.memory?.state === "note_failed" && (
              <span className="sc-run-model">{t.conversation.noteFailed}</span>
            )}
            {r.memory?.short_tail && (
              <span className="sc-run-model">{t.conversation.shortTail}</span>
            )}
            {r.memory?.reason === "cannot_make_room_for_ordinary_run" && (
              <span className="sc-run-model">
                {t.conversation.noRoom(
                  r.memory.limit?.route
                    ? display.name(r.memory.limit.route)
                    : undefined,
                )}
              </span>
            )}
            {showModel ? (
              <span
                className="sc-run-model"
                id={modelId}
                title={r.model || undefined}
                data-testid="schedule-run-model"
              >
                {display.name(r.model)}
              </span>
            ) : null}
          </span>
        </>
      );
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: skipped runs have no number; the list is the daemon's order.
        <li key={`${r.n ?? "s"}:${r.due_at}:${i}`} data-state={r.state}>
          {r.agent_id && (!r.continued || r.start_entry_key) ? (
            <button
              type="button"
              className="sc-run"
              data-testid={`schedule-run-${r.n}`}
              aria-describedby={
                fallbackRun ? whatId : showModel ? modelId : undefined
              }
              aria-label={t.openRun(
                r.n ? t.runName(r.n) : t.state.skipped,
                fullTime(r.started_at ?? r.due_at),
                runStateLabel(r),
              )}
              onClick={() => onOpen(r)}
            >
              {body}
            </button>
          ) : (
            <div
              className="sc-run"
              data-testid={r.n ? `schedule-run-${r.n}` : undefined}
            >
              {body}
            </div>
          )}
        </li>
      );
    });
  return (
    <div className="sc-pane" data-testid="schedule-runs">
      {grouped ? (
        <div data-testid="schedule-run-list">
          {groups.map(({ agent, rows: items }) => (
            <div
              className="sc-run-group"
              key={
                agent ?? `${items[0].due_at}:${items[0].n ?? items[0].reason}`
              }
            >
              {agent && (
                <p className="sc-run-group-name">
                  {conversationTitle(places, agent) ?? t.conversation.group}
                </p>
              )}
              <ol className="sc-runs">{rows(items)}</ol>
            </div>
          ))}
        </div>
      ) : (
        <ol className="sc-runs" data-testid="schedule-run-list">
          {rows(runs)}
        </ol>
      )}
      <p className="sc-note">
        {grouped ? t.conversation.groupNote : t.runsNote}
      </p>
    </div>
  );
}
const runIcon = {
  waiting: "clock",
  done: "check",
  asks: "question",
  failed: "warning",
  skipped: "slash",
  running: "run",
} as const;

function OriginPane({
  s,
  places,
  onOpen,
}: {
  s: Schedule;
  places: Places;
  onOpen: (agentId: string) => void;
}) {
  const t = useText(schedulesText);
  const link = (id: string | null | undefined) => {
    if (!id) return null;
    const title = conversationTitle(places, id);
    return title ? (
      <ControlButton
        size="inline"
        variant="quiet"
        data-testid="schedule-origin-link"
        onPress={() => onOpen(id)}
      >
        {title}
      </ControlButton>
    ) : (
      <span>{t.conversationGone}</span>
    );
  };
  const changed = s.changed_by;
  return (
    <div className="sc-pane" data-testid="schedule-origin">
      <p className="sc-fact">
        <Icon name="agent" aria-hidden="true" />
        <span>
          {s.created_by.agent_id ? (
            <>
              {t.madeIn(fullTime(s.created_by.at))}
              {gapAfter(t.madeIn(fullTime(s.created_by.at)))}
              {link(s.created_by.agent_id)}
              {fullStop()}
            </>
          ) : (
            t.madeOutside(fullTime(s.created_by.at))
          )}
        </span>
      </p>
      <p className="sc-fact" data-testid="schedule-changed">
        <Icon name="pencil" aria-hidden="true" />
        <span>
          {changed ? (
            changed.agent_id ? (
              <>
                {t.changedIn(fullTime(changed.at), t.changedWhat[changed.what])}
                {gapAfter(
                  t.changedIn(
                    fullTime(changed.at),
                    t.changedWhat[changed.what],
                  ),
                )}
                {link(changed.agent_id)}
                {fullStop()}
              </>
            ) : (
              t.changedOutside(
                fullTime(changed.at),
                t.changedWhat[changed.what],
              )
            )
          ) : (
            t.noChanges
          )}
        </span>
      </p>
    </div>
  );
}

function SettingsPane({
  s,
  list,
  workspace,
}: {
  s: Schedule;
  list: ScheduleList;
  workspace: string;
}) {
  const t = useText(schedulesText);
  const display = useScheduleModelDisplay();
  const facts: [string, ReactNode][] = [
    [
      t.facts.model,
      <span key="m" title={s.model}>
        {display.full(s.model)}
      </span>,
    ],
    [
      t.facts.fallback,
      <span key="f" title={s.fallback_model}>
        {s.fallback_model ? display.full(s.fallback_model) : t.noFallback}
      </span>,
    ],
    [
      t.facts.notify,
      s.notify === "attention" ? t.notifyAttention : t.notifyAlways,
    ],
    [t.facts.workspace, <code key="w">{workspace}</code>],
    [t.facts.zone, <code key="z">{s.zone}</code>],
  ];
  if (list.enabled)
    facts.push([
      t.facts.limits,
      t.limits(list.limits.active, list.limits.max_active),
    ]);
  facts.push([t.facts.id, <code key="i">{s.id}</code>]);
  return (
    <dl className="sc-pane sc-facts" data-testid="schedule-settings">
      {facts.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
