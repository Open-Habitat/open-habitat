import { useEffect, useRef, useState } from "react";
import updateSchema from "../../../contracts/v1/pi-credential-update.schema.json";
import {
  routeKeyFits,
  routeKeyPrefix,
  routePresentation,
} from "../components/aiRoutePresentation";
import { ControlButton } from "../components/ControlElements";
import { type ModelChoice, refused } from "../components/ModelPicker";
import { modelDisplayName } from "../components/modelPresentation";
import type { RegisteredModelRoute } from "../components/modelRoutes";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { StatusMark } from "../components/Status";
import { liveText } from "../i18n";
import { listComma } from "../i18n/facts";
import { piCredentialsText } from "../text/piCredentials";
import { aiProvider, announceSignedIn } from "./aiSignIn";
import { LazyAjv } from "./lazyAjv";
import {
  type Credentials,
  fetchCredentials,
  type KeyProvider,
  readCredentials,
  storedKey,
  writeCredential,
} from "./piCredentialStore";

export type { KeyProvider } from "./piCredentialStore";

const txt = liveText(piCredentialsText);
const names: Record<KeyProvider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  deepseek: "DeepSeek",
  google: "Google Gemini",
};
const validUpdate = new LazyAjv({ strict: false }).compile(updateSchema);
const keyFits = (provider: KeyProvider, key: string) =>
  validUpdate({ provider, key }) &&
  key.startsWith("sk-ant-") === (provider === "anthropic");
const keyPrefix = (provider: KeyProvider) =>
  provider === "google" ? "AQ." : provider === "anthropic" ? "sk-ant-" : "sk-";

/** Inline form for onboarding and repairing a refused key from a conversation. */
export function PiCredentials({
  csrf,
  onSaved,
  providers = [],
  route,
}: {
  csrf?: string;
  onSaved?: () => void;
  providers?: KeyProvider[];
  route?: RegisteredModelRoute;
}) {
  const [data, setData] = useState<Credentials>();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"read" | "write">();
  const [revision, setRevision] = useState(0);
  const reading = useRef<AbortController>(null);
  useEffect(() => {
    void revision;
    const controller = new AbortController();
    reading.current = controller;
    setData(undefined);
    setKey("");
    void fetchCredentials(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("read");
      });
    return () => controller.abort();
  }, [revision]);
  const change = async (provider: string) => {
    if (!csrf || busy) return;
    // The initial read can still be in flight; it predates the save receipt.
    reading.current?.abort();
    setBusy(true);
    setError(undefined);
    setKey("");
    try {
      setData(
        await readCredentials(await writeCredential(csrf, provider, key)),
      );
      const knownProvider = aiProvider(provider);
      if (knownProvider) announceSignedIn(knownProvider);
      onSaved?.();
    } catch {
      setData(undefined);
      setError("write");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {(route ? [route.provider] : providers).map((provider) => {
        const legacy = provider as KeyProvider;
        const stored = storedKey(data, provider);
        const name = route ? routePresentation(route)[0] : names[legacy];
        const prefix = route ? routeKeyPrefix(route) : keyPrefix(legacy);
        const fits = route ? routeKeyFits(route, key) : keyFits(legacy, key);
        const wrong = key !== "" && !fits;
        return (
          <form
            key={provider}
            className="ah-key-embedded"
            data-testid={`api-key-row-${provider}`}
            onSubmit={(e) => {
              e.preventDefault();
              if (fits) void change(provider);
            }}
          >
            <div
              data-testid="api-key-state"
              data-present={stored?.present}
              role="status"
            >
              {stored?.present && (
                <StatusMark
                  tone="success"
                  label={txt.stored(
                    name,
                    stored.suffix ? `…${stored.suffix}` : undefined,
                  )}
                />
              )}
            </div>
            <label className="ah-key-embedded-field">
              <strong>{txt.apiKey(name, !!stored?.present)}</strong>
              <span className="ah-inline-field">
                <input
                  data-testid="api-key-input"
                  type="password"
                  autoComplete="off"
                  value={key}
                  maxLength={241}
                  placeholder={`${prefix}…`}
                  aria-invalid={wrong || undefined}
                  onChange={(e) => setKey(e.target.value)}
                />
                <ControlButton
                  data-testid="api-key-save"
                  size="row"
                  variant="primary"
                  type="submit"
                  isDisabled={busy || !csrf || !fits}
                >
                  {txt.save}
                </ControlButton>
              </span>
            </label>
            <p className="ah-sign-in-hint">
              {wrong ? (
                <span role="alert">
                  {txt.notThisKey(
                    name,
                    provider === "google"
                      ? txt.geminiKeyHint
                      : prefix
                        ? txt.startsWith(prefix)
                        : "",
                  )}
                </span>
              ) : (
                txt.ownOnly(name)
              )}
            </p>
            {error && (
              <ServiceFailureRow
                status={error === "write" ? "uncertain" : "info"}
                announce="alert"
                message={error === "write" ? txt.uncertain : txt.readFailed}
                action={
                  <ControlButton
                    size="row"
                    onPress={() => {
                      setError(undefined);
                      setRevision((r) => r + 1);
                    }}
                  >
                    {txt.checkCredentials}
                  </ControlButton>
                }
              />
            )}
          </form>
        );
      })}
    </>
  );
}

/** The models a key or subscription opens, as Pi's catalog lists them; one
 * Pi refused on its latest attempt is struck through. */
export function ModelChips({ models }: { models: ModelChoice[] }) {
  return (
    <ul className="s-model-chips">
      {models.map((m) => (
        <li key={m.id} data-refused={refused(m) || undefined}>
          {modelDisplayName(`${m.provider ?? "openai-codex"}/${m.id}`, [m])}
        </li>
      ))}
    </ul>
  );
}

/** "3 mallia: A, B, C." for a subscription row; empty while unknown. */
export function modelsLine(
  models: ModelChoice[] | undefined,
  provider: NonNullable<ModelChoice["provider"]>,
) {
  const offered = (models ?? []).filter(
    (m) => (m.provider ?? "openai-codex") === provider && !m.older,
  );
  return offered.length
    ? txt.modelsLine(
        offered.length,
        offered
          .map((m) => modelDisplayName(`${provider}/${m.id}`, [m]))
          .join(listComma()),
      )
    : "";
}
