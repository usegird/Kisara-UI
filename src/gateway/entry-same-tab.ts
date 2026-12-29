import { safeStorage } from '@/lib/safe-storage';
import { storeGatewayKey } from '@/llm/gateway-frame';
import { APP_ORIGIN } from '@/llm/gateway-origins';

export function returnWithKey(baseUrl: string, key: string): void {
  if (!storeGatewayKey(safeStorage('session'), baseUrl, key)) return;
  globalThis.location.replace(`${APP_ORIGIN}/app/`);
}
