import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Callout } from "./Callout";
import { Surface } from "./Surface";

it("Surface names its level, padding and state without taking the component's data-state", () => {
  render(
    <Surface
      as="section"
      level="floating"
      pad="row"
      state="attention"
      size="small"
      divided
      className="own-layout"
      data-state="ask"
      data-testid="card"
    >
      x
    </Surface>,
  );
  const card = screen.getByTestId("card");
  expect(card.tagName).toBe("SECTION");
  expect(card.className).toBe("ah-surface own-layout");
  expect(card.dataset).toMatchObject({
    surface: "floating",
    surfacePad: "row",
    surfaceState: "attention",
    surfaceSize: "small",
    surfaceDivided: "",
    state: "ask",
  });
});

it("Surface defaults to a padded card with no state", () => {
  render(<Surface data-testid="card">x</Surface>);
  const card = screen.getByTestId("card");
  expect(card.dataset.surface).toBe("card");
  expect(card.dataset.surfacePad).toBe("card");
  expect(card.dataset.surfaceState).toBeUndefined();
});

it("Callout carries its tone, mark and one action, and a danger is an alert", () => {
  const { rerender } = render(
    <Callout
      tone="warning"
      title="Avain vanhenee"
      action={<button type="button">Uusi avain</button>}
      data-testid="note"
    >
      <p>Teksti</p>
    </Callout>,
  );
  const note = screen.getByTestId("note");
  expect(note.dataset.tone).toBe("warning");
  expect(note.getAttribute("role")).toBe("status");
  expect(note.dataset.line).toBeUndefined();
  expect(note.querySelector(".ah-callout-mark svg")).toBeTruthy();
  expect(note.querySelector(".ah-callout-action")?.textContent).toBe(
    "Uusi avain",
  );
  rerender(
    <Callout tone="danger" data-testid="note">
      Yhteys katkesi.
    </Callout>,
  );
  expect(screen.getByRole("alert").dataset.line).toBe("");
});

it("Callout's title can be a heading another element points at", () => {
  render(
    <Callout tone="danger" heading="h2" titleId="errs" title="Korjaa">
      <ul>
        <li>Osoite puuttuu</li>
      </ul>
    </Callout>,
  );
  expect(screen.getByRole("heading", { level: 2 }).id).toBe("errs");
});
