// Fictional services, hosts and people for the site API key round. Nothing
// here names a real installation, customer or provider.

export type PersonId = "aino" | "mikko" | "sanna" | "ville" | "elina";
export type Person = { id: PersonId; name: string; admin?: boolean };

export const people: Person[] = [
  { id: "aino", name: "Aino Virtanen", admin: true },
  { id: "mikko", name: "Mikko Laine" },
  { id: "sanna", name: "Sanna Korhonen" },
  { id: "ville", name: "Ville Nieminen" },
  { id: "elina", name: "Elina Mäkelä" },
];
/** The person whose own view and conversation the round shows. */
export const ME: PersonId = "mikko";

export type Use = { today: number; week: number; month: number };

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
      own: { sanna: 120 },
      use: {
        aino: { today: 4, week: 31, month: 140 },
        mikko: { today: 47, week: 212, month: 604 },
        sanna: { today: 63, week: 388, month: 1290 },
        ville: { today: 0, week: 6, month: 22 },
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
        elina: { today: 88, week: 402, month: 1534 },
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
      cap: 5,
      own: { elina: 20, ville: 0 },
      use: {
        mikko: { today: 1, week: 4, month: 9 },
        elina: { today: 6, week: 19, month: 44 },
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
      },
      tone: 3,
    },
  ];
}

export const capOf = (k: SiteKey, p: PersonId): number | null =>
  p in k.own ? (k.own[p] as number | null) : k.cap;
export const useOf = (k: SiteKey, p: PersonId): Use => k.use[p] ?? { today: 0, week: 0, month: 0 };
export const total = (k: SiteKey, w: keyof Use) =>
  Object.values(k.use).reduce((s, u) => s + (u?.[w] ?? 0), 0);

export type Period = "today" | "week" | "month";
export const periodName: Record<Period, string> = { today: "Tänään", week: "7 pv", month: "30 pv" };

export const fmt = (n: number) => n.toLocaleString("fi-FI");
export const capText = (c: number | null) => (c === null ? "Ei rajaa" : c === 0 ? "Ei käyttöä" : `${fmt(c)} / vrk`);

/** "At cap" only applies to today's count. */
export const atCap = (k: SiteKey, p: PersonId) => {
  const c = capOf(k, p);
  return c !== null && useOf(k, p).today >= c;
};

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
