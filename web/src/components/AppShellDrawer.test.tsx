import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { lazy } from "react";
import {
  createMemoryRouter,
  Outlet,
  RouterProvider,
  useLocation,
} from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppShell } from "./Navigation";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => vi.unstubAllGlobals());

function Shell() {
  return (
    <AppShell
      rail={<nav tabIndex={-1} />}
      main={
        <>
          <output data-testid="rendered">{useLocation().pathname}</output>
          <Outlet />
        </>
      }
    />
  );
}

/** A phone shell whose /slow page renders only when `ready` is called: the
 * router has moved there, while React still shows the page before it. */
function phone() {
  let ready = () => {};
  const page = new Promise<{ default: () => null }>((resolve) => {
    ready = () => resolve({ default: () => null });
  });
  const Slow = lazy(() => page);
  const router = createMemoryRouter(
    [
      {
        element: <Shell />,
        children: [
          { path: "/", element: null },
          { path: "/slow", element: <Slow /> },
          { path: "/other", element: null },
        ],
      },
    ],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  return {
    router,
    ready: async () => {
      await act(async () => {
        ready();
        await page;
      });
      await waitFor(() => expect(rendered()).toBe("/slow"));
    },
  };
}

const menu = () => screen.getByTestId("navigation-open");
const open = () => menu().getAttribute("aria-expanded") === "true";
const rendered = () => screen.getByTestId("rendered").textContent;

it("keeps a drawer opened while the chosen page is still rendering", async () => {
  const { router, ready } = phone();
  fireEvent.click(menu());
  expect(open()).toBe(true);
  await act(() => router.navigate("/slow"));
  // The choice closes the drawer at once, before its page is drawn.
  expect(open()).toBe(false);
  expect(rendered()).toBe("/");

  fireEvent.click(menu());
  expect(open()).toBe(true);
  await ready();
  expect(open()).toBe(true);

  await act(() => router.navigate("/other"));
  expect(rendered()).toBe("/other");
  expect(open()).toBe(false);
});

it("closes a drawer opened over a pending page when that page is left", async () => {
  const { router } = phone();
  await act(() => router.navigate("/slow"));
  fireEvent.click(menu());
  expect(open()).toBe(true);
  await act(() => router.navigate(-1));
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  await waitFor(() => expect(open()).toBe(false));
  expect(rendered()).toBe("/");
});
