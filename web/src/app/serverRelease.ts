import schema from "../../../contracts/v1/server-release.schema.json";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";

export const serverReleasePath = "/api/v1/server/release";
const github = "https://github.com/Open-Habitat/open-habitat";

export type PublishedRelease = {
  tag: string;
  published_at: string;
  prerelease: boolean;
};

export type ReleaseCheck = { schema_version: 1 } & (
  | { status: "newer"; checked_at: string; release: PublishedRelease }
  | { status: "no_newer"; checked_at: string }
  | { status: "unknown_version" | "unavailable" }
);

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);

export async function checkServerRelease(
  signal: AbortSignal,
): Promise<ReleaseCheck | "denied"> {
  const res = await fetch(serverReleasePath, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    redirect: "error",
    cache: "no-store",
  });
  if (res.status === 401 || res.status === 403) return "denied";
  if (!res.ok) throw new Error("release check unavailable");
  const v = await readJSON(res, 1024);
  if (!ajv.getSchema(schema.$id)?.(v)) throw new Error("invalid release reply");
  return v as ReleaseCheck;
}

// A validated tag is the only publisher-supplied value in these links.
export function releaseLinks(release: PublishedRelease) {
  const tag = encodeURIComponent(release.tag);
  return {
    notes: `${github}/releases/tag/${tag}`,
    upgrade: `${github}/blob/${tag}/docs/operations.md#named-release-upgrade`,
  };
}

export type ReleaseQuiet = "dismissed" | number;
const key = (identity: string) => `nah:${identity}:server-release-notices`;

export function readReleaseQuiet(identity: string, tag: string) {
  const value = readQuiet(identity)[tag];
  return value === "dismissed" || Number.isSafeInteger(value)
    ? value
    : undefined;
}

function readQuiet(identity: string): Record<string, ReleaseQuiet> {
  try {
    const raw = localStorage.getItem(key(identity));
    const data: unknown = raw && raw.length < 4096 ? JSON.parse(raw) : null;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return Object.fromEntries(
        Object.entries(data).filter(
          ([tag, value]) =>
            tag.length <= 64 &&
            /^v[0-9][0-9A-Za-z.-]*$/.test(tag) &&
            (value === "dismissed" || Number.isSafeInteger(value)),
        ),
      );
    }
  } catch {
    // Browser storage is not needed to read the notice.
  }
  return {};
}

export function writeReleaseQuiet(
  identity: string,
  tag: string,
  value: ReleaseQuiet | undefined,
) {
  try {
    const { [tag]: _, ...previous } = readQuiet(identity);
    const entries = Object.entries(previous).slice(-31);
    if (value !== undefined) entries.push([tag, value]);
    localStorage.setItem(
      key(identity),
      JSON.stringify(Object.fromEntries(entries)),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearReleaseQuiet(identity: string) {
  try {
    localStorage.removeItem(key(identity));
  } catch {
    // Storage was not available to the page.
  }
}

export function tomorrow(now: number) {
  const midnight = new Date(now);
  midnight.setDate(midnight.getDate() + 1);
  midnight.setHours(0, 0, 0, 0);
  return midnight.getTime();
}
