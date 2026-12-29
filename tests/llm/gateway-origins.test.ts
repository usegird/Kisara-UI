// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

async function originsWith(deployment: unknown): Promise<typeof import('@/llm/gateway-origins')> {
  vi.resetModules();
  vi.doMock('@/lib/deployment', () => ({ DEPLOYMENT: deployment }));
  return import('@/llm/gateway-origins');
}

afterEach(() => vi.doUnmock('@/lib/deployment'));

const APP = 'https://app.example.test';
const GATEWAY = 'https://gw.example.test';

describe('ゲートウェイのオリジン', () => {
  it('設定が無いときと、ゲートウェイのオリジンが無い設定では、開いているページと同じにする', async () => {
    for (const deployment of [null, { appOrigin: APP, gatewayOrigin: null }]) {
      const { GATEWAY_ORIGIN, isAppOrigin } = await originsWith(deployment);
      expect(GATEWAY_ORIGIN).toBe(globalThis.location.origin);
      expect(isAppOrigin(globalThis.location.origin)).toBe(true);
      expect(isAppOrigin('https://other.example.test')).toBe(false);
    }
  });

  it('分ける設定では、要求を本体のオリジンからだけ受ける', async () => {
    const origins = await originsWith({ appOrigin: APP, gatewayOrigin: GATEWAY });
    expect(origins.GATEWAY_ORIGIN).toBe(GATEWAY);
    expect(origins.isAppOrigin(APP)).toBe(true);
    expect(origins.isAppOrigin(GATEWAY)).toBe(false);
  });
});
