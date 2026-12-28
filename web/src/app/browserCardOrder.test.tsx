import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BrowserCardOrderProvider,
  type BrowserCardState,
  useNewestBrowserCard,
} from "./browserCardOrder";

function Card({
  order,
  state,
  candidate = true,
}: {
  order: number;
  state: BrowserCardState;
  candidate?: boolean;
}) {
  const newest = useNewestBrowserCard({ order, candidate, state });
  return (
    <span
      data-testid={`card-${order}`}
      data-newest={newest ? "yes" : "no"}
      data-state={state}
    />
  );
}

const newest = (id: number) =>
  screen.getByTestId(`card-${id}`).getAttribute("data-newest");

describe("the newest browser card", () => {
  it("is chosen by history order, and an unread later candidate holds the action", () => {
    const view = render(
      <BrowserCardOrderProvider>
        <Card order={1} state="visits" />
        <Card order={2} state="pending" />
      </BrowserCardOrderProvider>,
    );
    expect([newest(1), newest(2)]).toEqual(["no", "no"]);
    view.rerender(
      <BrowserCardOrderProvider>
        <Card order={1} state="visits" />
        <Card order={2} state="visits" />
      </BrowserCardOrderProvider>,
    );
    expect([newest(1), newest(2)]).toEqual(["no", "yes"]);
    view.rerender(
      <BrowserCardOrderProvider>
        <Card order={1} state="visits" />
        <Card order={2} state="none" />
      </BrowserCardOrderProvider>,
    );
    expect([newest(1), newest(2)]).toEqual(["yes", "no"]);
  });

  it("ignores a later turn that only has another CLI envelope", () => {
    render(
      <BrowserCardOrderProvider>
        <Card order={1} state="visits" />
        <Card order={2} state="pending" candidate={false} />
      </BrowserCardOrderProvider>,
    );
    expect([newest(1), newest(2)]).toEqual(["yes", "no"]);
  });
});
