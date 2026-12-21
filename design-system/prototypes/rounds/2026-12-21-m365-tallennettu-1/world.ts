import type { Provider } from "../../../../web/src/app/integrations";
import type { AnySection, IntegrationApp, IntegrationApps, IntegrationTenant } from "../../../../web/src/app/serverIntegrations";
import type { MsKind, MsLevel } from "../../../../web/src/components/MicrosoftLevels";

// Synthetic: Example Studio. Every organisation and identifier is invented.
export const ORG = "Example Studio Oy";
const OWN = "6d1f0c2a-3b7e-4a51-9c8d-2e4f6a8b0c13";
const AT = "2026-12-01T08:10:00Z";
const id: Record<MsLevel, string> = {
  full: "3f2a91c4-7d0e-4b6a-9c15-e8a4b2d7f031",
  nosend: "5b7c02d9-8e1f-4a3b-b6c4-0d9e2f1a7c52",
  drafts: "8d4e16a3-2b5c-4f7d-9e0a-6c1b3d5f8e74",
  read: "a1c9e7f5-4d3b-4e2a-8f6c-2b0d9e7a5c96",
};
export const sectionOf = (kind: MsKind, l: MsLevel) =>
  `microsoft${kind === "shared" ? "_shared" : ""}${l === "full" ? "" : `_${l}`}` as AnySection;
export const app = (kind: MsKind, l: MsLevel, client = id[l], tenant = OWN): IntegrationApp =>
  ({ provider: sectionOf(kind, l), client_id: client, tenant_id: tenant, usable: true, source: "site_admin", actor: "51234000", at: AT });
export const tenant = (tenant_id: string, label: string): IntegrationTenant => ({ tenant_id, label, source: "site_admin", actor: "51234000", at: AT });
const own = tenant(OWN, ORG);
const partners = tenant("9a4e7b21-5c3d-4f60-8e1a-7b2c9d0e4f35", "Example Partners Oy");
const books = tenant("c3b8d5e0-1a2f-4b7c-a6d9-0e5f8a3b2c47", "Example Books Oy");
export const NAMES = { "51234000": "kaisa-example" };

const page = (apps: IntegrationApp[], tenants: IntegrationTenant[]): IntegrationApps =>
  ({ schema_version: 1, browser_setup: true, tenants, apps: [
    { provider: "google", client_id: "704213598812-example.apps.googleusercontent.com", usable: true, source: "site_admin", actor: "51234000", at: AT }, ...apps] });

/** Where the scene stops. rest: saved state only; the direction decides
 * whether anything needs opening to see it. */
export type Stop =
  | { at: "rest" }
  | { at: "start"; pick: MsLevel[] }
  | { at: "walk"; pick: MsLevel[]; step: string; part: string; org?: string; close?: true; save?: true };
export type SceneId = "luku" | "taso" | "kesken" | "nimi" | "nimeton" | "rajattu" | "muunnettu" | "sekaisin" | "lista";
export const SCENES: Record<SceneId, { apps: IntegrationApps; stop: Stop; listFails?: true }> = {
  luku: { apps: page([app("shared", "read")], [own]), stop: { at: "rest" } },
  taso: { apps: page([app("shared", "read")], [own, partners, books]), stop: { at: "start", pick: ["drafts"] } },
  kesken: { apps: page([app("shared", "read")], [own, partners]), stop: { at: "walk", pick: ["drafts"], step: "permissions", part: "perms", close: true } },
  nimi: { apps: page([app("own", "read")], [own, partners]), stop: { at: "walk", pick: ["read"], step: "save", part: "ids" } },
  nimeton: { apps: page([app("own", "read")], []), stop: { at: "walk", pick: ["read"], step: "convert", part: "publisher" } },
  rajattu: { apps: page([app("own", "read")], [own, partners, books]), stop: { at: "walk", pick: ["read"], step: "convert", part: "tenants" } },
  muunnettu: { apps: page([app("own", "read"), app("shared", "read")], [own]), stop: { at: "rest" } },
  sekaisin: { apps: page([app("own", "full"), app("shared", "read")], [own, partners, books]), stop: { at: "rest" } },
  lista: { apps: page([app("own", "read")], []), listFails: true, stop: { at: "walk", pick: ["read"], step: "save", part: "ids", org: ORG, save: true } },
};
const prov = (p: Provider["id"], extra: object = {}) => ({ id: p, available: true, login: "app_password", services: ["mail"], ...extra }) as Provider;
export const PROVIDERS: Provider[] = [prov("google"), prov("microsoft"), prov("apple"), prov("imap"), prov("caldav"), prov("carddav"),
  prov("dropbox", { available: false, unavailable_reason: "app_credentials_required" })];
