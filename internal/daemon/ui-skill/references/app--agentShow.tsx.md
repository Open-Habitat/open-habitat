# app/agentShow.tsx

Generated from web/src/app/agentShow.tsx; do not edit.

```tsx
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import schema from "../../../contracts/v1/agent-show.schema.json";
import common from "../../../contracts/v1/common.schema.json";
import { Button } from "../components/Button";
import { ControlButton } from "../components/ControlElements";
import { explainIsOn, startAt } from "../components/explainModeState";
import type { CardId } from "../components/explainParts";
import { arrowBetween, type Point } from "../components/pinnedPlace";
import type { HeldMotion } from "../components/pinnedState";
import { findPartElement, holdExplanation } from "../components/pinnedState";
import { visibleControl } from "../components/pinnedVisibility";
import { placeKeyOf } from "../components/placeHint";
import { useText } from "../i18n";
import { agentShowText } from "../text/agentShow";
import "./agentShow.css";
import { recentForegroundInput } from "./activeDevice";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";
import { openBrowserView, readServerBrowser } from "./serverBrowser";
import { type ShareTaskPresentation, shareTaskMessage } from "./shareGuide";

export const agentShowFeature = "agent-show";
const controls = {
  "server-browser": "B07",
  "server-browser-button": "B07",
  "attach-file": "V02",
  "model-picker": "A05",
} as const satisfies Record<string, CardId>;
type Place = keyof typeof controls;
type OfferKey = { id: string; prompt: string };
type PlaceOffer = OfferKey & { target: Place };
export type ShareTaskOffer = OfferKey & {
  target: "share-output";
  item_id: string;
};
type TaskOffer = (OfferKey & { target: "send-attachment" }) | ShareTaskOffer;
export type ShowOffer = PlaceOffer | TaskOffer;
const isTask = (offer: ShowOffer): offer is TaskOffer =>
  offer.target === "send-attachment" || offer.target === "share-output";
const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
ajv.addSchema(schema);
const delivery = ajv.compile<{ schema_version: 1; offer: ShowOffer | null }>({
  $ref: `${schema.$id}#/$defs/delivery`,
});
const history = ajv.compile<{ schema_version: 1; offers: ShowOffer[] }>({
  $ref: `${schema.$id}#/$defs/history`,
});

const freshMs = 30_000;

const pointOf = (el: Element | null | undefined): Point | undefined => {
  if (!(el instanceof HTMLElement)) return;
  if (
    !el.isConnected ||
    el.closest('[inert], [aria-hidden="true"]') ||
    getComputedStyle(el).visibility !== "visible"
  )
    return;
  const r = el.getBoundingClientRect();
  if (
    r.width <= 0 ||
    r.height <= 0 ||
    r.right <= 0 ||
    r.bottom <= 0 ||
    r.left >= window.innerWidth ||
    r.top >= window.innerHeight
  )
    return;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

const writing = () => {
  const active = document.activeElement;
  if (!active) return false;
  if (active instanceof HTMLTextAreaElement) return active.value.length > 0;
  if (
    active instanceof HTMLInputElement &&
    !["range", "checkbox", "radio", "button"].includes(active.type)
  )
    return active.value.length > 0;
  return (
    active instanceof HTMLElement &&
    active.isContentEditable &&
    (active.textContent ?? "").length > 0
  );
};

const offerElement = (id: string) =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '[data-testid="agent-show-offer"]',
    ),
  ].find((node) => node.dataset.offerId === id);

type Lead = { from?: Point; auto?: boolean; offerId?: string };

function showPlace(
  target: Place,
  csrf: string,
  identity: string,
  lead?: Lead,
): boolean {
  if (target === "server-browser") {
    const browser = readServerBrowser();
    if (
      browser.key !== `${identity}\u0000${csrf}` ||
      !browser.status ||
      browser.status.rule === "browser_site_off"
    )
      return false;
    if (!browser.sheet) openBrowserView("preview");
    return true;
  }
  const card = controls[target];
  const element = findPartElement(card);
  if (
    !element ||
    element.closest('[inert], [aria-hidden="true"]') ||
    getComputedStyle(element).visibility !== "visible"
  )
    return false;
  if (explainIsOn()) {
    startAt(element);
    return true;
  }
  let motion: HeldMotion | undefined;
  if (lead?.from) motion = { from: lead.from };
  else if (lead?.auto) {
    const offer = lead.offerId ? offerElement(lead.offerId) : undefined;
    const place =
      offer?.querySelector<HTMLElement>('[data-testid="agent-show-place"]') ??
      offer;
    const from =
      pointOf(place) ??
      pointOf(document.querySelector('[data-testid="message-input"]'));
    if (from && !writing()) motion = { from };
  }
  return holdExplanation(card, element, motion);
}

// The daemon elects one tab; it does not know what we are looking at when
// the network answer comes back. Recheck before any presentation change.
function useShowDelivery(
  id: string | undefined,
  present: (offer: ShowOffer) => boolean,
  scope: string | undefined,
  csrf?: string,
) {
  useLayoutEffect(() => {
    if (!id || !csrf || !scope) return;
    // A view we left cannot receive its pending delivery if we come back.
    const tab = crypto.randomUUID();
    const controller = new AbortController();
    const href = window.location.href;
    let lastInput = recentForegroundInput(csrf) ?? -Infinity;
    let epoch = 0;
    let busy = false;
    let lastReport = -Infinity;
    const foreground = () =>
      !controller.signal.aborted &&
      window.location.href === href &&
      document.visibilityState === "visible" &&
      document.hasFocus() &&
      !explainIsOn() &&
      !document.querySelector('[aria-modal="true"]') &&
      performance.now() - lastInput < freshMs;
    const poll = async () => {
      if (busy || !foreground()) return;
      lastReport = performance.now();
      busy = true;
      const at = epoch;
      try {
        const response = await jsonWrite(
          "conversation.show_presence",
          `/api/v1/conversations/${id}/show-presence`,
          {
            tab,
            idle_ms: Math.floor(lastReport - lastInput),
            tasks: true,
            share_output: true,
          },
          csrf,
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(3500),
            ]),
          },
        );
        if (!response.ok) return;
        const value = await readJSON(response, 2048);
        if (at === epoch && foreground() && delivery(value) && value.offer)
          present(value.offer);
      } catch {
        // Missing the one live delivery is safe. The button is in history.
      } finally {
        busy = false;
      }
    };
    const input = (event: Event) => {
      if (!event.isTrusted) return;
      lastInput = performance.now();
      if (lastInput - lastReport >= 1000) void poll();
    };
    const lost = () => {
      epoch++;
      lastInput = -Infinity;
    };
    window.addEventListener("pointerdown", input, true);
    window.addEventListener("keydown", input, true);
    window.addEventListener("blur", lost);
    document.addEventListener("visibilitychange", lost);
    const timer = window.setInterval(poll, 1800);
    void poll();
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", input, true);
      window.removeEventListener("keydown", input, true);
      window.removeEventListener("blur", lost);
      document.removeEventListener("visibilitychange", lost);
    };
  }, [id, csrf, present, scope]);
}

function readPlace(target: Place, line: HTMLElement | null) {
  const el = findPartElement(controls[target]);
  if (!el) return { arrow: "", key: "gone" as const };
  const key = placeKeyOf(el);
  const seen = visibleControl(el);
  if (key === "gone" || !seen) return { arrow: "", key: "gone" as const };
  const anchor = line?.getBoundingClientRect();
  const from = anchor
    ? { x: anchor.left + anchor.width / 2, y: anchor.top + anchor.height / 2 }
    : undefined;
  const arrow = from
    ? arrowBetween(from, {
        x: seen.t.x + seen.t.w / 2,
        y: seen.t.y + seen.t.h / 2,
      })
    : "";
  return { arrow, key };
}

function PlaceButton({
  offer,
  identity,
  csrf,
}: {
  offer: PlaceOffer;
  identity: string;
  csrf: string;
}) {
  const text = useText(agentShowText);
  const [unavailable, setUnavailable] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<{
    arrow: string;
    key: ReturnType<typeof placeKeyOf>;
  }>({ arrow: "", key: "gone" });
  useLayoutEffect(() => {
    const update = () => {
      const next = readPlace(offer.target, line.current);
      setPlace((before) =>
        before.arrow === next.arrow && before.key === next.key ? before : next,
      );
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", update, true);
    };
  }, [offer.target]);
  useLayoutEffect(() => {
    if (place.key === "gone") return;
    const { arrow } = readPlace(offer.target, line.current);
    setPlace((before) =>
      before.arrow === arrow ? before : { ...before, arrow },
    );
  }, [offer.target, place.key]);
  return (
    <div
      ref={root}
      className="ah-agent-show"
      data-testid="agent-show-offer"
      data-offer-id={offer.id}
    >
      <span
        ref={line}
        className="ah-agent-show-place"
        data-testid="agent-show-place"
      >
        {place.arrow ? <i aria-hidden="true">{place.arrow}</i> : null}
        {text.placed(text.targets[offer.target], text.where[place.key])}
      </span>{" "}
      <Button
        data-testid="agent-show-button"
        size="inline"
        variant="secondary"
        label={text.show}
        onPress={() => {
          const button =
            root.current?.querySelector<HTMLElement>(
              '[data-testid="agent-show-button"]',
            ) ?? root.current;
          const rect = button?.getBoundingClientRect();
          const from =
            rect && rect.width > 0 && rect.height > 0
              ? {
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2,
                }
              : undefined;
          setUnavailable(
            !showPlace(
              offer.target,
              csrf,
              identity,
              from ? { from } : undefined,
            ),
          );
        }}
      />
      {unavailable && <p role="status">{text.unavailable}</p>}
    </div>
  );
}

function TaskButton({
  offer,
  start,
  task,
  shareTask,
}: {
  offer: TaskOffer;
  start: (offer: TaskOffer, automatic: boolean) => boolean;
  task: TaskPresentation;
  shareTask?: ShareTaskPresentation;
}) {
  const text = useText(agentShowText);
  const [unavailable, setUnavailable] = useState(false);
  const result =
    offer.target === "share-output"
      ? shareTask?.results.get(offer.id)
      : undefined;
  const done =
    offer.target === "share-output" ? !!result?.names : task.done.has(offer.id);
  const active =
    (offer.target === "share-output" ? shareTask?.current : task.current) ===
    offer.id;
  const message = result ? shareTaskMessage(result, text.share) : undefined;
  return (
    <div className="ah-agent-show" data-testid="agent-show-offer">
      <span>{text.targets[offer.target]}</span>{" "}
      {done ? (
        <p className="ah-agent-show-result" data-testid="agent-guide-done">
          {message ?? text.sent}
        </p>
      ) : (
        <ControlButton
          data-testid="agent-guide-button"
          size="inline"
          aria-disabled={active || undefined}
          onPress={() => {
            if (!active) setUnavailable(!start(offer, false));
          }}
        >
          {text.guide}
        </ControlButton>
      )}
      {!active && !done && (message || unavailable) && (
        <p role="status">
          {message ||
            (offer.target === "send-attachment" && task.reason) ||
            text.unavailable}
        </p>
      )}
    </div>
  );
}

export type TaskPresentation = {
  current?: string;
  reason?: string;
  done: ReadonlySet<string>;
};

export function useShowOffers(
  agentId: string | undefined,
  identity: string,
  csrf: string | undefined,
  prompts: readonly string[],
  newestKey: string | undefined,
  startTask: (offer: ShowOffer, automatic: boolean) => boolean,
  task: TaskPresentation,
  routeKey: string,
  shareTask?: ShareTaskPresentation,
): ReadonlyMap<string, ReactNode> | undefined {
  const id = agentId?.match(/^pi:([0-9a-fA-F-]{36})$/)?.[1];
  const present = useCallback(
    (offer: ShowOffer) =>
      isTask(offer)
        ? startTask(offer, true)
        : !!csrf &&
          showPlace(offer.target, csrf, identity, {
            auto: true,
            offerId: offer.id,
          }),
    [startTask, csrf, identity],
  );
  useShowDelivery(id, present, routeKey, csrf);
  const scoped = id && csrf ? `${identity}/${id}` : undefined;
  const [saved, setSaved] = useState<{ scoped: string; offers: ShowOffer[] }>();
  const keys = prompts.join(" ");
  useEffect(() => {
    // New tool results and replies may have a Show offer even when the set
    // of prompts did not change. Only fetch after history actually moved.
    void newestKey;
    if (!id || !csrf || !scoped || !keys) return;
    const request = new AbortController();
    const wanted = keys.split(" ");
    const load = async () => {
      const offers: ShowOffer[] = [];
      for (let at = 0; at < wanted.length; at += 128) {
        const prompts = wanted.slice(at, at + 128);
        const response = await jsonWrite(
          "conversation.show_history",
          `/api/v1/conversations/${id}/show-history`,
          { prompts, tasks: true, share_output: true },
          csrf,
          {
            signal: AbortSignal.any([
              request.signal,
              AbortSignal.timeout(6000),
            ]),
          },
        );
        if (!response.ok) return;
        const value = await readJSON(response, 65536);
        if (!history(value)) return;
        offers.push(
          ...value.offers.filter((offer) => prompts.includes(offer.prompt)),
        );
      }
      if (!request.signal.aborted) setSaved({ scoped, offers });
    };
    void load().catch(() => undefined);
    return () => request.abort();
  }, [id, csrf, scoped, keys, newestKey]);
  return useMemo(() => {
    if (!scoped || !csrf || saved?.scoped !== scoped) return undefined;
    return new Map(
      saved.offers.map((offer) => [
        offer.prompt,
        isTask(offer) ? (
          <TaskButton
            key={offer.id}
            offer={offer}
            start={startTask}
            task={task}
            shareTask={shareTask}
          />
        ) : (
          <PlaceButton
            key={offer.id}
            offer={offer}
            identity={identity}
            csrf={csrf}
          />
        ),
      ]),
    );
  }, [scoped, saved, csrf, identity, startTask, task, shareTask]);
}

```
