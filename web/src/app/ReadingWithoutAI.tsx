import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Callout } from "../components/Callout";
import { ControlButton } from "../components/ControlElements";
import { useText } from "../i18n";
import { readingWithoutAIText } from "../text/readingWithoutAI";
import { useReceivedShares } from "./internalShares";
import "./ReadingWithoutAI.css";

const pollEvery = 15_000;

/** Above onboarding: what others shared with this person is one press away,
 * whether or not they ever set up an AI account. */
export function SharedBeforeOnboarding() {
  const t = useText(readingWithoutAIText);
  const navigate = useNavigate();
  const context = useReceivedShares();
  const refresh = context?.refresh;
  // A person may sit here while somebody shares something with them.
  useEffect(() => {
    if (!refresh) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, pollEvery);
    return () => window.clearInterval(timer);
  }, [refresh]);
  const received = context?.list?.received ?? [];
  const only = received.length === 1 ? received[0] : undefined;
  return (
    <Callout
      tone={received.length ? "info" : "neutral"}
      icon="outputs"
      className="ah-shared-first"
      data-testid="shared-before-onboarding"
      data-state={received.length ? "shared" : "none"}
      title={
        only
          ? t.sharedOne(only.owner, only.title)
          : received.length
            ? t.sharedMany(received.length)
            : undefined
      }
      action={
        <ControlButton
          size="row"
          variant={received.length ? "primary" : "secondary"}
          data-testid="open-shared"
          onPress={() =>
            navigate(only ? `/shares?received=${only.id}` : "/shares")
          }
        >
          {only ? t.openOne : received.length ? t.openMany : t.openPlace}
        </ControlButton>
      }
    >
      {t.offer}
    </Callout>
  );
}

/** On the outputs place of a person without an AI account: onboarding stays
 * on offer, with what it is for. */
export function OnboardingOffer() {
  const t = useText(readingWithoutAIText);
  const navigate = useNavigate();
  return (
    <Callout
      tone="neutral"
      className="ah-onboarding-offer"
      data-testid="onboarding-offer"
      action={
        <ControlButton
          size="row"
          variant="secondary"
          data-testid="start-onboarding"
          onPress={() => navigate("/workspaces")}
        >
          {t.start}
        </ControlButton>
      }
    >
      {t.purpose}
    </Callout>
  );
}
