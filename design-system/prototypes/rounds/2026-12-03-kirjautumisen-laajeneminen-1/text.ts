// Every synthetic fact the demo shows: the server, its people, the company
// and its sign-in providers, the site file snippets. All of them invented.

export const HOST = 'habitat.example.org';
export const SSH_USER = 'aino';
export const PROMPT = `${SSH_USER}@habitat:~$`;
export const SITE = '/etc/open-habitat/site.json';
export const COMPANY = 'Esimerkki Oy';
export const DOMAIN = 'esimerkki.fi';

// People. Identities follow oidc-sign-in's model: local:<id> for a passkey
// account, github:<numeric id>, oidc:<hash(issuer, sub)>.
export const OWNER = {display: 'Aino Virtanen', account: 'aino-habitat', id: 'local:7x2m9qkd'};
export const EERO = {display: 'Eero Laine', account: 'eero', id: 'local:4k7qa1pz', email: `eero.laine@${DOMAIN}`, oidc: 'oidc:r5tw2c8hkq'};
export const SANNA = {display: 'Sanna Koski', account: 'sanna', id: 'oidc:mz3c7vq0jd', email: `sanna.koski@${DOMAIN}`};
export const MIKKO = {display: 'Mikko Salo', email: `mikko.salo@${DOMAIN}`};
export const OUTSIDER = {email: `tuomas.harju@${DOMAIN}`};

// The owner's invitation: one use, 72 hours, secret in the fragment like the
// owner's own setup link, used up only when the passkey is created.
export const INVITE_LINK = `https://${HOST}/join#Hq4mZ8tVk2cR`;
export const INVITE_UNTIL = 'su 6.12. klo 14.40';
export const INVITE_CMD = 'sudo open-habitat host invite --name "Eero Laine"';
export const APPLY_CMD = `sudo open-habitat host apply --site ${SITE}`;

// Account names already taken on the server, for the colleague's name step.
export const TAKEN: Record<string, string> = {
  aino: 'palvelimen SSH-tili', 'aino-habitat': 'Aino Virtasen tili', root: 'järjestelmän pääkäyttäjä',
  ubuntu: 'palvelimen oletustili', 'open-habitat': 'Open Habitatin palvelutili', admin: 'varattu järjestelmälle',
};
export type NameCheck = {state: 'ok' | 'taken' | 'invalid' | 'empty'; text: string};
export function checkName(name: string): NameCheck {
  if (!name) return {state: 'empty', text: 'Anna tilille nimi.'};
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(name))
    return {state: 'invalid', text: 'Pienet kirjaimet a–z, numerot, - ja _, alussa kirjain, enintään 32 merkkiä.'};
  if (TAKEN[name]) return {state: 'taken', text: `Varattu: ${name} on ${TAKEN[name]}.`};
  return {state: 'ok', text: `Vapaa. Habitat luo Linux-tilin ${name} ja kotihakemiston /home/${name}.`};
}

// The company's sign-in providers. `button` is the sign-in page's label,
// `kind` the plain-language name, `group` what the provider can say about
// membership (Google's sign-in carries no groups; it says the domain).
export type Prov = 'entra' | 'google' | 'oidc' | 'github';
export const PROV: Record<Prov, {name: string; short: string; button: string; issuer: string; callback: string; idp: string; group: string | null; groupEntry: string; groupWhy: string}> = {
  entra: {
    name: 'Microsoft Entra ID', short: 'Entra ID', button: `Kirjaudu ${COMPANY}n Microsoft-tilillä`,
    issuer: 'https://login.microsoftonline.com/3f2a9c71-5e0d-4b8a-9d16-2c4f0e7ab915/v2.0',
    callback: `https://${HOST}/auth/oidc/yritys/callback`, idp: 'login.microsoftonline.com',
    group: 'Habitat-käyttäjät', groupEntry: 'oidc:yritys:group:a1b2c3d4-0f1e-4d2c-9b8a-7e6f5d4c3b2a',
    groupWhy: 'Entra ID kertoo kirjautuessa, mihin ryhmiin henkilö kuuluu (ryhmän tunniste).',
  },
  google: {
    name: 'Google Workspace', short: 'Google', button: `Kirjaudu ${COMPANY}n Google-tilillä`,
    issuer: 'https://accounts.google.com',
    callback: `https://${HOST}/auth/oidc/yritys/callback`, idp: 'accounts.google.com',
    group: null, groupEntry: '',
    groupWhy: 'Google ei kerro kirjautuessa ryhmiä, vain yrityksen verkkotunnuksen.',
  },
  oidc: {
    name: 'Muu OpenID Connect (esim. Keycloak)', short: 'Keycloak', button: `Kirjaudu ${COMPANY}n tunnuksilla`,
    issuer: `https://sso.${DOMAIN}/realms/esimerkki`,
    callback: `https://${HOST}/auth/oidc/yritys/callback`, idp: `sso.${DOMAIN}`,
    group: '/habitat', groupEntry: 'oidc:yritys:group:/habitat',
    groupWhy: 'Keycloak kertoo ryhmät, kun sen asetuksiin on lisätty ryhmäjäsenyyden välitys.',
  },
  github: {
    name: 'GitHub', short: 'GitHub', button: 'Kirjaudu GitHubilla',
    issuer: 'https://github.com/login/oauth',
    callback: `https://${HOST}/auth/github/callback`, idp: 'github.com',
    group: 'esimerkki/habitat', groupEntry: 'esimerkki/habitat',
    groupWhy: 'GitHubissa ryhmä on organisaation tiimi, kuten nykyään.',
  },
};
export const PROVS: Prov[] = ['entra', 'google', 'oidc', 'github'];

export type Rule = 'all' | 'group' | 'listed';
export const RULE: Record<Rule, {name: string; text: string}> = {
  all: {name: 'Koko yritys', text: `Kaikki, joilla on ${COMPANY}n tili (${DOMAIN}).`},
  group: {name: 'Ryhmä', text: 'Vain ne, jotka kuuluvat yrityksen palvelussa valittuun ryhmään.'},
  listed: {name: 'Vain listatut henkilöt', text: 'Vain ne, jotka ylläpitäjä on lisännyt sähköpostiosoitteella.'},
};

/** The site file's sign-in block as the operator would write it. */
export function siteSource(p: Prov): string[] {
  if (p === 'github') return [
    '"sign_in": {',
    '  "github": {',
    '    "client_id": "Iv1.8a61f9b3a7aba766",',
    '    "secret_file": "/etc/open-habitat/secrets/github"',
    '  }',
    '}',
  ];
  return [
    '"sign_in": {',
    '  "oidc": {',
    '    "name": "yritys",',
    `    "label": "${PROV[p].button.replace('Kirjaudu ', '').replace(/^./, (c) => c.toUpperCase())}",`,
    `    "issuer": "${PROV[p].issuer}",`,
    '    "client_id": "6b1d4e2a-93c7-4f0e-b5a8-1d2c3e4f5a6b",',
    '    "secret_file": "/etc/open-habitat/secrets/oidc-yritys"',
    '  }',
    '}',
  ];
}

/** The admission entry the company rule becomes. */
export function ruleEntry(p: Prov, r: Rule): string | null {
  if (r === 'listed') return null;
  if (p === 'github') return r === 'group' ? 'github-team:esimerkki/habitat' : 'github-org:esimerkki';
  if (r === 'all' || !PROV[p].group) return `oidc:yritys:domain:${DOMAIN}`;
  return PROV[p].groupEntry;
}

export const FIX_DAY = 'ti 2.3.2027';
