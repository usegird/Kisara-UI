import { isLoopbackHost } from '@/lib/remote-host';
import { parseHttpBaseUrl } from '@/lib/web-url';
import { anthropicModelsQuery } from '@/llm/anthropic';

export function normalizeLlmBaseUrl(baseUrl: string): string | null {
  const parsed = parseHttpBaseUrl(baseUrl);
  return parsed.kind === 'ok' ? parsed.url : null;
}

export function chatCompletionsUrl(base: string): string {
  return `${base}/chat/completions`;
}

export function modelsUrl(base: string): string {
  return `${base}/models${anthropicModelsQuery(base)}`;
}

export function keyUrl(base: string): string {
  return `${base}/key`;
}

export function propsUrl(base: string): string {
  return `${base.replace(/\/v1$/, '')}/props`;
}

export function isMixedContent(target: string, pageProtocol: string | null): boolean {
  if (pageProtocol !== 'https:') return false;
  const url = new URL(target);
  return url.protocol === 'http:' && !isLoopbackHost(url.hostname);
}
