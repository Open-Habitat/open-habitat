import { Link } from "react-router";
import { ControlButton, controlClassName } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { WarningBanner } from "../components/WarningBanner";
import { liveText } from "../i18n";
import { sentences } from "../i18n/facts";
import { githubConnectionNoticeText } from "../text/githubConnectionNotice";
import { GitHubRenewButton } from "./GitHubRenewal";
import type {
  GitHubProgress,
  GitHubRecovery,
  GitHubWarning,
} from "./githubConnection";

const txt = liveText(githubConnectionNoticeText);

function connectionRowStatus(fault: GitHubWarning["fault"] | undefined) {
  // Missing connections and organisation permissions keep their own notices.
  if (fault === "expired") return "waiting";
  if (fault === "unreachable") return "handling";
}

function repairable(warning: GitHubWarning, onReconnect?: () => void) {
  return !!warning.fix && (!!warning.href || !!onReconnect);
}

/** The warning's one repair: a page on GitHub, or the reconnect. */
function Repair({
  warning,
  onReconnect,
  testId,
}: {
  warning: GitHubWarning;
  onReconnect?: () => void;
  testId: string;
}) {
  if (warning.href && warning.fix)
    return (
      // A page on GitHub, styled as the warning's button rather than as
      // an inline link.
      <a
        data-testid={testId}
        href={warning.href}
        target="_blank"
        rel="noopener noreferrer"
        referrerPolicy="no-referrer"
        className={controlClassName({
          variant: "primary",
          size: "row",
          text: true,
        })}
      >
        <Icon name="github" width={14} height={14} />
        {warning.fix}
      </a>
    );
  if (!warning.fix || !onReconnect) return null;
  return (
    <ControlButton
      data-testid={testId}
      size="row"
      variant="primary"
      onPress={onReconnect}
    >
      <Icon name="github" width={14} height={14} />
      {warning.fix}
    </ControlButton>
  );
}

/** The person's GitHub connection in the common warning, above the composer
 * in a conversation (elsewhere the status bell says it). A confirmation
 * takes its place for a moment once the connection works again. */
export function GitHubConnectionNotice({
  warning,
  progress,
  recovery,
  onReconnect,
}: {
  warning?: GitHubWarning;
  /** The host's own attempt, shown while there is no settled warning. */
  progress?: GitHubProgress;
  recovery?: GitHubRecovery;
  onReconnect?: () => void;
}) {
  if (recovery)
    return (
      <WarningBanner
        data-testid="github-connection-ok"
        data-state={recovery.kind}
        tone="success"
      >
        {recovery.kind === "reconnected"
          ? txt.reconnected(recovery.login)
          : txt.returned}
      </WarningBanner>
    );
  if (!warning && progress)
    return (
      <WarningBanner
        data-testid="github-connection-progress"
        data-state={progress.kind}
        tone="progress"
        serviceStatus="handling"
        title={
          progress.kind === "verifying"
            ? txt.verifying
            : txt.retrying(progress.attempt, progress.attempts)
        }
      />
    );
  if (!warning) return null;
  return (
    <WarningBanner
      data-testid="github-connection-warning"
      data-state={warning.fault}
      serviceStatus={connectionRowStatus(warning.fault)}
      tone={warning.tone}
      icon="warning"
      title={warning.title}
      short={warning.short}
      actions={
        warning.renewRepository ? (
          <GitHubRenewButton repository={warning.renewRepository} />
        ) : repairable(warning, onReconnect) ? (
          <Repair
            warning={warning}
            onReconnect={onReconnect}
            testId="github-connection-fix"
          />
        ) : null
      }
    >
      {warning.text}
    </WarningBanner>
  );
}

/** Where GitHub is needed right now (a repository finder): why it cannot
 * be asked, and the repair. Without a known fault the connection could
 * still not be used; then the host's own recheck is all there is. */
export function GitHubPlaceNotice({
  warning,
  onReconnect,
  settingsLink,
  also,
}: {
  warning?: GitHubWarning;
  onReconnect?: () => void;
  /** Local sign-in uses the separate connection flow in Settings. */
  settingsLink?: string;
  /** What still works here, after the cause. */
  also?: string;
}) {
  return (
    <WarningBanner
      data-testid="github-place-warning"
      data-state={warning?.fault ?? "unavailable"}
      serviceStatus={connectionRowStatus(warning?.fault)}
      tone={warning?.tone ?? "neutral"}
      icon={warning ? "warning" : "info"}
      title={warning?.title ?? txt.placeTitle}
      actions={
        settingsLink && warning?.fix ? (
          <Link
            to={settingsLink}
            data-testid="github-place-connect"
            className={controlClassName({
              variant: "primary",
              size: "row",
              text: true,
            })}
          >
            <Icon name="github" width={14} height={14} />
            {warning.fix}
          </Link>
        ) : warning && repairable(warning, onReconnect) ? (
          <Repair
            warning={warning}
            onReconnect={onReconnect}
            testId="github-place-fix"
          />
        ) : null
      }
    >
      {sentences(warning?.place ?? txt.placeText, also)}
    </WarningBanner>
  );
}
