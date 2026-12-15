import { useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { useText } from "../i18n";
import { schedulesText } from "../text/schedules";
import { usePiModels } from "./PiModels";
import {
  type Schedule,
  type ScheduleModelChoice,
  scheduleDefault,
} from "./schedules";
import { settingsHref } from "./settingsRoute";
import { useClaudeReady } from "./useClaudeReady";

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
  const claudeReady = useClaudeReady(data);
  const [picked, setPicked] = useState(schedule.model ?? "");
  const [inherited, setInherited] = useState<ScheduleModelChoice | null>();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    refresh();
  }, [refresh]);
  useEffect(() => {
    const controller = new AbortController();
    setInherited(undefined);
    void scheduleDefault(schedule.id, controller.signal)
      .then((choice) => {
        if (!controller.signal.aborted) setInherited(choice ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setInherited(null);
      });
    return () => controller.abort();
  }, [schedule.id]);
  const restricted = new Set(
    data?.routes
      ?.filter((route) => route.interactive_only)
      .map((route) => route.provider),
  );
  const models = (data?.models ?? []).map((model) => {
    const provider = model.provider ?? "openai-codex";
    return {
      key: `${provider}/${model.id}`,
      label: `${model.name} · ${provider}`,
      reason: restricted.has(provider)
        ? t.chatOnly
        : provider === "claude-bridge" && !claudeReady
          ? t.defaultUnavailable
          : "",
    };
  });
  const ready = !!data?.routes && data.catalog_status !== "unavailable";
  const inheritedKey = inherited
    ? `${inherited.provider}/${inherited.model}`
    : undefined;
  const inheritedReason = !inherited
    ? inherited === undefined
      ? t.modelLoading
      : t.defaultUnknown
    : restricted.has(inherited.provider)
      ? t.chatOnly
      : (models.find((model) => model.key === inheritedKey)?.reason ??
        t.defaultUnavailable);
  const defaultLabel =
    inherited && inheritedKey
      ? t.defaultWith(
          inheritedKey,
          inherited.source === "workspace_default"
            ? t.workspaceModel
            : t.piModel,
        )
      : t.defaultOption;
  const pickedModel = models.find((model) => model.key === picked);
  const canSave =
    ready && (picked ? pickedModel?.reason === "" : !inheritedReason);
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
      {ready ? (
        <label className="ah-field">
          <span className="ah-field-label">{t.facts.model}</span>
          <select
            className="ah-native-select"
            data-testid="schedule-model-choice"
            value={picked}
            disabled={busy}
            onChange={(event) => setPicked(event.target.value)}
          >
            <option value="" disabled={!!inheritedReason}>
              {defaultLabel}
              {inheritedReason ? ` — ${inheritedReason}` : ""}
            </option>
            {picked && !pickedModel ? (
              <option value={picked} disabled>
                {picked}
              </option>
            ) : null}
            {models.map(({ key, label, reason }) => (
              <option key={key} value={key} disabled={!!reason}>
                {label}
                {reason ? ` — ${reason}` : ""}
              </option>
            ))}
          </select>
        </label>
      ) : error || data ? (
        <ServiceFailureRow
          status="info"
          announce="status"
          message={t.modelLoadFailed}
        />
      ) : (
        <p role="status">{t.modelLoading}</p>
      )}
      {ready && !models.some((model) => !model.reason) ? (
        <p>
          {t.noEligibleModel}{" "}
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
          onPress={() => onSave(picked)}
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
