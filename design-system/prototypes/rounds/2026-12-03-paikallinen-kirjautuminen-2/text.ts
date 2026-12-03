// Every synthetic fact the demo shows, in one place: the server, the owner,
// the clock, the one-time links, the add-device link and code, and the
// owner's devices. All of them are invented.

export const HOST = 'habitat.example.org';
export const SSH_USER = 'aino';
export const PROMPT = `${SSH_USER}@habitat:~$`;
// Root's host surface beside apply/check; the owner by default.
export const LINK_CMD = 'sudo open-habitat host sign-in-link';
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

// Direction 1's add-device link (10 minutes, one use) and direction 3's
// add-device code (5 minutes, five tries).
export const ADD_AT = '14.10';
export const ADD_LINK = `https://${HOST}/add#J4pL9xRwT2cN`;
export const ADD_LINK_UNTIL = '14.20';
export const ADD_CODE = '482 913';
export const ADD_CODE_UNTIL = '14.15';
export const ADD_CODE_TRIES = 5;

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

// The owner's devices. The laptop's passkey syncs through iCloud Keychain,
// so it already reaches an iPhone or iPad on the same Apple ID; the phone is
// an Android so that adding it is a real step. The browser reports whether
// a passkey is synced (WebAuthn's backup flags) and the authenticator's
// model (AAGUID), which become the kind line and the default name.
export type Kind = 'mac' | 'phone' | 'desktop' | 'key';
export const KIND: Record<Kind, {name: string; kind: string; icon: 'laptop' | 'phone' | 'devices' | 'key'; device: string}> = {
  mac: {name: 'MacBook Air', kind: 'Touch ID · synkronoituu iCloud-avainnippuun', icon: 'laptop', device: 'kone'},
  phone: {name: 'Android-puhelin', kind: 'Sormenjälki · synkronoituu Google-salasanojen hallintaan', icon: 'phone', device: 'puhelin'},
  desktop: {name: 'Työpöytäkone', kind: 'Windows Hello · vain tässä koneessa', icon: 'devices', device: 'kone'},
  key: {name: 'YubiKey 5C NFC', kind: 'Turva-avain · USB ja NFC', icon: 'key', device: 'avain'},
};
export const SYNC_LINE = 'Pääsyavain, joka on tallennettu iCloud-avainnippuun tai Google-salasanojen hallintaan, on automaattisesti myös saman Apple ID:n tai Google-tilin muilla laitteilla, eikä niitä tarvitse lisätä erikseen.';

export type Passkey = {id: number; kind: Kind; name: string; added: string; used: string; fresh?: boolean};
