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

/** A schedule choice, not a change to the conversation or account default. */
export function ScheduleModelSetting({
  schedule,
  busy,
  onClose,
  onSave,
}: {
  schedule: Schedule;
  busy: boolean;
  onClose: () => void;
  onSave: (model: string) => void;
}) {
  const t = useText(schedulesText);
  const { data, error, refresh } = usePiModels();
  const { server, retry } = useModelPickerServer();
  const claudeReady = useClaudeReady(data);
  const [draft, setDraft] = useState<ListPick | null>();
  const picked =
    draft === undefined ? explicit(schedule.model) : (draft ?? undefined);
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
  const inheritedReason = !inherited
    ? inherited === undefined
      ? t.modelLoading
      : t.defaultUnknown
    : chatOnly(inherited.provider)
      ? t.chatOnly
      : eligible(inherited)
        ? ""
        : t.defaultUnavailable;
  const defaultLabel = inherited
    ? t.defaultWith(
        `${inherited.provider}/${inherited.model}`,
        inherited.source === "workspace_default" ? t.workspaceModel : t.piModel,
      )
    : t.defaultOption;
  const catalogReady =
    !!data && !!server && data.catalog_status !== "unavailable";
  const canSave =
    catalogReady && (picked ? eligible(picked) : !inheritedReason);
  return (
    <section
      className="sc-model-setting"
      data-testid="schedule-model-setting"
      aria-busy={busy}
    >
      <h3 ref={heading} tabIndex={-1}>
        {t.chooseModel}
      </h3>
      <p className="sc-note">{t.modelOnlyHere}</p>
      {catalogReady ? (
        <div className="sc-model-choice" data-testid="schedule-model-choice">
          {picked && !eligible(picked) && (
            <p className="md-note">
              {picked.provider}/{picked.model} —{" "}
              {chatOnly(picked.provider) ? t.chatOnly : t.defaultUnavailable}
            </p>
          )}
          <ModelListPicker
            models={models}
            routes={routes}
            ready={ready}
            selected={picked}
            busy={busy}
            onSelect={setDraft}
            unavailable={(m) =>
              chatOnly(routeOf(m.provider)) ? t.chatOnly : undefined
            }
            auto={{
              label: defaultLabel,
              detail: inheritedReason,
              selected: !picked,
              disabled: !!inheritedReason,
              onSelect: () => setDraft(null),
            }}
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
          onPress={() =>
            onSave(picked ? `${picked.provider}/${picked.model}` : "")
          }
        >
          {t.saveModel}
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
