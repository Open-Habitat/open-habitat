import type { ReactNode } from "react";
import { ControlButton, Segmented } from "./ControlElements";
import { Icon } from "./Icon";
import { Surface } from "./Surface";
import "./ExperimentalFeatures.css";
import catalog from "../../../internal/experimental/catalog.json";
import { experimentalFeatureIds } from "../app/accountPreferences";
import { liveText } from "../i18n";
import { experimentalFeaturesText } from "../text/experimentalFeatures";

const txt = liveText(experimentalFeaturesText);

/** What a feature's card says. `landed` is false until the feature itself
 * is in the product; its issue sets it when it lands, and until then the
 * card says the choice waits for it. */
export type ExperimentalFeature = {
  id: string;
  name: string;
  desc: string;
  where: string;
  shows: string;
  needs: string;
  caption: string;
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

const examplePictures = new Set([
  "antigravity-conversations",
  "microsoft-folder-pin",
  "microsoft-protected",
  "taskfleet-owner-pi",
]);

/** Whether the feature's card has a drawn example. A landed feature without
 * one would show an empty dark box, so a test checks every one in the
 * catalogue. */
export function experimentalFeatureHasPicture(id: string): boolean {
  return examplePictures.has(id);
}

/** A small drawing of what the feature adds, grey while it is off. It is
 * decoration: the facts beside it say the same in words. */
function Picture({ id, on }: { id: string; on: boolean }) {
  let body: ReactNode;
  if (experimentalFeatureHasPicture(id))
    body = (
      <>
        <span className="ex-ghost" />
        <b>{txt.features[id as keyof typeof txt.features].caption}</b>
        <span className="ex-ghost" />
        <span className="ex-ghost" style={{ width: "70%" }} />
      </>
    );
  else if (id === "schedule-continuation")
    body = (
      <div className="ex-schedule-picture">
        <div>
          <Icon name="clock" />
          <span className="ex-ghost" />
        </div>
        <div>
          <Icon name="clock" />
          <span className="ex-ghost" />
        </div>
        <div>
          <Icon name="file" />
          <span className="ex-ghost" />
          <Icon name="pencil" />
        </div>
      </div>
    );
  else body = null;
  return (
    <div className="ex-pic" data-off={on ? undefined : ""} aria-hidden="true">
      {body}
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
              <figure className="ex-figure">
                <figcaption>{f.caption}</figcaption>
                <Picture id={f.id} on={on} />
              </figure>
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
