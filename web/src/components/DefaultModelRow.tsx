import type { ReactNode } from "react";
import { liveText } from "../i18n";
import { modelsText } from "../text/models";
import { ModelField, providerRoute } from "./ModelField";
import type { ModelChoice, PiProvider } from "./ModelPicker";
import { modelDisplayName } from "./modelPresentation";

const txt = liveText(modelsText);

/** Pi's default as a settings row (Tekoäly › Oletusmalli). */
export function DefaultModelRow({
  provider,
  model,
  thinking,
  models,
  chatOnly,
  paused,
  saveProblem,
  loading,
  children,
}: {
  /** The saved default (provider/model) that a site rule pauses. */
  paused?: string;
  provider?: PiProvider | null;
  model?: string | null;
  thinking?: string;
  models?: ModelChoice[];
  chatOnly?: boolean;
  saveProblem?: ReactNode;
  loading?: boolean;
  children: ReactNode | ((close: () => void, open: boolean) => ReactNode);
}) {
  const route = provider ? providerRoute(provider) : undefined;
  return (
    <ModelField
      rowId="default-model"
      testId="default-model"
      label={txt.defaultModel}
      description={txt.forNew}
      provider={provider}
      model={model}
      thinking={thinking}
      models={models}
      chatOnly={chatOnly}
      feedback={
        saveProblem ??
        (paused ? (
          <p className="s-desc" data-testid="default-model-paused">
            {txt.defaultPaused(paused, !!model)}
          </p>
        ) : null)
      }
      loading={loading}
      problem={
        model && route
          ? txt.defaultBroken(
              modelDisplayName(
                provider ? `${provider}/${model}` : model,
                models,
              ),
              route,
              provider === "openai-codex" ||
                provider === "google-ai-ultra" ||
                provider === "claude-bridge",
            )
          : null
      }
    >
      {children}
    </ModelField>
  );
}
