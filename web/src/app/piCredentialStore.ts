import schema from "../../../contracts/v1/pi-credentials.schema.json";
import { LazyAjv } from "./lazyAjv";
import { mutationFetch } from "./mutations";
import { readJSON } from "./readJSON";

export type KeyProvider = "openai" | "anthropic" | "deepseek" | "google";
export const legacyKeyProviders: KeyProvider[] = [
  "openai",
  "anthropic",
  "deepseek",
  "google",
];
type Key = { present: boolean; suffix: string | null };
export type Credentials = {
  schema_version: 1;
  subscription: { present: boolean };
  keys?: Record<string, Key>;
} & Record<KeyProvider, Key>;

export const storedKey = (data: Credentials | undefined, provider: string) =>
  data?.keys?.[provider] ??
  (legacyKeyProviders.includes(provider as KeyProvider)
    ? data?.[provider as KeyProvider]
    : undefined);

const path = "/api/v1/pi/credentials";
const valid = new LazyAjv({ strict: false }).compile(schema);
export async function readCredentials(
  response: Response,
): Promise<Credentials> {
  if (!response.ok) throw Error("unavailable");
  const data = await readJSON(response, 4096);
  if (!valid(data)) throw Error("contract");
  return data as Credentials;
}

export async function fetchCredentials(signal: AbortSignal) {
  return readCredentials(
    await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    }),
  );
}

export function writeCredential(csrf: string, provider: string, key?: string) {
  return mutationFetch(
    "pi.credentials",
    key === undefined ? `${path}/${encodeURIComponent(provider)}` : path,
    {
      method: key === undefined ? "DELETE" : "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "X-Agent-Host-CSRF": csrf,
      },
      body: key === undefined ? undefined : JSON.stringify({ provider, key }),
    },
  );
}
