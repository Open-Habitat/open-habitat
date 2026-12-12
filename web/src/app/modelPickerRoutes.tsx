import { useEffect, useState } from "react";
import { routePresentation } from "../components/aiRoutePresentation";
import { ControlButton } from "../components/ControlElements";
import { legacyRoute, type ModelRoute } from "../components/modelRoutes";
import { useText } from "../i18n";
import { serverAIText } from "../text/serverAI";
import { connectionPriority, groupOf, placement } from "./aiConnectionRoutes";
import { readServerAI, type ServerAIView } from "./serverAI";

export function pickerRoutes(
  server: ServerAIView,
  background = false,
): ModelRoute[] {
  return server.routes
    .filter((r) => !background || !r.interactive_only)
    .sort(
      (a, b) => connectionPriority(server, a) - connectionPriority(server, b),
    )
    .map((r) => {
      const legacy = legacyRoute(r.provider);
      const group = groupOf(r);
      return {
        provider: r.provider,
        registered: r,
        group,
        mark: legacy?.mark ?? routePresentation(r)[1],
        tone: legacy?.tone ?? (group === "subscription" ? 2 : 3),
        settingsRow:
          legacy?.settingsRow ?? (group === "key" ? "api-keys" : undefined),
        existingOnly: r.existing_only,
        unavailable: placement(server, r) === "unavailable",
      };
    });
}

export function useModelPickerServer() {
  const [server, setServer] = useState<ServerAIView | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    void attempt;
    const controller = new AbortController();
    let pending = false;
    const read = () => {
      if (pending) return;
      pending = true;
      void readServerAI(controller.signal)
        .then(
          (data) => {
            if (!controller.signal.aborted) setServer(data);
          },
          () => {
            if (!controller.signal.aborted) setServer(null);
          },
        )
        .finally(() => {
          pending = false;
        });
    };
    read();
    window.addEventListener("focus", read);
    return () => {
      controller.abort();
      window.removeEventListener("focus", read);
    };
  }, [attempt]);
  return {
    server,
    retry: () => {
      setServer(undefined);
      setAttempt((n) => n + 1);
    },
  };
}

export function ModelPickerSettingsError({ retry }: { retry: () => void }) {
  const t = useText(serverAIText);
  return (
    <div role="alert" className="md-note">
      <p>{t.unavailable}</p>
      <ControlButton
        size="row"
        data-testid="model-picker-retry-settings"
        onPress={retry}
      >
        {t.retry}
      </ControlButton>
    </div>
  );
}
