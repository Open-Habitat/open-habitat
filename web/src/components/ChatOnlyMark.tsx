import { useText } from "../i18n";
import { gapAfter } from "../i18n/facts";
import { chatOnlyText } from "../text/chatOnly";
import "./ChatOnlyMark.css";

export function ChatOnlyMark() {
  const t = useText(chatOnlyText);
  return (
    <span className="ah-chat-only" data-testid="ai-interactive-only">
      {t.mark}
    </span>
  );
}

export function ChatOnlyUses() {
  const t = useText(chatOnlyText);
  return (
    <div className="s-desc" data-testid="chat-only-uses">
      <strong>{t.uses}</strong>
      {gapAfter(t.uses)}
      <ChatOnlyMark />
      <ul>
        <li>{t.chat}</li>
        <li>{t.schedules}</li>
        <li>{t.workers}</li>
        <li>{t.helpers}</li>
      </ul>
    </div>
  );
}
