import modelsSchema from "../../../contracts/v1/pi-models.schema.json";
import schema from "../../../contracts/v1/server-ai-settings.schema.json";
import type { RegisteredModelRoute } from "../components/modelRoutes";
import { LazyAjv } from "./lazyAjv";
import { adminWriteOutcome, mutationFetch } from "./mutations";
import { readJSON } from "./readJSON";

export type ServerAISettings = {
  region: "global" | "mainland_china";
  world: "cn" | "west" | "both";
};
export type ServerAIView = ServerAISettings & {
  schema_version: 1;
  routes: RegisteredModelRoute[];
};

const path = "/api/v1/server/ai-settings";
const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(modelsSchema);
ajv.addSchema(schema);
const validView = ajv.compile({ $ref: `${schema.$id}#/$defs/view` });

async function view(response: Response): Promise<ServerAIView> {
  if (!response.ok) throw Error("Server AI settings unavailable");
  const value = await readJSON(response, 32768);
  if (!validView(value)) throw Error("Invalid server AI settings");
  return value as ServerAIView;
}

export async function readServerAI(signal?: AbortSignal) {
  return view(
    await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    }),
  );
}

export async function saveServerAI(
  csrf: string,
  { region, world }: ServerAISettings,
) {
  const outcome = await adminWriteOutcome(
    await mutationFetch("server.ai-settings", path, {
      method: "PUT",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "X-Agent-Host-CSRF": csrf,
      },
      body: JSON.stringify({ region, world }),
    }),
  );
  if (outcome.kind === "refused" || outcome.kind === "declined") return outcome;
  if (outcome.kind !== "ok") throw Error("Unknown settings outcome");
  return { kind: "saved" as const, data: await view(outcome.response) };
}

// Personal choices can include plans the site's suggestion and shared key
// cannot use. The site's options must still match gateway validation.
export function onboardingRoutes(
  settings: ServerAIView,
  personal = false,
): RegisteredModelRoute[] {
  return (
    settings.routes
      .filter(
        (r) =>
          !r.existing_only &&
          !r.rule_off &&
          (personal || !r.interactive_only) &&
          (settings.world === "both" ||
            !!r.us_service === (settings.world === "west")),
      )
      // Both is available only outside mainland China, where Western routes
      // come first within each payment group, without hiding Chinese routes.
      .sort((a, b) => Number(!!b.us_service) - Number(!!a.us_service))
  );
}

export const preferredRegion = (settings: ServerAISettings) =>
  settings.region === "mainland_china" ? "mainland-china" : "world";
