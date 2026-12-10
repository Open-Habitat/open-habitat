// Synthetic Google for tests: preloaded with `node --import`, it answers only
// Google's token endpoint, so Pi's real Google AI Ultra login runs offline.
// The authorization code a test pastes is `synthetic.<nonce>`, with the nonce
// from the authorization URL, so the ID token the stub returns validates.
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
globalThis.fetch = async (url, init) => {
  if (String(url) !== 'https://oauth2.googleapis.com/token') throw new Error('network is not available');
  const body = new URLSearchParams(String(init.body));
  const headers = { 'content-type': 'application/json', date: new Date().toUTCString() };
  const scope = 'openid email profile https://www.googleapis.com/auth/generative-language.peruserquota';
  if (body.get('grant_type') === 'refresh_token') {
    return new Response(JSON.stringify({ access_token: 'synthetic-access-2', expires_in: 3599, scope }), { status: 200, headers });
  }
  const code = body.get('code') ?? '';
  const [kind, nonce] = code.split('.');
  if (kind !== 'synthetic' || !nonce) return new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400, headers });
  const idToken = ['e30', b64({ iss: 'https://accounts.google.com', aud: body.get('client_id'), nonce, exp: Math.floor(Date.now() / 1000) + 3600 }), 'sig'].join('.');
  return new Response(JSON.stringify({ access_token: 'synthetic-access', refresh_token: 'synthetic-refresh', expires_in: 3599, scope, id_token: idToken }), { status: 200, headers });
};
