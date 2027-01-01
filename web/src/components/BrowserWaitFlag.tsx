import { useText } from "../i18n";
import { serverBrowserText } from "../text/serverBrowser";
import { ControlButton } from "./ControlElements";
import "./BrowserWaitFlag.css";

// The same lasting mark in each place. The strip's owning button is the
// attachment point for any later arrival treatment, not the other copies.
export function BrowserWaitFlag({ words = false }: { words?: boolean }) {
  const txt = useText(serverBrowserText);
  return (
    <span
      className="sb-wait-flag"
      data-testid="browser-wait-flag"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3 14V2m0 1h10l-2 3 2 3H3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {words ? <span className="sb-wait-words">{txt.waitFlag}</span> : null}
    </span>
  );
}

export function BrowserWaitHeader({ open }: { open: () => void }) {
  const txt = useText(serverBrowserText);
  return (
    <ControlButton
      variant="quiet"
      size="row"
      presentation="pill"
      className="sb-wait-header"
      data-testid="browser-wait-header"
      aria-label={txt.rail.said.askUnknown}
      onPress={() => open()}
    >
      <BrowserWaitFlag words />
    </ControlButton>
  );
}
