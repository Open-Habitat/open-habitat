# app/ScheduleModelSetting.tsx

Generated from web/src/app/ScheduleModelSetting.tsx; do not edit.

```tsx
import { useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { isImeKey } from "../components/ime";
import {
  canApplyListPick,
  findListModel,
  type ListPick,
  ModelListPicker,
} from "../components/ModelListPicker";
import { routeOf } from "../components/modelRoutes";
import { QuickModelPanel } from "../components/QuickModelPicker";
import { useText } from "../i18n";
import { gapAfter } from "../i18n/facts";
import { schedulesText } from "../text/schedules";
import { useExperimentalFeature } from "./accountPreferences";
import {
  ModelCatalogFailure,
  ModelPickerSettingsError,
  pickerRoutes,
  useModelPickerServer,
} from "./modelPickerRoutes";
import { usePiModels } from "./PiModels";
import { useQuickModelList } from "./quickModelList";
import {
  routeMetered,
  scheduleModelName,
  scheduleRouteName,
  scheduleSamePlan,
} from "./scheduleModelText";
import type { Schedule, ScheduleModelChoice } from "./schedules";
import { settingsHref } from "./settingsRoute";
import { useClaudeReady } from "./useClaudeReady";

function explicit(model?: string): ListPick | undefined {
  if (!model) return undefined;
  const slash = model.indexOf("/");
  return { provider: model.slice(0, slash), model: model.slice(slash + 1) };
}

const pairOf = (pick: ListPick) => `${pick.provider}/${pick.model}`;

export type SaveChoiceOutcome = { ok: true } | { ok: false; reason: string };

/** A schedule choice, not a change to the conversation or account default.
 * The person changes either the schedule's own model or its fallback here. */
export function ScheduleModelSetting({
  schedule,
  kind = "model",
  busy,
  inherited,
  onClose,
  onSave,
}: {
  schedule: Schedule;
  kind?: "model" | "fallback";
  busy: boolean;
  inherited: ScheduleModelChoice | null | undefined;
  onClose: (refocus?: boolean) => void;
  onSave: (model: string, thinking?: string) => Promise<SaveChoiceOutcome>;
}) {
  const t = useText(schedulesText);
  const quick = useQuickModelList();
  const quickEnabled = useExperimentalFeature("quick-model-choice");
  const fallback = kind === "fallback";
  const { data, error, refresh } = usePiModels();
  const { server, retry } = useModelPickerServer();
  const claudeReady = useClaudeReady(data);
  const [draft, setDraft] = useState<ListPick | null>();
  const [saveError, setSaveError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const root = useRef<HTMLElement>(null);
  const current = fallback ? schedule.fallback_model : schedule.model;
  const picked = draft === undefined ? explicit(current) : (draft ?? undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    refresh();
  }, [refresh]);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (root.current?.contains(target)) return;
      if (
        target.closest(
          '[data-testid="schedule-model-edit"], [data-testid="schedule-fallback-edit"]',
        )
      )
        return;
      onClose(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isImeKey(event) || event.defaultPrevented)
        return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    const element = root.current;
    document.addEventListener("pointerdown", dismiss, true);
    element?.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      element?.removeEventListener("keydown", onEscape);
    };
  }, [onClose]);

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
  const working = busy || saving;
  const selectedMetered = !!picked && routeMetered(picked.provider, routes);
  const selectedRoute = picked
    ? scheduleRouteName(picked.provider, routes)
    : "";
  const ownPair = schedule.model ?? inheritedPair;
  const samePlan =
    fallback && picked ? scheduleSamePlan(ownPair, pairOf(picked), routes) : "";
  const intro = fallback
    ? t.fallbackIntro(scheduleModelName(schedule.model, models))
    : t.modelOnlyHere;
  const choose = (pair: string, thinking?: string) => {
    if (working || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(undefined);
    void onSave(pair, thinking)
      .then((outcome) => {
        savingRef.current = false;
        setSaving(false);
        if (outcome.ok) return;
        setSaveError(outcome.reason);
        setDraft(undefined);
      })
      .catch(() => {
        savingRef.current = false;
        setSaving(false);
        setSaveError(t.failed.other);
        setDraft(undefined);
      });
  };
  return (
    <section
      ref={root}
      className="sc-model-setting"
      data-testid="schedule-model-setting"
      data-kind={kind}
      aria-busy={working}
    >
      <h3 ref={heading} tabIndex={-1}>
        {fallback ? t.chooseFallback : t.chooseModel}
      </h3>
      <p className="sc-note">{intro}</p>
      {saveError ? (
        <p className="md-note" role="alert" data-testid="schedule-model-error">
          {saveError}
        </p>
      ) : null}
      {catalogReady ? (
        <div className="sc-model-choice" data-testid="schedule-model-choice">
          {picked && problem(picked) && (
            <p className="md-note">
              {pairOf(picked)} — {problem(picked)}
            </p>
          )}
          {quickEnabled ? (
            <QuickModelPanel
              quick={quick}
              value={
                picked
                  ? {
                      provider: picked.provider,
                      model: picked.model,
                      thinking: fallback
                        ? schedule.fallback_thinking
                        : schedule.thinking,
                    }
                  : undefined
              }
              onPick={(pick) => choose(pairOf(pick), pick.thinking)}
              unavailable={(provider, model) => {
                if (chatOnly(provider)) return t.chatOnly;
                const pair = `${provider}/${model}`;
                if (blockedPair && pair === blockedPair)
                  return fallback ? t.ownModelConflict : t.fallbackConflict;
                const pick = { provider, model };
                return eligible(pick) ? undefined : t.defaultUnavailable;
              }}
              auto={
                fallback ? (
                  <button
                    type="button"
                    className="qm-row"
                    data-testid="schedule-fallback-none"
                    aria-pressed={!picked}
                    onClick={() => choose("")}
                  >
                    <span className="qm-name">
                      <span>{t.noFallback}</span>
                    </span>
                    {!picked ? <Icon name="check" /> : null}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="qm-row"
                    data-testid="schedule-model-default"
                    aria-pressed={!picked}
                    disabled={!!inheritedReason || inheritedConflict}
                    onClick={() => choose("")}
                  >
                    <span className="qm-name">
                      <span>{defaultLabel}</span>
                      {inheritedReason ||
                      (inheritedConflict ? t.fallbackConflict : "") ? (
                        <span className="qm-sub">
                          {inheritedReason ||
                            (inheritedConflict ? t.fallbackConflict : "")}
                        </span>
                      ) : null}
                    </span>
                    {!picked ? <Icon name="check" /> : null}
                  </button>
                )
              }
              showEnd={false}
              levelNote=""
            />
          ) : (
            <ModelListPicker
              models={models}
              routes={routes}
              ready={ready}
              selected={picked}
              busy={working}
              onSelect={setDraft}
              onActivate={(pick) => choose(pairOf(pick))}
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
                      onActivate: () => choose(""),
                    }
                  : {
                      label: defaultLabel,
                      detail:
                        inheritedReason ||
                        (inheritedConflict ? t.fallbackConflict : ""),
                      selected: !picked,
                      disabled: !!inheritedReason || inheritedConflict,
                      onSelect: () => setDraft(null),
                      onActivate: () => choose(""),
                    }
              }
              showLinks={false}
              nested
            />
          )}
        </div>
      ) : server === null ? (
        <ModelPickerSettingsError retry={retry} />
      ) : error || data?.catalog_status === "unavailable" ? (
        <ModelCatalogFailure />
      ) : (
        <p role="status">{t.modelLoading}</p>
      )}
      {catalogReady && (selectedMetered || samePlan) ? (
        <div className="sc-model-notes" aria-live="polite">
          {selectedMetered ? (
            <p data-testid="schedule-model-metered">
              <strong>{t.meteredNote(selectedRoute)}</strong>{" "}
              {fallback ? t.meteredFallback : t.meteredOwn}
            </p>
          ) : null}
          {samePlan ? (
            <p data-testid="schedule-model-same-plan">
              {t.sameSubscription(samePlan)}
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
          variant="quiet"
          data-testid="schedule-model-close"
          isDisabled={working}
          onPress={() => onClose()}
        >
          {t.closeModel}
        </ControlButton>
      </div>
    </section>
  );
}

```
