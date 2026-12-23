import { Callout } from "../components/Callout";
import { useText } from "../i18n";
import { siteKeyText } from "../text/siteKey";
import type { OnboardingConfig } from "./onboardingConfig";

export type RuleConflictKind = OnboardingConfig["rule_conflict"];

/** A rule from the configuration file excludes the site's own AI choice. The
 * host has suspended that choice; the administrator repairs it here. */
export function RuleConflict({ conflict }: { conflict: RuleConflictKind }) {
  const t = useText(siteKeyText);
  return conflict ? (
    <Callout tone="warning">
      <p role="status" data-testid="ai-rule-conflict" data-conflict={conflict}>
        {t.ruleConflict[conflict]}
      </p>
    </Callout>
  ) : null;
}
