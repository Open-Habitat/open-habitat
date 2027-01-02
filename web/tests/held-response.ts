import type { Page } from "@playwright/test";

// Keep the original request on the wire. route.fetch() sends a copy and
// leaves the real request paused; a closing page can let a keepalive POST
// escape that pause and deliver it a second time.
export async function holdResponse(
  page: Page,
  urlPattern: string,
  method: string,
) {
  const session = await page.context().newCDPSession(page);
  let captured = false;
  let resolve!: (reply: {
    url: string;
    status: number | undefined;
    postData: string | undefined;
    release: () => Promise<void>;
    drop: () => Promise<void>;
  }) => void;
  const reply = new Promise<Parameters<typeof resolve>[0]>((done) => {
    resolve = done;
  });
  session.on("Fetch.requestPaused", async (event) => {
    if (captured || event.request.method !== method) {
      await session.send("Fetch.continueRequest", {
        requestId: event.requestId,
      });
      return;
    }
    captured = true;
    resolve({
      url: event.request.url,
      status: event.responseStatusCode,
      postData: event.request.postData,
      release: async () => {
        await session.send("Fetch.continueRequest", {
          requestId: event.requestId,
        });
      },
      drop: async () => {
        await session.send("Fetch.failRequest", {
          requestId: event.requestId,
          errorReason: "Failed",
        });
      },
    });
  });
  await session.send("Fetch.enable", {
    patterns: [{ urlPattern, requestStage: "Response" }],
  });
  return { reply };
}
