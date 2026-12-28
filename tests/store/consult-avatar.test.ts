// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startChatWithAvatar } from '@/store/chat/avatar-chat';
import { startConsult } from '@/store/chat/consult-start';
import { memoryTable } from '@/store/persist/chat-repo';
import { installAvatarTable, useAvatarsStore } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { chat, chatMessage } from '../helpers/llm';

vi.mock('@/lib/digest', async (original) => ({
  ...(await original<typeof import('@/lib/digest')>()),
  sha256Hex: () => Promise.resolve('h'),
}));

const URL_OF_AVATAR = 'data:image/jpeg;base64,AAAA';

const read = vi.hoisted(() => ({ wait: Promise.resolve() }));
vi.mock('@/lib/image-attach', async (original) => ({
  ...(await original<typeof import('@/lib/image-attach')>()),
  readAttachedImage: () =>
    read.wait.then(() => ({ kind: 'image', url: 'data:image/jpeg;base64,AAAA' })),
}));

const attached = () => useChatStore.getState().draftAttachments.c1;

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  read.wait = Promise.resolve();
  installAvatarTable(memoryTable());
  const image = new Blob(['png'], { type: 'image/png' });
  const avatar = { id: 'a1', name: 'nagi', image, hash: 'h', createdAt: 0 };
  useAvatarsStore.setState({ avatars: { a1: avatar } });
  useChatStore.setState({ chats: {}, drafts: {}, draftAttachments: {} });
  useChatStore.getState().put('c1', chat([], { imageId: 'a1' }));
});

afterEach(() => {
  useChatStore.getState().unload('c1');
  installAvatarTable(null);
});

describe('相談に添えるアバター', () => {
  it('ロールプレイの相談を始めると、会話のアバターを打ちかけに添える', async () => {
    startConsult('c1', 'roleplay');
    await vi.waitFor(() =>
      expect(attached()).toEqual([{ kind: 'image', name: 'nagi', data: URL_OF_AVATAR }]),
    );
  });

  it('ほかの用途と、アバターの無い会話では添えない', async () => {
    startConsult('c1', 'game');
    await settle();
    expect(attached()).toBeUndefined();

    useChatStore.getState().update('c1', { imageId: null });
    startConsult('c1', 'roleplay');
    await settle();
    expect(attached()).toBeUndefined();
  });

  it('読む間に発言が増えたか、アバターを替えたら添えない', async () => {
    const changes = [
      () => useChatStore.getState().update('c1', { imageId: 'other' }),
      () =>
        useChatStore.getState().put(
          'c1',
          chat([chatMessage('u1', 'user', ['hi']), chatMessage('a2', 'assistant', ['yo'])], {
            imageId: 'a1',
          }),
        ),
    ];
    for (const change of changes) {
      useChatStore.getState().put('c1', chat([], { imageId: 'a1' }));
      let finish = (): void => {};
      read.wait = new Promise((resolve) => (finish = resolve));
      startConsult('c1', 'roleplay');
      await settle();
      change();
      finish();
      await settle();
      expect(attached()).toBeUndefined();
    }
  });
});

describe('ビューワーの画像から始めた会話', () => {
  it('入力欄に同じ画像を添え、続けてロールプレイの相談を始めても増やさない', async () => {
    await startChatWithAvatar(new File(['png'], 'nagi.png', { type: 'image/png' }));
    const { tabs, activeId } = useTabsStore.getState();
    const chatId = tabs.find((tab) => tab.id === activeId)?.chatId ?? '';
    const added = () => useChatStore.getState().draftAttachments[chatId];
    await vi.waitFor(() => expect(added()).toHaveLength(1));
    expect(added()?.[0]?.data).toBe(URL_OF_AVATAR);

    startConsult(chatId, 'roleplay');
    await settle();
    expect(added()).toHaveLength(1);
  });
});
