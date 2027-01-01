# components/conversationEndKeys.ts

Generated from web/src/components/conversationEndKeys.ts; do not edit.

```tsx
import { isMac } from "./altKey";

export const startKeyHint = isMac ? "⌘↑" : "Ctrl+Home";
export const endKeyHint = isMac ? "⌘↓" : "Ctrl+End";
export const endKeyAria = isMac ? "Meta+ArrowDown" : "Control+End";
export const conversationEndsAria = `${isMac ? "Meta+ArrowUp" : "Control+Home"} ${endKeyAria}`;

// Leave VoiceOver's modifiers, text selection and browser tab navigation alone.
export function conversationEndKey(event: KeyboardEvent, mac = isMac) {
  if (
    event.altKey ||
    event.shiftKey ||
    event.metaKey !== mac ||
    event.ctrlKey === mac
  )
    return;
  if (event.code === (mac ? "ArrowUp" : "Home")) return "start";
  if (event.code === (mac ? "ArrowDown" : "End")) return "end";
}

```
