// Fictional services, hosts and people for the site API key round. Nothing
// here names a real installation, customer or provider. Round 2 keeps round
// 1's services and people and adds one key and seven people, so that the
// limits table meets a real width.

export type PersonId = string;
export type Person = { id: PersonId; name: string; admin?: boolean };

export const people: Person[] = [
  { id: "aino", name: "Aino Virtanen", admin: true },
  { id: "mikko", name: "Mikko Laine" },
  { id: "sanna", name: "Sanna Korhonen" },
  { id: "ville", name: "Ville Nieminen" },
  { id: "elina", name: "Elina Mäkelä" },
  { id: "juha", name: "Juha Heikkinen" },
  { id: "laura", name: "Laura Koskinen" },
  { id: "antti", name: "Antti Järvinen" },
  { id: "henna", name: "Henna Lehtonen" },
  { id: "petri", name: "Petri Saarinen" },
  { id: "outi", name: "Outi Salminen" },
  { id: "tuomas", name: "Tuomas Hämäläinen" },
];
export const personName = (p: PersonId) => people.find((x) => x.id === p)?.name ?? p;
/** The person whose own view and conversation the round shows. */
export const ME: PersonId = "mikko";
export const ADMIN = "Aino Virtanen";

/** Requests iron added the key to, and requests iron refused at the cap. */
export type Use = { today: number; week: number; month: number; refusedWeek?: number; refusedMonth?: number };

export type SiteKey = {
  id: string;
  name: string;
  /** What the service is for, as agents and people read it. */
  about: string;
  /** The real key's last four characters: all that ever comes back. */
  suffix: string;
  changed: string;
  /** e.g. `Authorization: Bearer {avain}`. */
  header: string;
  hosts: string[];
  /** The test request's method and path on the first host. */
  testPath: string;
  lastTest?: TestResult;
  /** When agents' requests started coming back 401: the administrator is
   * told through the bell. */
  failingSince?: { day: number; at: string; failed: number };
  /** Requests per person per day; null is no cap. */
  cap: number | null;
  /** Per-person caps that differ from the key's default. */
  own: Partial<Record<PersonId, number | null>>;
  use: Partial<Record<PersonId, Use>>;
  tone: 0 | 1 | 2 | 3;
};

export type TestResult = {
  ok: boolean;
  status: string;
  ms: number;
  at: string;
  note: string;
};

export const placeholder = (k: Pick<SiteKey, "name">) =>
  `habitat-${k.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export const headerPresets = [
  { id: "bearer", label: "Authorization: Bearer", template: "Authorization: Bearer {avain}" },
  { id: "x-api-key", label: "x-api-key", template: "x-api-key: {avain}" },
  { id: "xi-api-key", label: "xi-api-key", template: "xi-api-key: {avain}" },
  { id: "custom", label: "Muu", template: "" },
] as const;
export type HeaderPreset = (typeof headerPresets)[number]["id"];
export const presetOf = (header: string): HeaderPreset =>
  headerPresets.find((p) => p.template && p.template === header)?.id ?? "custom";

export function initialKeys(): SiteKey[] {
  return [
    {
      id: "kuvagen",
      name: "Kuvagen",
      about: "Kuvien luonti ja muokkaus tekstikuvauksesta.",
      suffix: "7Qx2",
      changed: "3.12.2026",
      header: "Authorization: Bearer {avain}",
      hosts: ["api.kuvagen.example"],
      testPath: "/v1/account",
      lastTest: { ok: true, status: "200 OK", ms: 212, at: "tänään 9.14", note: "Palvelu tunnisti tilin Tiimi · Toimitus." },
      cap: 50,
      own: { sanna: 120, juha: 0 },
      use: {
        aino: { today: 4, week: 31, month: 140 },
        mikko: { today: 47, week: 212, month: 604, refusedWeek: 6, refusedMonth: 9 },
        sanna: { today: 63, week: 388, month: 1290 },
        ville: { today: 0, week: 6, month: 22 },
        laura: { today: 18, week: 96, month: 310 },
        antti: { today: 22, week: 140, month: 402, refusedWeek: 2, refusedMonth: 2 },
        henna: { today: 9, week: 51, month: 170 },
        outi: { today: 3, week: 12, month: 40 },
        tuomas: { today: 11, week: 70, month: 233 },
      },
      tone: 0,
    },
    {
      id: "puhekone",
      name: "Puhekone",
      about: "Puhesynteesi: luettu ääni artikkeleista ja videoista.",
      suffix: "c81F",
      changed: "18.11.2026",
      header: "xi-api-key: {avain}",
      hosts: ["api.puhekone.example", "stream.puhekone.example"],
      testPath: "/v1/user",
      lastTest: { ok: true, status: "200 OK", ms: 148, at: "16.12. 14.02", note: "Merkkejä jäljellä tässä kuussa 412 000." },
      cap: 200,
      own: {},
      use: {
        mikko: { today: 12, week: 60, month: 241 },
        elina: { today: 88, week: 402, month: 1534, refusedMonth: 3 },
        laura: { today: 40, week: 180, month: 610 },
        petri: { today: 5, week: 30, month: 88 },
        outi: { today: 0, week: 4, month: 19 },
      },
      tone: 1,
    },
    {
      id: "videopaja",
      name: "Videopaja",
      about: "Lyhyiden videoleikkeiden luonti. Hidas ja kallis.",
      suffix: "mM0w",
      changed: "1.12.2026",
      header: "x-api-key: {avain}",
      hosts: ["api.videopaja.example"],
      testPath: "/v2/me",
      lastTest: { ok: false, status: "401 Unauthorized", ms: 96, at: "tänään 8.40", note: "Palvelu ei hyväksynyt avainta. Se on ehkä vanhentunut tai peruttu." },
      failingSince: { day: 27, at: "18.12. klo 8.40", failed: 14 },
      cap: 5,
      own: { elina: 20, ville: 0 },
      use: {
        mikko: { today: 1, week: 4, month: 9 },
        elina: { today: 6, week: 19, month: 44 },
        henna: { today: 0, week: 3, month: 7 },
        tuomas: { today: 2, week: 6, month: 14 },
      },
      tone: 2,
    },
    {
      id: "toimitus",
      name: "Toimitusautomaatio",
      about: "Julkaisujärjestelmän automaatiotili: luonnokset ja kuvat toimitukseen.",
      suffix: "Zp4k",
      changed: "2.10.2026",
      header: "Authorization: Token {avain}",
      hosts: ["automaatio.toimitus.example"],
      testPath: "/api/whoami",
      lastTest: { ok: true, status: "200 OK", ms: 331, at: "12.12. 10.20", note: "Tili: automaatio@toimitus (vain luonnokset)." },
      cap: null,
      own: {},
      use: {
        aino: { today: 2, week: 14, month: 51 },
        sanna: { today: 9, week: 48, month: 190 },
        juha: { today: 14, week: 77, month: 260 },
        antti: { today: 3, week: 20, month: 71 },
      },
      tone: 3,
    },
    {
      id: "kaannos",
      name: "Käännöskone",
      about: "Tekstien käännökset suomen, ruotsin ja englannin välillä.",
      suffix: "R2dv",
      changed: "9.12.2026",
      header: "x-api-key: {avain}",
      hosts: ["api.kaannos.example"],
      testPath: "/v1/usage",
      lastTest: { ok: true, status: "200 OK", ms: 104, at: "tänään 7.55", note: "Merkkejä käytetty tässä kuussa 38 %." },
      cap: 300,
      own: { petri: 1000 },
      use: {
        aino: { today: 20, week: 110, month: 420 },
        sanna: { today: 35, week: 190, month: 700 },
        laura: { today: 55, week: 301, month: 1180, refusedWeek: 4, refusedMonth: 4 },
        petri: { today: 410, week: 1900, month: 6200 },
        juha: { today: 12, week: 66, month: 240 },
        henna: { today: 8, week: 40, month: 150 },
        outi: { today: 30, week: 150, month: 520 },
        tuomas: { today: 0, week: 10, month: 48 },
      },
      tone: 1,
    },
  ];
}

export const capOf = (k: SiteKey, p: PersonId): number | null =>
  p in k.own ? (k.own[p] as number | null) : k.cap;
export const useOf = (k: SiteKey, p: PersonId): Use => k.use[p] ?? { today: 0, week: 0, month: 0 };
export const total = (k: SiteKey, w: "today" | "week" | "month") =>
  Object.values(k.use).reduce((s, u) => s + (u?.[w] ?? 0), 0);
export const refused = (u: Use | undefined, period: Span) => (period === "week" ? u?.refusedWeek : u?.refusedMonth) ?? 0;
export const refusedTotal = (k: SiteKey, period: Span) =>
  Object.values(k.use).reduce((s, u) => s + refused(u, period), 0);

export type Span = "week" | "month";
export const spanName: Record<Span, string> = { week: "7 pv", month: "30 pv" };

export const fmt = (n: number) => n.toLocaleString("fi-FI");
export const capText = (c: number | null) => (c === null ? "Ei rajaa" : c === 0 ? "Ei käytössä" : `${fmt(c)} / vrk`);

/** "At cap" only applies to today's count. */
export const atCap = (k: SiteKey, p: PersonId) => {
  const c = capOf(k, p);
  return c !== null && c > 0 && useOf(k, p).today >= c;
};

// ---------- Days ----------

/** 30 days ending today, 20.12.2026: index 29 is today. */
export const dayLabel = (i: number) => {
  const d = new Date(Date.UTC(2026, 11, 20 - (29 - i)));
  return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
};

const wiggle = (seed: string, i: number) => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  const x = Math.sin(h + i * 12.9898) * 43758.5453;
  return 0.6 + 0.8 * (x - Math.floor(x));
};
function spread(totalN: number, n: number, seed: string, offset: number) {
  const w = Array.from({ length: n }, (_, i) => wiggle(seed, i + offset));
  const sum = w.reduce((a, b) => a + b, 0);
  const out = w.map((x) => Math.floor((x / sum) * totalN));
  let rest = totalN - out.reduce((a, b) => a + b, 0);
  for (let i = 0; rest > 0; i = (i + 1) % n, rest--) out[i]++;
  return out;
}

/** A person's (or everyone's) requests and refusals on each of the last 30
 * days, consistent with the totals above. */
export function daily(k: SiteKey, who?: PersonId) {
  const list = who ? [[who, useOf(k, who)] as const] : (Object.entries(k.use) as [PersonId, Use][]);
  const req = Array(30).fill(0);
  const ref = Array(30).fill(0);
  for (const [p, u] of list) {
    if (!u) continue;
    const early = spread(Math.max(0, u.month - u.week), 23, k.id + p, 0);
    const late = spread(Math.max(0, u.week - u.today), 6, k.id + p, 23);
    [...early, ...late, u.today].forEach((n, i) => (req[i] += n));
    const rw = u.refusedWeek ?? 0;
    const rm = u.refusedMonth ?? 0;
    // Refusals fall on the busiest days.
    if (rm - rw) ref[12] += rm - rw;
    if (rw) {
      const days = [25, 27, 28].slice(0, Math.min(3, rw));
      spread(rw, days.length, k.id + p + "r", 0).forEach((n, i) => (ref[days[i]] += n));
    }
  }
  return { req, ref };
}

// ---------- Validation ----------

export function hostProblem(h: string, keys: SiteKey[], self?: string): string | null {
  const v = h.trim().toLowerCase();
  if (!v) return null;
  if (v.includes("*")) return "Jokerimerkki ei käy. Kirjoita jokainen osoite erikseen, esim. api.kuvagen.example.";
  if (/^[a-z]+:\/\//.test(v)) return "Kirjoita pelkkä osoite ilman https://-alkua.";
  if (v.includes("/")) return "Polku ei kuulu osoitteeseen. Avain kelpaa koko osoitteessa.";
  if (v.includes(":")) return "Portti ei kuulu osoitteeseen: avain kelpaa osoitteen kaikissa porteissa, vain HTTPS:llä.";
  if (/^\d+(\.\d+){3}$/.test(v)) return "IP-osoite ei käy. Kirjoita palvelun nimi.";
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v)) return "Tämä ei näytä osoitteelta. Esimerkki: api.kuvagen.example";
  const other = keys.find((k) => k.id !== self && k.hosts.includes(v));
  if (other) return `Osoite on jo avaimella ${other.name}. Yksi osoite voi saada vain yhden avaimen.`;
  return null;
}

export function headerProblem(t: string): string | null {
  if (!t.trim()) return "Kirjoita otsake, johon avain menee.";
  if (!/^[A-Za-z0-9-]+:\s*\S/.test(t)) return "Muoto on Nimi: arvo, esim. x-api-key: {avain}";
  if (!t.includes("{avain}")) return "Merkitse avaimen paikka kirjoittamalla {avain}.";
  return null;
}

/** The simulated request through iron: a fresh secret must look like a key,
 * and the template must put it somewhere the service reads. */
export function runTest(d: { header: string; hosts: string[]; testPath: string; secret: string; hasStored: boolean; id?: string }): TestResult {
  const host = d.hosts[0];
  if (!d.secret && !d.hasStored)
    return { ok: false, status: "Ei lähetetty", ms: 0, at: "nyt", note: "Liitä ensin avain." };
  if (d.secret && d.secret.length < 12)
    return { ok: false, status: "401 Unauthorized", ms: 88, at: "nyt", note: `${host} ei hyväksynyt avainta. Tarkista, että liitit koko avaimen.` };
  if (!d.secret && d.id === "videopaja")
    return { ok: false, status: "401 Unauthorized", ms: 96, at: "nyt", note: "Palvelu ei hyväksynyt avainta. Se on ehkä vanhentunut tai peruttu: vaihda avain." };
  if (/^authorization:\s*basic/i.test(d.header))
    return { ok: false, status: "400 Bad Request", ms: 120, at: "nyt", note: "Palvelu odotti avainta toisessa muodossa. Tarkista otsake palvelun ohjeesta." };
  return { ok: true, status: "200 OK", ms: 140 + ((d.testPath.length * 37) % 180), at: "nyt", note: `Avain lisättiin otsakkeeseen ${d.header.split(":")[0]} ja ${host} vastasi.` };
}
