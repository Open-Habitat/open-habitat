// Every synthetic fact the demo shows, in one place: the server, the
// owner, the clock, the one-time links and the names the passkeys get.
// All of them are invented.

export const HOST = 'habitat.example.org';
export const SSH_USER = 'aino';
export const PROMPT = `${SSH_USER}@habitat:~$`;
export const LINK_CMD = 'sudo open-habitat sign-in link --owner';
export const INSTALL_CMD = 'sudo open-habitat host apply --site /etc/open-habitat/site.json';

// The link's secret is in the fragment, so it never reaches a proxy or an
// access log; the setup page posts it. One use, 30 minutes.
export const INSTALL_LINK = `https://${HOST}/setup#Vb3k9QzX2mLpHc7R`;
export const RECOVER_LINK = `https://${HOST}/setup#Qw7nT4cRk2XbM8sJ`;
export const INSTALL_AT = '14.02';
export const INSTALL_UNTIL = '14.32';
export const RECOVER_DAY = 'ti 9.2.2027';
export const RECOVER_AT = '9.14';
export const RECOVER_UNTIL = '9.44';
export const CODE = 'K7Q-4MX';
export const RECOVER_CODE = 'T2H-9WP';

// Linux account names: what useradd accepts, minus names a person should
// never get (system and service accounts the installation already has).
export const TAKEN: Record<string, string> = {
  aino: 'SSH-tilisi tällä palvelimella',
  root: 'järjestelmän pääkäyttäjä',
  ubuntu: 'palvelimen oletustili',
  'open-habitat': 'Open Habitatin palvelutili',
  admin: 'varattu järjestelmälle',
  www: 'varattu järjestelmälle',
};
export type NameCheck = {state: 'ok' | 'taken' | 'invalid' | 'empty'; text: string};
export function checkName(name: string): NameCheck {
  if (!name) return {state: 'empty', text: 'Anna tilille nimi.'};
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(name))
    return {state: 'invalid', text: 'Pienet kirjaimet a–z, numerot, - ja _, alussa kirjain, enintään 32 merkkiä.'};
  if (TAKEN[name]) return {state: 'taken', text: `Varattu: ${name} on ${TAKEN[name]}.`};
  return {state: 'ok', text: `Vapaa. Habitat luo Linux-tilin ${name} ja kotihakemiston /home/${name}.`};
}
export const SUGGEST = ['aino-habitat', 'ainov'];

export type Kind = 'touch' | 'phone' | 'hello' | 'key';
export const KIND_NAME: Record<Kind, string> = {
  touch: 'MacBook Air · Touch ID',
  phone: 'iPhone · iCloud-avainnippu',
  hello: 'Windows-kone · Windows Hello',
  key: 'Turva-avain · YubiKey 5C',
};
export const KIND_ICON: Record<Kind, 'laptop' | 'phone' | 'key'> = {touch: 'laptop', phone: 'phone', hello: 'laptop', key: 'key'};

export type Passkey = {id: number; kind: Kind; name: string; added: string; used: string; fresh?: boolean};
