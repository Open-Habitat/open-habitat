// `/usage` is a local Claude Code command. The SDK's get_usage control
// reply reduces the provider's rows to known buckets, losing their order.
const [sdk, executable] = process.argv.slice(1);
const { query } = await import(sdk);
const session = query({
  prompt: '/usage',
  options: {
    pathToClaudeCodeExecutable: executable,
    cwd: process.cwd(),
    persistSession: false,
    settingSources: [],
    settings: { disableAllHooks: true },
    tools: [],
    strictMcpConfig: true,
    mcpServers: {},
    maxTurns: 1,
  },
});
try {
  for await (const event of session) {
    const rows = event.type === 'assistant' && event.usage_report?.rate_limits?.limits;
    if (!Array.isArray(rows)) continue;
    // Do not hand session usage, provider errors or unrendered fields to Go.
    process.stdout.write(JSON.stringify(rows.map(row => ({
      kind: row.kind,
      label: row.label,
      scope: row.scope?.model?.display_name ?? row.scope?.surface?.display_name,
      percent: row.percent,
      starts_at: row.starts_at,
      resets_at: row.resets_at,
      is_active: row.is_active,
    }))));
    break;
  }
} finally {
  session.close();
}
