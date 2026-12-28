# components/composer/AttachmentGuidePin.tsx

Generated from web/src/components/composer/AttachmentGuidePin.tsx; do not edit.

```tsx
import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import type { AttachmentGuide } from "../../app/useAttachmentGuide";
import { formatNumber, useText } from "../../i18n";
import { agentShowText } from "../../text/agentShow";
import { ControlButton } from "../ControlElements";
import { useExplainState } from "../explainModeState";
import { isImeKey } from "../ime";
import { PinnedNote } from "../PinnedNote";
import { usePinned } from "../pinnedState";

const steps = {
  attach: { number: 1, control: "attach-file" },
  write: { number: 2, control: "message-input" },
  send: { number: 3, control: "send" },
} as const;
type Step = keyof typeof steps;

function Stop({ onPress }: { onPress: () => void }) {
  const t = useText(agentShowText);
  return (
    <ControlButton
      size="inline"
      data-testid="agent-guide-stop"
      onPress={onPress}
    >
      {t.stop}
    </ControlButton>
  );
}

/** Subsequent steps use the short closing frame. PinnedNote plays it only
 * once the real control is in view, without moving focus. */
function TaskStepNote({
  root,
  step,
  stop,
  lost,
  onLost,
}: {
  root: RefObject<HTMLElement | null>;
  step: Step;
  stop: () => void;
  lost: boolean;
  onLost: (lost: boolean) => void;
}) {
  const t = useText(agentShowText);
  const { control, number } = steps[step];
  const { name, instruction } = t.steps[step];
  const count = t.count(formatNumber(number), formatNumber(3));
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setTarget(
      root.current?.querySelector<HTMLElement>(`[data-testid="${control}"]`) ??
        null,
    );
  });
  return (
    <>
      {target && !lost ? (
        <PinnedNote
          el={target}
          name={name}
          count={<span>{count}</span>}
          foot={<Stop onPress={stop} />}
          keepClear={root.current ?? undefined}
          motion={step === "attach" ? undefined : { near: true }}
          onClose={stop}
          onLost={() => onLost(true)}
        >
          {instruction}
        </PinnedNote>
      ) : (
        <div data-testid="agent-guide-away">
          <span>{t.showStepHint}</span>{" "}
          {target && (
            <ControlButton
              size="inline"
              data-testid="agent-guide-show-step"
              onPress={() => {
                target.scrollIntoView({ block: "nearest", inline: "nearest" });
                onLost(false);
              }}
            >
              {t.showStep}
            </ControlButton>
          )}{" "}
          <Stop onPress={stop} />
        </div>
      )}
    </>
  );
}

export function AttachmentGuidePin({
  guide,
  root,
  pickerOpen,
  uploading,
  uploadFailed,
  hasAttachment,
  hasQuestion,
  blocked,
  hidden,
}: {
  guide?: AttachmentGuide;
  root: RefObject<HTMLElement | null>;
  pickerOpen: boolean;
  uploading: boolean;
  uploadFailed: boolean;
  hasAttachment: boolean;
  hasQuestion: boolean;
  blocked?: string;
  hidden?: boolean;
}) {
  const t = useText(agentShowText);
  const explain = useExplainState().on;
  const { held } = usePinned();
  const stop = guide?.stop;
  const [lostAt, setLostAt] = useState<string>();
  useEffect(() => {
    if (!stop || pickerOpen || explain || held || hidden) return;
    const esc = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        isImeKey(event) ||
        event.defaultPrevented ||
        (event.target instanceof Element &&
          event.target.closest(
            '.ah-terminal-surface, .sb-viewer, [aria-modal="true"]',
          ))
      )
        return;
      // The guide is the current layer. In the message field Esc would
      // otherwise try to interrupt the agent; closing help must not do that.
      event.preventDefault();
      event.stopPropagation();
      stop();
    };
    document.addEventListener("keydown", esc, true);
    return () => document.removeEventListener("keydown", esc, true);
  }, [stop, pickerOpen, explain, held, hidden]);

  const status = pickerOpen
    ? t.picking
    : guide?.outcome === "pending"
      ? t.sending
      : guide?.outcome === "rejected"
        ? guide.reason || t.sendFailed
        : guide?.outcome === "uncertain"
          ? t.sendUncertain
          : uploadFailed
            ? t.uploadFailed
            : uploading
              ? t.uploading
              : blocked;
  const step = !hasAttachment ? "attach" : !hasQuestion ? "write" : "send";
  const visible = stop && !explain && !held && !hidden;
  const key = `${guide?.id}:${step}`;
  const lost = lostAt === key;
  const { name, instruction } = t.steps[step];
  const count = t.count(formatNumber(steps[step].number), formatNumber(3));
  return (
    <>
      <span
        className="ah-visually-hidden"
        role="status"
        data-testid="agent-guide-step-announcement"
      >
        {visible &&
          (status ??
            (lost
              ? t.showStepHint
              : t.announcement(count, name, instruction, t.escape)))}
      </span>
      {visible &&
        (status ? (
          <div data-testid="agent-guide-waiting">
            <span>{status}</span> {!pickerOpen && <Stop onPress={stop} />}
          </div>
        ) : (
          <TaskStepNote
            key={key}
            root={root}
            step={step}
            stop={stop}
            lost={lost}
            onLost={(value) => setLostAt(value ? key : undefined)}
          />
        ))}
    </>
  );
}

```
