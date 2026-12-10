import schema from "../../../contracts/v1/messaging-settings.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { boundedJSON } from "./speech";

export const messagingApps = ["signal", "whatsapp"] as const;
export type MessagingApp = (typeof messagingApps)[number];
export type MessagingState =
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
  chats: { id: string; label: string; selected: boolean; group?: boolean }[];
  pairing?: { uri: string; expires_at: string };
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
  const value = await boundedJSON(response, 256 << 10);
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
