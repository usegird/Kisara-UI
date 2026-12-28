import { describe, expect, it } from 'vitest';

import { CARD_FILE_MAX_BYTES } from '@/chat/card-read';
import { IMAGE_FILE_MAX_BYTES, MEGABYTE } from '@/lib/file-size';
import { overRestoreLimit } from '@/store/persist/restore-limit';
import { useSettingsStore } from '@/store/use-settings-store';

describe('overRestoreLimit', () => {
  it('アバター・会話以外は 32 MB まで戻せ、それを超えると戻さない', () => {
    expect(CARD_FILE_MAX_BYTES).toBe(32 * MEGABYTE);
    expect(overRestoreLimit('other', CARD_FILE_MAX_BYTES)).toBe(false);
    expect(overRestoreLimit('other', CARD_FILE_MAX_BYTES + 1)).toBe(true);
  });

  it('アバターは画像の上限まで戻せる', () => {
    expect(overRestoreLimit('avatar', IMAGE_FILE_MAX_BYTES)).toBe(false);
    expect(overRestoreLimit('avatar', IMAGE_FILE_MAX_BYTES + 1)).toBe(true);
  });

  it('会話は設定の会話の上限まで戻せる', () => {
    const limit = useSettingsStore.getState().chatMaxMegabytes * MEGABYTE;
    expect(overRestoreLimit('chat', limit)).toBe(false);
    expect(overRestoreLimit('chat', limit + 1)).toBe(true);
  });
});
