import type { RequestFailure } from '@/port/connection';

const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_TOO_LARGE = 413;
const HTTP_INSUFFICIENT_STORAGE = 507;

const KIND_CATEGORY: Readonly<Record<Exclude<RequestFailure['kind'], 'http'>, FailureCategory>> = {
  unreachable: 'unreachable',
  timeout: 'timeout',
  aborted: 'aborted',
  parse: 'incompatible',
};

export type FailureCategory =
  | 'unreachable'
  | 'timeout'
  | 'aborted'
  | 'absent'
  | 'conflict'
  | 'denied'
  | 'full'
  | 'server'
  | 'incompatible'
  | 'not-sent';

export function failureCategoryOf(
  failure: Pick<RequestFailure, 'kind' | 'status'>,
): FailureCategory {
  if (failure.kind !== 'http') return KIND_CATEGORY[failure.kind];
  switch (failure.status) {
    case HTTP_NOT_FOUND:
      return 'absent';
    case HTTP_CONFLICT:
      return 'conflict';
    case HTTP_FORBIDDEN:
      return 'denied';
    case HTTP_TOO_LARGE:
    case HTTP_INSUFFICIENT_STORAGE:
      return 'full';
    default:
      return 'server';
  }
}

export function isRetryableCategory(category: FailureCategory): boolean {
  return category === 'unreachable' || category === 'timeout' || category === 'server';
}
