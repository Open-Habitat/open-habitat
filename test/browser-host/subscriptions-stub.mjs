// Synthetic endpoint switchboard for the real Pi CLI and its device SDK.
function install() {
  const fetchLoopback = globalThis.fetch;
  const base = new URL(process.env.OH_SUB_FIXTURE_ENDPOINT);
  if (base.protocol !== "http:" || base.hostname !== "127.0.0.1") throw new Error("fixture needs loopback");
  globalThis.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin === "https://auth.openai.com" || url.origin === "https://chatgpt.com") {
      return fetchLoopback(new URL(url.pathname, base), init);
    }
    return Promise.resolve(new Response("fixture: unexpected endpoint", { status: 503 }));
  };
}

if (process.env.OH_SUB_FIXTURE_DEVICE === "1") install();
export default install;
