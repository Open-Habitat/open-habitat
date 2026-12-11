import { useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { useText } from "../i18n";
import { offlineWorkText } from "../text/offlineWork";
import { remove, useOutbox } from "./outbox";

// What the failed landing shows of the person's own writing when the page was
// opened without a connection: the messages waiting in the outbox and the
// unfinished draft of this conversation, from this device only. It reads and
// edits local storage and sends nothing; the conversation view sends the
// outbox once the page has reached the host and confirmed who is signed in.
export function OfflineWork({
  identity,
  conversation,
}: {
  identity: string;
  conversation: string;
}) {
  const t = useText(offlineWorkText);
  const waiting = useOutbox(identity, conversation);
  const draftKey = `nah:${identity}:draft:${conversation}`;
  const [draft, setDraft] = useState(
    () => sessionStorage.getItem(draftKey)?.trim() ?? "",
  );
  if (!waiting.length && !draft) return null;
  return (
    <section className="ah-landing-work" data-testid="offline-work">
      {waiting.length ? (
        <>
          <h3>{t.waitingTitle}</h3>
          <div className="ah-landing-work-note">{t.waitingNote}</div>
          <ul>
            {waiting.map((item) => (
              <li key={item.command_id} data-testid="offline-waiting">
                <span className="ah-landing-work-text">{item.text}</span>
                <ControlButton
                  data-testid="offline-edit"
                  size="inline"
                  variant="secondary"
                  onPress={() => {
                    // Back to the field, ahead of what is already there.
                    const taken = remove(
                      identity,
                      conversation,
                      item.command_id,
                    );
                    if (!taken) return;
                    const field = sessionStorage.getItem(draftKey) ?? "";
                    const next = field.trim()
                      ? `${taken.text}\n\n${field}`
                      : taken.text;
                    sessionStorage.setItem(draftKey, next);
                    setDraft(next.trim());
                  }}
                >
                  {t.edit}
                </ControlButton>
                <ControlButton
                  data-testid="offline-cancel"
                  size="inline"
                  variant="secondary"
                  onPress={() =>
                    remove(identity, conversation, item.command_id)
                  }
                >
                  {t.cancel}
                </ControlButton>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {draft ? (
        <>
          <h3>{t.draftTitle}</h3>
          <div className="ah-landing-work-text" data-testid="offline-draft">
            {draft}
          </div>
        </>
      ) : null}
    </section>
  );
}
