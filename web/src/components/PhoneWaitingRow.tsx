import { useState } from "react";
import { Link } from "react-router";
import { useText } from "../i18n";
import { nextWaitingRowText } from "../text/nextWaitingRow";
import { Icon } from "./Icon";
import type { AgentNavModel } from "./Navigation";
import "./PhoneWaitingRow.css";

/** On a phone the rail is behind the menu, so the conversation header is
 * followed by a line that counts the waiting conversations and opens them. */
export function PhoneWaitingRow({
  waiting,
}: {
  waiting: readonly AgentNavModel[];
}) {
  const txt = useText(nextWaitingRowText);
  const [open, setOpen] = useState(false);
  if (!waiting.length) return null;
  return (
    <div className="ah-phone-waiting" data-testid="phone-waiting">
      <button
        type="button"
        className="ah-phone-waiting-toggle"
        data-testid="phone-waiting-toggle"
        aria-expanded={open}
        onClick={() => setOpen((old) => !old)}
      >
        <span className="ah-phone-waiting-dot" aria-hidden="true" />
        <span>{txt.waiting(waiting.length)}</span>
        <Icon name={open ? "up" : "down"} width={14} height={14} />
      </button>
      {open ? (
        <ul
          className="ah-phone-waiting-list"
          data-testid="phone-waiting-list"
          aria-label={txt.waiting(waiting.length)}
        >
          {waiting.map((row) => (
            <li key={row.agentId}>
              <Link
                to={row.href}
                data-testid={`phone-waiting-${row.agentId}`}
                onClick={() => setOpen(false)}
              >
                <span className="ah-phone-waiting-title">{row.title}</span>
                {row.workspaceName ? <small>{row.workspaceName}</small> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
