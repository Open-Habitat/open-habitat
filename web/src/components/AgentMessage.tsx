import { createContext, useContext, useId, useState } from "react";
import { Link } from "react-router";
import { useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { agentMessageText } from "../text/agentMessage";
import { MessageTime } from "./ConversationTimes";
import { messageClock } from "./conversationTimes";
import { Icon } from "./Icon";
import { Markdown } from "./Markdown";
import { SharedViewer } from "./Multiplayer";
import { quotePlain } from "./ReplyQuote";
import "./AgentMessage.css";

// The received letter and the sent work row read the daemon's typed
// history facts, not the command line. Both link to the same message in
// the other conversation when the viewer is allowed to open it.

/** history.schema.json#/$defs/agentQuote */
export type AgentQuoteFact = {
  message_id: string;
  from_agent_id?: string | null;
  excerpt: string;
};
/** history.schema.json#/$defs/agentMessage: a message another agent of the
 * person sent here. */
export type AgentMessageFact = {
  message_id: string;
  from_agent_id?: string | null;
  title?: string;
  workspace_id?: string;
  quote?: AgentQuoteFact;
};
/** history.schema.json#/$defs/sentAgentMessage: a message this
 * conversation's agent sent. */
export type SentAgentMessageFact = {
  message_id: string;
  to?: string;
  title?: string;
  workspace_id?: string;
  delivery: "send" | "steer" | "follow-up";
  state: "pending" | "held";
  text: string;
  text_truncated?: boolean;
  quote?: AgentQuoteFact;
};

/** What the app knows of the person's other conversations and how a quote
 * finds its original. Absent outside a live conversation: names then come
 * from the facts, and a quote does not jump. */
export type AgentMessageControl = {
  /** The conversation's current rail row, when it still exists. */
  peer: (agentId: string) => { title: string; workspaceId: string } | undefined;
  onJump: (messageId: string) => void;
  isWithdrawn?: (to: string, messageId: string) => boolean;
};
export const AgentMessageContext = createContext<
  AgentMessageControl | undefined
>(undefined);

/** The quoted message, when it is in this conversation: sent by this
 * agent (self) or received from peerId, saved at `at`. */
export type QuotedMessage = {
  self?: boolean;
  peerId?: string | null;
  title?: string;
  at?: number;
};

type AgentMessageProps = {
  messageId: string;
  /** The other conversation; null for an agent outside the person's
   * conversations, undefined when the participant's read leaves it out. */
  peerId?: string | null;
  peerTitle?: string;
  peerWorkspace?: string;
  at?: number;
  text: string;
  truncated?: boolean;
  quote?: AgentQuoteFact;
  quoted?: QuotedMessage;
  /** The quoted message is directly above this block. */
  hideQuote?: boolean;
};

function usePeer({
  messageId,
  peerId,
  peerTitle,
  peerWorkspace,
}: AgentMessageProps) {
  const t = useText(agentMessageText);
  const control = useContext(AgentMessageContext);
  const shared = useContext(SharedViewer);
  const row = peerId && !shared ? control?.peer(peerId) : undefined;
  const name = shared
    ? t.ownersOther
    : peerId === null
      ? t.outside
      : (row?.title ?? peerTitle ?? t.ownersOther);
  const workspace = row?.workspaceId ?? peerWorkspace;
  const href =
    !shared && peerId && workspace
      ? `/workspaces/${workspace}?conversation=${peerId}&message=${messageId}`
      : undefined;
  return { name, href };
}

function AgentMessageBody({
  text,
  truncated,
  quote,
  quoted,
  hideQuote,
}: AgentMessageProps) {
  const t = useText(agentMessageText);
  const control = useContext(AgentMessageContext);
  const shared = useContext(SharedViewer);
  const who = !quoted
    ? undefined
    : quoted.self
      ? t.thisAgent
      : shared
        ? t.ownersOther
        : quoted.peerId === null
          ? t.outside
          : ((quoted.peerId
              ? control?.peer(quoted.peerId)?.title
              : undefined) ?? quoted.title);
  const quoteLabel = t.quote(
    who,
    quoted?.at === undefined ? undefined : messageClock(quoted.at),
  );
  const quoteBody = quote ? (
    <>
      <Icon name="reply" />
      <span className="ah-agent-quote-text">{quotePlain(quote.excerpt)}</span>
    </>
  ) : null;
  return (
    <div className="ah-prose">
      {quote && !hideQuote ? (
        control ? (
          <button
            type="button"
            className="ah-agent-quote"
            data-testid="agent-letter-quote"
            data-quote={quote.message_id}
            aria-label={quoteLabel}
            onClick={() => control.onJump(quote.message_id)}
          >
            {quoteBody}
          </button>
        ) : (
          <div
            className="ah-agent-quote"
            data-testid="agent-letter-quote"
            data-quote={quote.message_id}
            role="note"
            aria-label={quoteLabel}
          >
            {quoteBody}
          </div>
        )
      ) : null}
      <Markdown text={truncated ? `${text} …` : text} />
    </div>
  );
}

export function AgentLetter(props: AgentMessageProps) {
  const t = useText(agentMessageText);
  const { name, href } = usePeer(props);
  return (
    <article
      className="ah-message ah-agent-letter ah-agent-letter-in"
      data-testid="agent-letter"
      data-agent-message={props.messageId}
      aria-label={t.from(name)}
    >
      <header>
        <strong className="ah-agent-letter-from">
          <Icon name="agent" />
          {href ? (
            <Link to={href} data-testid="agent-letter-peer">
              {name}
            </Link>
          ) : (
            <span data-testid="agent-letter-peer">{name}</span>
          )}
        </strong>
        {props.at !== undefined ? <MessageTime at={props.at} /> : null}
      </header>
      <AgentMessageBody {...props} />
    </article>
  );
}

export function SentAgentMessageRow({
  state,
  delivery,
  ...props
}: AgentMessageProps & Pick<SentAgentMessageFact, "state" | "delivery">) {
  const t = useText(agentMessageText);
  const { name, href } = usePeer(props);
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const controls = useContext(AgentMessageContext);
  const shared = useContext(SharedViewer);
  const withdrawn =
    !shared &&
    props.peerId &&
    controls?.isWithdrawn?.(props.peerId, props.messageId);
  // Otherwise the receipt describes admission, not what the recipient has since read.
  const status = withdrawn
    ? "withdrawn"
    : state === "held"
      ? "held"
      : delivery === "follow-up"
        ? "queued"
        : "sent";
  const preview = quotePlain(props.text.trimStart().split(/\r?\n/, 1)[0]);
  return (
    <article
      className="ah-agent-sent"
      data-testid="agent-sent-row"
      data-agent-message={props.messageId}
      aria-label={t.to(name)}
    >
      <div className="ah-agent-sent-head">
        <div className="ah-agent-sent-action">
          <button
            type="button"
            data-testid="agent-sent-toggle"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen(!open)}
          >
            <Icon name="forward" />
            {t.sentAction}
          </button>
          <Icon name="arrowUp" className="ah-agent-sent-direction" />
          {href && !withdrawn ? (
            <Link to={href} data-testid="agent-sent-peer">
              {name}
            </Link>
          ) : (
            <span data-testid="agent-sent-peer">{name}</span>
          )}
        </div>
        <span className="ah-agent-sent-meta">
          {props.at !== undefined ? (
            <>
              <MessageTime at={props.at} />
              {factSeparator()}
            </>
          ) : null}
          <span
            data-testid="agent-sent-state"
            data-status={status}
            className="ah-agent-sent-state"
          >
            <Icon
              name={
                status === "withdrawn"
                  ? "cross"
                  : status === "sent"
                    ? "arrowUp"
                    : "queue"
              }
            />
            {t.status[status]}
          </span>
        </span>
        {!open && preview ? (
          <span className="ah-agent-sent-preview">{preview}</span>
        ) : null}
      </div>
      <div id={bodyId} hidden={!open} className="ah-agent-sent-body">
        {open ? <AgentMessageBody {...props} /> : null}
      </div>
    </article>
  );
}
