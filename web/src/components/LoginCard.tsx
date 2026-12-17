import type { ReactNode } from "react";
import { useLanguage, useText } from "../i18n";
import { signInText } from "../text/signIn";
import { OnboardingFrame } from "./OnboardingFrame";
import { Button } from "./Primitives";
import { ServiceFailureRow } from "./ServiceFailureRow";
import { InlineNotice } from "./Status";

export function LoginCard({
  onLogin,
  notice,
}: {
  onLogin?: () => void;
  notice?: ReactNode;
}) {
  const demo = import.meta.env.VITE_SYNTHETIC_DEMO === "true";
  const language = useLanguage();
  const t = signInText[language];
  return (
    <OnboardingFrame step="github" notice={notice}>
      <section className="ah-login-card" aria-labelledby="login-title">
        <header>
          <p className="eyebrow">Open Habitat</p>
          <h1 data-testid="login-heading" id="login-title">
            {t.welcome}
          </h1>
        </header>
        <p>{t.intro}</p>
        <Button
          data-testid="github-sign-in"
          size="page"
          label={t.signIn}
          availability={
            demo
              ? {
                  state: "unsupported",
                  // Demo-only text stays out of the catalog, so the
                  // production bundle never carries the demo's markers.
                  reason:
                    language !== "fi"
                      ? "Signing in is not possible in the simulated demo."
                      : "Simuloidussa demossa ei voi kirjautua.",
                }
              : undefined
          }
          onPress={
            onLogin ??
            (() => {
              window.location.href = "/auth/github/start";
            })
          }
        />
        {demo ? (
          <p className="muted">
            {language !== "fi"
              ? "This view is a simulation."
              : "Tämä näkymä on simulaatio."}
          </p>
        ) : null}
      </section>
    </OnboardingFrame>
  );
}

// The callback currently supplies only a URL error code, not an authenticated,
// user-safe support reference. Never echo that query value as a diagnostic.
/** The sign-in's refusal in words: a refusal never names a team, but says
 * when GitHub could not answer whether the person belongs to one, and never
 * names the account whose name is taken. */
export function LoginErrorNotice({ code }: { code?: string | null }) {
  const t = useText(signInText);
  if (code === "membership_unavailable") {
    return (
      <ServiceFailureRow
        status="info"
        announce="alert"
        data-testid="login-error"
        data-state={code}
        message={t.membershipTitle}
        detail={t.membershipDetail}
      />
    );
  }
  // Only a denial is about access: a taken account name or a full server is
  // the administrator's to fix, and an outage asks for another try.
  const [title, description] =
    code === "verified_email_required"
      ? [t.verifiedEmailTitle, t.verifiedEmailDetail]
      : code === "identity_mapping_denied"
        ? [t.deniedTitle, t.deniedDetail]
        : code === "account_name_unavailable"
          ? [t.nameTakenTitle, t.nameTakenDetail]
          : code === "account_unavailable"
            ? [t.accountTitle, t.accountDetail]
            : code === "temporarily_unavailable"
              ? [t.unavailableTitle, t.unavailableDetail]
              : [t.errorTitle, t.errorDetail];
  return (
    <InlineNotice
      data-testid="login-error"
      data-state={code ?? undefined}
      title={title}
      description={description}
      tone="danger"
    />
  );
}
