// Expose the public extension-context reload to the native RPC probe.
export default function (pi) {
  pi.registerCommand('fixture-runtime-reload', {
    description: 'Reload the native Pi runtime',
    handler: async (_args, ctx) => { await ctx.reload(); },
  });
}
