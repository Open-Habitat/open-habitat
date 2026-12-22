# components/ChatOnlySubscriptionButton.tsx

Generated from web/src/components/ChatOnlySubscriptionButton.tsx; do not edit.

```tsx
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Tooltip, TooltipTriggerStateContext } from "react-aria-components";
import { useText } from "../i18n";
import { chatOnlyText } from "../text/chatOnly";
import "./ChatOnlySubscriptionButton.css";
import { ControlButton, controlClassName } from "./ControlElements";
import { useExplainState } from "./explainModeState";
import { Icon } from "./Icon";
import { isImeKey } from "./ime";
import tooltipStyles from "./QuickTooltip.module.css";

// One visible frame, two targets: tapping the triangle never opens the key
// dialog. The plan itself is the only tab stop and already describes the limit.
export function ChatOnlySubscriptionButton({
  service,
  name,
  mark,
  isDisabled,
  onPress,
}: {
  service: string;
  name: string;
  mark: ReactNode;
  isDisabled: boolean;
  onPress: () => void;
}) {
  const t = useText(chatOnlyText);
  const { on: explaining } = useExplainState();
  const frame = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const description = useId();
  const [mode, setMode] = useState<"hover" | "focus" | "pressed">();
  const open = !!mode && (!explaining || mode === "pressed");
  const close = () => setMode(undefined);
  const dismissOnBlur = (event: React.FocusEvent<Element>) => {
    if (!frame.current?.contains(event.relatedTarget)) close();
  };

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !frame.current?.contains(event.target) &&
        !tooltip.current?.contains(event.target)
      )
        setMode(undefined);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isImeKey(event)) return;
      setMode(undefined);
      if (
        event.target instanceof Node &&
        frame.current?.contains(event.target)
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("keydown", dismissOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("keydown", dismissOnEscape, true);
    };
  }, [open]);

  return (
    <span
      className="s-ai-chat-only-plan"
      ref={frame}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && !explaining)
          setMode((current) => current ?? "hover");
      }}
      onPointerLeave={() =>
        setMode((current) => (current === "hover" ? undefined : current))
      }
    >
      <ControlButton
        className="s-ai-quick"
        size="row"
        data-testid={`ai-quick-${service}`}
        isDisabled={isDisabled}
        aria-describedby={description}
        onBlur={dismissOnBlur}
        onFocus={(event) => {
          if (!explaining && event.currentTarget.matches(":focus-visible"))
            setMode("focus");
        }}
        onPress={() => {
          close();
          onPress();
        }}
      >
        {mark}
        {name}
      </ControlButton>
      <button
        type="button"
        className={`${controlClassName({ variant: "quiet", size: "row", presentation: "icon" })} s-ai-chat-only-warning`}
        tabIndex={-1}
        data-testid="ai-chat-only-warning"
        aria-label={t.showLimit(name)}
        aria-expanded={open}
        aria-describedby={description}
        onBlur={dismissOnBlur}
        onClick={() =>
          setMode((current) => (current === "pressed" ? undefined : "pressed"))
        }
      >
        <Icon name="warning" />
      </button>
      <span className="ah-sr-only" id={description}>
        {t.limit}
      </span>
      {open && (
        <TooltipTriggerStateContext.Provider
          value={{
            isOpen: true,
            shouldSkipAnimation: true,
            open: () => {},
            close,
          }}
        >
          <Tooltip
            ref={tooltip}
            triggerRef={frame}
            placement="bottom start"
            offset={0}
            className={`${tooltipStyles.tooltip} s-ai-chat-only-tooltip`}
            UNSTABLE_portalContainer={
              frame.current?.closest("main") ?? undefined
            }
          >
            <strong>{t.mark}</strong>
            {t.limit}
          </Tooltip>
        </TooltipTriggerStateContext.Provider>
      )}
    </span>
  );
}

```
