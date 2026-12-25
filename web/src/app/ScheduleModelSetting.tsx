import { useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import {
  canApplyListPick,
  findListModel,
  type ListPick,
  ModelListPicker,
} from "../components/ModelListPicker";
import { routeOf } from "../components/modelRoutes";
import { useText } from "../i18n";
import { gapAfter } from "../i18n/facts";
import { schedulesText } from "../text/schedules";
import {
  ModelCatalogFailure,
  ModelPickerSettingsError,
  pickerRoutes,
  useModelPickerServer,
} from "./modelPickerRoutes";
import { usePiModels } from "./PiModels";
import {
  routeMetered,
  scheduleModelName,
  scheduleRouteName,
} from "./scheduleModelText";
import {
  type Schedule,
  type ScheduleModelChoice,
  scheduleDefault,
} from "./schedules";
import { settingsHref } from "./settingsRoute";
import { useClaudeReady } from "./useClaudeReady";

function explicit(model?: string): ListPick | undefined {
  if (!model) return undefined;
  const slash = model.indexOf("/");
  return { provider: model.slice(0, slash), model: model.slice(slash + 1) };
}

const pairOf = (pick: ListPick) => `${pick.provider}/${pick.model}`;

/** A schedule choice, not a change to the conversation or account default.
 * The person changes either the schedule's own model or its fallback here. */
export function ScheduleModelSetting({
  schedule,
  kind = "model",
  busy,
  onClose,
  onSave,
}: {
  schedule: Schedule;
  kind?: "model" | "fallback";
  busy: boolean;
  onClose: () => void;
  onSave: (model: string) => void;
}) {
  const t = useText(schedulesText);
  const fallback = kind === "fallback";
  const { data, error, refresh } = usePiModels();
  const { server, retry } = useModelPickerServer();
  const claudeReady = useClaudeReady(data);
  const [draft, setDraft] = useState<ListPick | null>();
  const current = fallback ? schedule.fallback_model : schedule.model;
  const picked = draft === undefined ? explicit(current) : (draft ?? undefined);
  const [inherited, setInherited] = useState<ScheduleModelChoice | null>();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    refresh();
  }, [refresh]);
  useEffect(() => {
    const controller = new AbortController();
    void scheduleDefault(schedule.id, controller.signal)
      .then((choice) => {
        if (!controller.signal.aborted) setInherited(choice ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setInherited(null);
      });
    return () => controller.abort();
  }, [schedule.id]);

  const models = data?.models ?? [];
  const routes = server ? pickerRoutes(server) : [];
  const ready = (provider: string) =>
    provider !== "claude-bridge" || claudeReady === true;
  const chatOnly = (provider: string) =>
    routes.some(
      (r) => r.provider === provider && r.registered?.interactive_only,
    );
  const eligible = (pick: ListPick) => {
    const route = routes.find((r) => r.provider === pick.provider);
    return (
      !!route &&
      !route.unavailable &&
      !route.registered?.interactive_only &&
      canApplyListPick(findListModel(models, pick), ready)
    );
  };
  const inheritedPair = inherited
    ? `${inherited.provider}/${inherited.model}`
    : undefined;
  // The schedule's own model cannot also be its fallback, and a chosen
  // fallback cannot become the schedule's own model.
  const blockedPair = fallback
    ? (schedule.model ?? inheritedPair)
    : schedule.fallback_model;
  const problem = (pick: ListPick) => {
    if (chatOnly(pick.provider)) return t.chatOnly;
    if (blockedPair && pairOf(pick) === blockedPair)
      return fallback ? t.ownModelConflict : t.fallbackConflict;
    return eligible(pick) ? "" : t.defaultUnavailable;
  };
  const inheritedReason = !inherited
    ? inherited === undefined
      ? t.modelLoading
      : t.defaultUnknown
    : chatOnly(inherited.provider)
      ? t.chatOnly
      : eligible(inherited)
        ? ""
        : t.defaultUnavailable;
  const inheritedConflict =
    !fallback &&
    !!schedule.fallback_model &&
    !!inherited &&
    `${inherited.provider}/${inherited.model}` === schedule.fallback_model;
  const defaultLabel = inherited
    ? t.defaultWith(
        `${inherited.provider}/${inherited.model}`,
        inherited.source === "workspace_default" ? t.workspaceModel : t.piModel,
      )
    : t.defaultOption;
  const catalogReady =
    !!data && !!server && data.catalog_status !== "unavailable";
  const canSave =
    catalogReady &&
    (picked
      ? !problem(picked)
      : fallback
        ? true
        : !inheritedReason && !inheritedConflict);
  const selectedMetered = !!picked && routeMetered(picked.provider, routes);
  const selectedRoute = picked
    ? scheduleRouteName(picked.provider, routes)
    : "";
  const ownPair = schedule.model ?? inheritedPair;
  const ownProvider = ownPair?.split("/")[0];
  const sameSubscription =
    fallback &&
    !!picked &&
    !!ownProvider &&
    picked.provider === ownProvider &&
    !routeMetered(picked.provider, routes);
  const intro = fallback
    ? t.fallbackIntro(scheduleModelName(schedule.model, models))
    : t.modelOnlyHere;
  return (
    <section
      className="sc-model-setting"
      data-testid="schedule-model-setting"
      data-kind={kind}
      aria-busy={busy}
    >
      <h3 ref={heading} tabIndex={-1}>
        {fallback ? t.chooseFallback : t.chooseModel}
      </h3>
      <p className="sc-note">{intro}</p>
      {catalogReady ? (
        <div className="sc-model-choice" data-testid="schedule-model-choice">
          {picked && problem(picked) && (
            <p className="md-note">
              {pairOf(picked)} — {problem(picked)}
            </p>
          )}
          <ModelListPicker
            models={models}
            routes={routes}
            ready={ready}
            selected={picked}
            busy={busy}
            onSelect={setDraft}
            unavailable={(m) => {
              const provider = routeOf(m.provider);
              if (chatOnly(provider)) return t.chatOnly;
              const pair = `${provider}/${m.id}`;
              return blockedPair && pair === blockedPair
                ? fallback
                  ? t.ownModelConflict
                  : t.fallbackConflict
                : undefined;
            }}
            auto={
              fallback
                ? {
                    label: t.noFallback,
                    detail: "",
                    selected: !picked,
                    onSelect: () => setDraft(null),
                  }
                : {
                    label: defaultLabel,
                    detail:
                      inheritedReason ||
                      (inheritedConflict ? t.fallbackConflict : ""),
                    selected: !picked,
                    disabled: !!inheritedReason || inheritedConflict,
                    onSelect: () => setDraft(null),
                  }
            }
            showLinks={false}
            nested
          />
        </div>
      ) : server === null ? (
        <ModelPickerSettingsError retry={retry} />
      ) : error || data?.catalog_status === "unavailable" ? (
        <ModelCatalogFailure />
      ) : (
        <p role="status">{t.modelLoading}</p>
      )}
      {catalogReady && (selectedMetered || sameSubscription) ? (
        <div className="sc-model-notes" aria-live="polite">
          {selectedMetered ? (
            <p data-testid="schedule-model-metered">
              <strong>{t.meteredNote(selectedRoute)}</strong>{" "}
              {fallback ? t.meteredFallback : t.meteredOwn}
            </p>
          ) : null}
          {sameSubscription ? (
            <p data-testid="schedule-model-same-plan">
              {t.sameSubscription(selectedRoute)}
            </p>
          ) : null}
        </div>
      ) : null}
      {catalogReady &&
      !models.some((m) =>
        eligible({ provider: routeOf(m.provider), model: m.id }),
      ) ? (
        <p>
          {t.noEligibleModel}
          {gapAfter(t.noEligibleModel)}
          <a href={settingsHref("tekoaly")} data-testid="schedule-model-ai">
            {t.aiSettings}
          </a>
        </p>
      ) : null}
      <div className="sc-actions">
        <ControlButton
          size="row"
          data-testid="schedule-model-save"
          isDisabled={busy || !canSave}
          onPress={() => onSave(picked ? pairOf(picked) : "")}
        >
          {fallback ? t.saveFallback : t.saveModel}
        </ControlButton>
        <ControlButton
          size="row"
          variant="quiet"
          data-testid="schedule-model-close"
          isDisabled={busy}
          onPress={onClose}
        >
          {t.closeModel}
        </ControlButton>
      </div>
    </section>
  );
}
