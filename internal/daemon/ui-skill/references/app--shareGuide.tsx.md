# app/shareGuide.tsx

Generated from web/src/app/shareGuide.tsx; do not edit.

```tsx
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ControlButton } from "../components/ControlElements";
import { explainIsOn, useExplainState } from "../components/explainModeState";
import { isImeKey } from "../components/ime";
import { PinnedNote } from "../components/PinnedNote";
import {
  getPinnedHeld,
  releaseExplanation,
  usePinned,
} from "../components/pinnedState";
import { visibleControl } from "../components/pinnedVisibility";
import { currentLanguage, formatNumber, localeOf, useText } from "../i18n";
import { sentences } from "../i18n/facts";
import { agentShowText } from "../text/agentShow";
import type { ShareTaskOffer } from "./agentShow";
import {
  type OwnerShare,
  readShareDirectory,
  ShareVersionError,
  useShareGuideFacts,
} from "./internalShares";

export type ShareResult = {
  names?: readonly string[];
  title?: string;
  already?: boolean;
  reason?: keyof typeof agentShowText.fi.share.reasons;
};
export type ShareTaskPresentation = {
  current?: string;
  results: ReadonlyMap<string, ShareResult>;
};

type ShareText = typeof agentShowText.fi.share;
const empty = new Map<string, ShareResult>();
const list = (names: readonly string[]) =>
  new Intl.ListFormat(localeOf(currentLanguage())).format(names);

export function shareTaskMessage(result: ShareResult, text: ShareText) {
  return result.names
    ? (result.already ? text.already : text.done)(
        list(result.names),
        result.title,
        result.names.length,
      )
    : result.reason && text.reasons[result.reason];
}

export function shareRefusal(
  error: unknown,
): NonNullable<ShareResult["reason"]> {
  switch (error instanceof ShareVersionError ? error.code : undefined) {
    case "view_sharing_off":
      return "rule";
    case "view_share_person_unavailable":
      return "person";
    case "view_share_changed":
      return "conflict";
    case "view_addresses_limited":
      return "limit";
    case "view_output_followed":
      return "followed";
    case "view_not_found":
    case "view_unavailable":
    case "view_address_not_found":
      return "output";
    case "view_shares_unavailable":
      return "service";
    default:
      return "unconfirmed";
  }
}

type Active = { offer: ShareTaskOffer };
type GuideState = {
  scope: string;
  active?: Active;
  results: ReadonlyMap<string, ShareResult>;
  stopped: ReadonlySet<string>;
  announcement?: { itemId: string; outcome: ShareResult };
};
type Guide = {
  active?: Active;
  record?: GuideState;
  start: (
    scope: string,
    offer: ShareTaskOffer,
    automatic: boolean,
    owner: boolean,
  ) => boolean;
  cancel: (scope: string) => void;
  settle: (active: Active, result?: ShareResult) => void;
};
const Context = createContext<Guide | null>(null);

export function useShareGuide(scope: string | undefined, owner: boolean) {
  const context = useContext(Context);
  const cancel = context?.cancel;
  const start = context?.start;
  const settle = context?.settle;
  const latest = useRef({ scope, owner });
  useLayoutEffect(() => {
    latest.current = { scope, owner };
    return () => {
      if (scope) cancel?.(scope);
    };
  }, [scope, owner, cancel]);
  const local = context?.record?.scope === scope ? context?.record : undefined;
  const active = local?.active;
  return {
    offer: active?.offer,
    task: useMemo(
      () => ({ current: active?.offer.id, results: local?.results ?? empty }),
      [active, local?.results],
    ),
    start: useCallback(
      (offer: ShareTaskOffer, automatic: boolean) => {
        const { scope, owner } = latest.current;
        return !!scope && !!start?.(scope, offer, automatic, owner);
      },
      [start],
    ),
    stop: useCallback(() => {
      if (active) settle?.(active);
    }, [active, settle]),
  };
}

export function ShareGuideProvider({
  children,
  preview,
}: {
  children: ReactNode;
  preview?: string;
}) {
  const [record, setRecord] = useState<GuideState>();
  const active = record?.active;
  const facts = useShareGuideFacts(active?.offer.item_id);
  const [checked, setChecked] = useState<Active>();
  const settle = useCallback((active: Active, result?: ShareResult) => {
    setRecord((old) =>
      old?.active !== active
        ? old
        : {
            ...old,
            active: undefined,
            results: result
              ? new Map([...old.results, [active.offer.id, result]])
              : old.results,
            stopped: new Set([...old.stopped, active.offer.id]),
            announcement: result && {
              itemId: active.offer.item_id,
              outcome: result,
            },
          },
    );
  }, []);
  const cancel = useCallback((scope: string) => {
    setRecord((old) => (old?.scope === scope ? undefined : old));
  }, []);
  const start = useCallback(
    (
      scope: string,
      offer: ShareTaskOffer,
      automatic: boolean,
      owner: boolean,
    ) => {
      if (automatic && (getPinnedHeld() || explainIsOn())) return false;
      if (!automatic && owner) releaseExplanation("close");
      setRecord((previous) => {
        const old =
          previous?.scope === scope
            ? previous
            : { scope, results: empty, stopped: new Set<string>() };
        if (
          old.results.get(offer.id)?.names ||
          old.active?.offer.id === offer.id ||
          (automatic && (old.active || old.stopped.has(offer.id)))
        )
          return old;
        if (!owner) {
          const result: ShareResult = { reason: "owner" };
          return {
            ...old,
            results: new Map([...old.results, [offer.id, result]]),
            announcement: { itemId: offer.item_id, outcome: result },
          };
        }
        return { ...old, active: { offer }, announcement: undefined };
      });
      return true;
    },
    [],
  );
  useEffect(() => {
    if (!active) return;
    if (facts === "checking" || facts === "available") return;
    if (typeof facts === "string") settle(active, { reason: facts });
    else
      settle(active, {
        names: facts.recipients
          .filter((p) => !p.removed)
          .map((p) => p.display_name),
        title:
          shareTriggers(active.offer.item_id).map(shareTitle).find(Boolean) ??
          facts.follow?.versions.find(
            (version) => version.item_id === active.offer.item_id,
          )?.title,
        already: checked !== active,
      });
  }, [active, checked, facts, settle]);
  const eligible = facts === "available";
  useEffect(() => {
    if (!active || !eligible) return;
    const request = new AbortController();
    void readShareDirectory(
      AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
    ).then(
      (people) => {
        if (request.signal.aborted) return;
        if (people.length) setChecked(active);
        else settle(active, { reason: "nobody" });
      },
      (error) => {
        if (!request.signal.aborted)
          settle(active, {
            reason:
              error instanceof ShareVersionError
                ? shareRefusal(error)
                : "service",
          });
      },
    );
    return () => request.abort();
  }, [active, eligible, settle]);
  const ready = active && checked === active && eligible ? active : undefined;
  const t = useText(agentShowText);
  const context = useMemo(
    () => ({ active: ready, record, start, cancel, settle }),
    [ready, record, start, cancel, settle],
  );
  const announcement = record?.announcement;
  const previewResult =
    announcement?.outcome.names && announcement.itemId === preview;
  return (
    <Context.Provider value={context}>
      {children}
      {ready && (
        <ShareTriggerStep
          key={ready.offer.id}
          active={ready}
          stop={() => settle(ready)}
        />
      )}
      {(active || announcement) && (
        <span
          className={
            previewResult
              ? "ah-toast ah-share-guide-result"
              : "ah-visually-hidden"
          }
          data-testid={previewResult ? "agent-guide-preview-result" : undefined}
          role="status"
        >
          {announcement && shareTaskMessage(announcement.outcome, t.share)}
        </span>
      )}
    </Context.Provider>
  );
}

export function useShareMenuGuide(itemId?: string) {
  const guide = useContext(Context);
  const active = guide?.active;
  if (!guide || !active || active.offer.item_id !== itemId) return;
  return {
    stop: () => guide.settle(active),
    fail: (reason: NonNullable<ShareResult["reason"]>) =>
      guide.settle(active, { reason }),
    confirm: (reply: OwnerShare, chosen: readonly string[], title?: string) => {
      const people = reply?.recipients.filter((p) => !p.removed);
      if (
        reply &&
        reply.item_id === itemId &&
        !reply.ended_at &&
        people?.length &&
        people.length === chosen.length &&
        people.every((p) => chosen.includes(p.subject))
      ) {
        guide.settle(active, {
          names: people.map((p) => p.display_name),
          title,
        });
      } else {
        guide.settle(active, { reason: "unconfirmed" });
      }
    },
  };
}

const shareTriggers = (itemId: string) =>
  [
    ...document.querySelectorAll<HTMLElement>("[data-share-guide-trigger]"),
  ].filter((el) => el.dataset.shareGuideTrigger === itemId);

const shareTitle = (target: HTMLElement) =>
  target.closest<HTMLElement>("[data-share-guide-title]")?.dataset
    .shareGuideTitle;

function available(el: HTMLElement) {
  return (
    el.isConnected &&
    !el.closest('[inert], [aria-hidden="true"]') &&
    el.getBoundingClientRect().width > 0 &&
    getComputedStyle(el).visibility === "visible"
  );
}

function inSight(el: HTMLElement) {
  const visible = visibleControl(el);
  if (!visible) return false;
  const { x, y, w, h } = visible.t;
  const front = document
    .elementsFromPoint(x + w / 2, y + h / 2)
    .find((node) => !node.closest(".ah-share-guide-away, .ah-pin"));
  return !!front && el.contains(front);
}

/** Find the current surface, not the surface from the moment the offer
 * arrived. The same item can have a card and a preview at once. */
function ShareTriggerStep({
  active,
  stop,
}: {
  active: Active;
  stop: () => void;
}) {
  const t = useText(agentShowText);
  const explain = useExplainState().on;
  const { held } = usePinned();
  const [target, setTarget] = useState<HTMLElement>();
  const [away, setAway] = useState(false);
  const [publicLink, setPublicLink] = useState(false);
  const refresh = useRef<(() => void) | undefined>(undefined);
  const itemId = active.offer.item_id;
  useLayoutEffect(() => {
    if (explain || held) return;
    const read = () => {
      const choices = shareTriggers(itemId);
      if (
        document.querySelector('[data-testid="view-sharing-menu"]') ||
        choices.some((el) => el.dataset.sharingOpen)
      ) {
        setTarget(undefined);
        setAway(false);
        return;
      }
      const usable = choices.filter(available);
      // A preview or the open outputs list is drawn after the card.
      const best = usable.findLast(inSight);
      const hideAway = !best && !!document.querySelector('[aria-modal="true"]');
      setTarget(best ?? (hideAway ? undefined : usable.at(-1)));
      setAway(!best && !hideAway);
      setPublicLink((best ?? usable.at(-1))?.dataset.public === "true");
    };
    // Overlays can animate into place after their DOM has mounted. Read
    // both the structural change and the geometry at the end of the move.
    let pending = 0;
    const schedule = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        read();
      });
    };
    refresh.current = schedule;
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "aria-hidden",
        "aria-modal",
        "hidden",
        "inert",
        "data-sharing-open",
        "data-public",
      ],
    });
    document.addEventListener("scroll", schedule, true);
    document.addEventListener("transitionend", schedule, true);
    document.addEventListener("animationend", schedule, true);
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      refresh.current = undefined;
      observer.disconnect();
      cancelAnimationFrame(pending);
      document.removeEventListener("scroll", schedule, true);
      document.removeEventListener("transitionend", schedule, true);
      document.removeEventListener("animationend", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [explain, held, itemId]);
  useEffect(() => {
    if (explain || held) return;
    const esc = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        isImeKey(event) ||
        event.defaultPrevented ||
        (event.target instanceof Element &&
          event.target.closest(
            '.ah-terminal-surface, .sb-viewer, [role="dialog"]',
          ))
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      stop();
    };
    document.addEventListener("keydown", esc, true);
    return () => document.removeEventListener("keydown", esc, true);
  }, [explain, held, stop]);
  if (explain || held) return null;
  if (away)
    return createPortal(
      <div className="ah-share-guide-away" data-testid="agent-guide-away">
        <span role="status">
          {sentences(
            target ? t.showStepHint : t.share.findOutput,
            publicLink && t.share.publicNote,
          )}
        </span>{" "}
        {target && (
          <ControlButton
            size="inline"
            data-testid="agent-guide-show-step"
            onPress={() =>
              target.scrollIntoView({ block: "nearest", inline: "nearest" })
            }
          >
            {t.showStep}
          </ControlButton>
        )}{" "}
        <ShareGuideStop stop={stop} />
      </div>,
      document.body,
    );
  if (!target) return null;
  const title = shareTitle(target);
  return (
    <ShareGuideStep
      target={target}
      step="open"
      stop={stop}
      onLost={() => {
        // Unlike a menu step, this step may move to another surface. A
        // disappearing card must not leave the preview in its lost state.
        setTarget((current) => (current === target ? undefined : current));
        refresh.current?.();
      }}
      instruction={sentences(
        title ? t.share.openOutput(title) : t.share.steps.open.instruction,
        publicLink && t.share.publicNote,
      )}
    />
  );
}

export function ShareGuideStop({ stop }: { stop: () => void }) {
  const t = useText(agentShowText);
  return (
    <ControlButton size="inline" data-testid="agent-guide-stop" onPress={stop}>
      {t.stop}
    </ControlButton>
  );
}

export function ShareGuideStep({
  target,
  step,
  stop,
  instruction,
  onLost,
  keepClear,
}: {
  target: HTMLElement;
  step: keyof ShareText["steps"];
  stop: () => void;
  instruction?: string;
  onLost?: () => void;
  keepClear?: HTMLElement;
}) {
  const t = useText(agentShowText);
  const explain = useExplainState().on;
  const { held } = usePinned();
  const [lost, setLost] = useState(false);
  const { name, instruction: usual } = t.share.steps[step];
  const number = { open: 1, named: 2, choose: 3, save: 4 }[step];
  const count = t.count(formatNumber(number), formatNumber(4));
  const text = instruction ?? usual;
  if (explain || held) return null;
  return (
    <>
      <span
        className="ah-visually-hidden"
        role="status"
        data-testid="agent-guide-step-announcement"
      >
        {lost ? t.showStepHint : t.announcement(count, name, text, t.escape)}
      </span>
      {lost ? (
        <div data-testid="agent-guide-away">
          <ControlButton
            size="inline"
            data-testid="agent-guide-show-step"
            onPress={() => {
              target.scrollIntoView({ block: "nearest", inline: "nearest" });
              setLost(false);
            }}
          >
            {t.showStep}
          </ControlButton>{" "}
          <ShareGuideStop stop={stop} />
        </div>
      ) : (
        <PinnedNote
          el={target}
          name={name}
          count={<span>{count}</span>}
          keepClear={keepClear}
          preferBeside={!!keepClear}
          foot={<ShareGuideStop stop={stop} />}
          motion={step === "open" ? undefined : { near: true }}
          onClose={stop}
          onLost={onLost ?? (() => setLost(true))}
        >
          {text}
        </PinnedNote>
      )}
    </>
  );
}

export const shareNameList = list;

```
