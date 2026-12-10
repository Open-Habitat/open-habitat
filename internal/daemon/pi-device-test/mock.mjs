// Test-only network trap, loaded before Pi. Any unexpected URL fails closed.
const jwt = 'x.' + Buffer.from(JSON.stringify({'https://api.openai.com/auth':{chatgpt_account_id:'synthetic'}})).toString('base64url') + '.x';
globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (url === 'https://auth.openai.com/api/accounts/deviceauth/usercode' && process.env.MOCK_REFUSE) {
    const bodies = {
      en: 'Enable device code login for Codex, Excel, PowerPoint, and Word apps in your ChatGPT security settings, then run "codex login --device-auth" again',
      fi: JSON.stringify({error: {message: 'Ota Codex-, Excel-, PowerPoint- ja Word-sovellusten laitekoodikirjautuminen k\u00e4ytt\u00f6\u00f6n ChatGPT:n suojausasetuksissa'}}),
      other: 'internal error',
    };
    return {ok:false, status:403, text: async () => bodies[process.env.MOCK_REFUSE]};
  }
  if (url === 'https://auth.openai.com/api/accounts/deviceauth/usercode')
    return {ok:true, json: async () => ({device_auth_id:'synthetic-device',user_code:'ABCD-1234',interval:0})};
  if (url === 'https://auth.openai.com/api/accounts/deviceauth/token') {
    if (process.env.MOCK_HOLD) await new Promise((_,reject) => init.signal.addEventListener('abort', () => reject(new Error('synthetic abort')), {once:true}));
    return {ok:true, json: async () => ({authorization_code:'synthetic-code',code_verifier:'synthetic-verifier'})};
  }
  if (url === 'https://auth.openai.com/oauth/token') {
    if (process.env.MOCK_REFRESH_FAIL && String(init?.body).includes('refresh_token'))
      return {ok:false, status:401, json:async()=>({error:'invalid_grant'})};
    return {ok:true, json: async () => ({access_token:jwt,refresh_token:'SYNTHETIC-REFRESH-SECRET',expires_in:3600})};
  }
  throw new Error('unexpected network request');
};
