# app/agentShow.tsx

Generated from web/src/app/agentShow.tsx; do not edit.

```tsx
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import schema from "../../../contracts/v1/agent-show.schema.json";
import common from "../../../contracts/v1/common.schema.json";
import { Button } from "../components/Button";
import { explainIsOn, startAt } from "../components/explainModeState";
import type { CardId } from "../components/explainParts";
import { findPartElement, holdExplanation } from "../components/pinnedState";
import { useText } from "../i18n";
import { agentShowText } from "../text/agentShow";
import { recentForegroundInput } from "./activeDevice";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";
import { openBrowserView, readServerBrowser } from "./serverBrowser";

export const agentShowFeature = "agent-show";
const controls = {
  "server-browser-button": "B07",
  "attach-file": "V02",
  "model-picker": "A05",
} as const satisfies Record<string, CardId>;
type Target = "server-browser" | keyof typeof controls;
type Offer = { id: string; target: Target; prompt: string };
const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
ajv.addSchema(schema);
const delivery = ajv.compile<{ schema_version: 1; offer: Offer | null }>({
  $ref: `${schema.$id}#/$defs/delivery`,
});
const history = ajv.compile<{ schema_version: 1; offers: Offer[] }>({
  $ref: `${schema.$id}#/$defs/history`,
});

const freshMs = 30_000;

function show(target: Target, csrf: string, identity: string): boolean {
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
  return holdExplanation(card, element);
}

// The daemon elects one tab; it does not know what we are looking at when
// the network answer comes back. Recheck before any presentation change.
function useShowDelivery(
  id: string | undefined,
  identity: string,
  csrf?: string,
) {
  useLayoutEffect(() => {
    if (!id || !csrf) return;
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
          { tab, idle_ms: Math.floor(lastReport - lastInput) },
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
          show(value.offer.target, csrf, identity);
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
  }, [id, csrf, identity]);
}

function ShowButton({
  offer,
  identity,
  csrf,
}: {
  offer: Offer;
  identity: string;
  csrf: string;
}) {
  const text = useText(agentShowText);
  const [unavailable, setUnavailable] = useState(false);
  return (
    <div className="ah-agent-show" data-testid="agent-show-offer">
      <span>{text.targets[offer.target]}</span>{" "}
      <Button
        data-testid="agent-show-button"
        size="inline"
        variant="secondary"
        label={text.show}
        onPress={() => setUnavailable(!show(offer.target, csrf, identity))}
      />
      {unavailable && <p role="status">{text.unavailable}</p>}
    </div>
  );
}

export function useShowOffers(
  agentId: string | undefined,
  identity: string,
  csrf: string | undefined,
  prompts: readonly string[],
  newestKey: string | undefined,
): ReadonlyMap<string, ReactNode> | undefined {
  const id = agentId?.match(/^pi:([0-9a-fA-F-]{36})$/)?.[1];
  useShowDelivery(id, identity, csrf);
  const scoped = id && csrf ? `${identity}/${id}` : undefined;
  const [saved, setSaved] = useState<{ scoped: string; offers: Offer[] }>();
  const keys = prompts.join(" ");
  useEffect(() => {
    // New tool results and replies may have a Show offer even when the set
    // of prompts did not change. Only fetch after history actually moved.
    void newestKey;
    if (!id || !csrf || !scoped || !keys) return;
    const request = new AbortController();
    const wanted = keys.split(" ");
    const load = async () => {
      const offers: Offer[] = [];
      for (let at = 0; at < wanted.length; at += 128) {
        const prompts = wanted.slice(at, at + 128);
        const response = await jsonWrite(
          "conversation.show_history",
          `/api/v1/conversations/${id}/show-history`,
          { prompts },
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
        <ShowButton
          key={offer.id}
          offer={offer}
          identity={identity}
          csrf={csrf}
        />,
      ]),
    );
  }, [scoped, saved, identity, csrf]);
}

```
