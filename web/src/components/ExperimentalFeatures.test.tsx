import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import catalog from "../../../internal/experimental/catalog.json";
import {
  ExperimentalFeaturesControl,
  experimentalFeatureCards,
} from "./ExperimentalFeatures";

describe("experimental features", () => {
  const landmarks: Record<string, [string, number][]> = {
    "microsoft-folder-pin": [
      [".ig-pin-path", 1],
      [".ig-pin-progress > span", 1],
    ],
    "microsoft-protected": [
      ['.mp-state[data-mark="allowed"]', 2],
      ['.mp-state[data-mark="blocked"]', 1],
    ],
    "antigravity-conversations": [
      [".ex-agent-options > li", 2],
      [".ex-agent-options strong", 1],
    ],
    "schedule-continuation": [
      [".sc-run-group-name", 1],
      [".sc-run-group li", 2],
    ],
    "side-answer": [[".ex-side-answer > p", 2]],
    "workspace-subscriptions": [
      [".ex-mini-list > li", 2],
      [".ex-agent-select strong", 1],
    ],
    "taskfleet-owner-pi": [
      [".ex-trial-message", 1],
      [".ah-permission-title", 1],
      [".ah-permission-answer > span", 2],
    ],
  };

  it.each(catalog.features.filter(({ landed }) => landed))(
    "draws its own inert example for $id",
    ({ id }) => {
      render(
        <ExperimentalFeaturesControl
          enabled={() => false}
          disabled={false}
          onChange={() => undefined}
        />,
      );
      const picture = screen
        .getByTestId(`experimental-${id}`)
        .querySelector(".ex-pic");
      expect(picture?.getAttribute("aria-hidden")).toBe("true");
      expect(picture?.hasAttribute("inert")).toBe(true);
      expect(
        picture?.querySelector(
          "button, input, select, textarea, a, [tabindex], [contenteditable]",
        ),
      ).toBeNull();
      expect(
        landmarks,
        "describe the new feature’s visible example",
      ).toHaveProperty(id);
      for (const [selector, count] of landmarks[id]) {
        expect(picture?.querySelectorAll(selector), selector).toHaveLength(
          count,
        );
      }
    },
  );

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
