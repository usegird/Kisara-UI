import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  forgetListRetries,
  LIST_RETRY_GAP_MS,
  registerListRetry,
  retryFailedLists,
} from '@/store/kit/list-retry';

afterEach(() => forgetListRetries());

describe('一覧の取り直しの表', () => {
  it('登録した一覧を接続先を渡して取り直し、間が短ければ取り直さない', () => {
    const retry = vi.fn();
    registerListRetry('test-list', retry);

    retryFailedLists('http://a', 1000);
    retryFailedLists('http://a', 1000 + LIST_RETRY_GAP_MS - 1);
    expect(retry).toHaveBeenCalledExactlyOnceWith('http://a');

    retryFailedLists('http://a', 1000 + LIST_RETRY_GAP_MS);
    expect(retry).toHaveBeenCalledTimes(2);
  });
});
