import type { CSSProperties } from "react";
import { initials } from "../app/multiplayer";
import { currentLanguage, localeOf, useText } from "../i18n";
import { multiplayerText } from "../text/multiplayer";
import type { RowPerson } from "./rowPeople";
import "./RowFaces.css";

// Kasvot (status marks round C2, direction 1): the people of a shared
// conversation as initials at the row's end, before the age. The mark stays
// the agent's; nothing is added to it and the row gains no line.

export type FaceKind = "writing" | "present" | "invited" | "away";
export type Face = { person: RowPerson; kind: FaceKind };

/** The faces in the order the row shows them: whoever writes, those here,
 * those invited; when nobody is here, the people who are in it, hollow, so a
 * shared row is still told from a private one. */
export function facesOf(people: readonly RowPerson[]): Face[] {
  const faces: Face[] = [];
  for (const p of people)
    if (!p.invited && p.typing) faces.push({ person: p, kind: "writing" });
  for (const p of people)
    if (!p.invited && p.here && !p.typing)
      faces.push({ person: p, kind: "present" });
  for (const p of people)
    if (p.invited) faces.push({ person: p, kind: "invited" });
  if (!faces.length)
    for (const p of people) faces.push({ person: p, kind: "away" });
  return faces;
}

/** Four of the palette's hues (blue, violet, plum, slate) keep the initial,
 * in the page's own colour, at 4.5:1 or better in every theme. Two people
 * can share one; the initial tells them apart. */
const hues = [1, 2, 5, 6];
function hueOf(subject: string) {
  let h = 0;
  for (const c of subject) h = (h * 13 + c.charCodeAt(0)) >>> 0;
  return `var(--ah-glyph-${hues[h % hues.length]})`;
}

const listOf = (names: string[]) =>
  new Intl.ListFormat(localeOf(currentLanguage()), {
    type: "conjunction",
  }).format(names);

const letter = (name: string) => initials(name).slice(0, 1);

/** The row's description of its people, in words. */
export function useRowPeopleSaid(people: readonly RowPerson[] | undefined) {
  const t = useText(multiplayerText);
  if (!people?.length) return "";
  const named = (kind: FaceKind) =>
    facesOf(people)
      .filter((f) => f.kind === kind)
      .map((f) => f.person.name);
  const parts: string[] = [t.row.shared];
  const writing = named("writing");
  const present = named("present");
  const invited = named("invited");
  if (writing.length)
    parts.push(t.row.writing(listOf(writing), writing.length));
  if (present.length) parts.push(t.row.here(listOf(present), present.length));
  if (invited.length)
    parts.push(t.row.invited(listOf(invited), invited.length));
  if (!writing.length && !present.length && !invited.length)
    parts.push(t.row.nobodyHere);
  return parts.join(" · ");
}

function Disc({ face }: { face: Face }) {
  return (
    <span
      className="ah-rowface"
      data-kind={face.kind}
      style={
        { "--ah-rowface-hue": hueOf(face.person.subject) } as CSSProperties
      }
    >
      {face.kind === "writing" ? (
        <span className="ah-rowface-dots">
          <i />
          <i />
          <i />
        </span>
      ) : (
        letter(face.person.name)
      )}
    </span>
  );
}

const most = 3;

/** The wide and phone row's faces: at most three, the last of a longer list
 * a "+n". Decorative: the row's description says the same in words. */
export function RowFaces({ people }: { people: readonly RowPerson[] }) {
  const faces = facesOf(people);
  const shown = faces.slice(0, faces.length > most ? most - 1 : most);
  const more = faces.length - shown.length;
  return (
    <span className="ah-rowfaces" data-testid="row-faces" aria-hidden="true">
      {shown.map((f) => (
        <Disc key={`${f.person.subject}:${f.kind}`} face={f} />
      ))}
      {more > 0 ? (
        <span className="ah-rowface ah-rowface-more">+{more}</span>
      ) : null}
    </span>
  );
}

/** The narrow rail's cell has room for one: the most immediate person. A
 * shared conversation nobody is in shows nothing there; the description
 * says it. */
export function NarrowFace({ people }: { people: readonly RowPerson[] }) {
  const first = facesOf(people).find((f) => f.kind !== "away");
  if (!first) return null;
  return (
    <span
      className="ah-rowfaces-narrow"
      data-testid="row-faces"
      aria-hidden="true"
    >
      <Disc face={first} />
    </span>
  );
}
