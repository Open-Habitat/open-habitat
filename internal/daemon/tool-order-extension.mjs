// The tool calls of one assistant message run in the order the model wrote
// them whenever one of them changes files.
//
// Pi runs the calls of a message in parallel unless one of the called tools
// is marked `executionMode: "sequential"`, and its built-in bash, edit and
// write are not. A model that writes a file with bash and reads it with read
// in the same message, as Claude does when it renders an image and looks at
// it, then gets ENOENT: read has finished before the shell has written
// anything, and the same read succeeds a message later. Claude Code itself
// never runs a tool that changes files concurrently with another call, and
// the models are trained on that; this extension gives Pi the same rule.
// Reads, searches and listings among themselves stay parallel.
//
// Each tool is replaced by Pi's own definition, built by Pi's own factory
// with the settings Pi applies to it, plus the execution mode; nothing else
// about the tool changes, and the built-in renderer is inherited. A tool
// this launch excludes is left alone, and one left inactive stays inactive.
// A tool the person's own extension overrides is left alone when the
// override exists by the session's first run; one registered only later (in
// their own before_agent_start or a command) is shadowed, because Pi offers
// no way to unregister a tool or to make its built-ins sequential otherwise.
import { SettingsManager, createBashToolDefinition, createEditToolDefinition, createWriteToolDefinition } from '@earendil-works/pi-coding-agent';

function foregroundBash(cwd, settings) {
  let invocation;
  const native = createBashToolDefinition(cwd, {
    commandPrefix: settings().getShellCommandPrefix(), shellPath: settings().getShellPath(),
    // Use Pi's own process creation, timeout and settings. The ticket is
    // delivered only to the root process of this native shell invocation.
    spawnHook: spawn => invocation ? { ...spawn, env: { ...spawn.env, OPEN_HABITAT_SHOW_TICKET: invocation.ticket } } : spawn,
  });
  return { ...native, async execute(...args) {
    const lease = globalThis[Symbol.for('open-habitat:show-bash-ticket')]?.();
    invocation = lease;
    try { return await native.execute(...args); }
    finally { invocation = undefined; lease?.end(); }
  } };
}

const mutating = {
  bash: foregroundBash,
  edit: cwd => createEditToolDefinition(cwd),
  write: cwd => createWriteToolDefinition(cwd),
};

export default function toolOrder(pi) {
  // Checked at the first run after a session starts, not at load or in
  // session_start: Pi gives an earlier extension's tool precedence and the
  // release's extensions load first, so registering before the person's own
  // extensions have registered theirs (at load or in their session_start)
  // would shadow them. Pi applies the run's tool loadout after
  // before_agent_start, so the first run already gets these.
  let pending = false;
  pi.on('session_start', () => { pending = true; });
  pi.on('before_agent_start', (_event, ctx) => {
    if (!pending) return;
    pending = false;
    const builtin = new Set(pi.getAllTools().filter(tool => tool.sourceInfo?.source === 'builtin').map(tool => tool.name));
    // Pi's effective settings, as it built its own bash from: project
    // settings only for a trusted project, the last good ones after a failed
    // reload.
    let settings;
    const settingsOnce = () => (settings ??= SettingsManager.inMemory(pi.getSettings()));
    for (const [name, create] of Object.entries(mutating)) {
      if (!builtin.has(name)) continue;
      // A tool that cannot be rebuilt keeps Pi's own.
      let definition;
      try { definition = create(ctx.cwd, settingsOnce); } catch { continue; }
      pi.registerTool({ ...definition, executionMode: 'sequential' });
    }
  });
}
