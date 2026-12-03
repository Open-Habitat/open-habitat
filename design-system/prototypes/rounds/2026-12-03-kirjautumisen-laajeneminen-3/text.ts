// Every synthetic fact the demo shows: the server, its people, the company
// and its sign-in provider, the site file snippets. All of them invented.

export const HOST = 'habitat.example.org';
export const SSH_USER = 'aino';
export const PROMPT = `${SSH_USER}@habitat:~$`;
export const SITE = '/etc/open-habitat/site.json';
export const COMPANY = 'Esimerkki Oy';
export const DOMAIN = 'esimerkki.fi';
export const APPLY_CMD = 'sudo open-habitat host apply';
export const LINK_CMD = 'sudo open-habitat host sign-in-link';

// The company's sign-in provider (round 1 showed the choice of provider;
// this round keeps one, Entra ID, and its group rule).
export const PROV = {
  name: 'Microsoft Entra ID', short: 'Entra ID', button: `Kirjaudu ${COMPANY}n Microsoft-tilillä`,
  issuer: 'https://login.microsoftonline.com/3f2a9c71-5e0d-4b8a-9d16-2c4f0e7ab915/v2.0', idp: 'login.microsoftonline.com',
  group: 'Habitat-käyttäjät', groupEntry: 'oidc:yritys:group:a1b2c3d4-0f1e-4d2c-9b8a-7e6f5d4c3b2a',
};
export const CALLBACK = `https://${HOST}/auth/oidc/callback`;

// People. Each has exactly one sign-in source: `passkey` (local:<id>, admitted
// by root's link or an invite) or `company` (oidc:<hash(issuer, sub)>,
// admitted by the company rule or an individual allowance).
export const OWNER = {display: 'Aino Virtanen', suggest: 'aino', id: 'local:7x2m9qkd'};
export const EERO = {display: 'Eero Laine', suggest: 'eero', id: 'local:4k7qa1pz', email: `eero.laine@${DOMAIN}`, oidc: 'oidc:r5tw2c8hkq'};
export const SANNA = {display: 'Sanna Koski', suggest: 'sanna', id: 'oidc:mz3c7vq0jd', email: `sanna.koski@${DOMAIN}`};
export const PIRJO = {display: 'Pirjo Lehto', account: 'pirjo', id: 'oidc:t2nf6wq9ke', email: `pirjo.lehto@${DOMAIN}`};
export const MIKKO = {display: 'Mikko Salo', account: 'mikko', id: 'oidc:q8vd1ne4xa', email: `mikko.salo@${DOMAIN}`};
export const VILLE = {display: 'Ville Rantanen', account: 'ville', id: 'local:9cq3b6tm', org: 'Rantasen Rakenne'};

// The owner's invitation: one use, 72 hours, secret in the fragment like the
// owner's own setup link, used up only when the passkey is created.
export const INVITE_LINK = `https://${HOST}/join#Hq4mZ8tVk2cR`;
export const INVITE_UNTIL = 'su 6.12. klo 14.40';
export const SETUP_LINK = `https://${HOST}/setup#V3xq9Lr2mT8kPz`;
export const SETUP_UNTIL = 'klo 14.32';

// Account names already taken on the server. The page says only that a name
// is taken (name_check answers free/taken/invalid), never whose it is, except
// for the SSH user, whose reason is the server's own.
export const TAKEN = new Set(['aino', 'root', 'ubuntu', 'open-habitat', 'admin', 'sanna', 'mikko', 'pirjo', 'ville']);
export type NameCheck = {state: 'ok' | 'taken' | 'invalid' | 'empty'; text: string; alt: string[]};
export function checkName(name: string, taken: Set<string> = TAKEN): NameCheck {
  if (!name) return {state: 'empty', text: 'Anna tilille nimi.', alt: []};
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(name) || name.endsWith('-secrets'))
    return {state: 'invalid', text: 'Pienet kirjaimet a–z, numerot, - ja _, alussa kirjain, enintään 32 merkkiä.', alt: []};
  if (taken.has(name)) {
    const alt = [`${name}-habitat`, `${name}2`].filter((n) => !taken.has(n));
    const why = name === SSH_USER ? `${name} on SSH-tilisi tällä palvelimella.` : `${name} on jo käytössä tällä palvelimella.`;
    return {state: 'taken', text: `Varattu: ${why}`, alt};
  }
  return {state: 'ok', text: `Vapaa. Habitat luo Linux-tilin ${name} ja kotihakemiston /home/${name}.`, alt: []};
}

/**
 * The gateway and identities blocks of site.json as root writes them.
 * `gateway.sign_in` names the one company source (ADR 0041's field, gaining
 * "oidc"). There is no passkey setting: who has passkeys follows from each
 * person's source.
 */
export function siteFile(): string[] {
  return [
    '{', '  "gateway": {',
    '    "sign_in": "oidc",',
    '    "oidc": {',
    `      "label": "${COMPANY}n Microsoft-tili",`,
    `      "issuer": "${PROV.issuer}",`,
    '      "client_id": "6b1d4e2a-93c7-4f0e-b5a8-1d2c3e4f5a6b",',
    '      "secret_file": "/etc/open-habitat/secrets/oidc"',
    '    }',
    '  },',
    '  "identities": {',
    `    "admission": ["${PROV.groupEntry}"]`,
    '  }', '}',
  ];
}

export const LEFT_DAY = '28.2.2027';
export const OUT_DAY = 'ti 2.3.2027';
