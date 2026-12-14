import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { expect, it, vi } from "vitest";
import { useRowFit } from "./rowFit";

it("measures changed row labels but not draft edits", async () => {
  const readWidth = vi.fn(function (this: HTMLElement) {
    return this.textContent?.includes("long label") ? 150 : 50;
  });
  const label = (element: HTMLSpanElement | null) => {
    if (!element) return;
    Object.defineProperties(element, {
      scrollWidth: { configurable: true, get: readWidth },
      clientWidth: { configurable: true, get: () => 100 },
    });
  };
  function Field({ draft, model }: { draft: string; model: string }) {
    const row = useRef<HTMLDivElement>(null);
    useRowFit(row);
    return (
      <>
        <textarea value={draft} readOnly />
        <div ref={row} data-testid="row">
          <span ref={label} className="ah-crow-lz">
            {model}
          </span>
        </div>
      </>
    );
  }
  const view = render(<Field draft="" model="short" />);
  const row = view.getByTestId("row");
  expect(readWidth).toHaveBeenCalled();
  expect(row.dataset.fit).toBeUndefined();

  await act(async () => {});
  readWidth.mockClear();
  await act(async () => view.rerender(<Field draft="typing" model="short" />));
  expect(readWidth).not.toHaveBeenCalled();

  await act(async () =>
    view.rerender(<Field draft="typing" model="long label" />),
  );
  expect(row.dataset.fit).toBe("icons");
  await act(async () => view.rerender(<Field draft="typing" model="short" />));
  expect(row.dataset.fit).toBeUndefined();
});
