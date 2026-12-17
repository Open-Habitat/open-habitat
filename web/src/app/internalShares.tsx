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
import {
  AccountPreferencesProvider,
  useExperimentalFeature,
} from "./accountPreferences";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";
import { ensureViewAddress, refreshViewLinks } from "./viewLinks";

const path = "/api/v1/view-shares";

export type SharePerson = {
  subject: string;
  display_name: string;
  login?: string;
  avatar_url?: string;
};
export type ShareRecipient = SharePerson & { removed: boolean };
type OwnerShare = {
  address_id: string;
  item_id: string;
  revision: string;
  recipients: ShareRecipient[];
};
export type ReceivedShare = {
  id: string;
  owner: string;
  title: string;
  kind: "files" | "view";
};
type ShareList = {
  schema_version: 1;
  named: boolean;
  owned: OwnerShare[];
  received: ReceivedShare[];
};

const ajv = new LazyAjv({ strict: false, addFormats: true });
for (const schema of [commonSchema, membersSchema, viewSchema, shareSchema])
  ajv.addSchema(schema);
const readers = {
  list: ajv.getSchema(`${shareSchema.$id}#/$defs/list`),
  people: ajv.getSchema(`${shareSchema.$id}#/$defs/people`),
  changed: ajv.getSchema(`${shareSchema.$id}#/$defs/changed`),
  handoff: ajv.getSchema(`${viewSchema.$id}#/$defs/handoff`),
};

async function payload<T>(result: Response, kind: keyof typeof readers) {
  if (!result.ok) throw new Error("view_share_unavailable");
  const body = await readJSON(result, 4 << 20);
  if (!readers[kind](body)) throw new Error("view_share_unavailable");
  return body as T;
}

type Sharing = {
  list?: ShareList;
  refresh: () => void;
  csrf: string;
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
      <InternalSharesProvider csrf={csrf}>{children}</InternalSharesProvider>
    </AccountPreferencesProvider>
  );
}

function InternalSharesProvider({
  csrf,
  children,
}: {
  csrf?: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<{ csrf: string; list?: ShareList }>();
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
  return (
    <SharingContext.Provider
      value={
        csrf
          ? {
              list: state?.csrf === csrf ? state.list : undefined,
              refresh,
              csrf,
            }
          : undefined
      }
    >
      {children}
    </SharingContext.Provider>
  );
}

export type ItemSharing = {
  named: boolean;
  available: boolean;
  recipients: readonly ShareRecipient[];
  directory: (signal: AbortSignal) => Promise<SharePerson[]>;
  save: (recipients: readonly string[], privateOnly?: boolean) => Promise<void>;
};
export function useItemSharing(itemId: string): ItemSharing | undefined {
  const enabled = useExperimentalFeature("internal-sharing");
  const context = useContext(SharingContext);
  const owned = context?.list?.owned.find((s) => s.item_id === itemId);
  const named = enabled && !!context?.list?.named;
  if (!context || (!named && !owned)) return undefined;
  const { csrf, refresh } = context;
  return {
    named,
    available: !!context.list?.named,
    recipients: owned?.recipients ?? [],
    async directory(signal) {
      if (!named) return [];
      const response = await fetch(`${path}/people`, {
        cache: "no-store",
        signal,
      });
      return (await payload<{ people: SharePerson[] }>(response, "people"))
        .people;
    },
    async save(recipients, privateOnly = false) {
      try {
        const addressId =
          owned?.address_id ??
          (await ensureViewAddress(csrf, itemId)).address_id;
        await payload(
          await jsonWrite(
            "view.share",
            path,
            {
              id: addressId,
              revision: owned?.revision ?? "",
              recipients,
              private: privateOnly,
            },
            csrf,
          ),
          "changed",
        );
      } finally {
        refresh();
        void refreshViewLinks().catch(() => {});
      }
    },
  };
}

export function useReceivedShares() {
  return useContext(SharingContext);
}

export async function openReceivedShare(
  csrf: string,
  id: string,
  signal: AbortSignal,
) {
  const reply = await payload<{ schema_version: 1; url: string }>(
    await jsonWrite("view.handoff", `${path}/open`, { id }, csrf, { signal }),
    "handoff",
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
  return handoff.href;
}
