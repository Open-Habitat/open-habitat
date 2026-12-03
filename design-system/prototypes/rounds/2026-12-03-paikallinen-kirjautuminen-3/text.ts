// Every synthetic fact the demo shows: the server, the owner, the clock and
// the owner's passkeys. All of them are invented.

export const HOST = 'habitat.example.org';
export const ACCOUNT = 'aino-habitat';
export const DISPLAY = 'Aino Virtanen';
export const DAY = '3.12.2026';

// The demo's clock. "2 min ago" means the session's own passkey assertion
// was at 14.08 and the 10-minute window (ADR 0041) is open until 14.18;
// "3 h ago" means it was at 11.10 and the window closed long ago. A fresh
// confirmation now opens it until 14.20.
export const NOW = '14.10';
export const AGO = {recent: {label: '2 min sitten', at: '14.08', until: '14.18'}, old: {label: '3 h sitten', at: '11.10', until: ''}, now: {label: 'juuri nyt', at: '14.10', until: '14.20'}} as const;
export type Ago = keyof typeof AGO;

// The owner's passkeys. The browser reports whether a passkey is synced
// (WebAuthn's backup flags) and the authenticator's model (AAGUID), which
// become the kind line and the default name (round 2).
export type Kind = 'mac' | 'phone' | 'desktop' | 'key';
export const KIND: Record<Kind, {name: string; kind: string; icon: 'laptop' | 'phone' | 'devices' | 'key'}> = {
  mac: {name: 'MacBook Air', kind: 'Touch ID · synkronoituu iCloud-avainnippuun', icon: 'laptop'},
  phone: {name: 'Android-puhelin', kind: 'Sormenjälki · synkronoituu Google-salasanojen hallintaan', icon: 'phone'},
  desktop: {name: 'Työpöytäkone', kind: 'Windows Hello · vain tässä koneessa', icon: 'devices'},
  key: {name: 'YubiKey 5C NFC', kind: 'Turva-avain · USB ja NFC', icon: 'key'},
};
export const SYNC_LINE = 'Pääsyavain, joka on tallennettu iCloud-avainnippuun tai Google-salasanojen hallintaan, on automaattisesti myös saman Apple ID:n tai Google-tilin muilla laitteilla, eikä niitä tarvitse lisätä erikseen.';
export const LINK_CMD = 'sudo open-habitat host sign-in-link';

// The one sentence that says why Habitat asks. It names the risk a person
// can picture (a browser left open) rather than the mechanism.
export const WHY = 'Pääsyavaimen edellisestä käytöstä tässä selaimessa on yli 10 minuuttia, joten Habitat varmistaa, että koneella olet sinä eikä joku, joka käyttää auki jäänyttä selainta.';

export type Passkey = {id: number; kind: Kind; name: string; added: string; used: string; fresh?: boolean};
