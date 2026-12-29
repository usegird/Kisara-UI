import { DEPLOYMENT } from '@/lib/deployment';

const SPLIT =
  DEPLOYMENT === null || DEPLOYMENT.gatewayOrigin === null
    ? null
    : { app: DEPLOYMENT.appOrigin, gateway: DEPLOYMENT.gatewayOrigin };

export const GATEWAY_ORIGIN: string = SPLIT?.gateway ?? globalThis.location.origin;

export const APP_ORIGIN: string = SPLIT?.app ?? globalThis.location.origin;

export function isAppOrigin(origin: string): boolean {
  return origin === APP_ORIGIN;
}

export const GATEWAY_FRAME_PATH = '/gateway.html';

export const GATEWAY_ENTRY_PATH = '/gateway-entry.html';
