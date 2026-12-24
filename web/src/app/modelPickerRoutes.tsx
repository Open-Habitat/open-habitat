import { useEffect, useState } from "react";
import { routePresentation } from "../components/aiRoutePresentation";
import { ControlButton } from "../components/ControlElements";
import { legacyRoute, type ModelRoute } from "../components/modelRoutes";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { useText } from "../i18n";
import { modelsText } from "../text/models";
import { serverAIText } from "../text/serverAI";
import { connectionPriority, groupOf, placement } from "./aiConnectionRoutes";
import { readServerAI, type ServerAIView } from "./serverAI";
import { settingsHref } from "./settingsRoute";

export function pickerRoutes(
  server: ServerAIView,
  background = false,
): ModelRoute[] {
  return server.routes
    .filter(
      (r) =>
        (!background || !r.interactive_only) &&
        (!r.rule_off || r.rule_off === "own_key"),
    )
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

export function modelPickerEmptyReason(
  server: ServerAIView,
  background = false,
) {
  const offered = server.routes.filter(
    (route) =>
      !route.existing_only &&
      (!background || !route.interactive_only) &&
      placement(server, route) !== "unavailable",
  );
  if (offered.some((route) => !route.rule_off)) return undefined;
  if (offered.some((route) => route.rule_off === "unavailable"))
    return "unknown";
  return offered.length ? "paused" : "not_set_up";
}

export function useModelPickerServer(enabled = true) {
  const [server, setServer] = useState<ServerAIView | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    void attempt;
    if (!enabled) return;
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
  }, [attempt, enabled]);
  return {
    server,
    retry: () => {
      setServer(undefined);
      setAttempt((n) => n + 1);
    },
  };
}

export function ModelCatalogFailure({
  familiarModels = false,
}: {
  familiarModels?: boolean;
}) {
  const t = useText(modelsText);
  return (
    <ServiceFailureRow
      data-testid="model-catalog-unavailable"
      status="info"
      announce="alert"
      message={familiarModels ? t.catalogUnavailable : t.noModels}
      action={
        familiarModels ? (
          <a href={settingsHref("tekoaly")}>{t.ai}</a>
        ) : undefined
      }
    />
  );
}

export function ModelPickerSettingsError({ retry }: { retry: () => void }) {
  const t = useText(serverAIText);
  return (
    <ServiceFailureRow
      status="info"
      announce="alert"
      message={t.unavailable}
      action={
        <ControlButton
          size="row"
          data-testid="model-picker-retry-settings"
          onPress={retry}
        >
          {t.retry}
        </ControlButton>
      }
    />
  );
}
