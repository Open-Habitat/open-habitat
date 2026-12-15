// Agent HTML views (ADR 0032): the app reads the person's views and mints the
// one-time URL that opens one view on its own host. The content itself never
// runs on this origin; the app only frames or links to the view host.

import common from "../../../contracts/v1/common.schema.json";
import viewSchema from "../../../contracts/v1/view.schema.json";
import type { ViewSummary } from "../components/ViewOffer";
import { fileOfferIdPattern } from "./fileOffers";
import { LazyAjv } from "./lazyAjv";
import { mutationFetch } from "./mutations";
import { readJSON } from "./readJSON";

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
ajv.addSchema(viewSchema);
const validList = ajv.getSchema(`${viewSchema.$id}#/$defs/list`);
const validHandoff = ajv.getSchema(`${viewSchema.$id}#/$defs/handoff`);

export const viewIdPattern = /^v[a-z2-7]{26}$/;
// A page holds at most 100 views, each with its title, entry and source.
const limit = 1 << 20;

async function boundedJSON(response: Response, max: number): Promise<unknown> {
  return readJSON(response, max).catch(() => {
    throw new Error("unexpected view reply");
  });
}

export type ViewPage = { views: ViewSummary[]; next?: string };

/** One page of the person's views, or of one conversation's, newest first;
 * null when the installation has no view origin (an empty 204), which means
 * views are not offered at all. */
export async function listViews(
  signal?: AbortSignal,
  query: { conversationId?: string; cursor?: string } = {},
): Promise<ViewPage | null> {
  const params = new URLSearchParams();
  if (query.conversationId) params.set("conversation_id", query.conversationId);
  if (query.cursor) params.set("cursor", query.cursor);
  const search = params.toString() ? `?${params}` : "";
  const response = await fetch(`/api/v1/views${search}`, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  if (response.status === 204) return null;
  if (!response.ok) throw new Error("views unavailable");
  const value = await boundedJSON(response, limit);
  if (!validList(value)) throw new Error("unexpected view reply");
  const page = value as { views: ViewSummary[]; next_cursor?: string };
  return { views: page.views, next: page.next_cursor };
}

// A read follows the pages to the end. A cursor seen before would start
// the same pages again, so it ends the read instead of looping.
function fresh(seen: Set<string>, cursor: string | undefined) {
  if (!cursor || seen.has(cursor)) return false;
  seen.add(cursor);
  return true;
}

/** Every view of one conversation (or all conversations when absent),
 * newest first, read page by page; null where views are not offered. */
export async function conversationViews(
  conversationId: string | undefined,
  signal?: AbortSignal,
): Promise<ViewSummary[] | null> {
  const views: ViewSummary[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await listViews(signal, { conversationId, cursor });
    if (!page) return null;
    views.push(...page.views);
    cursor = page.next;
  } while (fresh(seen, cursor));
  return views;
}

/** One of the person's views, looked up page by page. */
export async function findView(
  viewId: string,
  signal?: AbortSignal,
  conversationId?: string,
): Promise<ViewSummary | undefined> {
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await listViews(signal, { cursor, conversationId });
    const found = page?.views.find((v) => v.view_id === viewId);
    if (found || !page) return found;
    cursor = page.next;
  } while (fresh(seen, cursor));
  return undefined;
}

/** A one-minute, single-use URL that opens the view on its own host. */
export async function mintViewURL(
  csrf: string,
  viewId: string,
): Promise<string> {
  if (!viewIdPattern.test(viewId)) throw new Error("invalid view");
  return mintHandoff(csrf, { view_id: viewId });
}

/** Whether an offered file opens as a page: an HTML file. */
export const offeredPagePattern = /\.html?$/i;

/** A one-minute, single-use URL that opens one offered HTML file as a page
 * on its offer's own view host, under the same sandbox as a view. */
export async function mintOfferPageURL(
  csrf: string,
  offerId: string,
  path: string,
): Promise<string> {
  if (!fileOfferIdPattern.test(offerId) || !offeredPagePattern.test(path))
    throw new Error("invalid offered page");
  return mintHandoff(csrf, { offer_id: offerId, path });
}

/** The site has no view origin: nothing opens as a page here. */
export class ViewsUnavailable extends Error {
  constructor() {
    super("views unavailable");
  }
}

async function mintHandoff(
  csrf: string,
  request: { view_id: string } | { offer_id: string; path: string },
): Promise<string> {
  const response = await mutationFetch("view.handoff", "/auth/view", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Agent-Host-CSRF": csrf },
    body: JSON.stringify(request),
  });
  if (response.status === 404) throw new ViewsUnavailable();
  if (!response.ok) throw new Error("view hand-off refused");
  const value = await boundedJSON(response, 4096);
  if (!validHandoff(value)) throw new Error("unexpected view reply");
  const url = new URL((value as { url: string }).url);
  // A view never opens on the app's own host.
  if (url.protocol !== "https:" || url.host === window.location.host)
    throw new Error("unexpected view reply");
  return url.href;
}

/** The app page that opens one view in a tab of its own (`/view?id=…`). It is
 * opened with noopener from the card, then mints and replaces itself. */
export function viewTabPath(viewId: string): string {
  return `/view?id=${encodeURIComponent(viewId)}`;
}

/** The view's frozen files as one zip, for the person's own session. */
export function viewZipURL(viewId: string): string {
  return `/api/v1/views/${encodeURIComponent(viewId)}/zip`;
}
