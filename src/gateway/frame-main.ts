import { safeStorage } from '@/lib/safe-storage';
import { installTrustedTypes } from '@/lib/trusted-types';
import { createLlmClient } from '@/llm/client';
import { serveGateway } from '@/llm/gateway-frame';
import { GATEWAY_ORIGIN, isAppOrigin } from '@/llm/gateway-origins';

installTrustedTypes();

serveGateway({
  isAppOrigin,
  gatewayOrigin: GATEWAY_ORIGIN,
  target: window,
  createClient: (keyOf) =>
    createLlmClient({
      fetch: (input, init) => globalThis.fetch(input, init),
      pageProtocol: () => globalThis.location.protocol,
      keyOf,
    }),
  storage: safeStorage('session'),
});
