import { failureCategoryOf, type FailureCategory } from '@/queue/failure-category';
import { comfyPort } from '@/store/ports/comfy-port';
import { ConsentRequiredError, UnreachableError } from '@/store/ports/network-consent';

export function categoryOf(error: unknown): FailureCategory {
  if (error instanceof ConsentRequiredError || error instanceof UnreachableError) return 'not-sent';
  const failure = comfyPort().connection.failureOf(error);
  return failure === null ? 'server' : failureCategoryOf(failure);
}
