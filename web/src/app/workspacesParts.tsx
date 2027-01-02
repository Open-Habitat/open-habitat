import { type ReactNode, type Ref, useEffect, useRef } from "react";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { StatusMark } from "../components/Status";
import { readWorkspacePlace } from "./workspacesPageState";

/** What was just opened comes into sight when it would open below the edge:
 * only as much as its first lines need, so the pressed line stays near. */
export function revealOpened(button: HTMLElement | null) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const main = document.getElementById("main");
      if (!main || !button || button.getAttribute("aria-expanded") !== "true")
        return;
      const part = button.closest(".cw-fold");
      if (!part) return;
      const { top, bottom } = part.getBoundingClientRect();
      const need =
        Math.min(bottom, top + 220) + 12 - main.getBoundingClientRect().bottom;
      if (need > 0) main.scrollTop += need;
    }),
  );
}

/** A part closed to its name and number. */
export function Fold({
  id,
  name,
  count,
  mark,
  note,
  icon,
  kind = "line",
  open,
  onToggle,
  testId,
  children,
}: {
  id: string;
  name: string;
  count?: number | string;
  mark?: ReactNode;
  note?: ReactNode;
  icon?: ReactNode;
  kind?: "part" | "line" | "small";
  open: boolean;
  onToggle: () => void;
  testId?: string;
  children: () => ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const H = kind === "small" ? "h3" : "h2";
  return (
    <section
      className="cw-fold"
      aria-label={name}
      data-kind={kind}
      data-open={open || undefined}
      data-fold={id}
    >
      <H>
        <button
          ref={button}
          type="button"
          data-testid={testId ?? `fold-${id}`}
          aria-expanded={open}
          onClick={() => {
            const opening = !open;
            onToggle();
            if (opening) revealOpened(button.current);
          }}
        >
          <Icon
            name={open ? "down" : "forward"}
            className="cw-chevron"
            aria-hidden="true"
          />
          {icon ? <span className="cw-fold-icon">{icon}</span> : null}
          <span>{name}</span>
          {mark}
          {count === undefined ? null : <b>{count}</b>}
          {note}
        </button>
      </H>
      {open ? <div className="cw-body">{children()}</div> : null}
    </section>
  );
}

function Words({ text, terms }: { text: string; terms?: readonly string[] }) {
  if (!terms?.length) return <>{text}</>;
  // Simple highlighting for the matches the daemon found; the switcher keeps
  // its own word splitter, and this avoids coupling the pages to it.
  const lower = text.toLocaleLowerCase();
  const marks: { at: number; len: number }[] = [];
  for (const term of terms) {
    if (!term) continue;
    let from = 0;
    for (;;) {
      const at = lower.indexOf(term, from);
      if (at < 0) break;
      marks.push({ at, len: term.length });
      from = at + term.length;
    }
  }
  if (!marks.length) return <>{text}</>;
  marks.sort((a, b) => a.at - b.at || b.len - a.len);
  const out: ReactNode[] = [];
  let last = 0;
  for (const mark of marks) {
    if (mark.at < last) continue;
    if (mark.at > last) out.push(text.slice(last, mark.at));
    out.push(
      <mark key={mark.at}>{text.slice(mark.at, mark.at + mark.len)}</mark>,
    );
    last = mark.at + mark.len;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** One conversation on one line. The press opens it; what else the line can
 * say stays in its accessible name or the archive's own rows. */
export function ConversationLine({
  id,
  title,
  href,
  state = "quiet",
  mark,
  said,
  wsName,
  bad,
  terms,
  more,
  error,
  testId,
  lineRef,
  onOpen,
  onArchive,
  archiveReason,
  archiveLabel,
  archivePlacement,
  readOnlyLabel,
}: {
  id: string;
  title: string;
  href: string;
  state?: "yours" | "running" | "quiet" | "old";
  mark?: ReactNode;
  said?: string;
  wsName?: string;
  bad?: string;
  terms?: readonly string[];
  more?: string;
  error?: string;
  testId?: string;
  lineRef?: Ref<HTMLLIElement>;
  onOpen?: (id: string, href: string) => void;
  onArchive?: () => void;
  archiveReason?: string;
  archiveLabel?: string;
  readOnlyLabel?: string;
  /** The page row uses the same archive control as the cards did. */
  archivePlacement?: "card" | "line";
}) {
  return (
    <li ref={lineRef} className="cw-line" data-matter={id} data-state={state}>
      <div className="cw-row">
        <LinkRow
          href={href}
          kind="inline"
          className="cw-open"
          data-testid={testId}
          onNavigate={onOpen ? (next) => onOpen(id, next) : undefined}
        >
          {mark ? <span className="cw-mark">{mark}</span> : null}
          <span className="cw-title">
            <Words text={title} terms={terms} />
            {said ? <span className="ah-visually-hidden">, {said}</span> : null}
          </span>
          {bad ? <b className="cw-bad">{bad}</b> : null}
          {wsName ? <span className="cw-ws">{wsName}</span> : null}
          {readOnlyLabel ? (
            <StatusMark
              data-testid="card-read-only"
              label={readOnlyLabel}
              kind="read-only"
            />
          ) : null}
        </LinkRow>
        {onArchive ? (
          <ControlButton
            size="inline"
            variant="quiet"
            presentation="icon"
            className="cw-arrow cw-line-archive"
            data-testid={
              archivePlacement === "line"
                ? "workspace-archive-conversation"
                : "archive-conversation"
            }
            aria-label={archiveLabel}
            title={archiveReason || archiveLabel}
            isDisabled={!!archiveReason}
            onPress={onArchive}
          >
            <Icon name="archive" aria-hidden="true" />
          </ControlButton>
        ) : null}
      </div>
      {more ? (
        <p className="cw-more">
          <Words text={more} terms={terms} />
        </p>
      ) : null}
      {error ? (
        <p className="cw-more" role="alert">
          {error}
        </p>
      ) : null}
    </li>
  );
}

/** Restores the row and scroll place when its row appears, including a row
 * that arrives after an asynchronous search reply. */
export function useReturnFocus(binding: string, scope: string) {
  useEffect(() => {
    const place = readWorkspacePlace(binding, scope);
    if (!place) return;
    const main = document.getElementById("main");
    if (!main) return;
    let observer: MutationObserver | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const id = CSS.escape(place.id);
    const selector = place.archive
      ? `[data-testid="workspaces-archive"] [data-matter="${id}"] .ws-line-open`
      : `[data-matter="${id}"] .cw-open`;
    const attempt = () => {
      if (done) return;
      const target = document.querySelector<HTMLElement>(selector);
      if (!target) return;
      done = true;
      target.focus({ preventScroll: true });
      main.scrollTop = place.top;
      observer?.disconnect();
      if (timer) clearTimeout(timer);
    };
    attempt();
    if (!done) {
      main.scrollTop = place.top;
      if (typeof MutationObserver !== "undefined") {
        observer = new MutationObserver(attempt);
        observer.observe(main, { childList: true, subtree: true });
        timer = setTimeout(() => observer?.disconnect(), 5000);
      }
    }
    return () => {
      observer?.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [binding, scope]);
}
