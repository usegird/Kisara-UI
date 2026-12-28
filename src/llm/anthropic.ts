const HOST = 'api.anthropic.com';
const VERSION = '2026-10-21';
const MODEL_LIMIT = 1000;

function isAnthropicApi(base: string | null): boolean {
  return base !== null && URL.canParse(base) && new URL(base).hostname === HOST;
}

export function anthropicHeaders(
  base: string | null,
  use: 'query' | 'chat',
): Record<string, string> {
  if (!isAnthropicApi(base)) return {};
  return {
    'anthropic-dangerous-direct-browser-access': 'true',
    ...(use === 'query' ? { 'anthropic-version': VERSION } : {}),
  };
}

export function anthropicModelsQuery(base: string): string {
  return isAnthropicApi(base) ? `?limit=${String(MODEL_LIMIT)}` : '';
}
