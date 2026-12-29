import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import catalog from "../../../internal/experimental/catalog.json";
import {
  ExperimentalFeaturesControl,
  experimentalFeatureCards,
  experimentalFeatureHasPicture,
} from "./ExperimentalFeatures";

describe("experimental features", () => {
  it("draws an example for every landed feature in the catalogue", () => {
    const missing = catalog.features
      .filter((feature) => feature.landed)
      .map((feature) => feature.id)
      .filter((id) => !experimentalFeatureHasPicture(id));
    expect(missing).toEqual([]);
  });

  it("shows a card with an example for every feature this release offers", () => {
    render(
      <ExperimentalFeaturesControl
        enabled={() => false}
        disabled={false}
        onChange={() => undefined}
      />,
    );
    const shown = experimentalFeatureCards();
    expect(shown.length).toBeGreaterThan(0);
    for (const feature of shown) {
      const card = screen.getByTestId(`experimental-${feature.id}`);
      const picture = card.querySelector(".ex-pic");
      expect(picture?.children.length, feature.id).toBeGreaterThan(0);
    }
  });

  it("does not render a card for a feature this release withholds", () => {
    const withheld = catalog.features
      .filter((feature) => !feature.landed)
      .map((feature) => feature.id);
    const shown = experimentalFeatureCards().map((feature) => feature.id);
    for (const id of withheld) expect(shown).not.toContain(id);
  });

  it("says in one line when no experiment can be shown", () => {
    render(
      <ExperimentalFeaturesControl
        features={[]}
        enabled={() => false}
        disabled={false}
        onChange={() => undefined}
      />,
    );
    expect(screen.getByTestId("experimental-none")).toBeTruthy();
    expect(screen.queryByRole("region")).toBeNull();
  });
});
