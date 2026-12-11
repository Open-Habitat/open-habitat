import { act, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { setPersonalLanguage } from "../i18n";
import { AgentNavItem, type AgentNavModel, NowSections } from "./Navigation";
import { facesOf } from "./RowFaces";
import { publishRowPeople, type RowPerson } from "./rowPeople";

const person = (name: string, rest: Partial<RowPerson> = {}): RowPerson => ({
  subject: `sub:${name}`,
  name,
  invited: false,
  here: false,
  typing: false,
  ...rest,
});
const agent = (id: string): AgentNavModel => ({
  agentId: id,
  href: `/agents/${id}`,
  title: "Kevätretki",
  activityLabel: "Valmis",
  controlLabel: "Luettavissa",
  activity: "waiting",
  changedAt: Date.now() - 4 * 60000,
});
const row = (id: string) => (
  <MemoryRouter>
    <ul>
      <AgentNavItem {...agent(id)} />
    </ul>
  </MemoryRouter>
);

afterEach(() => {
  for (const id of ["pi:a", "pi:b", "pi:c"]) publishRowPeople(id, undefined);
  setPersonalLanguage("fi");
});

describe("facesOf", () => {
  it("orders who writes, who is here, who is invited", () => {
    const faces = facesOf([
      person("Kaisa", { invited: true }),
      person("Ville", { here: true }),
      person("Eero", { here: true, typing: true }),
      person("Aino"),
    ]);
    expect(faces.map((f) => [f.person.name, f.kind])).toEqual([
      ["Eero", "writing"],
      ["Ville", "present"],
      ["Kaisa", "invited"],
    ]);
  });
  it("shows the people hollow when nobody is here", () => {
    expect(
      facesOf([person("Aino"), person("Ville")]).map((f) => f.kind),
    ).toEqual(["away", "away"]);
  });
});

describe("a shared conversation's row (Kasvot)", () => {
  it("adds faces and words to the one line, and nothing to an ordinary row", () => {
    const view = render(row("pi:a"));
    expect(view.queryByTestId("row-faces")).toBeNull();
    const plain = view.getByTestId("agent-item-pi:a").title;
    expect(plain).not.toContain("Moninpeli");
    act(() =>
      publishRowPeople("pi:a", [
        person("Ville", { here: true }),
        person("Kaisa", { invited: true }),
      ]),
    );
    const faces = view.getByTestId("row-faces");
    expect(faces.getAttribute("aria-hidden")).toBe("true");
    expect(
      [...faces.querySelectorAll(".ah-rowface")].map((f) => [
        f.textContent,
        f.getAttribute("data-kind"),
      ]),
    ).toEqual([
      ["V", "present"],
      ["K", "invited"],
    ]);
    const item = view.getByTestId("agent-item-pi:a");
    expect(item.title).toContain("Moninpeli · Ville paikalla");
    expect(item.title).toContain("Kaisa kutsuttu, ei vielä liittynyt");
    // No second line: the faces sit inside the link, at its end.
    expect(item.querySelectorAll(".ah-nav-link")).toHaveLength(1);
    expect(item.querySelector(".ah-nav-link .ah-rowfaces")).not.toBeNull();
    expect(item.querySelector(".ah-nav-time")).not.toBeNull();
  });

  it("shows three at most, the rest as a count", () => {
    const view = render(row("pi:a"));
    act(() =>
      publishRowPeople(
        "pi:a",
        ["Aino", "Eero", "Ville", "Kaisa"].map((n) =>
          person(n, { here: true }),
        ),
      ),
    );
    const shown = [
      ...view.getByTestId("row-faces").querySelectorAll(".ah-rowface"),
    ].map((f) => f.textContent);
    expect(shown).toEqual(["A", "E", "+2"]);
  });

  it("says a typing person in words, in Finnish and English", () => {
    const view = render(row("pi:a"));
    act(() =>
      publishRowPeople("pi:a", [person("Eero", { here: true, typing: true })]),
    );
    expect(view.getByTestId("agent-item-pi:a").title).toContain(
      "Moninpeli · Eero kirjoittaa",
    );
    act(() => setPersonalLanguage("en"));
    view.rerender(row("pi:a"));
    expect(view.getByTestId("agent-item-pi:a").title).toContain(
      "Multiplayer · Eero is typing",
    );
  });

  it("keeps a shared conversation nobody is in recognisable, in words", () => {
    const view = render(row("pi:a"));
    act(() => publishRowPeople("pi:a", [person("Aino")]));
    expect(
      view
        .getByTestId("row-faces")
        .querySelector(".ah-rowface")
        ?.getAttribute("data-kind"),
    ).toBe("away");
    expect(view.getByTestId("agent-item-pi:a").title).toContain(
      "Moninpeli · ei ketään paikalla",
    );
  });

  it("clears with the conversation", () => {
    const view = render(row("pi:a"));
    act(() => publishRowPeople("pi:a", [person("Ville", { here: true })]));
    expect(view.queryByTestId("row-faces")).not.toBeNull();
    act(() => publishRowPeople("pi:a", undefined));
    expect(view.queryByTestId("row-faces")).toBeNull();
  });

  it("puts one face in the narrow rail's cell, none for hollow people", () => {
    const narrow = (
      <MemoryRouter>
        <NowSections
          yours={[agent("pi:a"), agent("pi:b")]}
          running={[]}
          quiet={[]}
          collapsed
        />
      </MemoryRouter>
    );
    const view = render(narrow);
    act(() => {
      publishRowPeople("pi:a", [
        person("Ville", { here: true }),
        person("Eero", { here: true, typing: true }),
      ]);
      publishRowPeople("pi:b", [person("Aino")]);
    });
    const dot = (id: string) =>
      view.getByTestId(`agent-item-${id}`).querySelector(".ah-now-dot");
    expect(dot("pi:a")?.querySelectorAll(".ah-rowface")).toHaveLength(1);
    expect(dot("pi:a")?.querySelector(".ah-rowface")?.textContent).toBe("");
    expect(
      dot("pi:a")?.querySelector(".ah-rowface")?.getAttribute("data-kind"),
    ).toBe("writing");
    expect(dot("pi:b")?.querySelector(".ah-rowface")).toBeNull();
    expect(dot("pi:b")?.textContent).toContain("ei ketään paikalla");
  });
});
