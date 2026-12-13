# components/ComposerModelPicker.tsx

Generated from web/src/components/ComposerModelPicker.tsx; do not edit.

```tsx
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { ModelChip } from "./ModelChip";
import type { ModelChoice } from "./ModelPicker";
import "./ModelPicker.css";
import { textNow } from "../i18n";
import { conversationFrameText } from "../text/conversationFrame";
import { isImeKey } from "./ime";

/** A native disclosure: outside pointers dismiss without stealing their focus. */
export function ComposerModelPicker({
  thinking,
  models,
  model,
  chatOnly,
  children,
  commitOnClose,
}: {
  thinking?: string;
  models?: ModelChoice[];
  model?: string;
  chatOnly?: boolean;
  children: (close: () => void) => ReactNode;
  commitOnClose?: RefObject<(() => void) | null>;
}) {
  const picker = useRef<HTMLDetailsElement>(null);
  const dismiss = useCallback(
    (restoreFocus: boolean) => {
      const element = picker.current;
      if (!element?.open) return;
      element.open = false;
      commitOnClose?.current?.();
      if (restoreFocus) element.querySelector("summary")?.focus();
    },
    [commitOnClose],
  );
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const element = picker.current;
      if (element?.open && !event.composedPath().includes(element))
        dismiss(false);
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [dismiss]);
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape dismisses the native disclosure and restores its trigger focus.
    <details
      className="md-empty-picker"
      ref={picker}
      onClick={(event) => {
        const summary = event.currentTarget.querySelector("summary");
        if (
          event.currentTarget.open &&
          summary &&
          event.nativeEvent.composedPath().includes(summary)
        ) {
          event.preventDefault();
          dismiss(true);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isImeKey(event)) {
          event.stopPropagation();
          dismiss(true);
        }
      }}
    >
      <ModelChip
        as="summary"
        data-testid="composer-model-picker"
        model={model}
        thinking={thinking}
        models={models}
        chatOnly={chatOnly}
        className="md-pill"
        aria-label={textNow(conversationFrameText).newConversationModel}
      />
      <div className="md-pop md-pop-up" data-testid="composer-model-menu">
        {children(() => dismiss(true))}
      </div>
    </details>
  );
}

```
