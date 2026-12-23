import common from "../../../contracts/v1/common.schema.json";
import cloneSchema from "../../../contracts/v1/github-clone.schema.json";
import cloneProgressSchema from "../../../contracts/v1/github-clone-progress.schema.json";
import githubReposSchema from "../../../contracts/v1/github-repos.schema.json";
import integrationsSchema from "../../../contracts/v1/integrations.schema.json";
import modelsSchema from "../../../contracts/v1/pi-models.schema.json";
import accessSchema from "../../../contracts/v1/server-access.schema.json";
import aiSettingsSchema from "../../../contracts/v1/server-ai-settings.schema.json";
import serverSchema from "../../../contracts/v1/server-onboarding.schema.json";
import siteSchema from "../../../contracts/v1/site-onboarding.schema.json";
import siteTextSchema from "../../../contracts/v1/site-text.schema.json";
import { liveText } from "../i18n";
import { onboardingSettingsText } from "../text/onboardingSettings";
import type { IntegrationList, ProviderId } from "./integrations";
import { LazyAjv } from "./lazyAjv";
import { mutationFetch, writeOutcome } from "./mutations";
import { type NoteSiteInstructions, noteQuestionIds } from "./noteInstruction";
import { readJSON as bounded } from "./readJSON";
import type { ServerAIView } from "./serverAI";
import type { SiteTextView } from "./siteText";

const txt = liveText(onboardingSettingsText);

// The site onboarding configuration (ADR 0030) lives in the gateway's
// administration state. An administrator reads and replaces it whole under a
// version; a signed-in person reads only the steps and the offer, never the
// default repositories. Every reply is checked against the contract.

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
ajv.addSchema(integrationsSchema);
ajv.addSchema(githubReposSchema);
ajv.addSchema(cloneSchema);
ajv.addSchema(cloneProgressSchema);
ajv.addSchema(accessSchema);
ajv.addSchema(serverSchema);
ajv.addSchema(modelsSchema);
ajv.addSchema(aiSettingsSchema);
ajv.addSchema(siteTextSchema);
export const serverOnboardingDefinition = (name: string) =>
  ajv.compile({ $ref: `${serverSchema.$id}#/$defs/${name}` });
const validServer = serverOnboardingDefinition("configuration");
const validSite = ajv.compile(siteSchema);

export type RepositoryMode = "preselected" | "auto" | "skip";
/** A registry route ID, or the reserved offers all and site_key. */
export type AIOffer = string;
export type OnboardingIntegration = { provider: ProviderId; required: boolean };
export type OnboardingDocument = {
  repositories: { mode: RepositoryMode; defaults: string[] };
  integrations: OnboardingIntegration[];
  ai_account: { offer: AIOffer };
  /** The site's part of the note conversation: its own instruction to a
   * new person's agent and the Habitat questions it hides. */
  instructions: NoteSiteInstructions;
};
export type KeyProvider = string;
/** The stored site AI key as it is ever read back. */
export type SiteKey = { provider: KeyProvider; suffix: string; set_at: string };
export type OnboardingConfig = OnboardingDocument & {
  schema_version: 1;
  version: number;
  ai_settings?: ServerAIView;
  /** What a rule from site.json has suspended until it is repaired. */
  rule_conflict?: "site_key" | "offer" | "rules_unavailable";
  /** Present exactly while the site holds an AI key (offer site_key). */
  site_key?: SiteKey;
  /** Only in a set's reply: each earlier copy the new key replaced. */
  rotation?: { subject: string; outcome: string }[];
};
export type SiteOnboarding = {
  schema_version: 1;
  /** imports: the defaults the site fetches for this person, only their own
   * readable ones, from the sign-in that created their account. */
  repositories: { mode: RepositoryMode; imports?: string[] };
  integrations: OnboardingIntegration[];
  ai_account: { offer: AIOffer };
  ai_settings?: ServerAIView;
  /** The site's part of the note conversation, shown to the person. */
  instructions: NoteSiteInstructions;
  /** The sign-in that created this person's account seeded the site AI
   * key: usable Pi credentials then do not end the route. */
  ai_key_seeded?: true;
  site_text?: SiteTextView;
  /** The site key copy the site gave this person, from its own record. */
  site_key_copy?: {
    provider: KeyProvider;
    suffix: string;
    at: string;
    current: boolean;
  };
};

export const maxDefaults = 20;
// Twenty defaults and the site's instruction at its longest, JSON-escaped.
const replyLimit = 65536;
/** The integrations catalog's order, which the route's steps follow. */
export const providerOrder: ProviderId[] = [
  "google",
  "microsoft",
  "apple",
  "imap",
  "caldav",
  "carddav",
  "dropbox",
];
/** GitHub's owner/repo grammar, as the contract states it. */
export const repositoryName =
  /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
export const validRepositoryName = (name: string) =>
  repositoryName.test(name) && !/\/\.{1,2}$/.test(name);

/** The parts of a configuration an administrator edits, in canonical order. */
export function documentOf(c: OnboardingDocument): OnboardingDocument {
  return {
    repositories: {
      mode: c.repositories.mode,
      defaults: [...c.repositories.defaults],
    },
    integrations: providerOrder.flatMap((p) =>
      c.integrations.filter((i) => i.provider === p),
    ),
    ai_account: { offer: c.ai_account.offer },
    instructions: {
      text: c.instructions.text,
      hidden: noteQuestionIds.filter((q) => c.instructions.hidden.includes(q)),
    },
  };
}
/** Whether this installation has each provider ready (its catalog entry is
 * Available); a provider missing here is not known to be ready. */
export type ProviderReadiness = Partial<Record<ProviderId, boolean>>;
export const readinessOf = (list: IntegrationList): ProviderReadiness =>
  Object.fromEntries(list.providers.map((p) => [p.id, p.available]));

/** The integration steps of a person's route: each integration the site
 * added whose provider is ready, in the catalog's order. One that is not
 * ready, or whose readiness is unknown, is hidden but stays in the
 * configuration, so it returns when the provider is ready again (Jari
 * 2026-10-24). The person's route and the administrator's preview both
 * take their steps from here. */
export function routeIntegrations(
  integrations: OnboardingIntegration[],
  ready: ProviderReadiness,
): OnboardingIntegration[] {
  return providerOrder.flatMap((p) =>
    integrations.filter((i) => i.provider === p && ready[p] === true),
  );
}

/** Whether the person's route has a Repot step: not when the site fetches
 * nothing and shows no chooser. */
export const hasRepositoryStep = (mode: RepositoryMode, siteRepos: number) =>
  mode !== "skip" || siteRepos > 0;

export const sameDocument = (a: OnboardingDocument, b: OnboardingDocument) =>
  JSON.stringify(documentOf(a)) === JSON.stringify(documentOf(b));

async function read<T>(
  url: string,
  valid: (v: unknown) => boolean,
  signal?: AbortSignal,
): Promise<T> {
  const r = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  if (!r.ok) throw new Error("Onboarding unavailable");
  const value = await bounded(r, replyLimit);
  if (!valid(value)) throw new Error("Invalid onboarding");
  return value as T;
}

export const readServerOnboarding = (signal?: AbortSignal) =>
  read<OnboardingConfig>("/api/v1/server/onboarding", validServer, signal);

/** What a signed-in person's route is built from. */
export const readSiteOnboarding = (signal?: AbortSignal) =>
  read<SiteOnboarding>("/api/v1/onboarding/site", validSite, signal);

/** Why a save did not happen, or that it may have: a refusal wrote nothing,
 * an uncertain save must be read back before another attempt. */
export type SaveResult =
  | { kind: "saved"; config: OnboardingConfig }
  | { kind: "refused"; code: string }
  | { kind: "uncertain" }
  | { kind: "login" };

export async function saveServerOnboarding(
  csrf: string,
  expectedVersion: number,
  doc: OnboardingDocument,
): Promise<SaveResult> {
  let response: Response | undefined;
  try {
    response = await mutationFetch(
      "server.onboarding",
      "/api/v1/server/onboarding",
      {
        method: "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "X-Agent-Host-CSRF": csrf,
        },
        body: JSON.stringify({
          expected_version: expectedVersion,
          ...documentOf(doc),
        }),
      },
    );
  } catch {
    return { kind: "uncertain" };
  }
  const outcome = await writeOutcome(response);
  if (outcome.kind === "refused")
    return { kind: "refused", code: outcome.code };
  if (outcome.kind !== "ok") return outcome;
  try {
    const value = await bounded(outcome.response, replyLimit);
    if (validServer(value))
      return { kind: "saved", config: value as OnboardingConfig };
  } catch {}
  // Saved by the host's word, but its reply cannot be read: read it again.
  return { kind: "uncertain" };
}

const validSiteKeySet = serverOnboardingDefinition("site_key_set");
export const validSiteKey = (provider: KeyProvider, key: string) =>
  validSiteKeySet({ provider, key });

async function siteKeyWrite(
  csrf: string,
  verb: "set" | "delete",
  body: object,
): Promise<SaveResult> {
  let response: Response | undefined;
  try {
    response = await mutationFetch(
      "server.onboarding.ai-key",
      `/api/v1/server/onboarding/ai-key/${verb}`,
      {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "X-Agent-Host-CSRF": csrf,
        },
        body: JSON.stringify(body),
      },
    );
  } catch {
    return { kind: "uncertain" };
  }
  const outcome = await writeOutcome(response);
  if (outcome.kind === "refused")
    return { kind: "refused", code: outcome.code };
  if (outcome.kind !== "ok") return outcome;
  try {
    const value = await bounded(outcome.response, replyLimit);
    if (validServer(value))
      return { kind: "saved", config: value as OnboardingConfig };
  } catch {}
  return { kind: "uncertain" };
}

/** Stores the site AI key and makes the offer site_key. The key is sent once
 * and never comes back. */
export const setSiteKey = (csrf: string, provider: KeyProvider, key: string) =>
  siteKeyWrite(csrf, "set", { provider, key });

/** Removes the site AI key; offer is what new people get instead. */
export const deleteSiteKey = (
  csrf: string,
  offer: Exclude<AIOffer, "site_key">,
) => siteKeyWrite(csrf, "delete", { offer });

/** A refusal in words the administrator can act on. */
export function refusalText(code: string): string {
  if (code === "too_many_defaults") return txt.tooManyDefaults(maxDefaults);
  return txt.refusals[code] ?? txt.refusedDefault;
}
