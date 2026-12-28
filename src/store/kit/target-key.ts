import { trimBaseUrl } from '@/lib/url-history';

export function storeKeyOf(url: string): string {
  return trimBaseUrl(url);
}
