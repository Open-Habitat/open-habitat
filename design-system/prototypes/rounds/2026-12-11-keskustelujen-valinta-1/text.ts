// Synthetic Signal account for the chat-selection round. Every name, number
// and time is invented. The list is deterministic so captures are stable.

export type NameSource = 'contact' | 'profile' | 'number';
export type Chat = {
  id: string;
  name: string; // what the row shows first
  source: NameSource; // where the name came from
  group?: number; // member count for a group
  ago: number; // minutes since the last message, smaller is more recent
  number?: string; // shown only when the name alone does not identify
};

const FIRST = ['Aino', 'Eino', 'Helmi', 'Väinö', 'Linnea', 'Oliver', 'Sofia', 'Leo', 'Aada', 'Elias', 'Venla', 'Onni', 'Lilja', 'Toivo', 'Isla', 'Eetu', 'Pihla', 'Niilo', 'Ella', 'Kasper', 'Hilla', 'Juho', 'Siiri', 'Aleksi', 'Kerttu', 'Mikko', 'Liisa', 'Sami', 'Tiina', 'Pekka', 'Riikka', 'Jukka', 'Marja', 'Antti', 'Hanna', 'Ville'];
const LAST = ['Virtanen', 'Korhonen', 'Mäkinen', 'Nieminen', 'Hämäläinen', 'Laine', 'Heikkinen', 'Koskinen', 'Järvinen', 'Lehtonen', 'Saarinen', 'Salminen', 'Heinonen', 'Niemi', 'Kinnunen', 'Salo', 'Turunen', 'Lindholm', 'Rantanen', 'Karjalainen', 'Jokinen', 'Mattila', 'Savolainen', 'Lahtinen', 'Ahonen'];

let seed = 20261211;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const num = () => `+358 40 000 ${String(Math.floor(rnd() * 9000) + 1000)}`;

/** The conversations a reviewer will look for, most recent first. */
const HEAD: Chat[] = [
  {id: 'mikko', name: 'Mikko Laine', source: 'contact', ago: 12, number: '+358 40 000 0101'},
  {id: 'g-perhe', name: 'Perhe', source: 'contact', group: 5, ago: 35},
  {id: 'aino-v', name: 'Aino Virtanen', source: 'contact', ago: 95, number: '+358 40 000 0102'},
  {id: 'liisa', name: 'Liisa Korhonen', source: 'contact', ago: 180},
  {id: 'g-talo', name: 'Taloyhtiö Kuusikko', source: 'contact', group: 23, ago: 300},
  {id: 'sami', name: 'Sami Heikkinen', source: 'contact', ago: 1380},
  {id: 'kaisa', name: 'kaisa ✿', source: 'profile', ago: 1500},
  {id: 'n-0193', name: '+358 40 000 0103', source: 'number', ago: 2100},
  {id: 'g-sulka', name: 'Sulkapallo to 18', source: 'contact', group: 9, ago: 2900},
  {id: 'tiina', name: 'Tiina Salo', source: 'contact', ago: 4300},
  {id: 'pekka', name: 'Pekka Rantanen', source: 'contact', ago: 7200},
  {id: 'aino-m', name: 'Aino Mäkinen', source: 'contact', ago: 30000, number: '+358 40 000 0104'},
  {id: 'mikko-s', name: 'Mikko Salminen', source: 'contact', ago: 52000, number: '+358 40 000 0105'},
  {id: 'g-luokka', name: 'Luokan 3B vanhemmat', source: 'contact', group: 31, ago: 9000},
];

const rest: Chat[] = [];
const used = new Set(HEAD.map((c) => c.name));
for (let i = 0; rest.length < 200; i++) {
  const r = rnd();
  const ago = 10000 + Math.floor(rnd() * 500000);
  if (r < 0.06) { rest.push({id: `n${i}`, name: num(), source: 'number', ago}); continue; }
  const name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
  if (used.has(name)) continue;
  used.add(name);
  if (r < 0.15) rest.push({id: `p${i}`, name: name.split(' ')[0].toLowerCase() + (rnd() > 0.5 ? ' 🌿' : ''), source: 'profile', ago});
  else rest.push({id: `c${i}`, name, source: 'contact', ago});
}
for (const [i, g] of ['Työporukka', 'Mökki 2027', 'Kuoro', 'Pyöräretki'].entries()) rest.push({id: `g${i}`, name: g, source: 'contact', group: 4 + i * 3, ago: 20000 + i * 40000});

export const CHATS: Chat[] = [...HEAD, ...rest].sort((a, b) => a.ago - b.ago);
export const CONTACTS = CHATS.filter((c) => !c.group).length;
export const GROUPS = CHATS.filter((c) => c.group).length;
export const byId = (id: string) => CHATS.find((c) => c.id === id)!;
export const RECENT = 10;

/** Finnish-style relative time against the round's clock (11.12. klo 10.00). */
export function when(ago: number): string {
  if (ago < 60) return `${ago} min sitten`;
  const t = new Date(2026, 11, 11, 10, 0);
  t.setMinutes(t.getMinutes() - ago);
  const hm = `${t.getHours()}.${String(t.getMinutes()).padStart(2, '0')}`;
  const days = Math.floor((new Date(2026, 11, 11).getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400000);
  if (days === 0) return `tänään ${hm}`;
  if (days === 1) return `eilen ${hm}`;
  if (days < 7) return `${['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'][t.getDay()]} ${hm}`;
  if (days < 60) return `${t.getDate()}.${t.getMonth() + 1}.`;
  return `${t.getDate()}.${t.getMonth() + 1}.${t.getFullYear()}`;
}

const fold = (s: string) => s.toLocaleLowerCase('fi').normalize('NFKD').replace(/[^\p{L}\p{N}+ ]/gu, '');
/** Word-prefix match on name, digit match on number; recent first. */
export function search(q: string): Chat[] {
  const needle = fold(q).trim();
  if (!needle) return [];
  const digits = needle.replace(/\D/g, '');
  return CHATS.filter((c) => {
    if (fold(c.name).split(/\s+/).some((w) => w.startsWith(needle)) || fold(c.name).startsWith(needle)) return true;
    return digits.length >= 3 && (c.number ?? (c.source === 'number' ? c.name : '')).replace(/\D/g, '').includes(digits);
  });
}

export const OWN = '+358 40 000 1234';
export const NOTE = 'Simuloitu: ei verkkoa eikä oikeaa tiliä. Nimet, numerot ja ajat keksittyjä. 11.12.2026 klo 10.00.';
export const PRIVACY = 'Agentti lukee valitut keskustelut ja voi lähettää niihin viestejä nimissäsi.';
export const PRIVACY_MORE = [
  'Lukea ja lähettää voivat myös muut käyttäjätunnuksellasi toimivat ohjelmat.',
  'Luettu teksti voi mennä mallin tarjoajalle ja jäädä keskusteluhistoriaan, jonka jaetun keskustelun osallistujat näkevät. Valinnan poisto ei poista jo luettua.',
  'Vanhoja viestejä ei tuoda. Agentti näkee viestit, jotka tulevat valinnan jälkeen.',
  'Yhteys käyttää epävirallista Signal-asiakasta. Se voi lakata toimimasta, jos Signal muuttuu.',
];
