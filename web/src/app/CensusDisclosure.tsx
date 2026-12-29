import { useEffect, useState } from "react";
import { useText } from "../i18n";
import { serverProcessesText } from "../text/serverProcesses";
import { readSignInSite } from "./passkeys";

// The public site setting says what people should be told, never whether
// there are active programs or which account an administrator can see.
export function CensusDisclosure({ enabled }: { enabled?: boolean }) {
  const t = useText(serverProcessesText);
  const [disclosed, setDisclosed] = useState(false);
  useEffect(() => {
    if (enabled !== undefined) return;
    const controller = new AbortController();
    void readSignInSite(controller.signal)
      .then((site) => {
        if (!controller.signal.aborted)
          setDisclosed(site.server_census === true);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [enabled]);
  return (enabled ?? disclosed) ? (
    <p className="s-intro" data-testid="server-process-disclosure">
      {t.disclosure}
    </p>
  ) : null;
}
