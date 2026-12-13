# app/ConversationModelChip.tsx

Generated from web/src/app/ConversationModelChip.tsx; do not edit.

```tsx
import { useLayoutEffect, useRef, useState } from "react";
import { useOverlayPosition } from "react-aria";
import { useConversationPane } from "../components/ConversationFrame";
import { isImeKey } from "../components/ime";
import { ModelChip, modelSummary } from "../components/ModelChip";
import type { ModelChoice } from "../components/ModelPicker";
import { ConversationModelInfo } from "./PiModelSelector";

function phoneFacts(chip: Element | null) {
  const facts = chip
    ?.closest("header")
    ?.querySelector<HTMLElement>(".ah-phone-facts");
  return facts?.getClientRects().length ? facts : undefined;
}

/** A read-only disclosure; the composer's model and thinking picker is separate. */
export function ConversationModelChip({
  model,
  thinking,
  models,
  chatOnly,
}: {
  model?: string;
  thinking?: string;
  models?: ModelChoice[];
  chatOnly?: boolean;
}) {
  const { boundaryElement, containerPadding, maxWidth } = useConversationPane();
  const [open, setOpen] = useState(false);
  const targetRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const { overlayProps, updatePosition } = useOverlayPosition({
    isOpen: open,
    targetRef,
    overlayRef,
    boundaryElement,
    containerPadding,
    placement: "bottom start",
    offset: 8,
    getTargetRect: (chip) =>
      phoneFacts(chip)?.getBoundingClientRect() ?? chip.getBoundingClientRect(),
  });
  useLayoutEffect(() => {
    // A rail or editor resize moves the anchor without resizing the window.
    if (open && maxWidth !== undefined) updatePosition();
  }, [open, updatePosition, maxWidth]);
  useLayoutEffect(() => {
    if (open && phoneFacts(targetRef.current))
      overlayRef.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape closes the native disclosure.
    <details
      className="md-chip-picker"
      onToggle={(event) => {
        targetRef.current = event.currentTarget.querySelector("summary");
        setOpen(event.currentTarget.open);
      }}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          isImeKey(event) ||
          !event.currentTarget.open
        )
          return;
        event.currentTarget.open = false;
        setOpen(false);
        (phoneFacts(targetRef.current) ?? targetRef.current)?.focus();
      }}
    >
      <ModelChip
        as="summary"
        data-testid="conversation-model"
        compact
        model={model}
        thinking={thinking}
        models={models}
        chatOnly={chatOnly}
        aria-label={modelSummary(model, thinking, models)}
      />
      {open ? (
        <div
          className="md-info-pop"
          ref={overlayRef}
          style={{
            ...overlayProps.style,
            // Keep the inline disclosure in viewport coordinates, like the
            // portaled overlays, so chip and boundary use the same origin.
            position: "fixed",
            maxWidth,
            zIndex: undefined,
          }}
          tabIndex={-1}
        >
          <ConversationModelInfo model={model} thinking={thinking} />
        </div>
      ) : null}
    </details>
  );
}

```
