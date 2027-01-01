// Real pinned Graph tool handlers and stdio SDK, with synthetic auth and Graph.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const [runtime, enabledTools] = process.argv.slice(2);
const load = path => import(pathToFileURL(join(runtime, 'node_modules', path)));
const { McpServer } = await load('@modelcontextprotocol/server/dist/index.mjs');
const { serveStdio } = await load('@modelcontextprotocol/server/dist/stdio.mjs');
const { registerGraphTools } = await load('@softeria/ms-365-mcp-server/dist/graph-tools.js');
const { default: GraphClient } = await load('@softeria/ms-365-mcp-server/dist/graph-client.js');
let opened = false;
globalThis.fetch = async (target, options) => {
  const url = new URL(target);
  assert.equal(url.origin, 'https://graph.microsoft.com');
  assert.equal(new Headers(options.headers).get('authorization'), 'Bearer synthetic-graph-token');
  const path = decodeURIComponent(url.pathname);
  if (options.method === 'POST') {
    assert.equal(path, '/v1.0/drives/drive/items/folder:/fixture.txt:/createUploadSession');
    assert.deepEqual(JSON.parse(options.body), { item: { name: 'fixture.txt', '@microsoft.graph.conflictBehavior': 'fail' } });
    if (opened) return Response.json({ error: { code: 'nameAlreadyExists' } }, { status: 409 });
    opened = true;
    return Response.json({ uploadUrl: 'https://tenant.sharepoint.com/upload?tempauth=synthetic-secret', expirationDateTime: new Date(Date.now() + 60000).toISOString() });
  }
  assert.equal(options.method, 'GET');
  if (path === '/v1.0/drives/drive/items/folder') {
    return Response.json({ id: 'folder', folder: { childCount: 0 }, webUrl: 'https://tenant.sharepoint.com/library' });
  }
  assert.ok(path === '/v1.0/drives/drive/items/created' || path === '/v1.0/drives/drive/items/folder:/fixture.txt:');
  assert.ok(opened);
  return Response.json({ id: 'created', name: 'fixture.txt', size: 7, eTag: '"v1"', file: {}, parentReference: { id: 'folder', driveId: 'drive' } });
};
const server = new McpServer({ name: 'synthetic-graph', version: '1' });
const client = new GraphClient({ getToken: async () => 'synthetic-graph-token' }, {}, 'json', { orgMode: true });
registerGraphTools(server, client, { orgMode: true, enabledTools, allowedScopes: 'Files.ReadWrite.All' });
serveStdio(() => server);
