import { Surface } from "./Surface";
import "./Multiplayer.css";
import { createContext, type ReactNode, useContext, useState } from "react";
import { type GuestHeld, initials, personHue } from "../app/multiplayer";
import { useText } from "../i18n";
import { conversationText } from "../text/conversation";
import { multiplayerText } from "../text/multiplayer";

// The pieces of a shared conversation (ADR 0038) that every view draws the
// same way: a person's avatar with their colour, a participant's attributed
// message and Habitat's lines. What they say comes from the daemon's typed
// history facts; nothing here decides who wrote what.

/** A participant's view of another person's conversation: who is viewing
 * (their own messages say "Sinä"), whose conversation it is (the owner's
 * messages carry the owner's name), and where its long blocks are read: the
 * share's own route, never the owner's. Absent in the owner's views. */
export type SharedView = {
  subject: string;
  owner: string;
  share: string;
  agentId: string;
  revision: string;
};
export const SharedViewer = createContext<SharedView | undefined>(undefined);

export type ParticipantMessageFact = {
  message_id: string;
  subject: string;
  display_name: string;
  role: "participant" | "full_rights";
  text: string;
};
export type ConversationLineFact = {
  line_id: string;
  kind: "membership" | "continue" | "declined" | "process_stopped";
  event?: "joined" | "full_rights_given" | "full_rights_taken" | "removed";
  mode?: "tools" | "approve_each";
  request?: string;
  /** process_stopped: the stopped process's command, as the daemon has it. */
  command?: string;
  subject: string;
  display_name: string;
};

const githubAvatar = /^https:\/\/avatars\.githubusercontent\.com\//;

export function PersonAvatar({
  subject,
  name,
  avatarUrl,
  presence,
}: {
  subject: string;
  name: string;
  avatarUrl?: string;
  /** here: present now; invited: not joined yet (a dashed ring). */
  presence?: "here" | "away" | "invited";
}) {
  const [failed, setFailed] = useState("");
  const picture =
    !!avatarUrl && avatarUrl !== failed && githubAvatar.test(avatarUrl);
  return (
    <span
      className="ah-mp-avatar"
      data-presence={presence}
      style={{ "--ah-mp-hue": personHue(subject) } as React.CSSProperties}
      aria-hidden="true"
    >
      {picture ? (
        /* biome-ignore lint/a11y/noNoninteractiveElementInteractions: Image load failure swaps to the initials. */
        <img
          src={avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(avatarUrl ?? "")}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function ParticipantMessage({
  fact,
  at,
  children,
}: {
  fact: ParticipantMessageFact;
  at?: string;
  children?: ReactNode;
}) {
  const t = useText(multiplayerText);
  const viewer = useContext(SharedViewer);
  const own = viewer?.subject === fact.subject;
  return (
    <article
      className={`ah-message ah-mp-message${own ? "" : " ah-message-other-human"}`}
      data-testid="participant-message"
      data-subject={fact.subject}
      data-message-id={fact.message_id}
    >
      <header>
        <PersonAvatar subject={fact.subject} name={fact.display_name} />
        <strong>
          {own ? `${fact.display_name} (${t.you})` : fact.display_name}
        </strong>
        <span className="ah-mp-role" data-role={fact.role}>
          {t.roles[fact.role]}
        </span>
        {at ? <time>{at}</time> : null}
      </header>
      <div className="ah-prose">
        {fact.text ? <p className="ah-mp-text">{fact.text}</p> : null}
        {children}
      </div>
    </article>
  );
}

export function QueuedParticipantMessage({
  message,
  children,
}: {
  message: GuestHeld;
  children?: ReactNode;
}) {
  const t = useText(multiplayerText);
  const conversation = useText(conversationText);
  return (
    <div
      className="ah-mp-held"
      data-testid="shared-held"
      data-message-id={message.message_id}
      data-state={message.state}
    >
      <p>
        <strong>
          {message.display_name} ·{" "}
          {message.state === "undelivered"
            ? conversation.undelivered
            : message.state === "delivering"
              ? t.delivering
              : t.heldTitle}
        </strong>
        {message.text ? `: ${message.text}` : ""}
      </p>
      {message.image ? (
        <img
          className="ah-history-image"
          loading="lazy"
          alt={t.queuedImage}
          src={`data:${message.image.media_type};base64,${message.image.data}`}
        />
      ) : null}
      {children}
    </div>
  );
}

export function ConversationLine({ fact }: { fact: ConversationLineFact }) {
  const t = useText(multiplayerText);
  const viewer = useContext(SharedViewer);
  const name = fact.display_name;
  const text =
    fact.kind === "process_stopped"
      ? !viewer
        ? t.lines.processStopped(fact.command ?? "", name)
        : viewer.subject === fact.subject
          ? t.lines.processStoppedYours(viewer.owner, fact.command ?? "")
          : t.lines.processStoppedOther(viewer.owner, fact.command ?? "", name)
      : fact.kind === "membership"
        ? fact.event
          ? t.lines[fact.event](name)
          : ""
        : fact.kind === "declined"
          ? t.lines.declined(name)
          : fact.mode === "approve_each"
            ? t.lines.continueEach(name)
            : t.lines.continueTools(name);
  return (
    <p
      className="ah-mp-line"
      role="note"
      data-testid="habitat-line"
      data-kind={fact.kind}
      data-event={fact.event}
    >
      <span className="ah-mp-line-mark" aria-hidden="true" />
      {text}
    </p>
  );
}

/** A card in the conversation that only its owner acts on. */
export function SharedCard({
  testId,
  title,
  subtitle,
  children,
  actions,
  tone = "neutral",
  subject,
  state,
}: {
  testId: string;
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  tone?: "neutral" | "attention";
  /** The person the card is about. */
  subject?: string;
  state?: string;
}) {
  return (
    <Surface
      as="section"
      state={tone === "attention" ? "attention" : undefined}
      className="ah-mp-card"
      data-testid={testId}
      data-tone={tone}
      data-subject={subject}
      data-state={state}
      aria-label={title}
    >
      <h3>{title}</h3>
      {subtitle ? <p className="ah-mp-card-sub">{subtitle}</p> : null}
      {children}
      {actions ? <div className="ah-mp-card-actions">{actions}</div> : null}
    </Surface>
  );
}
