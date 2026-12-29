import { useEffect, useState } from "react";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { serverProcessesText } from "../text/serverProcesses";
import { readSignInSite } from "./passkeys";

// The public site setting says what people should be told, never whether
// there are active programs or which account an administrator can see.
export function CensusDisclosure({
  enabled,
  inSettings = false,
}: {
  enabled?: boolean;
  inSettings?: boolean;
}) {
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
  if (!(enabled ?? disclosed)) return null;
  if (inSettings)
    return (
      <Surface
        pad="none"
        className="s-card s-census-card"
        data-testid="server-process-disclosure"
      >
        <div className="s-row">
          <div className="s-lbl s-census-copy">
            <h3 className="s-h3">{t.disclosureTitle}</h3>
            <p className="s-desc">{t.disclosure}</p>
          </div>
        </div>
      </Surface>
    );
  return (
    <p className="s-intro" data-testid="server-process-disclosure">
      {t.disclosure}
    </p>
  );
}
