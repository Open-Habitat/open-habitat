import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { ModelGlyph } from "./ModelGlyph";

it("uses a fallback glyph only when there is no provider logo", () => {
  const { container, rerender } = render(
    <ModelGlyph model="example/claude-opus-5-5" thinking="high" />,
  );
  // An explicit unknown route must not inherit the logo from the model name.
  expect(container.querySelector(".provider-mark")).toBeNull();
  expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();

  rerender(
    <ModelGlyph model="claude-bridge/claude-opus-5-5" thinking="high" />,
  );
  expect(
    container.querySelector('.provider-mark[data-provider="anthropic"]'),
  ).not.toBeNull();
  expect(container.querySelector("svg")).toBeNull();
});
