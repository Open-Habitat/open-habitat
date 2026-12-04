import { useMemo, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { providerCopy, settingsPlace } from "../components/Integrations";
import { OnboardingFrame } from "../components/OnboardingFrame";
import { useText } from "../i18n";
import { integrationOnboardingText } from "../text/integrationOnboarding";
import { IntegrationsSettings } from "./IntegrationsSettings";
import {
  type IntegrationList,
  listedProvider,
  type ProviderId,
} from "./integrations";

export const connectedTo = (list: IntegrationList, provider: ProviderId) =>
  list.accounts.some((a) => listedProvider(a) === provider);

/** One integration step of onboarding: Asetukset › Tiedot agenteille limited to
 * the provider the site added. An optional step can be passed without
 * connecting; a required one has no skip action, only Continue once an
 * account is connected. Required gates nothing else: the person's
 * workspaces stay reachable by URL and SSH (ADR 0030). */
export function IntegrationOnboarding({
  provider,
  required,
  csrf,
  initial,
  onList,
  onContinue,
  onBack,
  backLabel,
}: {
  provider: ProviderId;
  required: boolean;
  csrf: string;
  initial: IntegrationList;
  onList: (list: IntegrationList) => void;
  onContinue: () => void;
  onBack?: () => void;
  backLabel: string;
}) {
  const t = useText(integrationOnboardingText);
  const [connected, setConnected] = useState(connectedTo(initial, provider));
  const name = providerCopy[provider].name;
  // A stable list: the settings view resumes its sign-in when it changes.
  const only = useMemo(() => [provider], [provider]);
  return (
    <OnboardingFrame step={provider}>
      <section
        className="ah-onboarding-step"
        data-testid="integration-onboarding"
        data-provider={provider}
        data-required={required}
        aria-labelledby="integration-onboarding-title"
      >
        <header>
          <p className="ah-eyebrow">{t.eyebrow}</p>
          <h1
            data-testid="integration-onboarding-title"
            id="integration-onboarding-title"
            tabIndex={-1}
          >
            {t.title(name)}
          </h1>
          <p>
            {required
              ? t.required(name, providerCopy[provider].gen)
              : t.optional(
                  name,
                  providerCopy[provider].gen,
                  settingsPlace(provider),
                )}
          </p>
        </header>
        <IntegrationsSettings
          csrf={csrf}
          only={only}
          initial={initial}
          compact
          onList={(list) => {
            setConnected(connectedTo(list, provider));
            onList(list);
          }}
        />
        <div className="ah-onboarding-actions">
          {onBack && (
            <ControlButton
              data-testid="integration-onboarding-back"
              size="page"
              variant="quiet"
              onPress={onBack}
            >
              {backLabel}
            </ControlButton>
          )}
          {connected || !required ? (
            <ControlButton
              data-testid="integration-onboarding-continue"
              data-connected={connected}
              size="page"
              variant={connected ? "primary" : "secondary"}
              onPress={onContinue}
            >
              {connected ? t.continue : t.continueWithout}
            </ControlButton>
          ) : null}
        </div>
      </section>
    </OnboardingFrame>
  );
}
