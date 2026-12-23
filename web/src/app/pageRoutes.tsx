import type { ReactNode } from "react";
import type { RouteObject } from "react-router";
import pages from "../../../internal/uiroutes/pages.json";

// The addresses the browser handles. The gateway reads the same file to
// answer a reload of each of them, so an address missing from it opens in
// neither place: the router below has no catch-all.

/** The addresses that open without the app: each is a page of its own. */
export type StandalonePage = keyof typeof pages.standalone;

export function standalonePage(pathname: string): StandalonePage | undefined {
  return Object.hasOwn(pages.standalone, pathname)
    ? (pathname as StandalonePage)
    : undefined;
}

/** One mounted app for every address of the table: a navigation between two
 * of them keeps it. */
export function appRoutes(
  app: ReactNode,
  errorElement: ReactNode,
): RouteObject[] {
  return [
    {
      element: app,
      errorElement,
      children: pages.app.map((path) => ({ path, element: null })),
    },
  ];
}
