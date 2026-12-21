// Test-only preload. Keep the shipped CLI's request validation and reply
// encoding in the test; inject only the synthetic network into native import.
import { mock } from 'node:test';
import * as native from './microsoft-native.mjs';
import { network } from './synthetic-entra.mjs';

mock.module(new URL('./microsoft-native.mjs', import.meta.url), {
  namedExports: {
    ...native,
    importGrant: request => native.importGrant(request, {networkClient: network(request.tenant_id)}),
  },
});
