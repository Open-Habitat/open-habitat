import "./DefaultModelConsequences.css";
import { useId, useLayoutEffect, useRef } from "react";
import { useText } from "../i18n";
import { defaultModelConsequencesText } from "../text/defaultModelConsequences";
import { ControlButton } from "./ControlElements";

export type ScheduleImpact = { id: string; name: string } & (
  | { kind: "own" | "workspace"; model: string }
  | { kind: "inherits"; next?: string }
  | { kind: "blocked" | "paused" }
);

export function DefaultModelConsequences({
  model,
  schedules,
  summary = false,
  busy,
  onOpen,
  onConfirm,
  onCancel,
}: {
  model: string;
  schedules: ScheduleImpact[] | "loading" | "unavailable";
  summary?: boolean;
  busy?: boolean;
  onOpen: (id: string) => void;
  onConfirm?: () => void;
  onCancel?: () => void;
}) {
  const t = useText(defaultModelConsequencesText);
  const heading = useId();
  const section = useRef<HTMLElement>(null);
  const reviewing = !!onConfirm;
  useLayoutEffect(() => {
    // The confirmation replaces the picker and its focused radio.
    if (reviewing) section.current?.focus();
  }, [reviewing]);
  const detail = (s: ScheduleImpact) => {
    switch (s.kind) {
      case "own":
        return t.own(s.model);
      case "workspace":
        return t.workspace(s.model);
      case "paused":
        return t.already;
      case "blocked":
        return t.blocked;
      case "inherits":
        return s.next ? t.next(s.next) : t.inherited;
    }
  };
  const shown = Array.isArray(schedules)
    ? schedules.filter(
        (s) => !summary || s.kind === "inherits" || s.kind === "blocked",
      )
    : schedules;
  if (summary && (!Array.isArray(shown) || !shown.length)) return null;
  return (
    <section
      ref={section}
      tabIndex={reviewing ? -1 : undefined}
      className="dm-consequences"
      data-testid={
        summary ? "default-model-impact-summary" : "default-model-impact"
      }
      aria-labelledby={heading}
    >
      <strong id={heading}>{summary ? t.schedules : t.title(model)}</strong>
      {!summary && <p>{t.lead}</p>}
      {Array.isArray(shown) ? (
        shown.length ? (
          <ul aria-label={t.schedules}>
            {shown.map((s) => (
              <li
                key={s.id}
                data-testid={`default-model-schedule-${s.id}`}
                data-impact={s.kind}
              >
                <div>
                  <strong>{s.name}</strong>
                  <p>{detail(s)}</p>
                </div>
                {(s.kind === "inherits" || s.kind === "blocked") && (
                  <ControlButton
                    variant="quiet"
                    size="row"
                    data-testid="default-model-open-schedule"
                    onPress={() => onOpen(s.id)}
                  >
                    {t.open}
                  </ControlButton>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>{t.none}</p>
        )
      ) : (
        <p role="status">{shown === "loading" ? t.loading : t.unavailable}</p>
      )}
      {!summary && (
        <>
          <p>{t.workers}</p>
          <p>{t.helpers}</p>
        </>
      )}
      {onConfirm && (
        <div className="dm-impact-actions">
          <ControlButton
            variant="quiet"
            size="row"
            data-testid="default-model-impact-cancel"
            onPress={onCancel}
            isDisabled={busy}
          >
            {t.cancel}
          </ControlButton>
          <ControlButton
            variant="primary"
            size="row"
            data-testid="default-model-impact-confirm"
            onPress={onConfirm}
            isDisabled={busy || schedules === "loading"}
          >
            {t.confirm}
          </ControlButton>
        </div>
      )}
    </section>
  );
}
