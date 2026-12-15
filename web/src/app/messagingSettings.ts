import schema from "../../../contracts/v1/messaging-settings.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { boundedJSON } from "./speech";

export const messagingApps = ["signal", "whatsapp"] as const;
export type MessagingApp = (typeof messagingApps)[number];
export type MessagingState =
  | "disabled"
  | "runtime_unavailable"
  | "unlinked"
  | "linking"
  | "linked_no_chats"
  | "available"
  | "unavailable"
  | "relink_required"
  | "conflicting_session";
export type MessagingView = {
  app: MessagingApp;
  state: MessagingState;
  generation?: string;
  chats: MessagingChat[];
  pairing?: { uri: string; expires_in: number };
};

export type MessagingChat = {
  id: string;
  label: string;
  selected: boolean;
  group?: boolean;
  last_activity?: number;
  number?: string;
  profile_name?: string;
  shared_group?: string;
};

type Selection = { generation: string; chats: string[] };
type Action =
  | { op: "status" | "link" | "pairing" | "cancel" | "disconnect" }
  | { op: "select"; selection: Selection };
const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validView = ajv.compile<MessagingView>({
  $ref: `${schema.$id}#/$defs/view`,
});

export async function messagingSettings(
  app: MessagingApp,
  csrf: string,
  action: Action,
  signal: AbortSignal,
): Promise<MessagingView> {
  const { op } = action;
  const response = await jsonWrite(
    "integrations.messaging",
    `/api/v1/account/messaging/${app}/${op}`,
    action.op === "select" ? action.selection : undefined,
    csrf,
    {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      redirect: "error",
    },
  );
  if (!response.ok) throw new MessagingError(response.status);
  const value = await boundedJSON(response, 1 << 20);
  if (
    !validView(value) ||
    value.app !== app ||
    (value.pairing && op !== "link" && op !== "pairing")
  ) {
    throw new MessagingError(0);
  }
  return value;
}

export class MessagingError extends Error {
  constructor(readonly status: number) {
    super("messaging settings unavailable");
  }
}

/* Which apps this browser has seen offered. A failed status read cannot say
 * whether an app is offered, so only an app seen before keeps its tile, with
 * Disconnect, while its status is unreadable; an app never seen offered
 * stays hidden. Holds app names only. */
const offeredKey = "nah:messaging-offered";

export function offeredApps(): Set<MessagingApp> {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(offeredKey) ?? "[]",
    );
    return new Set(
      messagingApps.filter(
        (app) => Array.isArray(value) && value.includes(app),
      ),
    );
  } catch {
    return new Set();
  }
}

export function rememberOffered(app: MessagingApp, offered: boolean) {
  const apps = offeredApps();
  if (apps.has(app) === offered) return;
  if (offered) apps.add(app);
  else apps.delete(app);
  try {
    window.localStorage.setItem(offeredKey, JSON.stringify([...apps]));
  } catch {
    // Without storage a later unreadable status hides the tile, as before.
  }
}
