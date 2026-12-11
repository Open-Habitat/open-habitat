import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { publishRowPeople, useRowPeople } from "../components/rowPeople";
import { RailPeople } from "./railPeople";
import type { Agent } from "./snapshot";

const A = "pi:11111111-2222-4333-8444-555555555555";
const B = "pi:22222222-2222-4333-8444-555555555555";
const eero = "github:1001";
const ville = "github:1002";
const at = (sequence: number) => ({ instance: "i1", sequence });
const agent = (id: string, people?: Agent["people"]) =>
  ({ agent_id: id, people }) as unknown as Agent;
const person = (
  subject: string,
  display_name: string,
  state: "invited" | "joined",
  here = false,
  typing = false,
) => ({ subject, display_name, state, here, typing });

// The rail's store is read through useRowPeople; a snapshot of it is taken
// by publishing and reading through a probe.

const read = (id: string) => renderHook(() => useRowPeople(id)).result.current;

afterEach(() => {
  new RailPeople().clear();
  publishRowPeople(A, undefined);
  publishRowPeople(B, undefined);
});

describe("RailPeople", () => {
  it("shows the people of every shared conversation from the snapshot", () => {
    const rail = new RailPeople();
    rail.seed(
      [
        agent(A, [
          person(eero, "Eero", "joined", true, true),
          person(ville, "Ville", "invited"),
        ]),
        agent(B, [person(ville, "Ville", "joined")]),
        agent("pi:33333333-2222-4333-8444-555555555555"),
      ],
      at(5),
    );
    expect(read(A)).toEqual([
      { subject: eero, name: "Eero", invited: false, here: true, typing: true },
      {
        subject: ville,
        name: "Ville",
        invited: true,
        here: false,
        typing: false,
      },
    ]);
    expect(read(B)?.[0]).toMatchObject({ here: false, invited: false });
    expect(read("pi:33333333-2222-4333-8444-555555555555")).toBeUndefined();
  });

  it("follows presence and membership events without reading anything", () => {
    const rail = new RailPeople();
    rail.seed([agent(A, [person(eero, "Eero", "joined")])], at(5));
    rail.presence(A, [{ subject: eero, typing: true }], at(6));
    expect(read(A)?.[0]).toMatchObject({ here: true, typing: true });
    rail.members(
      A,
      [
        { subject: eero, display_name: "Eero", state: "joined" },
        { subject: ville, display_name: "Ville", state: "invited" },
      ],
      at(7),
    );
    expect(read(A)?.map((p) => [p.subject, p.here, p.invited])).toEqual([
      [eero, true, false],
      [ville, false, true],
    ]);
    rail.members(A, [], at(8));
    expect(read(A)).toBeUndefined();
  });

  it("names nobody the membership does not list", () => {
    const rail = new RailPeople();
    rail.presence(B, [{ subject: ville, typing: false }], at(3));
    expect(read(B)).toBeUndefined();
    rail.members(
      B,
      [{ subject: eero, display_name: "Eero", state: "joined" }],
      at(4),
    );
    expect(read(B)?.map((p) => p.subject)).toEqual([eero]);
  });

  it("keeps an event newer than the snapshot applied afterwards", () => {
    const rail = new RailPeople();
    rail.members(
      A,
      [{ subject: ville, display_name: "Ville", state: "joined" }],
      at(9),
    );
    rail.presence(A, [{ subject: ville, typing: false }], at(10));
    // A snapshot read at 8 says Ville was only invited and not here.
    rail.seed([agent(A, [person(ville, "Ville", "invited")])], at(8));
    expect(read(A)?.[0]).toMatchObject({ invited: false, here: true });
    // A later snapshot replaces both, and drops conversations it omits.
    rail.seed([agent(B, [person(eero, "Eero", "joined")])], at(11));
    expect(read(A)).toBeUndefined();
    expect(read(B)).toHaveLength(1);
  });

  it("forgets everything when the store ends", () => {
    const rail = new RailPeople();
    rail.seed([agent(A, [person(eero, "Eero", "joined")])], at(1));
    rail.clear();
    expect(read(A)).toBeUndefined();
  });
});
