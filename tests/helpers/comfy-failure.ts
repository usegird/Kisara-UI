import { ComfyRequestError } from '@/comfy/request-error';

const FAILURES = {
  unreachable: { kind: 'unreachable', status: undefined },
  timeout: { kind: 'timeout', status: undefined },
  absent: { kind: 'http', status: 404 },
  conflict: { kind: 'http', status: 409 },
  denied: { kind: 'http', status: 403 },
  server: { kind: 'http', status: 500 },
  incompatible: { kind: 'parse', status: undefined },
} as const;

export type TestFailureCategory = keyof typeof FAILURES;

export function comfyFailure(
  category: TestFailureCategory,
  url = 'http://127.0.0.1:8188/test',
): ComfyRequestError {
  const { kind, status } = FAILURES[category];
  return new ComfyRequestError(kind, url, status === undefined ? {} : { status });
}

export function rejectWith(category: TestFailureCategory): Promise<never> {
  return Promise.reject(comfyFailure(category));
}
