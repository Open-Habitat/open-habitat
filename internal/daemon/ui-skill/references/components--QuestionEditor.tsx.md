# components/QuestionEditor.tsx

Generated from web/src/components/QuestionEditor.tsx; do not edit.

```tsx
import { liveText } from "../i18n";
import { conversationText } from "../text/conversation";
import { isImeKey } from "./ime";
import { TextArea } from "./Primitives";

const txt = liveText(conversationText);

export function QuestionEditor({
  value,
  prefillTruncated,
  onChange,
  onSend,
  onCancel,
}: {
  value: string;
  prefillTruncated?: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  onCancel: () => void;
}) {
  return (
    <TextArea
      data-testid="question-editor"
      label={txt.answer}
      value={value}
      availability={
        prefillTruncated
          ? { state: "read_only", reason: txt.editorPrefillTruncated }
          : undefined
      }
      onChange={onChange}
      onKeyDown={(event) => {
        if (event.defaultPrevented || isImeKey(event)) return;
        if (event.code === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        } else if (
          (event.code === "Enter" || event.code === "NumpadEnter") &&
          (event.ctrlKey || event.metaKey) &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.preventDefault();
          event.stopPropagation();
          onSend();
        }
      }}
    />
  );
}

```
