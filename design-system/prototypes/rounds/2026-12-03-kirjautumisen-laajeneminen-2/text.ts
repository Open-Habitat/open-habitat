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
export const SANNA = {display: 'Sanna Koski', suggest: 'sanna', id: 'oidc:mz3c7vq0jd', email: `sanna.koski@${DOMAIN}`};
export const MIKKO = {display: 'Mikko Salo', account: 'mikko', id: 'oidc:q8vd1ne4xa', email: `mikko.salo@${DOMAIN}`};
export const LISTED = `pekka.aho@${DOMAIN}`;
export const OUTSIDER = {email: `tuomas.harju@${DOMAIN}`};

// The owner's invitation: one use, 72 hours, secret in the fragment like the
// owner's own setup link, used up only when the passkey is created.
export const INVITE_LINK = `https://${HOST}/join#Hq4mZ8tVk2cR`;
export const INVITE_UNTIL = 'su 6.12. klo 14.40';
export const APPLY_CMD = 'sudo open-habitat host apply';

// The passkey setting beside a company sign-in (site.json, root's).
export type Pk = 'administrators' | 'everyone';
export const PK: Record<Pk, {chip: string; short: string; line: string}> = {
  administrators: {
    chip: 'Vain ylläpitäjät', short: 'vain ylläpitäjät',
    line: `Pääsyavain on ylläpitäjien varatie. Muut kirjautuvat aina yritystilillä, joten kun ${COMPANY} sulkee tilin, pääsy Habitatiin päättyy samalla.`,
  },
  everyone: {
    chip: 'Kaikki', short: 'kaikki',
    line: 'Kuka tahansa voi lisätä pääsyavaimen yritystilin rinnalle. Se toimii, vaikka yrityksen palvelu ei vastaisi, mutta myös sen jälkeen, kun yritys on sulkenut tilin, kunnes ylläpitäjä poistaa henkilön.',
  },
};

// Account names already taken on the server. The page says only that a name
// is taken (name_check answers free/taken/invalid), never whose it is, except
// for the SSH user whose reason is the server's own.
export const TAKEN = new Set(['aino', 'aino-habitat', 'root', 'ubuntu', 'open-habitat', 'admin', 'sanna', 'mikko']);
export type NameCheck = {state: 'ok' | 'taken' | 'invalid' | 'empty'; text: string; alt: string[]};
export function checkName(name: string): NameCheck {
  if (!name) return {state: 'empty', text: 'Anna tilille nimi.', alt: []};
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(name) || name.endsWith('-secrets'))
    return {state: 'invalid', text: 'Pienet kirjaimet a–z, numerot, - ja _, alussa kirjain, enintään 32 merkkiä.', alt: []};
  if (TAKEN.has(name)) {
    const alt = [`${name}-habitat`, `${name}2`].filter((n) => !TAKEN.has(n));
    return {state: 'taken', text: `Varattu: ${name} on jo käytössä tällä palvelimella.`, alt};
  }
  return {state: 'ok', text: `Vapaa. Habitat luo Linux-tilin ${name} ja kotihakemiston /home/${name}.`, alt: []};
}

// The company's sign-in providers. `button` is the sign-in page's label,
// `kind` the plain-language name, `group` what the provider can say about
// membership (Google's sign-in carries no groups; it says the domain).
export type Prov = 'entra' | 'google' | 'oidc' | 'github';
export const PROV: Record<Prov, {name: string; short: string; button: string; issuer: string; idp: string; group: string | null; groupEntry: string; groupWhy: string}> = {
  entra: {
    name: 'Microsoft Entra ID', short: 'Entra ID', button: `Kirjaudu ${COMPANY}n Microsoft-tilillä`,
    issuer: 'https://login.microsoftonline.com/3f2a9c71-5e0d-4b8a-9d16-2c4f0e7ab915/v2.0', idp: 'login.microsoftonline.com',
    group: 'Habitat-käyttäjät', groupEntry: 'oidc:yritys:group:a1b2c3d4-0f1e-4d2c-9b8a-7e6f5d4c3b2a',
    groupWhy: 'Entra ID kertoo kirjautuessa, mihin ryhmiin henkilö kuuluu.',
  },
  google: {
    name: 'Google Workspace', short: 'Google', button: `Kirjaudu ${COMPANY}n Google-tilillä`,
    issuer: 'https://accounts.google.com', idp: 'accounts.google.com',
    group: null, groupEntry: '', groupWhy: 'Google ei kerro kirjautuessa ryhmiä, vain yrityksen verkkotunnuksen.',
  },
  oidc: {
    name: 'Muu OpenID Connect (esim. Keycloak)', short: 'Keycloak', button: `Kirjaudu ${COMPANY}n tunnuksilla`,
    issuer: `https://sso.${DOMAIN}/realms/esimerkki`, idp: `sso.${DOMAIN}`,
    group: '/habitat', groupEntry: 'oidc:yritys:group:/habitat',
    groupWhy: 'Keycloak kertoo ryhmät, kun ryhmäjäsenyyden välitys on päällä.',
  },
  github: {
    name: 'GitHub', short: 'GitHub', button: 'Kirjaudu GitHubilla',
    issuer: 'https://github.com/login/oauth', idp: 'github.com',
    group: 'esimerkki/habitat', groupEntry: 'github-team:esimerkki/habitat',
    groupWhy: 'GitHubissa ryhmä on organisaation tiimi, kuten nykyään.',
  },
};
export const PROVS: Prov[] = ['entra', 'google', 'oidc', 'github'];
export const callback = (p: Prov) => `https://${HOST}/auth/${p === 'github' ? 'github' : 'oidc'}/callback`;

export type Rule = 'all' | 'group' | 'listed';
export const RULE: Record<Rule, {name: string; text: string}> = {
  all: {name: 'Koko yritys', text: `Kaikki, joilla on ${COMPANY}n tili (${DOMAIN}).`},
  group: {name: 'Ryhmä', text: 'Vain ne, jotka kuuluvat yrityksen palvelussa valittuun ryhmään.'},
  listed: {name: 'Vain sallitut henkilöt', text: 'Vain ne, jotka ylläpitäjä on sallinut Asetuksissa sähköpostiosoitteella.'},
};

/** The admission entry the company rule becomes. */
export function ruleEntry(p: Prov, r: Rule): string | null {
  if (r === 'listed') return null;
  if (p === 'github') return r === 'group' ? PROV.github.groupEntry : 'github-org:esimerkki';
  if (r === 'all' || !PROV[p].group) return `oidc:yritys:domain:${DOMAIN}`;
  return PROV[p].groupEntry;
}

/**
 * The gateway block of site.json as root writes it. `gateway.sign_in` names
 * the one company source (ADR 0041's field, gaining "oidc"); passkeys are
 * always there beside it, and `gateway.passkeys` says for whom.
 * `pkLine` is written only when it differs from the default.
 */
export function siteGateway(p: Prov, pk: Pk, dflt: Pk, rule: Rule): string[] {
  const entry = ruleEntry(p, rule);
  const pkLine = pk === dflt ? [] : [`    "passkeys": "${pk}",`];
  const src = p === 'github'
    ? ['    "sign_in": "github",', ...pkLine, '    "oauth_client_id": "Iv1.8a61f9b3a7aba766",', '    "oauth_secret_file": "/etc/open-habitat/secrets/github"']
    : ['    "sign_in": "oidc",', ...pkLine, '    "oidc": {',
      `      "label": "${PROV[p].button.replace('Kirjaudu ', '').replace(/^./, (c) => c.toUpperCase())}",`,
      `      "issuer": "${PROV[p].issuer}",`,
      '      "client_id": "6b1d4e2a-93c7-4f0e-b5a8-1d2c3e4f5a6b",',
      '      "secret_file": "/etc/open-habitat/secrets/oidc"',
      '    }'];
  return [
    '{', '  "gateway": {', ...src, '  },',
    '  "identities": {',
    `    "administrators": ["${OWNER.id}"],`,
    `    "admission": [${entry ? `"${entry}"` : ''}]`,
    '  }', '}',
  ];
}

export const FIX_DAY = 'ti 2.3.2027';
export const LEFT_DAY = '28.2.2027';
