import { safeStorage } from '@/lib/safe-storage';
import { storeGatewayKey } from '@/llm/gateway-frame';
import { isAppOrigin } from '@/llm/gateway-origins';

const DEFAULT_APP = 'http://localhost:5173';

export function returnWithKey(baseUrl: string, key: string): void {
  if (!storeGatewayKey(safeStorage('session'), baseUrl, key)) return;
  const from = URL.canParse(document.referrer) ? new URL(document.referrer).origin : '';
  globalThis.location.replace(`${isAppOrigin(from) ? from : DEFAULT_APP}/app/`);
}
