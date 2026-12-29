// Test-only network trap, loaded before Pi. Any unexpected URL fails closed.
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
const jwt = 'x.' + Buffer.from(JSON.stringify({'https://api.openai.com/auth':{chatgpt_account_id:process.env.MOCK_ACCOUNT || 'synthetic'}})).toString('base64url') + '.x';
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

if (process.env.MOCK_DEFAULT_RENAME_FAIL) {
  const rename = fs.renameSync;
  fs.renameSync = (from, to) => {
    if (from.includes('/.habitat-settings-')) throw Object.assign(Error('test rename failure'), {code: 'ENOSPC'});
    return rename(from, to);
  };
  syncBuiltinESMExports();
}
if (process.env.MOCK_CLAUDE_CATALOG) {
  const {ModelRuntime} = await import('@earendil-works/pi-coding-agent');
  const modelCatalog = ModelRuntime.prototype.getModels;
  ModelRuntime.prototype.getModels = function (provider) {
    const models = modelCatalog.call(this, provider);
    if (provider !== 'claude-bridge') return models;
    if (process.env.MOCK_CLAUDE_CATALOG === 'error') throw Error('test catalog failure');
    if (process.env.MOCK_CLAUDE_CATALOG === 'future') {
      const opus = models.find(m => m.id === 'claude-opus-5-6');
      return [...models, {...opus, id: 'claude-opus-77-0'}, {...opus, id: 'claude-opus-77-1'}];
    }
    return models.filter(m => !m.id.endsWith('-5-6'));
  };
}
