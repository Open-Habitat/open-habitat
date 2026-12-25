# components/ModelListPicker.tsx

Generated from web/src/components/ModelListPicker.tsx; do not edit.

```tsx
import "./ModelPicker.css";
import "./ModelListPicker.css";
import { useId, useLayoutEffect, useRef } from "react";
import { settingsHref } from "../app/settingsRoute";
import { liveText } from "../i18n";
import { gapAfter } from "../i18n/facts";
import { aiConnectionsText } from "../text/aiConnections";
import { chatOnlyText } from "../text/chatOnly";
import { modelListPickerText } from "../text/modelListPicker";
import { modelsText } from "../text/models";
import { accountRegionAndPlan, routePresentation } from "./aiRoutePresentation";
import { ChatOnlyMark } from "./ChatOnlyMark";
import { ControlButton, Segmented } from "./ControlElements";
import { LetterMark } from "./Integrations";
import { isImeKey } from "./ime";
import { ModelGlyph, ThinkingMark } from "./ModelGlyph";
import { type ModelChoice, type PiProvider, refused } from "./ModelPicker";
import {
  modelCapabilityRank,
  modelDescription,
  modelDisplayName,
} from "./modelPresentation";
import {
  legacyRoute,
  type ModelRoute,
  modelRoutes,
  type RouteGroup,
  routeGroups,
  routeOf,
} from "./modelRoutes";
import { RouteProviderMark } from "./ProviderMark";

const txt = liveText(modelListPickerText);
const words = liveText(modelsText);
const connections = liveText(aiConnectionsText);
const chatOnly = liveText(chatOnlyText);

function routeName(route: ModelRoute, short = false) {
  const legacy = legacyRoute(route.provider);
  if (legacy && (!route.registered || route.group === "subscription"))
    return (short ? txt.short : words.routes)[legacy.provider];
  return route.registered
    ? routePresentation(route.registered)[0]
    : route.provider;
}
const levels = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

export type ListPick = { provider: PiProvider; model: string };

export function findListModel(models: readonly ModelChoice[], pick?: ListPick) {
  return models.find(
    (m) => routeOf(m.provider) === pick?.provider && m.id === pick.model,
  );
}

export function canApplyListPick(
  chosen: ModelChoice | undefined,
  ready: (provider: PiProvider) => boolean,
) {
  return !!chosen && !refused(chosen) && ready(routeOf(chosen.provider));
}

/** The route a model is listed under, and whether its section shows. */
type Section = { route: ModelRoute; models: ModelChoice[]; ready: boolean };

/** The connected routes in the settings order: a route with models whose
 * sign-in is confirmed, or the chosen route even when it is not, so the
 * person sees why its models cannot be chosen. */
export function listSections(
  models: readonly ModelChoice[],
  ready: (provider: PiProvider) => boolean,
  selected?: ListPick,
  routes: readonly ModelRoute[] = modelRoutes,
): Section[] {
  return routes.flatMap((route) => {
    const own = models.filter((m) => routeOf(m.provider) === route.provider);
    const ok = ready(route.provider);
    if (!own.length || (!ok && selected?.provider !== route.provider))
      return [];
    return [{ route, models: own, ready: ok }];
  });
}

/** Model rows under one route: the newest by capability, older ones folded
 * as in the single-route picker. */
function RouteSection({
  section,
  group,
  selected,
  thinking,
  busy,
  onSelect,
  onActivate,
  unavailable,
  nested,
}: {
  section: Section;
  nested: boolean;
  group: string;
  selected?: ListPick;
  /** The level the chosen row draws; the others show none. */
  thinking?: string;
  busy?: boolean;
  onSelect: (pick: ListPick) => void;
  onActivate?: (pick: ListPick) => void;
  unavailable?: (model: ModelChoice) => string | undefined;
}) {
  const { route, models, ready } = section;
  const Heading = nested ? "h5" : "h3";
  const headingId = `${group}-${route.provider}`;
  const chosen = (m: ModelChoice) =>
    selected?.provider === route.provider && selected.model === m.id;
  const row = (m: ModelChoice) => {
    const description = modelDescription(m.id);
    const describedBy = description
      ? `${group}-${route.provider}-${m.id}`
      : undefined;
    const reason = refused(m) ? words.unavailable : unavailable?.(m);
    const pick = { provider: route.provider, model: m.id };
    const available = !busy && ready && !route.unavailable && !reason;
    const activate = onActivate
      ? () => {
          if (!available) return;
          onActivate(pick);
        }
      : undefined;
    const activateKey = onActivate
      ? () => {
          if (!available) return;
          onSelect(pick);
          onActivate(pick);
        }
      : undefined;
    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: the radio input is the keyboard path.
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a pointer press on the row chooses through its radio.
      <label
        key={m.id}
        className="md-row"
        title={refused(m) ? words.refusedTitle : undefined}
        onClick={
          onActivate
            ? (event) => {
                if (event.detail > 0) activate?.();
              }
            : undefined
        }
      >
        <input
          type="radio"
          name={group}
          data-testid={`model-${route.provider}-${m.id}`}
          checked={chosen(m)}
          disabled={busy || !ready || route.unavailable || !!reason}
          aria-describedby={describedBy}
          onChange={() => onSelect(pick)}
          onKeyDown={
            activateKey
              ? (event) => {
                  if (
                    isImeKey(event) ||
                    (event.key !== "Enter" && event.key !== " ")
                  )
                    return;
                  event.preventDefault();
                  if (!event.repeat) activateKey();
                }
              : undefined
          }
        />
        <ModelGlyph
          model={`${route.provider}/${m.id}`}
          thinking={chosen(m) ? thinking : "off"}
          size={22}
        />
        <span className="md-t">
          {modelDisplayName(`${route.provider}/${m.id}`, models)}
          {description ? (
            <span className="md-desc" id={describedBy} aria-hidden="true">
              {description}
            </span>
          ) : null}
        </span>
        {reason ? (
          <span
            className="md-note"
            data-testid={`model-reason-${route.provider}-${m.id}`}
          >
            {reason}
          </span>
        ) : null}
      </label>
    );
  };
  const byRank = (list: ModelChoice[]) =>
    [...list].sort((a, b) => modelCapabilityRank(a) - modelCapabilityRank(b));
  const older = models.filter((m) => m.older);
  return (
    <section
      className="ml-sec"
      data-testid={`model-route-${route.provider}`}
      data-off={!ready || route.unavailable || undefined}
      aria-labelledby={headingId}
    >
      <Heading className="ml-route" id={headingId}>
        <RouteProviderMark
          route={route.provider}
          size={22}
          fallback={<LetterMark mark={route.mark} tone={route.tone} small />}
        />
        <span>
          {routeName(route)}
          {route.registered && (
            <span
              className="md-note ml-region"
              data-testid={`model-region-${route.provider}`}
              data-region={route.registered.region}
            >
              {accountRegionAndPlan(route.registered)}
            </span>
          )}
        </span>
        {route.registered?.interactive_only && <ChatOnlyMark />}
      </Heading>
      {route.registered?.interactive_only && (
        <p className="md-note">{chatOnly.limit}</p>
      )}
      {route.unavailable ? (
        <p className="md-note">{connections.unavailableRow}</p>
      ) : !ready ? (
        <p className="md-note" data-testid="claude-provider-unavailable">
          {txt.claudeUnconfirmed}
          {gapAfter(txt.claudeUnconfirmed)}
          <a
            data-testid="settings-claude"
            href={settingsHref("tekoaly", route.settingsRow)}
          >
            {words.aiSettings}
          </a>
        </p>
      ) : null}
      <div className="md-rows">
        {byRank(models.filter((m) => !m.older)).map(row)}
      </div>
      {older.length ? (
        <details className="md-more" open={older.some(chosen) || undefined}>
          <summary data-testid="older-models-toggle">
            {words.older(older.length)}
          </summary>
          <div className="md-rows">{byRank(older).map(row)}</div>
        </details>
      ) : null}
    </section>
  );
}

/** Nothing is connected: each route the product offers as a quick link to
 * where it is connected in Settings › Tekoäly, in the same two groups. */
type EmptyReason = keyof typeof txt.emptyReason;

function EmptyList({
  routes,
  reason,
}: {
  routes: readonly ModelRoute[];
  reason?: EmptyReason;
}) {
  const offers = routes.filter(
    (r) => !r.existingOnly && !r.unavailable && !r.registered?.rule_off,
  );
  const unique = offers.filter(
    (r, i) =>
      !r.registered ||
      !offers
        .slice(0, i)
        .some(
          (other) =>
            other.registered?.service === r.registered?.service &&
            other.registered?.payment === r.registered?.payment,
        ),
  );
  return (
    <div className="ml-empty" data-testid="model-list-empty">
      <p>
        <strong>{txt.emptyTitle}</strong>
      </p>
      <p className="md-note">
        {reason ? txt.emptyReason[reason] : txt.emptyText}
      </p>
      {routeGroups
        .filter((g) => unique.some((r) => r.group === g))
        .map((g) => (
          <div key={g} className="ml-empty-g">
            <h2 className="ml-gh">{txt.groups[g]}</h2>
            <div className="ml-quicks">
              {unique
                .filter((r) => r.group === g)
                .map((r) => (
                  <a
                    key={r.provider}
                    className="ml-quick"
                    data-testid={`model-connect-${r.provider}`}
                    href={settingsHref("tekoaly", r.settingsRow)}
                  >
                    <RouteProviderMark
                      route={r.provider}
                      size={22}
                      fallback={
                        <LetterMark mark={r.mark} tone={r.tone} small />
                      }
                    />
                    {routeName(r, true)}
                    {r.registered?.interactive_only && <ChatOnlyMark />}
                  </a>
                ))}
            </div>
          </div>
        ))}
      {!reason && (
        <a
          className="md-note"
          data-testid="model-add-route"
          href={settingsHref("tekoaly")}
        >
          {txt.allOptions}
        </a>
      )}
    </div>
  );
}

/** Yksi lista: no route choice; every connected route's models in one
 * list, the route's name over its models, grouped by how it is paid. It
 * opens where the chosen model is, as a select does, and the thinking level
 * and Valitse stay below the list. It opens below the conversation's h1, so
 * its groups are h2 and its routes h3 and the outline skips no level. */
export function ModelListPicker({
  models,
  routes = modelRoutes,
  ready,
  selected,
  thinking,
  busy,
  canCommit = true,
  onSelect,
  onActivate,
  onThinking,
  onCommit,
  showLinks = true,
  auto,
  nested = false,
  emptyReason,
  unavailable,
  beforeActions,
  commitLabel = words.choose,
}: {
  models: readonly ModelChoice[];
  routes?: readonly ModelRoute[];
  /** Whether a route's sign-in is confirmed; Claude's is read separately. */
  ready: (provider: PiProvider) => boolean;
  selected?: ListPick;
  thinking?: string;
  busy?: boolean;
  /** Something outside the list (a session, the catalog) prevents choosing. */
  canCommit?: boolean;
  onSelect: (pick: ListPick) => void;
  /** A pointer pick or Enter/Space on a row also activates it; arrow keys
   * only move the selection. */
  onActivate?: (pick: ListPick) => void;
  onThinking?: (level: string) => void;
  onCommit?: () => void;
  showLinks?: boolean;
  auto?: {
    label?: string;
    detail: string;
    selected: boolean;
    disabled?: boolean;
    onSelect: () => void;
    onActivate?: () => void;
  };
  /** Opened under a section's h3 instead of a page's h1. */
  nested?: boolean;
  emptyReason?: EmptyReason;
  unavailable?: (model: ModelChoice) => string | undefined;
  beforeActions?: React.ReactNode;
  commitLabel?: string;
}) {
  const group = useId();
  const GroupHeading = nested ? "h4" : "h2";
  const box = useRef<HTMLDivElement>(null);
  const sections = listSections(models, ready, selected, routes);
  const groups = routeGroups
    .map((g: RouteGroup) => ({
      group: g,
      sections: sections.filter((s) => s.route.group === g),
    }))
    .filter((g) => g.sections.length);
  const chosen = findListModel(models, selected);
  const chosenRoute = routes.find((r) => r.provider === selected?.provider);
  useLayoutEffect(() => {
    // Open at the chosen model's route; a long list starts where you are.
    box.current
      ?.querySelector("input:checked")
      ?.closest("section")
      ?.scrollIntoView?.({ block: "nearest" });
  }, []);
  if (!sections.length && !auto)
    return <EmptyList routes={routes} reason={emptyReason} />;
  return (
    <div className="md-pick ml-pick" ref={box}>
      {refused(chosen) ? <p role="alert">{words.currentBroken}</p> : null}
      {models.some((m) => m.outcome === "refused" && !refused(m)) ? (
        <p className="md-note">{words.oldRefusal}</p>
      ) : null}
      <div className="ml-list" data-testid="model-list">
        {auto &&
          (() => {
            const activateAuto = auto.onActivate
              ? () => {
                  if (busy || auto.disabled) return;
                  auto.onActivate?.();
                }
              : undefined;
            const activateAutoKey = auto.onActivate
              ? () => {
                  if (busy || auto.disabled) return;
                  auto.onSelect();
                  auto.onActivate?.();
                }
              : undefined;
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the radio input is the keyboard path.
              // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a pointer press on the row chooses through its radio.
              <label
                className="md-row"
                onClick={
                  activateAuto
                    ? (event) => {
                        if (event.detail > 0) activateAuto();
                      }
                    : undefined
                }
              >
                <input
                  type="radio"
                  name={group}
                  data-testid="model-automatic"
                  checked={auto.selected}
                  disabled={busy || auto.disabled}
                  onChange={auto.onSelect}
                  onKeyDown={
                    activateAutoKey
                      ? (event) => {
                          if (
                            isImeKey(event) ||
                            (event.key !== "Enter" && event.key !== " ")
                          )
                            return;
                          event.preventDefault();
                          if (!event.repeat) activateAutoKey();
                        }
                      : undefined
                  }
                />
                <span className="md-t">{auto.label ?? words.automatic}</span>
                <span className="md-note">{auto.detail}</span>
              </label>
            );
          })()}
        {groups.map((g) => (
          <div key={g.group} className="ml-group">
            <GroupHeading
              className="ml-gh"
              data-testid={`model-group-${g.group}`}
            >
              {txt.groups[g.group]}
            </GroupHeading>
            {g.sections.map((s) => (
              <RouteSection
                key={s.route.provider}
                section={s}
                nested={nested}
                group={group}
                selected={selected}
                thinking={thinking}
                busy={busy}
                onSelect={onSelect}
                onActivate={onActivate}
                unavailable={unavailable}
              />
            ))}
          </div>
        ))}
      </div>
      {onThinking && (
        <div className="md-think">
          <span>{words.thinking}</span>
          <Segmented
            label={words.thinking}
            className="md-seg"
            options={levels.map((level) => ({
              id: level,
              label: level,
              icon: <ThinkingMark level={level} />,
              title: words.supportedLevel(level),
              isDisabled:
                busy ||
                !chosen ||
                !chosenRoute ||
                chosenRoute.unavailable ||
                !ready(chosenRoute.provider) ||
                refused(chosen) ||
                !chosen.thinking_levels?.includes(level),
            }))}
            value={chosen ? thinking : undefined}
            onChange={onThinking}
          />
          <p className="md-note md-think-about">{words.thinkingShort}</p>
        </div>
      )}
      {beforeActions}
      {(showLinks || onCommit) && (
        <div className="md-picker-actions ml-actions">
          {showLinks && (
            <span className="ml-links">
              <a
                className="md-note"
                data-testid="model-default-settings"
                href={settingsHref("tekoaly", "default-model")}
              >
                {words.changeDefault}
              </a>
              <a
                className="md-note"
                data-testid="model-add-route"
                href={settingsHref("tekoaly")}
              >
                {txt.addMore}
              </a>
            </span>
          )}
          {onCommit && (
            <ControlButton
              variant="primary"
              size="page"
              className="md-commit"
              data-testid="model-commit"
              isDisabled={
                busy ||
                !canCommit ||
                !chosenRoute ||
                chosenRoute.unavailable ||
                !canApplyListPick(chosen, ready)
              }
              onPress={onCommit}
            >
              {commitLabel}
            </ControlButton>
          )}
        </div>
      )}
    </div>
  );
}

```
