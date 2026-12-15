// Synthetic Signal account for the name-ambiguity round. Every name, number
// and time is invented; numbers use the +358 40 000 xxxx placeholder range.
// The list is deterministic so captures are stable.

export type NameSource = 'contact' | 'profile' | 'number';
export type Chat = {
  id: string;
  name: string; // what the row shows first
  source: NameSource; // where the name came from
  group?: number; // member count for a group
  ago: number; // minutes since the last message, smaller is more recent
  number?: string; // the chat's number; for source 'number' it is the name
  profile?: string; // the Signal profile name, when the host has one
  shared?: string; // a group both of you are in, when the host knows one
  after?: {name: string; source: NameSource}; // what the delayed sync brings
};

const FIRST = ['Eino', 'Helmi', 'Väinö', 'Linnea', 'Oliver', 'Sofia', 'Leo', 'Aada', 'Elias', 'Venla', 'Onni', 'Lilja', 'Toivo', 'Isla', 'Eetu', 'Pihla', 'Niilo', 'Ella', 'Kasper', 'Hilla', 'Juho', 'Siiri', 'Pekka', 'Riikka', 'Jukka', 'Marja', 'Antti', 'Hanna', 'Ville'];
const LAST = ['Virtanen', 'Korhonen', 'Mäkinen', 'Nieminen', 'Hämäläinen', 'Koskinen', 'Järvinen', 'Lehtonen', 'Saarinen', 'Salminen', 'Heinonen', 'Niemi', 'Kinnunen', 'Turunen', 'Rantanen', 'Jokinen', 'Mattila', 'Lahtinen', 'Ahonen'];

let seed = 20261215;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
let serial = 200;
const num = () => `+358 40 000 0${serial++}`;

/** The conversations a reviewer will look for, most recent first. */
const HEAD: Chat[] = [
  {id: 'aino-1', name: 'Aino Esimerkki', source: 'contact', ago: 12, number: '+358 40 000 0121', profile: 'Aino E.', shared: 'Perhe'},
  {id: 'g-perhe', name: 'Perhe', source: 'contact', group: 5, ago: 35},
  {id: 'n-0144', name: '+358 40 000 0144', source: 'number', ago: 95, number: '+358 40 000 0144', after: {name: 'Eero Esimerkki', source: 'contact'}},
  {id: 'mikko', name: 'Mikko Laine', source: 'contact', ago: 180, number: '+358 40 000 0101'},
  {id: 'aino-2', name: 'Aino Esimerkki', source: 'contact', ago: 1380, number: '+358 40 000 0122', profile: 'aino 🌻', shared: 'Sulkapallo to 18'},
  {id: 'kaisa', name: 'kaisa ✿', source: 'profile', ago: 1500, number: '+358 40 000 0155', profile: 'kaisa ✿', after: {name: 'Kaisa Esimerkki', source: 'contact'}},
  {id: 'n-0133', name: '+358 40 000 0133', source: 'number', ago: 2100, number: '+358 40 000 0133'},
  {id: 'g-talo', name: 'Taloyhtiö Kuusikko', source: 'contact', group: 23, ago: 2900},
  {id: 'liisa', name: 'Liisa Korhonen', source: 'contact', ago: 4300, number: '+358 40 000 0102'},
  {id: 'sami', name: 'Sami Heikkinen', source: 'contact', ago: 7200, number: '+358 40 000 0103'},
  {id: 'g-sulka', name: 'Sulkapallo to 18', source: 'contact', group: 9, ago: 9000},
  {id: 'tiina', name: 'Tiina Salo', source: 'contact', ago: 12000, number: '+358 40 000 0104'},
];

const rest: Chat[] = [];
const used = new Set(HEAD.map((c) => c.name));
for (let i = 0; rest.length < 46; i++) {
  const r = rnd();
  const ago = 14000 + Math.floor(rnd() * 400000);
  if (r < 0.05) { const n = num(); rest.push({id: `n${i}`, name: n, source: 'number', ago, number: n}); continue; }
  const name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
  if (used.has(name)) continue;
  used.add(name);
  rest.push({id: `c${i}`, name, source: 'contact', ago, number: num()});
}
for (const [i, g] of ['Työporukka', 'Mökki 2027', 'Kuoro'].entries()) rest.push({id: `g${i}`, name: g, source: 'contact', group: 4 + i * 3, ago: 20000 + i * 40000});

export const CHATS: Chat[] = [...HEAD, ...rest].sort((a, b) => a.ago - b.ago);
export const RECENT = 10;

/** The chat as the picker sees it before or after the delayed sync. */
export type View = Chat & {was?: string};
export function views(synced: boolean): View[] {
  return CHATS.map((c) => (synced && c.after ? {...c, ...c.after, was: c.name} : c));
}
export const RENAMED = CHATS.filter((c) => c.after).map((c) => c.id);

/** Rows whose name alone does not say which chat it is. */
export function twins(all: View[], c: View): View[] {
  if (c.group || c.source === 'number') return [];
  const same = all.filter((o) => !o.group && o.name === c.name);
  return same.length > 1 ? same : [];
}

/** Finnish-style relative time against the round's clock (15.12. klo 10.00). */
export function when(ago: number): string {
  if (ago < 60) return `${ago} min sitten`;
  const t = new Date(2026, 11, 15, 10, 0);
  t.setMinutes(t.getMinutes() - ago);
  const hm = `${t.getHours()}.${String(t.getMinutes()).padStart(2, '0')}`;
  const days = Math.floor((new Date(2026, 11, 15).getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400000);
  if (days === 0) return `tänään ${hm}`;
  if (days === 1) return `eilen ${hm}`;
  if (days < 7) return `${['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'][t.getDay()]} ${hm}`;
  if (days < 60) return `${t.getDate()}.${t.getMonth() + 1}.`;
  return `${t.getDate()}.${t.getMonth() + 1}.${t.getFullYear()}`;
}

const fold = (s: string) => s.toLocaleLowerCase('fi').normalize('NFKD').replace(/[^\p{L}\p{N}+ ]/gu, '');
/** Word-prefix match on name and Signal name, digit match on number; recent first. */
export function search(all: View[], q: string): View[] {
  const needle = fold(q).trim();
  if (!needle) return [];
  const digits = needle.replace(/\D/g, '');
  const words = (s?: string) => (s ? fold(s).split(/\s+/) : []);
  return all.filter((c) => {
    if ([...words(c.name), ...words(c.profile)].some((w) => w.startsWith(needle)) || fold(c.name).startsWith(needle)) return true;
    return digits.length >= 3 && (c.number ?? '').replace(/\D/g, '').includes(digits);
  });
}

/** A–Ö, with chats that only have a number after the named ones. */
export const alpha = (list: View[]) => [...list].sort((a, b) => (a.source === 'number' ? 1 : 0) - (b.source === 'number' ? 1 : 0) || a.name.localeCompare(b.name, 'fi'));

export const NOTE = 'Simuloitu: ei verkkoa, puhelinta eikä oikeaa tiliä. Nimet ja numerot keksittyjä. 15.12.2026 klo 10.00.';
export const PRIVACY = 'Agentti lukee valitut keskustelut ja voi lähettää niihin viestejä nimissäsi.';
export const PRIVACY_MORE = [
  'Lukea ja lähettää voivat myös muut käyttäjätunnuksellasi toimivat ohjelmat.',
  'Luettu teksti voi mennä mallin tarjoajalle ja jäädä keskusteluhistoriaan, jonka jaetun keskustelun osallistujat näkevät. Valinnan poisto ei poista jo luettua.',
  'Vanhoja viestejä ei tuoda. Agentti näkee viestit, jotka tulevat valinnan jälkeen.',
  'Yhteys käyttää epävirallista Signal-asiakasta. Se voi lakata toimimasta, jos Signal muuttuu.',
];
