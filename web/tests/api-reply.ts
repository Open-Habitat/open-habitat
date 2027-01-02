import type { Page, Response } from "@playwright/test";

/** Register before the action that issues the request. Match the method and
 * path, including the query: variant reads may target the same resource. */
export function apiReply(
  page: Page,
  method: string,
  path: string,
  matches: (response: Response) => boolean = () => true,
) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname + url.search === path &&
      response.request().method() === method &&
      matches(response)
    );
  });
}
