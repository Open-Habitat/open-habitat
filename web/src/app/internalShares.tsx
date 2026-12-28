import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import commonSchema from "../../../contracts/v1/common.schema.json";
import membersSchema from "../../../contracts/v1/conversation-members.schema.json";
import viewSchema from "../../../contracts/v1/view.schema.json";
import shareSchema from "../../../contracts/v1/view-share.schema.json";
import { AccountPreferencesProvider } from "./accountPreferences";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, writeOutcome } from "./mutations";
import { readJSON } from "./readJSON";
import { useSharesSeen } from "./shareSeen";
import {
  AddressRefusal,
  addressOf,
  ensureViewAddress,
  isPaused,
  isPublic,
  moveViewLink,
  refreshViewLinks,
  setViewPublic,
  useViewLinks,
  type ViewAddress,
} from "./viewLinks";

const path = "/api/v1/view-shares";

export type SharePerson = {
  subject: string;
  display_name: string;
  login?: string;
  avatar_url?: string;
};
export type ShareRecipient = SharePerson & { removed: boolean };
export type OwnerShare = {
  address_id: string;
  item_id: string;
  revision: string;
  recipients: ShareRecipient[];
  follow?: OwnerFollow;
  ended_at?: string;
};
/** One version of an output whose share follows it. */
export type ShareVersion = {
  item_id: string;
  title: string;
  created_at: string;
  change?: string;
  state: "current" | "earlier" | "taken_back" | "unshared";
};
export type OwnerFollow = {
  state: "following" | "paused" | "delayed";
  changed_at: string;
  stepped_back: boolean;
  /** Newest first. */
  versions: ShareVersion[];
};
export type ReceivedShare = {
  id: string;
  owner: string;
  title: string;
  kind: "files" | "view";
  /** Present while the share follows its output. */
  update?: {
    version: number;
    changed_at: string;
    stepped_back: boolean;
    follows: boolean;
    change?: string;
  };
};
export type EndedShare = {
  id: string;
  owner: string;
  title: string;
  kind: "files" | "view";
  reason: "withdrawn" | "deleted";
  ended_at: string;
};
type ShareList = {
  schema_version: 1;
  named: boolean;
  owned: OwnerShare[];
  received: ReceivedShare[];
  ended: EndedShare[];
};

const ajv = new LazyAjv({ strict: false, addFormats: true });
for (const schema of [commonSchema, membersSchema, viewSchema, shareSchema])
  ajv.addSchema(schema);
const readers = {
  list: ajv.getSchema(`${shareSchema.$id}#/$defs/list`),
  people: ajv.getSchema(`${shareSchema.$id}#/$defs/people`),
  changed: ajv.getSchema(`${shareSchema.$id}#/$defs/changed`),
  opened: ajv.getSchema(`${shareSchema.$id}#/$defs/opened`),
};

async function payload<T>(result: Response, kind: keyof typeof readers) {
  if (!result.ok) throw new Error("view_share_unavailable");
  const body = await readJSON(result, 4 << 20);
  if (!readers[kind](body)) throw new Error("view_share_unavailable");
  return body as T;
}

type Sharing = {
  list?: ShareList;
  unavailable: boolean;
  refresh: () => void;
  csrf: string;
  identity: string;
  /** A card shows an item the list does not know yet. */
  noteItem: (itemId: string) => void;
};
const SharingContext = createContext<Sharing | undefined>(undefined);

export function AccountWithSharingProvider({
  identity,
  csrf,
  children,
}: {
  identity?: string;
  csrf?: string;
  children: ReactNode;
}) {
  return (
    <AccountPreferencesProvider identity={identity} csrf={csrf}>
      <InternalSharesProvider csrf={csrf} identity={identity}>
        {children}
      </InternalSharesProvider>
    </AccountPreferencesProvider>
  );
}

// While a share follows its output, its versions change without a press here.
const pollEvery = 15_000;

function InternalSharesProvider({
  csrf,
  identity = "",
  children,
}: {
  csrf?: string;
  identity?: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<{
    csrf: string;
    list?: ShareList;
    unavailable?: boolean;
  }>();
  const current = useRef(csrf);
  current.current = csrf;
  const last = useRef<AbortController | null>(null);
  const refresh = useCallback(() => {
    if (!csrf || current.current !== csrf) return;
    last.current?.abort();
    const request = new AbortController();
    last.current = request;
    void fetch(path, { cache: "no-store", signal: request.signal })
      .then((response) => payload<ShareList>(response, "list"))
      .then((body) => {
        if (!request.signal.aborted && current.current === csrf)
          setState({ csrf, list: body });
      })
      .catch(() => {
        // A transport failure is not proof the owner revoked the share.
        if (!request.signal.aborted && current.current === csrf)
          setState((old) =>
            old?.csrf === csrf && old.list ? old : { csrf, unavailable: true },
          );
      });
  }, [csrf]);
  useEffect(() => {
    refresh();
    document.addEventListener("visibilitychange", refreshVisible);
    window.addEventListener("focus", refresh);
    function refreshVisible() {
      if (document.visibilityState === "visible") refresh();
    }
    return () => {
      last.current?.abort();
      document.removeEventListener("visibilitychange", refreshVisible);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  const list = state?.csrf === csrf ? state?.list : undefined;
  const following =
    !!list &&
    (list.owned.some((s) => s.follow) || list.received.some((s) => s.update));
  useEffect(() => {
    if (!following) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, pollEvery);
    return () => window.clearInterval(timer);
  }, [following, refresh]);
  // A new offer's card appears before the gateway has recorded the version:
  // read at once and again when it probably has.
  const followed = useRef(false);
  followed.current = !!list?.owned.some((s) => s.follow);
  const noted = useRef(new Set<string>());
  const soon = useRef<number[]>([]);
  const noteItem = useCallback(
    (itemId: string) => {
      if (!followed.current || noted.current.has(itemId)) return;
      noted.current.add(itemId);
      soon.current.forEach(window.clearTimeout);
      soon.current = [300, 2500, 6000].map((ms) =>
        window.setTimeout(refresh, ms),
      );
    },
    [refresh],
  );
  useEffect(() => () => soon.current.forEach(window.clearTimeout), []);
  return (
    <SharingContext.Provider
      value={
        csrf
          ? {
              list,
              unavailable: state?.csrf === csrf && !!state?.unavailable,
              refresh,
              csrf,
              identity,
              noteItem,
            }
          : undefined
      }
    >
      {children}
    </SharingContext.Provider>
  );
}

export async function readShareDirectory(signal: AbortSignal) {
  const response = await fetch(`${path}/people`, { cache: "no-store", signal });
  if (response.status === 403) throw new ShareVersionError("view_sharing_off");
  return (await payload<{ people: SharePerson[] }>(response, "people")).people;
}

export function useShareGuideFacts(itemId?: string) {
  const context = useContext(SharingContext);
  if (!itemId) return "checking";
  if (!context || context.unavailable) return "service";
  if (!context.list) return "checking";
  if (!context.list.named) return "rule";
  const owned = manageShareOf(context.list, itemId);
  if (!manageVersion(owned, itemId)) return "output";
  if (!owned || owned.ended_at || !owned.recipients.some((p) => !p.removed))
    return "available";
  // The same menu manages a following share from the newest version, but
  // adding recipients there need not give them access to that very version.
  return owned.item_id === itemId ? owned : "output";
}

export type ItemSharing = {
  named: boolean;
  available: boolean;
  recipients: readonly ShareRecipient[];
  /** Whether the recipients see this very version. */
  shown: boolean;
  /** What the ordinary sharing menu offers. */
  follows: boolean;
  /** Whether the share after this press leaves recipients seeing new versions. */
  following?: boolean;
  directory: (signal: AbortSignal) => Promise<SharePerson[]>;
  save: (
    recipients: readonly string[],
    privateOnly?: boolean,
  ) => Promise<OwnerShare>;
};
/** Whether the press that replaces the recipients leaves them seeing new
 * versions too. A fresh share asks the server to follow, and the server starts
 * that only when the daemon can name the output (startFollow); adding people
 * to a frozen share keeps it frozen, and an existing following share keeps its
 * state, where paused means new versions wait. */
export function shareFollow(
  live: Pick<OwnerShare, "follow"> | undefined,
  fresh: boolean,
  followable: boolean,
): boolean {
  if (live?.follow) return live.follow.state !== "paused";
  return fresh && followable;
}
export function useItemSharing(
  itemId: string,
  /** Whether the daemon can name this item's output for a new share to follow. */
  followable = true,
): ItemSharing | undefined {
  const context = useContext(SharingContext);
  const links = useViewLinks();
  const owned = manageShareOf(context?.list, itemId);
  const named = !!context?.list?.named;
  // A live share stays visible so it can be ended even while the server
  // offers no sharing; an ended one is history and offers nothing here.
  const live = owned?.ended_at ? undefined : owned;
  const shared = !!live?.recipients.some((person) => !person.removed);
  if (!context || (!named && !shared)) return undefined;
  if (!manageVersion(owned, itemId)) return undefined;
  const { csrf, refresh } = context;
  // An ended share leaves only its line: sharing again starts from this item.
  const fresh = !live?.recipients.length;
  return {
    named,
    available: !!context.list?.named,
    recipients: live?.recipients ?? [],
    shown: owned?.item_id === itemId,
    follows: owned?.follow ? true : fresh,
    following: shareFollow(live, fresh, followable),
    async directory(signal) {
      if (!named) return [];
      return readShareDirectory(signal);
    },
    async save(recipients, privateOnly = false) {
      try {
        const addressId =
          live?.address_id ??
          (await ensureViewAddress(csrf, itemId)).address_id;
        const outcome = await writeOutcome(
          await jsonWrite(
            "view.share",
            path,
            {
              id: addressId,
              revision: owned?.address_id === addressId ? owned.revision : "",
              recipients,
              private: privateOnly,
              ...(fresh && recipients.length ? { follow: true } : {}),
            },
            csrf,
          ).catch(() => undefined),
        );
        if (outcome.kind !== "ok")
          throw new ShareVersionError(
            outcome.kind === "refused" ? outcome.code : undefined,
          );
        const changed = await payload<{ share: OwnerShare }>(
          outcome.response,
          "changed",
        );
        // The share may live on an older version's address; "only you" is
        // said of this one too.
        const own = addressOf(links, itemId);
        if (
          privateOnly &&
          own &&
          own.address_id !== addressId &&
          (isPublic(own) || isPaused(own))
        )
          await setViewPublic(csrf, itemId, false, 1);
        return changed.share;
      } catch (error) {
        if (error instanceof AddressRefusal)
          throw new ShareVersionError(error.code);
        throw error;
      } finally {
        refresh();
        void refreshViewLinks().catch(() => {});
      }
    },
  };
}

function manageShareOf(list: ShareList | undefined, itemId: string) {
  // Grants made on this version stay manageable here even when another
  // share of the output follows it.
  return frozenShareOf(list, itemId) ?? ownedShareOf(list, itemId);
}

function manageVersion(share: OwnerShare | undefined, itemId: string) {
  const versions = share?.follow?.versions;
  const version = versions?.find((v) => v.item_id === itemId);
  // Only the version people see and the latest version have a sharing menu.
  return !version || version.state === "current" || versions?.[0] === version;
}

/** The share an item belongs to: as what recipients see, as another version
 * of the shared output, or as where a share was ended. */
function ownedShareOf(list: ShareList | undefined, itemId: string) {
  return (
    list?.owned.find((s) =>
      s.follow?.versions.some((v) => v.item_id === itemId),
    ) ?? list?.owned.find((s) => s.item_id === itemId)
  );
}

/** A share of this one version that does not follow the output. */
function frozenShareOf(list: ShareList | undefined, itemId: string) {
  return list?.owned.find(
    (s) =>
      s.item_id === itemId &&
      !s.follow &&
      !s.ended_at &&
      s.recipients.some((person) => !person.removed),
  );
}

export class ShareVersionError extends Error {
  constructor(readonly code: string | undefined) {
    super(code ?? "view_share_unavailable");
  }
}

export type ItemFollow =
  | { kind: "ended"; at: string; isPublic: boolean }
  | { kind: "frozen"; start: () => Promise<void> }
  | {
      kind: "version";
      share: OwnerFollow;
      version: ShareVersion;
      newest: boolean;
      current: ShareVersion;
      /** The version one press goes back to. */
      previous?: ShareVersion;
      /** The public link, when it shows this older version, or shows one
       * while this is the newest (move). */
      link?: {
        created_at: string;
        move?: () => Promise<void>;
        /** The people have another version, but anyone with the link still
         * opens this one: end the link, or take it to what they see. */
        left?: { withdraw: () => Promise<void>; move?: () => Promise<void> };
      };
      show: (itemId: string, follow: boolean) => Promise<void>;
    };

/** What the owner is told of one item of a share that follows its output,
 * undefined when there is nothing to say. */
export function useItemFollow(itemId: string): ItemFollow | undefined {
  const context = useContext(SharingContext);
  const links = useViewLinks();
  const list = context?.list;
  const owned = ownedShareOf(list, itemId);
  const noteItem = context?.noteItem;
  const unknown = !!list && !owned;
  useEffect(() => {
    if (unknown) noteItem?.(itemId);
  }, [unknown, noteItem, itemId]);
  if (!context || !list?.named || !owned) return undefined;
  const { csrf, refresh } = context;
  const show = async (item: string, follow: boolean) => {
    try {
      const outcome = await writeOutcome(
        await jsonWrite(
          "view.share",
          `${path}/version`,
          { id: owned.address_id, item_id: item, follow },
          csrf,
        ).catch(() => undefined),
      );
      if (outcome.kind !== "ok")
        throw new ShareVersionError(
          outcome.kind === "refused" ? outcome.code : undefined,
        );
      await payload(outcome.response, "changed");
    } finally {
      refresh();
    }
  };
  const address = addressOf(links, itemId);
  const canPublish = typeof links === "object" && links.maxDays > 0;
  const shown = canPublish && !!address && isPublic(address);
  if (owned.ended_at)
    return { kind: "ended", at: owned.ended_at, isPublic: shown };
  if (!owned.follow)
    return owned.recipients.some((person) => !person.removed)
      ? { kind: "frozen", start: () => show(itemId, true) }
      : undefined;
  const { versions } = owned.follow;
  if (
    frozenShareOf(list, itemId) &&
    versions[0].item_id !== itemId &&
    owned.item_id !== itemId
  )
    return undefined;
  const at = versions.findIndex((v) => v.item_id === itemId);
  const now = versions.findIndex((v) => v.state === "current");
  if (at < 0 || now < 0) return undefined;
  const older = shown
    ? undefined
    : versions
        .slice(1)
        .map((v) => ({ v, address: addressOf(links, v.item_id) }))
        .find((x) => canPublish && x.address && isPublic(x.address));
  const old = at === 0 ? older : undefined;
  const { state } = versions[at];
  const currentAddress = addressOf(links, versions[now].item_id);
  const left =
    shown && address && (state === "taken_back" || state === "unshared")
      ? {
          withdraw: () => setViewPublic(csrf, itemId, false, 1),
          move:
            currentAddress && isPublic(currentAddress)
              ? undefined
              : () => moveViewLink(csrf, address, versions[now].item_id),
        }
      : undefined;
  return {
    kind: "version",
    share: owned.follow,
    version: versions[at],
    newest: at === 0,
    current: versions[now],
    previous: versions.slice(now + 1).find((v) => v.state === "earlier"),
    link:
      shown && (at > 0 || left)
        ? { created_at: versions[at].created_at, left }
        : old?.address
          ? {
              created_at: old.v.created_at,
              move: () =>
                moveViewLink(csrf, old.address as ViewAddress, itemId),
            }
          : undefined,
    show,
  };
}

export function useReceivedShares() {
  return useContext(SharingContext);
}

/** What the recipient is told of a following share: nothing new, or new
 * since this browser last opened it. One mark covers any number of updates,
 * and going back is one too: what is shown now may be a version they never
 * opened. */
export function shareNews(share: ReceivedShare, seen: number | undefined) {
  if (!share.update) return { fresh: false, tookBack: false };
  const { version, stepped_back } = share.update;
  return {
    fresh: seen !== version,
    tookBack: stepped_back && seen === version - 1,
  };
}

export function useFreshShares(): number {
  const context = useContext(SharingContext);
  const seen = useSharesSeen(context?.identity ?? "");
  return (
    context?.list?.received.filter((s) => shareNews(s, seen[s.id]).fresh)
      .length ?? 0
  );
}

export async function dismissEndedShare(csrf: string, id: string) {
  const response = await jsonWrite(
    "view.share",
    `${path}/dismiss`,
    { id },
    csrf,
  );
  if (!response.ok) throw new Error("view_share_unavailable");
}

export async function openReceivedShare(
  csrf: string,
  id: string,
  signal: AbortSignal,
) {
  const reply = await payload<{
    schema_version: 1;
    url: string;
    version?: number;
  }>(
    await jsonWrite("view.handoff", `${path}/open`, { id }, csrf, { signal }),
    "opened",
  );
  // The host chooses the isolated origin. Never place an app-origin URL in
  // the recipient's frame even if the gateway returns a malformed handoff.
  const handoff = new URL(reply.url);
  if (
    handoff.protocol !== "https:" ||
    handoff.origin === window.location.origin ||
    handoff.username ||
    handoff.password
  )
    throw new Error("view_share_unavailable");
  return { src: handoff.href, version: reply.version };
}
