// Synthetic Signal account for the bulk-selection round. Every name, number
// and time is invented. Numbers use +999, which is no country code, with the
// middle digits masked, so none of them can be dialled. The list is
// deterministic so captures are stable.
//
// What the data honestly carries (see the adapter and the Settings contract):
// at most 128 chats are delivered; `last_activity` is optional and is only
// the direct-text activity the running adapter has observed since it started,
// never the chat's history. Groups carry no activity. Unknown is not inactive.

export type NameSource = 'contact' | 'profile' | 'number';
export type Chat = {
  id: string;
  name: string; // what the row shows first
  source: NameSource; // where the name came from
  group?: number; // member count for a group (not selectable yet)
  ago?: number; // minutes since observed activity; undefined = not known
  number?: string; // the chat's number; for source 'number' it is the name
  profile?: string; // the Signal profile name, when the host has one
  shared?: string; // a group both of you are in, when the host knows one
  after?: {name: string; source: NameSource}; // what the delayed sync brings
  arrives?: boolean; // appears in the list only after the delayed sync
};

export const MAX_DELIVERED = 128;
const DAY = 1440;
/** The adapter started observing at 1.11.2026 klo 8.12; nothing before that is known. */
export const OBSERVED_SINCE = '1.11. klo 8.12';
const OBSERVED_MAX = 44 * DAY + 108; // 15.12. 10.00 minus 1.11. 8.12

const mask = (tail: string) => `+999 •• ••• ${tail}`;
let serial = 300;
const num = () => mask(`0${serial++}`);

/** The rows a reviewer looks for: twins, bare numbers, groups, sync renames and the 7/30-day edges. */
const HEAD: Chat[] = [
  {id: 'aino-1', name: 'Aino Esimerkki', source: 'contact', ago: 12, number: mask('0121'), profile: 'Aino E.', shared: 'Perhe'},
  {id: 'g-perhe', name: 'Perhe', source: 'contact', group: 5},
  {id: 'n-0144', name: mask('0144'), source: 'number', ago: 95, number: mask('0144'), after: {name: 'Eero Esimerkki', source: 'contact'}},
  {id: 'mikko', name: 'Mikko Laine', source: 'contact', ago: 180, number: mask('0101')},
  {id: 'aino-2', name: 'Aino Esimerkki', source: 'contact', ago: 1380, number: mask('0122'), profile: 'aino 🌻', shared: 'Sulkapallo to 18'},
  {id: 'kaisa', name: 'kaisa ✿', source: 'profile', ago: 1500, number: mask('0155'), profile: 'kaisa ✿', after: {name: 'Kaisa Esimerkki', source: 'contact'}},
  {id: 'n-0133', name: mask('0133'), source: 'number', ago: 2100, number: mask('0133')},
  {id: 'g-talo', name: 'Taloyhtiö Kuusikko', source: 'contact', group: 23},
  {id: 'liisa', name: 'Liisa Korhonen', source: 'contact', ago: 4300, number: mask('0102')},
  {id: 'sami', name: 'Sami Heikkinen', source: 'contact', ago: 7200, number: mask('0103')},
  {id: 'g-sulka', name: 'Sulkapallo to 18', source: 'contact', group: 9},
  // The 7-day edge: one minute inside, one minute outside.
  {id: 'rasmus', name: 'Rasmus Rajala', source: 'contact', ago: 7 * DAY - 1, number: mask('0107')},
  {id: 'siru', name: 'Siru Rajala', source: 'contact', ago: 7 * DAY + 1, number: mask('0108')},
  {id: 'tiina', name: 'Tiina Salo', source: 'contact', ago: 12000, number: mask('0104')},
  // The 30-day edge.
  {id: 'kalle', name: 'Kalle Kuukausi', source: 'contact', ago: 30 * DAY - 1, number: mask('0109')},
  {id: 'kerttu', name: 'Kerttu Kuukausi', source: 'contact', ago: 30 * DAY + 1, number: mask('0110')},
  // Older than 30 days but still inside what was observed.
  {id: 'olli', name: 'Olli Varhainen', source: 'contact', ago: 41 * DAY, number: mask('0111')},
  // Known chats the adapter has not seen a message in: unknown, not quiet.
  {id: 'mummo', name: 'Mummo', source: 'contact', number: mask('0112')},
  {id: 'n-0166', name: mask('0166'), source: 'number', number: mask('0166')},
  {id: 'vesa', name: 'Vesa Esimerkki', source: 'profile', number: mask('0113'), profile: 'Vesa Esimerkki'},
  // Rows the delayed sync adds. They are never selected for the person.
  {id: 'aino-r', name: 'Aino Rinne', source: 'contact', number: mask('0171'), arrives: true},
  {id: 'pertti', name: 'Pertti Esimerkki', source: 'contact', number: mask('0172'), arrives: true},
  {id: 'n-0177', name: mask('0177'), source: 'number', number: mask('0177'), arrives: true},
];

const FIRST = ['Eino', 'Helmi', 'Väinö', 'Linnea', 'Oliver', 'Sofia', 'Leo', 'Aada', 'Elias', 'Venla', 'Onni', 'Lilja', 'Toivo', 'Isla', 'Eetu', 'Pihla', 'Niilo', 'Ella', 'Kasper', 'Hilla', 'Juho', 'Siiri', 'Pekka', 'Riikka', 'Jukka', 'Marja', 'Antti', 'Hanna', 'Ville'];
const LAST = ['Virtanen', 'Korhonen', 'Mäkinen', 'Nieminen', 'Hämäläinen', 'Koskinen', 'Järvinen', 'Lehtonen', 'Saarinen', 'Salminen', 'Heinonen', 'Niemi', 'Kinnunen', 'Turunen', 'Rantanen', 'Jokinen', 'Mattila', 'Lahtinen', 'Ahonen'];

let seed = 20261215;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const rest: Chat[] = [];
const used = new Set(HEAD.map((c) => c.name));
// 92 more direct chats: about a fifth observed, the rest unknown, as an
// adapter that has run for six weeks would plausibly report.
for (let i = 0; rest.length < 92; i++) {
  const r = rnd();
  const seen = rnd() < 0.22;
  const ago = seen ? 3 * DAY + Math.floor(rnd() * (OBSERVED_MAX - 3 * DAY)) : undefined;
  if (r < 0.05) { const n = num(); rest.push({id: `n${i}`, name: n, source: 'number', ago, number: n}); continue; }
  const name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
  if (used.has(name)) continue;
  used.add(name);
  rest.push({id: `c${i}`, name, source: 'contact', ago, number: num()});
}
for (const [i, g] of ['Työporukka', 'Mökki 2027', 'Kuoro'].entries()) rest.push({id: `g${i}`, name: g, source: 'contact', group: 4 + i * 3});

/** Observed activity first, newest first; unknown after; names before bare numbers. */
const order = (a: Chat, b: Chat) =>
  (a.ago === undefined ? 1 : 0) - (b.ago === undefined ? 1 : 0) ||
  (a.ago ?? 0) - (b.ago ?? 0) ||
  (a.group ? 1 : 0) - (b.group ? 1 : 0) ||
  (a.source === 'number' ? 1 : 0) - (b.source === 'number' ? 1 : 0) ||
  a.name.localeCompare(b.name, 'fi');

export const CHATS: Chat[] = [...HEAD, ...rest].sort(order);
export const RECENT = 10;

/** The chat as the picker sees it before or after the delayed sync. */
export type View = Chat & {was?: string};
export function views(synced: boolean): View[] {
  return CHATS.filter((c) => synced || !c.arrives).map((c) => (synced && c.after ? {...c, ...c.after, was: c.name} : c));
}
export const RENAMED = CHATS.filter((c) => c.after).map((c) => c.id);
export const ARRIVED = CHATS.filter((c) => c.arrives).map((c) => c.id);

/** The time filter. 30 days includes 7 days; unknown is its own bucket. */
export type Span = 'all' | 'd7' | 'd30' | 'unknown';
export const SPANS: {id: Span; label: string; scope: string}[] = [
  {id: 'all', label: 'Kaikki', scope: ''},
  {id: 'd7', label: 'Viesti 7 pv sisällä', scope: 'viestejä havaittu 7 päivän sisällä'},
  {id: 'd30', label: 'Viesti 30 pv sisällä', scope: 'viestejä havaittu 30 päivän sisällä'},
  {id: 'unknown', label: 'Aktiivisuus ei tiedossa', scope: 'aktiivisuus ei tiedossa'},
];
export function inSpan(c: View, s: Span): boolean {
  if (s === 'all') return true;
  if (s === 'unknown') return c.ago === undefined;
  return c.ago !== undefined && c.ago < (s === 'd7' ? 7 : 30) * DAY;
}
export type Bucket = 'd7' | 'd30' | 'older' | 'unknown';
export const bucket = (c: View): Bucket => (c.ago === undefined ? 'unknown' : c.ago < 7 * DAY ? 'd7' : c.ago < 30 * DAY ? 'd30' : 'older');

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
  const days = Math.round((new Date(2026, 11, 15).getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400000);
  if (days === 0) return `tänään ${hm}`;
  if (days === 1) return `eilen ${hm}`;
  if (days < 7) return `${['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'][t.getDay()]} ${hm}`;
  return `${t.getDate()}.${t.getMonth() + 1}. ${hm}`;
}

const fold = (s: string) => s.toLocaleLowerCase('fi').normalize('NFKD').replace(/[^\p{L}\p{N}+ ]/gu, '');
/** Word-prefix match on name and Signal name, digit match on the visible part of the number. */
export function search(all: View[], q: string): View[] {
  const needle = fold(q).trim();
  if (!needle) return all;
  const digits = needle.replace(/\D/g, '');
  const words = (s?: string) => (s ? fold(s).split(/\s+/) : []);
  return all.filter((c) => {
    if ([...words(c.name), ...words(c.profile)].some((w) => w.startsWith(needle)) || fold(c.name).startsWith(needle)) return true;
    return digits.length >= 3 && (c.number ?? '').replace(/\D/g, '').includes(digits);
  });
}

/** A–Ö, with chats that only have a number after the named ones. */
export const alpha = (list: View[]) => [...list].sort((a, b) => (a.source === 'number' ? 1 : 0) - (b.source === 'number' ? 1 : 0) || a.name.localeCompare(b.name, 'fi'));

export const NOTE = 'Simuloitu: ei verkkoa, puhelinta eikä oikeaa tiliä. Nimet keksittyjä, numerot +999-alkuisia ja peitettyjä. 15.12.2026 klo 10.00.';
export const PRIVACY = 'Agentti lukee valitut keskustelut ja voi lähettää niihin viestejä nimissäsi.';
export const PRIVACY_MORE = [
  'Lukea ja lähettää voivat myös muut käyttäjätunnuksellasi toimivat ohjelmat.',
  'Luettu teksti voi mennä mallin tarjoajalle ja jäädä keskusteluhistoriaan, jonka jaetun keskustelun osallistujat näkevät. Valinnan poisto ei poista jo luettua.',
  'Vanhoja viestejä ei tuoda. Agentti näkee viestit, jotka tulevat valinnan jälkeen.',
  'Yhteys käyttää epävirallista Signal-asiakasta. Se voi lakata toimimasta, jos Signal muuttuu.',
];
