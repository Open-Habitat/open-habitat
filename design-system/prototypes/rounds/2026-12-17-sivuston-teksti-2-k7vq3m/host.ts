import integrationsExample from '../../../../contracts/v1/examples/integrations.json';
import webSearchKey from '../../../../contracts/v1/examples/web-search-key.json';
import messaging from '../../../../contracts/v1/examples/messaging-settings-available.json';
import preferences from '../../../../contracts/v1/examples/account-preferences.json';
import piModels from '../../../../contracts/v1/examples/pi-models.json';
import aiSettings from '../../../../contracts/v1/examples/server-ai-settings.json';
import instructions from '../../../../contracts/v1/examples/agent-instructions.json';

// The host stand-in for Asetukset (Käyttöönotto for the administrator, Tili
// for a person; extended from round 2026-12-17-sivuston-teksti-ds41mz). The production page
// (AccountSettings → IntegrationsSettings → IntegrationsOverview, Messaging,
// web search) reads these routes exactly as it would from the daemon; here a
// fetch replacement answers them from contract examples and one synthetic
// person, Leena at Tammi. Nothing leaves the page.

const checked = '2026-12-01T09:58:00Z';
const microsoftServices = ['onedrive', 'sharepoint', 'mail', 'calendar', 'contacts', 'teams'] as const;

/** One Microsoft organisation on this server, so no organisation step. */
const providers = integrationsExample.providers.map((p) =>
  p.id === 'microsoft'
    ? {id: p.id, available: true, login: p.login, services: p.services, levels: p.levels}
    : p.id === 'google'
      ? {id: p.id, available: true, login: p.login, services: p.services}
      : p,
);

export const LIST = {
  ...integrationsExample,
  skill: 'current',
  providers,
  accounts: [
    {
      provider: 'microsoft',
      address: 'leena@tammi.example',
      tenant_id: '5b7e0d3a-91c2-4f68-a4d1-2c9e8f60b7a3',
      organisation: 'Tammi',
      level: 'full',
      checked_at: checked,
      services: microsoftServices.map((id) => ({id, state: 'ok', access: 'full'})),
      grant: {
        granted: ['Calendars.ReadWrite', 'Contacts.ReadWrite', 'Files.ReadWrite.All', 'Mail.ReadWrite', 'Mail.Send', 'Sites.ReadWrite.All', 'User.Read'],
        not_granted: [],
      },
    },
    {
      provider: 'imap',
      address: 'leena@kotiposti.example',
      checked_at: checked,
      services: [{id: 'mail', state: 'ok'}],
    },
  ],
};

const json = (value: unknown) =>
  new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tammi's onboarding as Käyttöönotto reads it: repositories fetched, the
 * site's own note instruction, nothing else; synthetic. */
const ONBOARDING = {
  schema_version: 1,
  version: 6,
  repositories: {mode: 'auto', defaults: ['tammi-example/tarjouslaskuri', 'tammi-example/kotisivu']},
  integrations: [],
  ai_account: {offer: 'all'},
  instructions: {text: 'Kysy, missä tiimissä henkilö on. Muutokset kulkevat katselmoinnin kautta; kerro se ja kirjaa lappuun.', hidden: []},
};

/** Whether the signed-in person is the administrator (the view switch). */
export const who = {admin: true};

export function installHost() {
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = new URL(url, 'http://prototype.test/').pathname;
    await later(30);
    const method = init?.method ?? 'GET';
    if (method === 'GET' && path === '/api/v1/integrations') return json(LIST);
    if (path === '/api/v1/web-search/key') return json(webSearchKey);
    if (path.startsWith('/api/v1/account/messaging')) return json(messaging);
    if (path === '/api/v1/account/preferences') return json(preferences);
    if (path === '/api/v1/pi/models') return json(piModels);
    if (method === 'GET' && path === '/api/v1/account/git-identity')
      return json({schema_version: 1, name: 'Leena Koski', email: 'leena@tammi.example', source: '~/.gitconfig', suggested_name: 'Leena Koski', suggested_email: 'leena@tammi.example', emails: ['leena@tammi.example']});
    if (method === 'GET' && path === '/api/v1/account/agent-instructions')
      return json({...instructions, content: '# Muistilappu agentille\n\nOlen Leena Koski, Tammen kehittäjä.\n\nVastaa suomeksi, lyhyesti ja suoraan.\n'});
    if (path === '/api/v1/server/onboarding')
      return json(method === 'GET' ? ONBOARDING : {...ONBOARDING, ...JSON.parse(String(init?.body ?? '{}')), version: ++ONBOARDING.version});
    if (path === '/api/v1/server/ai-settings') return json(aiSettings);
    if (path === '/api/v1/onboarding/github/repos')
      return json({schema_version: 1, login: 'aino-tammi', complete: true, repositories: []});
    if (path === '/api/v1/server')
      return json({schema_version: 1, name: 'Tammi', administrator: who.admin, version: '0.52.0', commit: '1def125b6d0c4e2f9a8b7c6d5e4f3a2b1c0d9e8f'});
    // Anything else would be a write or a route this page does not need:
    // answer empty rather than reach a network.
        return new Response('', {status: 404});
  };
}
