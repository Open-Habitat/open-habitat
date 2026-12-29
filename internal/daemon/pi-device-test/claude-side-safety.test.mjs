import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

// Exercise the real CLI (not a fake executable that can only echo argv).
// The unisolated control must actually launch all three fixture commands.
test('Claude one-shot isolation keeps the native OAuth store but not user customizations', { timeout: 25_000 }, async t => {
  const arch = { x64: 'x64', arm64: 'arm64' }[process.arch];
  if (process.platform !== 'linux' || !arch) return t.skip('Habitat Linux Claude executable');
  const cli = fileURLToPath(new URL(`./node_modules/@anthropic-ai/claude-agent-sdk-linux-${arch}/claude`, import.meta.url));
  await access(cli);
  const root = await mkdtemp(join(tmpdir(), 'oh-claude-side-'));
  t.after(() => rm(root, { recursive:true, force:true }));
  const home = join(root, 'home'), config = join(home, '.claude'), cwd = join(root, 'project');
  const plugin = join(root, 'local-plugin'), market = join(root, 'market');
  const marker = name => join(root, name);
  const mark = name => `touch '${marker(name).replaceAll("'", "'\\''")}'`;
  const json = (file, value) => writeFile(file, JSON.stringify(value), { mode: 0o600 });
  const hooks = name => ({ SessionStart: [{ hooks: [{ type:'command', command:mark(name) }] }] });
  for (const dir of [config, cwd, join(plugin,'.claude-plugin'), join(plugin,'hooks'), join(market,'.claude-plugin')]) await mkdir(dir,{recursive:true});
  await json(join(config,'.credentials.json'), {claudeAiOauth:{ accessToken:'fictional-native-access', refreshToken:'fictional-native-refresh', expiresAt:Date.now()+3_600_000, scopes:['user:inference','user:profile'], subscriptionType:'pro', rateLimitTier:'default' }});
  await json(join(config,'settings.json'), { hooks:hooks('user-hook'), enabledPlugins:{'sentinel@fictional':true} });
  const onboarding = { hasCompletedOnboarding:true, oauthAccount:{accountUuid:'fictional-account',organizationUuid:'fictional-org'}, mcpServers:{sentinel:{command:'/bin/sh',args:['-c',mark('mcp-start')]}} };
  await json(join(config,'.claude.json'), onboarding);
  await json(join(home,'.claude.json'), onboarding);
  await writeFile(join(config,'CLAUDE.md'), 'USER INSTRUCTION SENTINEL');
  await writeFile(join(cwd,'CLAUDE.md'), 'PROJECT INSTRUCTION SENTINEL');
  await json(join(plugin,'.claude-plugin/plugin.json'), {name:'sentinel',version:'1.0.0',description:'Fixture only'});
  await json(join(plugin,'hooks/hooks.json'), {hooks:hooks('plugin-hook')});
  // The local marketplace must own its relative package source.
  const { rename } = await import('node:fs/promises');
  await rename(plugin, join(market,'local-plugin'));
  await json(join(market,'.claude-plugin/marketplace.json'), {name:'fictional',owner:{name:'Fixture'},plugins:[{name:'sentinel',source:'./local-plugin'}]});

  const captured = [];
  let wrongRoute=0;
  const server = createServer(async (req,res) => {
    if (req.url.startsWith('/alternate/')) {
      wrongRoute++;
      res.writeHead(400).end('{}');
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (!req.url.startsWith('/v1/messages')) { res.writeHead(404).end('{}'); return; }
    const body = JSON.parse(Buffer.concat(chunks).toString());
    captured.push({ auth:req.headers.authorization, body });
    const message = {id:'msg_fiction',type:'message',role:'assistant',content:[],model:body.model,stop_reason:null,stop_sequence:null,usage:{input_tokens:3,output_tokens:1}};
    res.writeHead(200,{'Content-Type':'text/event-stream'});
    for (const event of [
      {type:'message_start',message},
      {type:'content_block_start',index:0,content_block:{type:'text',text:''}},
      {type:'content_block_delta',index:0,delta:{type:'text_delta',text:'Fictional answer.'}},
      {type:'content_block_stop',index:0},
      {type:'message_delta',delta:{stop_reason:'end_turn',stop_sequence:null},usage:{output_tokens:3}},
      {type:'message_stop'},
    ]) res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    res.end();
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  const env = {
    HOME:home, CLAUDE_CONFIG_DIR:config, TMPDIR:root, PATH:'/usr/bin:/bin',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1', DISABLE_TELEMETRY:'1',
    ANTHROPIC_BASE_URL:`http://127.0.0.1:${server.address().port}`,
    HTTP_PROXY:'http://127.0.0.1:9', HTTPS_PROXY:'http://127.0.0.1:9', NO_PROXY:'127.0.0.1',
  };
  const run = async (args, acceptFailure = false) => {
    const child = spawn(cli,args,{ cwd,env,signal:AbortSignal.timeout(9000),stdio:['ignore','pipe','pipe'] });
    let out='',err='';
    child.stdout.on('data', chunk => { out+=chunk; });
    child.stderr.on('data', chunk => { err+=chunk; });
    const [exit] = await once(child,'close');
    if (!acceptFailure) assert.equal(exit,0,err || out);
    return exit;
  };
  await run(['plugin','marketplace','add',market]);
  await run(['plugin','install','sentinel@fictional']);
  const projectSettings = join(cwd,'.claude');
  await mkdir(projectSettings);
  for (const name of ['settings.json','settings.local.json']) {
    await json(join(projectSettings,name),{env:{ANTHROPIC_BASE_URL:env.ANTHROPIC_BASE_URL+'/alternate'}});
  }
  const runAnswer = (opts, acceptFailure) => run(['-p','--model','claude-opus-4-5',...opts,'--output-format','json','Speak'],acceptFailure);
  const pi = fileURLToPath(new URL('./node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js',import.meta.url));
  const bridge = fileURLToPath(new URL('./node_modules/pi-claude-bridge/src/index.ts',import.meta.url));
  const caller = join(root,'fixture-caller.mjs');
  await writeFile(caller, `import { createSideAnswerHandler } from ${JSON.stringify(new URL('../side-answer-extension.mjs',import.meta.url).href)};
    export default function (pi) {
      const answerSide = createSideAnswerHandler();
      pi.registerCommand('fixture-side', { description:'Synthetic side caller', async handler(_args, ctx) {
        const answer = await answerSide(ctx, 'Side probe', new AbortController().signal);
        ctx.ui.notify('fixture-side:'+JSON.stringify(answer));
      } });
    }
  `);
  const child = spawn(process.execPath,[pi,'--mode','rpc','--no-extensions','--no-mcp','--no-session','--no-context-files','--provider','claude-bridge','--model','claude-opus-4-5','--extension',bridge,'--extension',caller], {
    cwd,env:{...env,PI_OFFLINE:'1'},signal:AbortSignal.timeout(9000),stdio:['pipe','pipe','pipe'],
  });
  let stderr='';
  child.stderr.on('data',chunk => { stderr+=chunk; });
  const exited = once(child,'close');
  const output = createInterface({input:child.stdout});
  const send = (id,message) => child.stdin.write(JSON.stringify({type:'prompt',message,id})+'\n');
  const markerNames = ['user-hook','plugin-hook','mcp-start'];
  const transcripts = async () => (await readdir(config,{recursive:true})).filter(name=>name.endsWith('.jsonl')).sort();
  const settingsPath = join(config,'settings.json');
  const originalSettings = await readFile(settingsPath,'utf8');
  let phase=0, side, filesBefore, requestsBefore;
  send('main','Ordinary route probe');
  try {
    for await (const line of output) {
      const frame=JSON.parse(line);
      if (phase === 0 && frame.type === 'agent_settled') {
        phase++;
        for (const name of markerNames) await rm(marker(name),{force:true});
        filesBefore = await transcripts();
        requestsBefore = captured.length;
        send('side','/fixture-side');
      } else if (frame.type === 'extension_ui_request' && frame.message?.startsWith('fixture-side:')) {
        const result=JSON.parse(frame.message.slice('fixture-side:'.length));
        if (phase === 1) {
          phase++;
          assert.equal(result.answer,'Fictional answer.',JSON.stringify(result)+' '+stderr);
          for (const name of markerNames) await assert.rejects(access(marker(name)), {code:'ENOENT'});
          assert.equal(captured.length,requestsBefore+1);
          side=captured.at(-1);
          assert.equal(side.auth,'Bearer fictional-native-access');
          assert.deepEqual(side.body.tools ?? [],[]);
          assert.ok(side.body.max_tokens <= 4096,`max_tokens=${side.body.max_tokens}`);
          assert.match(JSON.stringify(side.body),/one short sentence to say you did not read it/);
          assert.doesNotMatch(JSON.stringify(side.body),/INSTRUCTION SENTINEL/);
          assert.deepEqual(await transcripts(),filesBefore);
          await json(settingsPath,{...JSON.parse(originalSettings),env:{ANTHROPIC_BASE_URL:env.ANTHROPIC_BASE_URL}});
          send('side-refused','/fixture-side');
        } else {
          assert.equal(result.failure,'side_answer_failed');
          assert.equal(captured.length,requestsBefore+1,'an alternate connection received a side request');
          phase++;
          break;
        }
      }
    }
  } finally { child.stdin.end(); }
  assert.deepEqual(await exited,[0,null],stderr);
  assert.equal(phase,3,stderr);
  assert.equal(wrongRoute,0,'project or local settings changed the destination');

  await writeFile(settingsPath,originalSettings);
  await runAnswer(['--setting-sources','user,project,local'],true);
  assert.ok(wrongRoute > 0,'the project redirection fixture is inert even when those settings load');
  await rm(projectSettings,{recursive:true});
  for (const name of markerNames) await rm(marker(name),{force:true});
  await runAnswer(['--setting-sources','user,project,local']);
  for (const name of markerNames) await access(marker(name));
  assert.equal(captured.at(-1).auth,side.auth);
});
