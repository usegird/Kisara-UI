// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ChatTabDeleteDialog, ChatTabDeleteItem } from '@/components/llm/chat-list/ChatTabDelete';
import {
  ContextMenuContent,
  ContextMenuRoot,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { settleChatWrites, startChatPersist } from '@/store/persist/chat-persist';
import {
  createMemoryChatTables,
  installBrowserChatTables,
  loadChatFrom,
  saveChatTo,
} from '@/store/persist/chat-repo';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { chat, chatMessage } from '../helpers/llm';

const BROWSER = { kind: 'browser' } as const;
let stop: () => void;

beforeEach(async () => {
  installBrowserChatTables(createMemoryChatTables());
  useTabsStore.setState({
    tabs: [
      { id: 'tab-1', kind: 'workflow', comfyUrl: '' },
      { id: 'tab-2', kind: 'chat', comfyUrl: '', chatId: 'c1' },
    ],
    activeId: 'tab-1',
  });
  stop = startChatPersist();
  await saveChatTo('c1', chat([chatMessage('u', 'user', ['hello'])], { name: 'kept' }), BROWSER);
});

afterEach(async () => {
  cleanup();
  useChatLibraryStore.setState({ deleting: null });
  stop();
  await settleChatWrites();
  installBrowserChatTables(null);
});

async function pressDelete(): Promise<void> {
  fireEvent.contextMenu(screen.getByText('tab'));
  fireEvent.click(await screen.findByRole('menuitem', { name: '削除' }));
}

function Harness(): React.ReactElement {
  return (
    <>
      <ContextMenuRoot>
        <ContextMenuTrigger>tab</ContextMenuTrigger>
        <ContextMenuContent label="menu">
          <ChatTabDeleteItem tabId="tab-2" />
        </ContextMenuContent>
      </ContextMenuRoot>
      <ChatTabDeleteDialog />
    </>
  );
}

describe('会話のタブの削除', () => {
  it('取りやめれば消さず、確かめれば会話を消してタブも閉じる', async () => {
    render(<Harness />);
    await pressDelete();
    expect(await screen.findByText('この会話を削除しますか？')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect((await loadChatFrom('c1', BROWSER))?.messages).toHaveLength(1);

    await pressDelete();
    fireEvent.click(await screen.findByRole('button', { name: '削除する' }));
    await waitFor(() => {
      expect(useTabsStore.getState().tabs.map((tab) => tab.id)).toEqual(['tab-1']);
    });
    await waitFor(async () => expect(await loadChatFrom('c1', BROWSER)).toBeNull());
  });
});
