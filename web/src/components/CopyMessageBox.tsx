import { useState } from "react";
import { liveText } from "../i18n";
import { copyMessageText } from "../text/copyMessage";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import "./CopyMessageBox.css";

const txt = liveText(copyMessageText);

export type CopyMessage = { head: string; url?: string; tail?: string };

/** The text as it will be copied, with its link whole. */
export const wholeCopyMessage = (m: CopyMessage) =>
  m.head + (m.url ?? "") + (m.tail ?? "");

/** Split a message's text around the first line that is only a web link, so
 * the eye sees one shortened line while copy keeps the whole address. */
export function splitCopyMessage(raw: string): CopyMessage {
  const text = raw.endsWith("\r\n")
    ? raw.slice(0, -2)
    : raw.endsWith("\n")
      ? raw.slice(0, -1)
      : raw;
  const line = /^[ \t]*(https?:\/\/\S+)[ \t]*(?:\r?\n|$)/m.exec(text);
  if (!line) return { head: text };
  const contentStart = line[0].indexOf(line[1]);
  const start = line.index + contentStart;
  return {
    head: text.slice(0, start),
    url: line[1],
    tail: text.slice(start + line[1].length),
  };
}

type What = "message" | "link";

/** A message made to be sent elsewhere: prose wraps, the link stays one
 * shortened line on screen and is copied whole. It is the agent's own text,
 * never a Habitat notice; the window's approval message uses the same box. */
export function CopyMessageBox({
  message,
  copied,
  onCopy,
}: {
  message: CopyMessage;
  /** What the surrounding view copied, when it shows that feedback too. */
  copied?: "" | What;
  onCopy?: (what: What) => void;
}) {
  const [own, mark] = useState<{ what: What; text: string } | null>(null);
  const [failed, fail] = useState<{ what: What; text: string } | null>(null);
  const payload = (what: What) =>
    what === "link" ? (message.url ?? "") : wholeCopyMessage(message);
  // The success mark belongs to the exact text written to the clipboard, not
  // to a kind: while a reply streams, the box's text can still change.
  const ownDone = own && own.text === payload(own.what) ? own.what : "";
  const done = copied ?? ownDone;
  const failure =
    failed && failed.text === payload(failed.what) ? txt.copyFailed : "";
  const copy = async (what: What) => {
    const text = payload(what);
    try {
      await navigator.clipboard.writeText(text);
      mark({ what, text });
      fail(null);
      onCopy?.(what);
    } catch {
      mark(null);
      fail({ what, text });
    }
  };
  return (
    <div className="ah-copy-message" data-testid="copy-message">
      <div className="ah-copy-message-bar">
        <ControlButton
          data-testid="copy-message-copy"
          data-copied={done === "message" ? "true" : undefined}
          size="row"
          variant={onCopy ? "primary" : "secondary"}
          onPress={() => void copy("message")}
        >
          <Icon name={done === "message" ? "check" : "copy"} />
          {done === "message" ? txt.messageCopied : txt.copyMessage}
        </ControlButton>
        {message.url ? (
          <ControlButton
            data-testid="copy-message-link"
            data-copied={done === "link" ? "true" : undefined}
            size="row"
            variant="quiet"
            onPress={() => void copy("link")}
          >
            <Icon name={done === "link" ? "check" : "copy"} />
            {done === "link" ? txt.linkCopied : txt.copyLink}
          </ControlButton>
        ) : null}
      </div>
      <div className="ah-copy-message-text" data-testid="copy-message-text">
        {message.head}
        {message.url ? (
          <span className="ah-copy-message-url" data-testid="copy-message-url">
            {message.url}
          </span>
        ) : null}
        {message.tail?.replace(/^\n/, "")}
      </div>
      {failure ? (
        <p
          className="ah-copy-message-failed"
          role="alert"
          data-testid="copy-message-failed"
        >
          {failure}
        </p>
      ) : null}
    </div>
  );
}
