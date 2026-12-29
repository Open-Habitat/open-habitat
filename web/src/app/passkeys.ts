import githubCodeHostSchema from "../../../contracts/v1/github-code-host.schema.json";
import schema from "../../../contracts/v1/passkeys.schema.json";
import siteSchema from "../../../contracts/v1/site-sign-in.schema.json";
import { LazyAjv } from "./lazyAjv";
import { mutationFetch } from "./mutations";
import { readJSON } from "./readJSON";

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validSite = ajv.compile(siteSchema);
const validGitHubCodeHost = ajv.compile(githubCodeHostSchema);

export type GitHubCodeHost =
  | { schema_version: 1; state: "disconnected" }
  | {
      schema_version: 1;
      state: "connected";
      login: string;
      generation: string;
    };

export async function readGitHubCodeHost(
  signal?: AbortSignal,
): Promise<GitHubCodeHost | null> {
  const response = await fetch("/api/v1/integrations/github", {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  if (response.status === 403) return null;
  return reply(response, "githubCodeHost");
}
export type Passkey = {
  id: string;
  name: string;
  created_at: string;
  last_used_at?: string;
  current: boolean;
  synced: boolean;
  backed_up: boolean;
  transports: string[];
};
export type PasskeyList = {
  passkeys: Passkey[];
  session_method: "passkey" | "link";
  change: "allowed" | "verification_required" | "sign_in_required";
  verified_until?: string;
};
export type SetupDescription =
  | { kind: "setup"; expires_at: string; suggested_account?: string }
  | { kind: "invite"; expires_at: string; invited_by?: string }
  | {
      kind: "recovery";
      expires_at: string;
      account: string;
      display_name: string;
      passkeys: Passkey[];
    };
export type NameCheck = {
  state: "free" | "taken" | "invalid";
  alternatives: string[];
};
export class PasskeyError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
async function reply<T>(response: Response, definition?: string): Promise<T> {
  if (!response.ok) {
    let code = response.status === 401 ? "login" : "unavailable";
    try {
      const body = (await readJSON(response, 4096)) as {
        error?: { code?: unknown };
      };
      if (typeof body.error?.code === "string") code = body.error.code;
    } catch {
      /* Do not show response text. */
    }
    throw new PasskeyError(code);
  }
  if (!definition) {
    if (response.status !== 204) throw new PasskeyError("unavailable");
    return undefined as T;
  }
  const value = await readJSON(response, 128 * 1024);
  const valid =
    definition === "description"
      ? ajv.getSchema(`${schema.$id}#/$defs/describeSetup`)(value) ||
        ajv.getSchema(`${schema.$id}#/$defs/describeRecovery`)(value) ||
        ajv.getSchema(`${schema.$id}#/$defs/describeInvite`)(value)
      : definition === "githubCodeHost"
        ? validGitHubCodeHost(value)
        : ajv.getSchema(`${schema.$id}#/$defs/${definition}`)(value);
  if (!valid) throw new PasskeyError("unavailable");
  return value as T;
}
export async function passkeyPost<T>(
  path: string,
  body: unknown,
  definition?: string,
  csrf?: string,
  signal?: AbortSignal,
): Promise<T> {
  return reply<T>(
    await mutationFetch(
      path === "/auth/passkey/github-disconnect/finish"
        ? "integrations.github_disconnect"
        : "account.passkeys",
      path,
      {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        signal,
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-Agent-Host-CSRF": csrf } : {}),
        },
        body: JSON.stringify(body),
      },
    ),
    definition,
  );
}
export async function readPasskeys(signal?: AbortSignal): Promise<PasskeyList> {
  return reply(
    await fetch("/auth/passkeys", {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    }),
    "passkeyList",
  );
}
type SiteSignIn = { source: "github" | "local" | "oidc"; server_census?: true };

export async function readSignInSite(
  signal?: AbortSignal,
): Promise<SiteSignIn> {
  const response = await fetch("/api/v1/site/sign-in", {
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new PasskeyError("unavailable");
  const value = await readJSON(response, 4096);
  if (!validSite(value)) throw new PasskeyError("unavailable");
  return value as SiteSignIn;
}
export async function signInSource(signal?: AbortSignal) {
  return (await readSignInSite(signal)).source;
}
export function passkeysSupported() {
  return (
    typeof PublicKeyCredential !== "undefined" &&
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === "function" &&
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === "function" &&
    typeof PublicKeyCredential.prototype.toJSON === "function"
  );
}
type Creation = {
  ceremony: string;
  options: PublicKeyCredentialCreationOptionsJSON;
};
type Assertion = {
  ceremony: string;
  options: PublicKeyCredentialRequestOptionsJSON;
};
// Send only the contract's credential members; browser extensions and the
// convenience publicKey/publicKeyAlgorithm fields are not our wire format.
export async function createPasskey(begin: Creation, signal?: AbortSignal) {
  const key = (await navigator.credentials.create({
    publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(begin.options),
    signal,
  })) as PublicKeyCredential | null;
  if (!key) throw new PasskeyError("cancelled");
  const json = key.toJSON() as RegistrationResponseJSON;
  return {
    ceremony: begin.ceremony,
    credential: {
      id: json.id,
      rawId: json.rawId,
      type: json.type,
      ...(json.authenticatorAttachment
        ? { authenticatorAttachment: json.authenticatorAttachment }
        : {}),
      response: {
        clientDataJSON: json.response.clientDataJSON,
        attestationObject: json.response.attestationObject,
        transports: json.response.transports,
      },
    },
  };
}
export async function signInFromEntry(returnTo: string) {
  const source = await signInSource();
  if (source === "local") {
    await assertPasskey("sign-in");
    window.location.reload();
    return;
  }
  window.location.assign(
    `/auth/${source}/start?${new URLSearchParams({ return_to: returnTo })}`,
  );
}

export async function assertPasskey(
  purpose: "sign-in" | "verify",
  csrf?: string,
  signal?: AbortSignal,
): Promise<void> {
  await performAssertion(purpose, undefined, csrf, signal);
}

export function disconnectGitHub(
  generation: string,
  csrf: string,
  signal?: AbortSignal,
) {
  return performAssertion<GitHubCodeHost>(
    "github-disconnect",
    { generation },
    csrf,
    signal,
  );
}

/** Confirms the person's sign-in with their own passkey before the
 * administrator write purpose names (adminConfirmation). */
export function confirmWithPasskey(
  purpose: string,
  csrf: string,
  signal?: AbortSignal,
) {
  return performAssertion<{ verified_until: string }>(
    "confirm",
    { purpose },
    csrf,
    signal,
  );
}

async function performAssertion<T>(
  purpose: "sign-in" | "verify" | "github-disconnect" | "confirm",
  target?: { generation: string } | { purpose: string },
  csrf?: string,
  signal?: AbortSignal,
): Promise<T> {
  const base = `/auth/passkey/${purpose}`;
  const begin = await passkeyPost<Assertion>(
    `${base}/begin`,
    target,
    "ceremonyReply",
    csrf,
    signal,
  );
  const key = (await navigator.credentials.get({
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(begin.options),
    signal,
  })) as PublicKeyCredential | null;
  if (!key) throw new PasskeyError("cancelled");
  const json = key.toJSON() as AuthenticationResponseJSON;
  return passkeyPost<T>(
    `${base}/finish`,
    {
      ceremony: begin.ceremony,
      credential: {
        id: json.id,
        rawId: json.rawId,
        type: json.type,
        ...(json.authenticatorAttachment
          ? { authenticatorAttachment: json.authenticatorAttachment }
          : {}),
        response: {
          clientDataJSON: json.response.clientDataJSON,
          authenticatorData: json.response.authenticatorData,
          signature: json.response.signature,
          ...(json.response.userHandle
            ? { userHandle: json.response.userHandle }
            : {}),
        },
      },
    },
    purpose === "verify" || purpose === "confirm"
      ? "verifyReply"
      : purpose === "github-disconnect"
        ? "githubCodeHost"
        : undefined,
    csrf,
    signal,
  );
}
export async function addPasskey(csrf: string, signal?: AbortSignal) {
  const begin = await passkeyPost<Creation>(
    "/auth/passkeys/add/begin",
    undefined,
    "ceremonyReply",
    csrf,
    signal,
  );
  const answer = await createPasskey(begin, signal);
  return passkeyPost(
    "/auth/passkeys/add/finish",
    answer,
    "addFinishReply",
    csrf,
    signal,
  );
}
export async function beginSetup(body: unknown, signal?: AbortSignal) {
  const begin = await passkeyPost<Creation>(
    "/auth/setup/begin",
    body,
    "setupBeginReply",
    undefined,
    signal,
  );
  return createPasskey(begin, signal);
}
export function passkeyErrorCode(error: unknown): string {
  if (
    error instanceof DOMException &&
    ["NotAllowedError", "AbortError"].includes(error.name)
  )
    return "cancelled";
  return error instanceof PasskeyError ? error.code : "unavailable";
}
