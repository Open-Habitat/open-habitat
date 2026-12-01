// A Pi-like Node process: it reads its provider key from the environment,
// as Pi does, and uses Node's built-in fetch. NODE_USE_ENV_PROXY routes it
// through HTTPS_PROXY; NODE_EXTRA_CA_CERTS adds the person's companion CA for
// this process only. The key it holds is a sentinel.
const key = process.env.ALPHA_API_KEY;
const out = {};
async function call(name, url, headers) {
  try {
    const r = await fetch(url, { headers });
    out[name] = { status: r.status, body: await r.json() };
  } catch (e) {
    out[name] = { error: String(e.cause ?? e) };
  }
}
await call('api', 'https://api.alpha.test/v1/whoami', { Authorization: `Bearer ${key}` });
await call('unrelated', 'https://unrelated.test/', {});
out.key_seen = key;
console.log(JSON.stringify(out));
