const PRODUCTION_GATEWAY = 'https://gw.kisara-ui.com';
const PRODUCTION_APP = 'https://kisara-ui.com';
const DEV_GATEWAY = 'http://localhost:5186';
const DEV_APP = /^http:\/\/localhost:\d+$/u;

export const GATEWAY_ORIGIN: string = import.meta.env.DEV ? DEV_GATEWAY : PRODUCTION_GATEWAY;

export function isAppOrigin(origin: string): boolean {
  return import.meta.env.DEV ? DEV_APP.test(origin) : origin === PRODUCTION_APP;
}

export const GATEWAY_FRAME_PATH = '/gateway.html';

export const GATEWAY_ENTRY_PATH = '/gateway-entry.html';
