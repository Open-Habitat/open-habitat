// Synthetic Signal account for the bulk-selection round. Every name, number
// and time is invented. Numbers are masked and start with the non-existent
// prefix 00, so none can be dialled. The list is deterministic so captures
// are stable. It mirrors what the host can deliver: at most 128 rows, direct
// chats before groups, and a last-activity time only where the running
// adapter has itself seen a message. No time means unknown, not inactive.

export type NameSource = 'contact' | 'profile' | 'number';
export type Chat = {
  id: string;
  name: string; // what the row shows first
  source: NameSource; // where the name came from
  group?: number; // member count for a group; groups carry no activity time
  ago?: number; // minutes since the last observed message; absent = never observed
  number?: string; // the chat's number; for source 'number' it is the name
  profile?: string; // the Signal profile name, when the host has one
  shared?: string; // a group both of you are in, when the host knows one
  after?: {name: string; source: NameSource}; // what the delayed sync brings
};
export type Scene = 'linked' | 'fresh';
export type Filter = 'all' | 'd7' | 'd30' | 'unknown';

export const LIMIT = 128;
const DAY = 1440;
const FIRST = ['Eino', 'Helmi', 'Väinö', 'Linnea', 'Oliver', 'Sofia', 'Leo', 'Aada', 'Elias', 'Venla', 'Onni', 'Lilja', 'Toivo', 'Isla', 'Eetu', 'Pihla', 'Niilo', 'Ella', 'Kasper', 'Hilla', 'Juho', 'Siiri', 'Riikka', 'Jukka', 'Marja', 'Antti', 'Hanna', 'Ville'];
const LAST = ['Virtanen', 'Korhonen', 'Mäkinen', 'Nieminen', 'Hämäläinen', 'Koskinen', 'Järvinen', 'Lehtonen', 'Saarinen', 'Salminen', 'Heinonen', 'Niemi', 'Kinnunen', 'Turunen', 'Rantanen', 'Jokinen', 'Mattila', 'Lahtinen', 'Ahonen'];

let seed = 20261215;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
let serial = 200;
const masked = (tail: string | number) => `+358 00 ••• 0${tail}`;

/** The conversations a reviewer will look for. Times straddle the 7 and 30 day limits. */
const HEAD: Chat[] = [
  {id: 'aino-1', name: 'Aino Esimerkki', source: 'contact', ago: 12, number: masked(121), profile: 'Aino E.', shared: 'Perhe'},
  {id: 'n-0144', name: masked(144), source: 'number', ago: 95, number: masked(144), after: {name: 'Eero Esimerkki', source: 'contact'}},
  {id: 'mikko', name: 'Mikko Laine', source: 'contact', ago: 180, number: masked(101)},
  {id: 'aino-2', name: 'Aino Esimerkki', source: 'contact', ago: 1380, number: masked(122), profile: 'aino 🌻', shared: 'Sulkapallo to 18'},
  {id: 'kaisa', name: 'kaisa ✿', source: 'profile', ago: 1500, number: masked(155), profile: 'kaisa ✿', after: {name: 'Kaisa Esimerkki', source: 'contact'}},
  {id: 'n-0133', name: masked(133), source: 'number', ago: 2100, number: masked(133)},
  {id: 'liisa', name: 'Liisa Korhonen', source: 'contact', ago: 4300, number: masked(102)},
  {id: 'sami', name: 'Sami Heikkinen', source: 'contact', ago: 7200, number: masked(103)},
  {id: 'otso', name: 'Otso Rajala', source: 'contact', ago: 7 * DAY - 60, number: masked(104)}, // one hour inside 7 days
  {id: 'ronja', name: 'Ronja Rajala', source: 'contact', ago: 7 * DAY + 120, number: masked(105)}, // two hours outside
  {id: 'tiina', name: 'Tiina Salo', source: 'contact', ago: 12000, number: masked(106)},
  {id: 'matti-1', name: 'Matti Esimerkki', source: 'contact', ago: 20 * DAY + 400, number: masked(161), profile: 'Matti', shared: 'Perhe'},
  {id: 'ilmari', name: 'Ilmari Kuukkanen', source: 'contact', ago: 30 * DAY - 60, number: masked(107)}, // one hour inside 30 days
  {id: 'inkeri', name: 'Inkeri Kuukkanen', source: 'contact', ago: 30 * DAY + 180, number: masked(108)}, // three hours outside
  {id: 'matti-2', name: 'Matti Esimerkki', source: 'contact', number: masked(162), profile: 'M. Esimerkki'},
  {id: 'pekka', name: 'Pekka Esimerkki', source: 'contact', number: masked(109)},
];

const rest: Chat[] = [];
const used = new Set(HEAD.map((c) => c.name));
for (let i = 0; rest.length < 105; i++) {
  const k = rest.length;
  // Nine observed between 8 and 28 days ago, two observed before the 30 day limit, the rest never observed.
  const ago = k < 9 ? Math.round((8.5 + k * 2.4) * DAY) + k * 37 : k === 9 ? 33 * DAY + 95 : k === 10 ? 35 * DAY + 410 : undefined;
  if (k > 10 && k % 9 === 0) { const n = masked(serial++); rest.push({id: `n${i}`, name: n, source: 'number', ago, number: n}); continue; }
  const name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
  if (used.has(name)) continue;
  used.add(name);
  rest.push({id: `c${i}`, name, source: 'contact', ago, number: masked(serial++)});
}
const GROUPS: Chat[] = [['g-perhe', 'Perhe', 5], ['g-talo', 'Taloyhtiö Kuusikko', 23], ['g-sulka', 'Sulkapallo to 18', 9], ['g-tyo', 'Työporukka', 7], ['g-mokki', 'Mökki 2027', 4], ['g-kuoro', 'Kuoro', 31]]
  .map(([id, name, group]) => ({id: id as string, name: name as string, source: 'contact' as const, group: group as number}));

/** What the delayed sync adds: one conversation that was not listed before. */
const SYNC_NEW: Chat = {id: 'veera', name: 'Veera Esimerkki', source: 'contact', number: masked(171)};
/** And a message that arrives while the picker is open, giving a listed chat its first observed time. */
const SYNC_ACTIVE: Record<string, number> = {pekka: 1};
/** Right after linking the adapter has seen almost nothing. */
const FRESH: Record<string, number> = {mikko: 5, 'aino-1': 12};

const isNumber = (c: Chat) => c.source === 'number';
/** The host's order: direct chats before groups, observed activity first, names before bare numbers, then by name. */
const hostOrder = (a: Chat, b: Chat) => (a.group ? 1 : 0) - (b.group ? 1 : 0) || (a.ago ?? Infinity) - (b.ago ?? Infinity)
  || (isNumber(a) ? 1 : 0) - (isNumber(b) ? 1 : 0) || a.name.localeCompare(b.name, 'fi');

export type View = Chat & {was?: string; isNew?: boolean; fresh?: boolean};
/**
 * The list as the picker sees it. The order is fixed when the dialog opens, so
 * a sync renames rows in place and appends new ones; nothing moves under the pointer.
 */
export function views(scene: Scene, synced: boolean): View[] {
  const base = [...HEAD, ...rest, ...GROUPS].map((c) => (scene === 'fresh' ? {...c, ago: FRESH[c.id]} : c)).sort(hostOrder);
  if (!synced) return base;
  const out: View[] = base.map((c) => ({...c, ...(c.after ? {...c.after, was: c.name} : {}), ...(SYNC_ACTIVE[c.id] ? {ago: SYNC_ACTIVE[c.id], fresh: true} : {})}));
  const firstGroup = out.findIndex((c) => c.group);
  out.splice(firstGroup, 0, {...SYNC_NEW, isNew: true});
  return out;
}
export const RENAMED = HEAD.filter((c) => c.after).map((c) => c.id);
export const RECENT = 10;
export const SINCE: Record<Scene, string> = {linked: '9.11. alkaen', fresh: 'tänään klo 9.40 alkaen'};
export const LINKED: Record<Scene, string> = {linked: 'Signal linkitetty 9.11. Agentti ei lue vielä mitään.', fresh: 'Signal linkitetty 20 min sitten. Agentti ei lue vielä mitään.'};

/** Whether a selectable chat falls inside a time filter. Seven days means 7 × 24 h back from now. */
export function inBand(c: View, f: Filter): boolean {
  if (f === 'all') return true;
  if (f === 'unknown') return c.ago === undefined;
  return c.ago !== undefined && c.ago <= (f === 'd7' ? 7 : 30) * DAY;
}
export const FILTERS: {id: Filter; label: string}[] = [
  {id: 'all', label: 'Kaikki'}, {id: 'd7', label: '7 päivää'}, {id: 'd30', label: '30 päivää'}, {id: 'unknown', label: 'Ei havaittua aikaa'},
];

/** Rows whose name alone does not say which chat it is. */
export function twins(all: View[], c: View): View[] {
  if (c.group || c.source === 'number') return [];
  const same = all.filter((o) => !o.group && o.name === c.name);
  return same.length > 1 ? same : [];
}

/** Finnish-style time against the round's clock (15.12.2026 klo 10.00). Dates keep the hour so a limit is checkable. */
export function when(ago: number | undefined): string {
  if (ago === undefined) return 'ei havaittua viestiaikaa';
  if (ago < 60) return `${ago} min sitten`;
  const t = new Date(2026, 11, 15, 10, 0);
  t.setMinutes(t.getMinutes() - ago);
  const hm = `${t.getHours()}.${String(t.getMinutes()).padStart(2, '0')}`;
  const days = Math.round((new Date(2026, 11, 15).getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400000);
  if (days === 0) return `tänään ${hm}`;
  if (days === 1) return `eilen ${hm}`;
  if (days < 7) return `${['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'][t.getDay()]} ${hm}`;
  return `${t.getDate()}.${t.getMonth() + 1}. klo ${hm}`;
}

const fold = (s: string) => s.toLocaleLowerCase('fi').normalize('NFKD').replace(/[^\p{L}\p{N}+ ]/gu, '');
/** Word-prefix match on name and Signal name, digit match on number; list order kept. */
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
export const alpha = (list: View[]) => [...list].sort((a, b) => (isNumber(a) ? 1 : 0) - (isNumber(b) ? 1 : 0) || a.name.localeCompare(b.name, 'fi'));
export const byTime = (list: View[]) => [...list].sort((a, b) => (a.ago ?? Infinity) - (b.ago ?? Infinity));

export const NOTE = 'Simuloitu: ei verkkoa, puhelinta eikä oikeaa tiliä. Nimet ja numerot keksittyjä, numerot peitetty. 15.12.2026 klo 10.00.';
export const PRIVACY = 'Agentti lukee valitut keskustelut ja voi lähettää niihin viestejä nimissäsi.';
export const PRIVACY_MORE = [
  'Lukea ja lähettää voivat myös muut käyttäjätunnuksellasi toimivat ohjelmat.',
  'Luettu teksti voi mennä mallin tarjoajalle ja jäädä keskusteluhistoriaan, jonka jaetun keskustelun osallistujat näkevät. Valinnan poisto ei poista jo luettua.',
  'Vanhoja viestejä ei tuoda. Agentti näkee viestit, jotka tulevat valinnan jälkeen.',
  'Valinta koskee vain nyt valittuja keskusteluja. Myöhemmin listaan tulevia ei lisätä itsestään.',
  'Yhteys käyttää epävirallista Signal-asiakasta. Se voi lakata toimimasta, jos Signal muuttuu.',
];
