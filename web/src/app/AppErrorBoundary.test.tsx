import { fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { AppErrorBoundary, AppRouteError } from "./AppErrorBoundary";
import { ChunkLoadBoundary } from "./ChunkLoadBoundary";

afterEach(() => vi.restoreAllMocks());

const failure = new Error("private diagnostic detail");
function Broken(): ReactNode {
  throw failure;
}
function Loop() {
  const [, setTick] = useState(0);
  useLayoutEffect(() => setTick((tick) => tick + 1));
  return null;
}

test.each([Broken, Loop])(
  "route render failures replace the app without exposing diagnostics (%s)",
  (Child) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const router = createMemoryRouter([
      {
        path: "*",
        element: (
          <ChunkLoadBoundary>
            <Child />
          </ChunkLoadBoundary>
        ),
        errorElement: <AppRouteError />,
      },
    ]);
    render(
      <AppErrorBoundary>
        <RouterProvider router={router} />
      </AppErrorBoundary>,
    );
    expect(screen.getByTestId("app-error")).toBeTruthy();
    expect(screen.queryByText(failure.message)).toBeNull();
    expect(
      logged.mock.calls.some((args) =>
        args.some((arg) => arg instanceof Error),
      ),
    ).toBe(true);
    router.dispose();
  },
);

test("standalone pages recover by reloading, not by remounting the failed tree", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const reload = vi.fn();
  const location = window.location;
  vi.stubGlobal("location", { ...location, reload });
  try {
    render(
      <AppErrorBoundary>
        <Broken />
      </AppErrorBoundary>,
    );
    expect(screen.queryByText(failure.message)).toBeNull();
    fireEvent.click(screen.getByTestId("app-error-reload"));
    expect(reload).toHaveBeenCalledOnce();
    expect(screen.getByTestId("app-error")).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});
