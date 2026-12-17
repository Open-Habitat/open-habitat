// Fictional site Tammi: seven people, 20 Gt storage each, administrator
// Aino Virtanen. Leena Koski asks her agent for the lobby wall videos.
// Sizes are binary (MiB), as the daemon counts them.

export const MiB = 1024 * 1024;
export const GiB = 1024 * MiB;

export const VIDEOS = [
  { path: "aulan-seina-1-aamu.mp4", bytes: 412 * MiB, width: 3840, height: 1080 },
  { path: "aulan-seina-2-paiva.mp4", bytes: 396 * MiB, width: 3840, height: 1080 },
  { path: "aulan-seina-3-ilta.mp4", bytes: 405 * MiB, width: 3840, height: 1080 },
];
export const TOTAL = VIDEOS.reduce((n, v) => n + v.bytes, 0); // 1213 MiB
export const LARGEST = Math.max(...VIDEOS.map((v) => v.bytes));

export const QUOTA = 20 * GiB;
export const PEOPLE = 7;
/** Room: how much of Leena's 20 Gt is already in use. */
export const USED = { wide: Math.round(14.6 * GiB), tight: Math.round(19.1 * GiB) } as const;
export type Room = keyof typeof USED;
/** Of that, earlier offers (frozen copies). */
export const EARLIER_OFFERS = Math.round(2.2 * GiB);
/** Free space of the other six people, for the administrator's preview. */
export const OTHERS_FREE = [11.2, 6.8, 4.1, 1.6, 17.9, 0.7].map((g) => g * GiB);

export const DEFAULT_LIMIT = 512 * MiB;
export const LADDER = [512 * MiB, 1 * GiB, 2 * GiB, 5 * GiB] as const;

export type Outcome = "too_large" | "storage_full" | "offered";
export function outcome(limit: number, room: Room): Outcome {
  if (TOTAL > limit) return "too_large";
  if (TOTAL > QUOTA - USED[room]) return "storage_full";
  return "offered";
}

/** Plain units for the CLI (English, as every CLI message). */
const en = (b: number) => (b >= GiB ? `${+(b / GiB).toFixed(1)} GiB` : `${Math.round(b / MiB)} MiB`);

export const COMMAND =
  'open-habitat agent file offer --current --source videot/aulan-seina-1-aamu.mp4 --source videot/aulan-seina-2-paiva.mp4 --source videot/aulan-seina-3-ilta.mp4 --title "Aulan seinävideot, joulukuu" --idempotency-key "$KEY" --json';

/** What the agent's CLI prints today for the same refusal. */
export const TODAY = JSON.stringify(
  {
    schema_version: 1,
    error: {
      code: "file_offer_too_large",
      message: "daemon refused personal operation; inspect input and native state; do not replay uncertain work",
    },
  },
  null,
  2,
);

export function cliOutput(limit: number, room: Room): string {
  const free = QUOTA - USED[room];
  const o = outcome(limit, room);
  const storage = { used_bytes: USED[room], limit_bytes: QUOTA, free_bytes: free };
  const body =
    o === "too_large"
      ? {
          schema_version: 1,
          error: {
            code: "file_offer_too_large",
            message: `the offer is ${en(TOTAL)} and this Open Habitat allows at most ${en(limit)} per file offer; nothing was copied; tell the person both sizes; the site administrator sets the limit in Settings › Rules; each file alone fits, so you may offer them separately if the person agrees, which uses the same storage`,
            details: { bytes: TOTAL, limit_bytes: limit, largest_file_bytes: LARGEST, files: VIDEOS.length, storage },
          },
        }
      : o === "storage_full"
        ? {
            schema_version: 1,
            error: {
              code: "file_offer_storage_full",
              message: `the offer is ${en(TOTAL)} but the person's storage has ${en(free)} free of ${en(QUOTA)}; nothing was copied; tell the person; they free space in Settings › Storage, for example by removing old offers`,
              details: { bytes: TOTAL, limit_bytes: limit, storage },
            },
          }
        : {
            schema_version: 1,
            result: {
              offer: { offer_id: "f7q2m9k4x8c1v5b3n6p0z", persistence: "persisted" },
              bytes: TOTAL,
              files: VIDEOS.length,
              storage: { ...storage, used_bytes: USED[room] + TOTAL, free_bytes: free - TOTAL },
            },
          };
  return JSON.stringify(body, null, 2);
}

export const EARLIER = [
  "Renderöi aulan seinävideoiden joulukuun versiot kansioon videot/. Pohjana viime kuun projektit, uudet tekstit ovat tiedostossa tekstit-joulukuu.md.",
  "Valmista. Kolme videota, 3840 × 1080, 60 s kukin: aamu, päivä ja ilta. Tekstit vaihtuvat 12 sekunnin välein ja lopussa on Tammen logo kuten marraskuussa.",
  "Hyvä. Tarkista vielä, että illan versiossa on joulun aukioloajat.",
  "On: ”Aatto ja joulupäivä suljettu, tapaninpäivänä 10–16.” Lisäsin saman rivin myös päivän versioon, koska se näkyy aulassa kello 15 asti.",
];
export const ASK = "Tarjoa ne kolme videota minulle, niin vien ne aulan näyttöön.";
