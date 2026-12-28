import type { FailureCategory } from '@/queue/failure-category';
import { categoryOf } from '@/store/kit/failure-category';

export type ReadOutcome<T> =
  | { readonly kind: 'found'; readonly value: T }
  | { readonly kind: 'absent' }
  | {
      readonly kind: 'failed';
      readonly category: FailureCategory;
      readonly error: unknown;
    };

export async function readOne<T>(read: Promise<T | null>): Promise<ReadOutcome<T>> {
  try {
    const value = await read;
    return value === null ? { kind: 'absent' } : { kind: 'found', value };
  } catch (error) {
    return { kind: 'failed', category: categoryOf(error), error };
  }
}
