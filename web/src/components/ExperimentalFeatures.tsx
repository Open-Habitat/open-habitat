import type { ComponentType, ReactNode } from "react";
import { ControlButton, controlClassName, Segmented } from "./ControlElements";
import { formatOfferSize } from "./FileOffer";
import { Icon } from "./Icon";
import { Surface } from "./Surface";
import "./ExperimentalFeatures.css";
import catalog from "../../../internal/experimental/catalog.json";
import {
  type ExperimentalFeatureId,
  experimentalFeatureIds,
} from "../app/accountPreferences";
import { formatNumber, liveText } from "../i18n";
import { antigravityText } from "../text/antigravityConversation";
import { experimentalFeaturesText } from "../text/experimentalFeatures";
import { microsoftPinText } from "../text/microsoftPin";
import { microsoftProtectedText } from "../text/microsoftProtected";
import { newConversationModelDialogText } from "../text/newConversationModelDialog";
import { permissionQuestionText } from "../text/permissionQuestion";
import { schedulesText } from "../text/schedules";
import { sideAnswerText } from "../text/sideAnswer";
import { taskfleetOwnerTrialText } from "../text/taskfleetOwnerTrial";
import { workspaceSubscriptionsText } from "../text/workspaceSubscriptions";
import "./Integrations.css";
import "./MicrosoftPin.css";
import "./MicrosoftProtected.css";
import "./Schedules.css";

const txt = liveText(experimentalFeaturesText);

/** What a feature's card says. `landed` is false while this release
 * withholds the feature; a withheld feature is not offered to a person. */
export type ExperimentalFeature = {
  id: ExperimentalFeatureId;
  name: string;
  desc: string;
  where: string;
  shows: string;
  needs: string;
  landed: boolean;
};

const featureIds = experimentalFeatureIds.map((id, index) => ({
  id,
  landed: catalog.features[index].landed,
}));

/** Every feature's card in the current language. A feature this release
 * withholds is not offered at all. */
export function experimentalFeatureCards(): readonly ExperimentalFeature[] {
  return featureIds
    .filter(({ landed }) => landed)
    .map(({ id, landed }) => ({
      id,
      landed,
      ...txt.features[id],
    }));
}

const pin = liveText(microsoftPinText);
const protectedMicrosoft = liveText(microsoftProtectedText);
const antigravity = liveText(antigravityText);
const modelDialog = liveText(newConversationModelDialogText);
const permission = liveText(permissionQuestionText);
const schedules = liveText(schedulesText);
const side = liveText(sideAnswerText);
const trial = liveText(taskfleetOwnerTrialText);
const subscriptions = liveText(workspaceSubscriptionsText);

function FolderPicture() {
  const copied = 18;
  const total = 24;
  return (
    <div className="ex-mini ig-svc ig-pin">
      <span className="ig-ic sm">
        <Icon name="folder" />
      </span>
      <div className="ig-pin-main">
        <strong className="ig-pin-path">{txt.picture.folder}</strong>
        <span className="ig-meta">{formatOfferSize(96 * 1024 ** 2)}</span>
        <div className="ig-bar ig-pin-progress">
          <span style={{ width: `${(100 * copied) / total}%` }} />
        </div>
        <span className="ig-meta">
          {pin.copying}{" "}
          {pin.copyCount(formatNumber(copied), formatNumber(total))}
        </span>
      </div>
    </div>
  );
}

function MicrosoftPermissionsPicture() {
  const t = protectedMicrosoft;
  return (
    <div className="ex-mini">
      <div className="ex-mini-line">
        <Icon name="shield" />
        <strong>Microsoft 365</strong>
      </div>
      <ul className="ex-mini-list">
        {(
          [
            ["files_read", "allowed", "check"],
            ["mail_read", "allowed", "check"],
            ["mail_drafts", "blocked", "lock"],
          ] as const
        ).map(([id, state, icon]) => (
          <li key={id}>
            <span>{t.switch[id].name}</span>
            <span className="mp-state" data-mark={state}>
              <Icon name={icon} />
              {t[state]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AntigravityPicture() {
  return (
    <div className="ex-mini">
      <strong>{modelDialog.title}</strong>
      <div className="ex-mini-line ex-agent-select">
        <span>{antigravity.runtime}</span>
        <Icon name="down" />
      </div>
      <ul className="ex-mini-list ex-agent-options">
        <li>Pi</li>
        <li>
          <strong>{antigravity.title}</strong>
          <Icon name="check" />
        </li>
      </ul>
    </div>
  );
}

function ContinuingSchedulePicture() {
  return (
    <div className="ex-mini">
      <div className="ex-mini-line ex-schedule-mode">
        <Icon name="reply" />
        {schedules.conversation.continue.name}
      </div>
      <div className="sc-run-group">
        <p className="sc-run-group-name ex-mini-line">
          <Icon name="message" />
          {txt.picture.scheduleConversation}
        </p>
        <ol className="ex-mini-list ex-schedule-runs">
          {[1, 2].map((n) => (
            <li key={n}>
              <span className="ex-mini-line">
                <Icon name="clock" />
                {schedules.runName(n)}
              </span>
              <span className="ex-mini-line">
                <Icon name="check" />
                {schedules.state.done}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function PrivatePiPicture() {
  return (
    <div className="ex-mini">
      <div className="ex-mini-line">
        <Icon name="lock" />
        <strong>{trial.start}</strong>
      </div>
      <p className="ex-trial-message">{txt.picture.trialMessage}</p>
      <div className="ah-permission">
        <div className="ah-permission-head">
          <span className="ah-permission-icon">
            <Icon name="shieldAsk" />
          </span>
          <span className="ah-permission-who">{permission.asks}</span>
        </div>
        <p className="ah-permission-title">{txt.picture.trialAction}</p>
        <div className="ah-permission-answer">
          <span
            className={controlClassName({
              size: "row",
              variant: "secondary",
              text: true,
            })}
          >
            {permission.deny}
          </span>
          <span
            className={controlClassName({
              size: "row",
              variant: "primary",
              text: true,
            })}
          >
            {trial.allowOnce}
          </span>
        </div>
      </div>
    </div>
  );
}

function SideAnswerPicture() {
  return (
    <div className="ex-mini">
      <div className="ex-side-answer">
        <strong>{side.label}</strong>
        <p>{txt.picture.sideQuestion}</p>
        <p>{txt.picture.sideReply}</p>
      </div>
      <div className="ex-mini-line ex-agent-select">
        <Icon name="message" />
        <span>{side.ask}</span>
      </div>
    </div>
  );
}

function WorkspaceSubscriptionsPicture() {
  return (
    <div className="ex-mini">
      <strong>{subscriptions.title}</strong>
      <ul className="ex-mini-list">
        <li>
          <span>{subscriptions.personal}</span>
          <span>{txt.picture.personalWorkspace}</span>
        </li>
        <li>
          <strong>{txt.picture.subscriptionName}</strong>
          <span>{txt.picture.assignedWorkspace}</span>
        </li>
      </ul>
      <div className="ex-mini-line ex-agent-select">
        <Icon name="message" />
        <strong>{txt.picture.subscriptionName}</strong>
        <Icon name="down" />
      </div>
    </div>
  );
}

const examples: Record<ExperimentalFeatureId, ComponentType> = {
  "microsoft-folder-pin": FolderPicture,
  "microsoft-protected": MicrosoftPermissionsPicture,
  "antigravity-conversations": AntigravityPicture,
  "schedule-continuation": ContinuingSchedulePicture,
  "side-answer": SideAnswerPicture,
  "taskfleet-owner-pi": PrivatePiPicture,
  "workspace-subscriptions": WorkspaceSubscriptionsPicture,
};

// Draw the offered experience even when off. These miniatures must never act
// like the live controls they depict; the facts alongside them explain them.
function Picture({ id, on }: { id: ExperimentalFeatureId; on: boolean }) {
  const Example = examples[id];
  return (
    <div
      className="ex-pic"
      data-off={on ? undefined : ""}
      aria-hidden="true"
      inert
    >
      <Example />
    </div>
  );
}

/** Kokeelliset ominaisuudet: one card per feature with a picture, where it
 * appears, what it shows and what it needs, and its switch. Off by default;
 * a choice shows only once the daemon has confirmed it. */
export function ExperimentalFeaturesControl({
  enabled,
  paused = () => undefined,
  disabled,
  busy,
  error,
  onChange,
  onReload,
  extra,
  features = experimentalFeatureCards(),
}: {
  enabled: (id: string) => boolean;
  /** For an experiment a site rule leaves out, what the person had chosen. One
   * they had not chosen is not offered. */
  paused?: (id: string) => boolean | undefined;
  /** No switch can be used: not yet read, or a write is in flight. */
  disabled: boolean;
  /** The feature whose write is in flight. */
  busy?: string;
  /** "read", or the feature whose write failed. */
  error?: string;
  onChange: (id: string, on: boolean) => void;
  onReload?: () => void;
  extra?: (id: string) => ReactNode;
  features?: readonly ExperimentalFeature[];
}) {
  const alert = (testId: string, text: string) => (
    <div className="s-row ex-alert">
      <p role="alert" data-testid={testId}>
        {text}
      </p>
      {onReload && (
        <ControlButton
          data-testid={`${testId}-reload`}
          size="row"
          onPress={onReload}
          isDisabled={!!busy}
        >
          {txt.reload}
        </ControlButton>
      )}
    </div>
  );
  const cards = features.flatMap((f) => {
    if (!f.landed) return [];
    const kept = paused(f.id);
    if (kept === false) return [];
    return [{ f, kept }];
  });
  return (
    <div className="s-stack" data-testid="experimental-features">
      <p className="s-intro">{txt.intro}</p>
      {error === "read" && (
        <Surface pad="none" divided className="s-card">
          {alert("experimental-read-error", txt.readError)}
        </Surface>
      )}
      {cards.length === 0 && (
        <p className="s-intro" data-testid="experimental-none">
          {txt.coming}
        </p>
      )}
      {cards.map(({ f, kept }) => {
        const on = enabled(f.id);
        return (
          <Surface
            as="section"
            pad="none"
            key={f.id}
            className="ex-card"
            data-settings-row={f.id}
            data-testid={`experimental-${f.id}`}
            tabIndex={-1}
            aria-label={f.name}
            aria-busy={busy === f.id || undefined}
          >
            <div className="s-row">
              <div className="s-lbl">
                <strong>{f.name}</strong>
                <span className="s-desc">{f.desc}</span>
              </div>
              <div className="s-val">
                <Segmented
                  size="row"
                  data-testid={`experimental-${f.id}-choice`}
                  label={f.name}
                  options={[
                    { id: "off", label: txt.off },
                    { id: "on", label: txt.on },
                  ]}
                  value={on || kept ? "on" : "off"}
                  isDisabled={disabled}
                  onChange={(v) => {
                    if ((v === "on") !== (on || !!kept))
                      onChange(f.id, v === "on");
                  }}
                />
              </div>
            </div>
            {kept ? (
              <div className="s-row">
                <p
                  className="s-desc"
                  data-testid={`experimental-${f.id}-paused`}
                >
                  {txt.pausedByRule}
                </p>
              </div>
            ) : null}
            {error === f.id &&
              alert(`experimental-${f.id}-error`, txt.writeError)}
            <div className="ex-body">
              <Picture id={f.id} on={on} />
              <dl className="ex-facts">
                <div>
                  <dt>{txt.where}</dt>
                  <dd>{f.where}</dd>
                </div>
                <div>
                  <dt>{txt.shows}</dt>
                  <dd>{f.shows}</dd>
                </div>
                <div>
                  <dt>{txt.needs}</dt>
                  <dd>{f.needs}</dd>
                </div>
              </dl>
            </div>
            {on && extra?.(f.id)}
          </Surface>
        );
      })}
    </div>
  );
}
