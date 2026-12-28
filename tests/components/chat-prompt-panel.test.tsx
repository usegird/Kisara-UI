// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appendTurn } from '@/chat/edit';
import { finishStream } from '@/chat/stream-receive';
import { ChatPromptPanel } from '@/components/llm/side-panel/ChatPromptPanel';
import { t } from '@/i18n';
import { sendMaterials } from '@/store/slices/chat-kit';
import { useAvatarExpressionsStore } from '@/store/use-avatar-expressions-store';
import { useChatSidePanelStore } from '@/store/use-chat-side-panel-store';
import { useChatStore } from '@/store/use-chat-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { applyEvents, chat, chatMessage, profile, setDefaultLlm } from '../helpers/llm';

const listRenders = vi.hoisted(() => ({ count: 0 }));
const cardRenders = vi.hoisted(() => ({ count: 0 }));

vi.mock('@/components/llm/message/StepSwitch', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components/llm/message/StepSwitch')>();
  return {
    ...original,
    StepSwitch: (props: Parameters<typeof original.StepSwitch>[0]) => {
      cardRenders.count += 1;
      return original.StepSwitch(props);
    },
  };
});

vi.mock('@/components/llm/prompt/PromptItemList', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components/llm/prompt/PromptItemList')>();
  return {
    ...original,
    PromptItemList: (props: Parameters<typeof original.PromptItemList>[0]) => {
      listRenders.count += 1;
      return original.PromptItemList(props);
    },
  };
});

afterEach(cleanup);

const answered = chat([chatMessage('u1', 'user', ['hi']), chatMessage('a1', 'assistant', ['A'])]);

function setChat(next: ReturnType<typeof chat>): void {
  useChatStore.setState({ chats: { c1: next } });
}

describe('ChatPromptPanel の受け取り中の描き直し', () => {
  it('本文が届いても項目の一覧を描き直さず、終えたら描き直す', () => {
    setChat(appendTurn(answered, { text: 'q', userId: 'u2', assistantId: 'a2' }));
    render(<ChatPromptPanel chatId="c1" />);
    const before = listRenders.count;
    expect(before, '一覧が描かれていない').toBeGreaterThan(0);

    for (let index = 0; index < 20; index += 1) {
      act(() => {
        const current = useChatStore.getState().chats.c1!;
        setChat(applyEvents(current, [{ kind: 'delta', content: 'x', reasoning: '' }]));
      });
    }
    expect(listRenders.count).toBe(before);

    act(() => setChat(finishStream(useChatStore.getState().chats.c1!, null)));
    expect(listRenders.count).toBeGreaterThan(before);
  });

  it('送信メッセージの行に、添えた物の名前を出し、開くと 1 つずつ見積もりを添える', () => {
    setChat(answered);
    useChatStore.getState().addDraftAttachments('c1', [
      { kind: 'text', name: '手引き.txt', data: 'あ'.repeat(10), summarized: true },
      { kind: 'image', name: '地図.png', data: 'data:image/png;base64,AA' },
    ]);
    render(<ChatPromptPanel chatId="c1" />);
    const row = screen.getByRole('button', { name: /^送信メッセージ/u });
    expect(row.textContent).toContain('手引き.txt（要約）, 地図.png');
    fireEvent.click(row);
    const lines = screen.getAllByRole('listitem').map((line) => line.textContent);
    expect(lines).toContainEqual(expect.stringMatching(/^手引き\.txt（要約）\d+$/u));
    expect(lines).toContain('地図.png256');
    act(() => useChatStore.setState({ draftAttachments: {} }));
    expect(row.textContent).not.toContain('地図.png');
  });

  it('メッセージを打っても一覧を描き直さず、合計とメッセージの見積もりだけが変わる', () => {
    setChat(answered);
    render(<ChatPromptPanel chatId="c1" />);
    const total = (): string => screen.getByText(/^合計 約/u).textContent;
    const inputRow = (): string =>
      screen.getByRole('button', { name: /^送信メッセージ/u }).textContent;
    const empty = total();
    act(() => useChatStore.getState().setDraft('c1', 'a'));
    const before = listRenders.count;
    for (let index = 0; index < 10; index += 1) {
      act(() => useChatStore.getState().setDraft('c1', 'a'.repeat(index + 2).concat(' word')));
    }
    expect(listRenders.count).toBe(before);
    expect(total()).not.toBe(empty);
    expect(inputRow()).toMatch(/\d/u);
  });

  it('本文が届いてもカードの欄を描き直さない', () => {
    setChat(appendTurn(answered, { text: 'q', userId: 'u2', assistantId: 'a2' }));
    render(<ChatPromptPanel chatId="c1" />);
    const before = cardRenders.count;
    expect(before, 'カードの欄が描かれていない').toBeGreaterThan(0);

    for (let index = 0; index < 20; index += 1) {
      act(() => {
        const current = useChatStore.getState().chats.c1!;
        setChat(applyEvents(current, [{ kind: 'delta', content: 'x', reasoning: '' }]));
      });
    }
    expect(cardRenders.count).toBe(before);
  });
});

describe('ChatPromptPanel の開いている項目', () => {
  it('プリセットのリンクでは開かず、カードを読み込んだときだけ中身のある有効な項目を開いて出す', () => {
    const base = chat([chatMessage('u1', 'user', ['hi'])]);
    const items = base.prompt.items.map((item, at) =>
      at === 0 ? { ...item, content: 'X' } : item,
    );
    setChat({ ...base, prompt: { ...base.prompt, items }, presetName: 'カード' });
    const { container } = render(<ChatPromptPanel chatId="c1" />);
    expect(container.querySelectorAll('button[aria-expanded="true"]').length).toBe(0);
    act(() => useChatSidePanelStore.getState().requestExpand('c1'));
    const filled = items.filter((item) => item.marker !== null || item.content !== '').length;
    expect(filled).toBe(4);
    expect(container.querySelectorAll('[aria-expanded="true"]').length).toBe(filled);
    expect(useChatSidePanelStore.getState().expand).toBeNull();
  });

  it('開く行を添えた頼み（相談の案を反映したとき）は、すべて閉じてその行だけを開く', () => {
    const base = chat([chatMessage('u1', 'user', ['hi'])]);
    const items = base.prompt.items.map((item, at) =>
      at === 0 ? { ...item, content: 'X' } : item,
    );
    setChat({ ...base, prompt: { ...base.prompt, items } });
    const { container } = render(<ChatPromptPanel chatId="c1" />);
    act(() => useChatSidePanelStore.getState().requestExpand('c1'));
    expect(container.querySelectorAll('[aria-expanded="true"]').length).toBe(4);
    const target = items[1]!.id;
    act(() => useChatSidePanelStore.getState().requestExpand('c1', [target]));
    expect(container.querySelectorAll('[aria-expanded="true"]').length).toBe(1);
    expect(useChatSidePanelStore.getState().expand).toBeNull();
  });
});

describe('ChatPromptPanel の送る中身を見る', () => {
  it('合計の上のボタンで、次に送る messages を小さなダイアログに出す', () => {
    setChat(chat([chatMessage('u1', 'user', ['hello there'])]));
    render(<ChatPromptPanel chatId="c1" />);
    const button = screen.getByRole('button', { name: '送る生データを表示' });
    const total = screen.getByText(/^合計 約/u);
    expect(button.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: '送る中身' });
    expect(within(dialog).getByText(/hello there/u)).toBeTruthy();
  });

  it('まとめる設定を変えると、生データの system のまとまりも変わる', () => {
    useSettingsStore.setState({ squashSystemMessages: false, llmSystemPrompt: 'SYS' });
    setChat(chat([chatMessage('u1', 'user', ['hi'])]));
    useChatStore.getState().updatePrompt('c1', (prompt) => ({
      ...prompt,
      items: prompt.items.map((item) => (item.id === 'rules' ? { ...item, content: 'R' } : item)),
    }));
    render(<ChatPromptPanel chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: '送る生データを表示' }));
    const sent = (): unknown[] =>
      (
        JSON.parse(screen.getByRole('dialog').querySelector('pre')?.textContent ?? '{}') as {
          messages?: unknown[];
        }
      ).messages ?? [];
    expect(sent().slice(0, 2)).toEqual([
      { role: 'system', content: 'SYS' },
      { role: 'system', content: 'R' },
    ]);
    act(() => {
      useSettingsStore.setState({ squashSystemMessages: true });
    });
    expect(sent()[0]).toEqual({ role: 'system', content: 'SYS\nR' });
  });
});

describe('ChatPromptPanel の送る中身のダイアログの漏れ', () => {
  it('開け閉めを繰り返しても、閉じたダイアログを残さない', async () => {
    setChat(chat([chatMessage('u1', 'user', ['hello'])]));
    render(<ChatPromptPanel chatId="c1" />);
    const leak = leakWatch();
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '送る生データを表示' }));
        await Promise.resolve();
      });
      const dialog = await screen.findByRole('dialog', { name: '送る中身' });
      leak.watch(dialog);
      await act(async () => {
        fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }));
        await Promise.resolve();
      });
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});

describe('ChatPromptPanel のすべて開く・すべて閉じる', () => {
  it('プロンプト構成の見出しのリンクで、項目をまとめて開き、まとめて閉じる', () => {
    setChat(chat([chatMessage('u1', 'user', ['hi'])]));
    const { container } = render(<ChatPromptPanel chatId="c1" />);
    const opened = () => container.querySelectorAll('[aria-expanded="true"]').length;
    expect(screen.getByRole('heading', { name: 'プロンプト構成' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'すべて開く' }));
    const closed = [...container.querySelectorAll('[aria-expanded="false"]')]
      .map((element) => element.getAttribute('aria-label') ?? element.textContent ?? '')
      .filter((label) => !label.startsWith('プリセットの名前') && label !== 'アバターの設定');
    expect(closed).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(opened()).toBe(0);
  });
});

function openAux(): void {
  fireEvent.click(screen.getByText(t('llm.prompt.auxTools.title')));
}

describe('補助ツールの枠', () => {
  it('表情はツールで決めるときだけ機能の行を出す', () => {
    const image = new Blob(['x'], { type: 'image/png' });
    const items = [
      { label: 'neutral', image },
      { label: 'joy', image },
    ];
    useAvatarExpressionsStore.setState({
      reads: { av: { hash: 'h', read: { kind: 'ok', set: { defaultLabel: 'neutral', items } } } },
    });
    setChat({ ...answered, imageId: 'av' });
    useSettingsStore.setState({ chatExpression: true, chatExpressionMethod: 'semantic' });
    render(<ChatPromptPanel chatId="c1" />);
    expect(screen.queryByText(t('llm.prompt.auxTools.title'))).toBeNull();
    act(() => {
      useSettingsStore.setState({ chatExpressionMethod: 'tool' });
    });
    openAux();
    expect(screen.getByText(`- ${t('llm.expression.card.title')}`)).toBeTruthy();
    useSettingsStore.setState({ chatExpression: false, chatExpressionMethod: 'tool' });
    useAvatarExpressionsStore.setState({ reads: {} });
  });

  it('見出しに有効な数を出し、入れた機能だけを送る順に並べ、ツールの名前などの詳しい中身は出さない', () => {
    useLlmProfilesStore.setState({
      profiles: [profile({ baseUrl: 'https://openrouter.ai/api/v1' })],
    });
    setDefaultLlm();
    useSettingsStore.getState().setWebSearchEngine('parallel:fast');
    useSettingsStore.setState({ chatPromptEditTools: true, webSearchOn: true, chatDiceTool: true });
    setChat(answered);
    render(<ChatPromptPanel chatId="c1" />);
    openAux();
    const labels = [
      t('llm.extension.diceTool.title'),
      t('llm.extension.edit.title'),
      t('llm.settings.webSearch'),
    ].map((label) => screen.getByText(`- ${label}`));
    expect(
      labels[0]!.compareDocumentPosition(labels[1]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      labels[1]!.compareDocumentPosition(labels[2]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('3/3 有効')).toBeTruthy();
    expect(screen.queryByText('roll_dice')).toBeNull();
    expect(screen.queryByText('engine: parallel')).toBeNull();
    const dice = screen.getByRole('button', {
      name: t('llm.prompt.disable', { name: t('llm.extension.diceTool.title') }),
    });
    expect(
      labels[0]!.compareDocumentPosition(dice) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(dice);
    expect(screen.getByText('2/3 有効')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '送る生データを表示' }));
    const sent = screen.getByRole('dialog', { name: '送る中身' }).textContent ?? '';
    expect(sent.indexOf('"update_prompt"')).toBeLessThan(sent.indexOf('openrouter:web_search'));
    useSettingsStore.setState({
      chatPromptEditTools: false,
      webSearchOn: false,
      chatDiceTool: false,
    });
  });
});

describe('送る生データを表示のダイアログの追従', () => {
  it('開いたまま Web 検索・生成の設定を変えると、中身も変わる', () => {
    useLlmProfilesStore.setState({
      profiles: [profile({ baseUrl: 'https://openrouter.ai/api/v1' })],
    });
    setDefaultLlm();
    setChat(answered);
    render(<ChatPromptPanel chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: '送る生データを表示' }));
    const dialog = screen.getByRole('dialog', { name: '送る中身' });
    expect(dialog.textContent).not.toContain('openrouter:web_fetch');

    act(() => {
      useSettingsStore.setState({ webSearchOn: true });
    });
    expect(dialog.textContent).toContain('openrouter:web_fetch');
    act(() => {
      useSettingsStore.setState({ llmParams: { temperature: 0.25 } });
    });
    expect(dialog.textContent).toContain('0.25');
    useSettingsStore.setState({ webSearchOn: false });
    useSettingsStore.setState({ llmParams: {} });
  });
});

describe('構成の項目ではない行の無効', () => {
  it('システムプロンプトとツールの行も無効にでき、切ったツールは送る中身から外す', () => {
    useSettingsStore.setState({ llmSystemPrompt: 'SYS', chatChoiceTool: true, chatDiceTool: true });
    setChat(answered);
    render(<ChatPromptPanel chatId="c1" />);
    openAux();
    const disable = (name: string): HTMLElement =>
      screen.getByRole('button', { name: t('llm.prompt.disable', { name }) });
    fireEvent.click(disable(t('llm.prompt.system')));
    fireEvent.click(disable(t('llm.extension.choiceTool.title')));
    fireEvent.click(disable(t('llm.extension.diceTool.title')));
    const prompt = useChatStore.getState().chats.c1?.prompt;
    expect(prompt?.off).toEqual(['systemPrompt', 'choice', 'dice']);
    const materials = sendMaterials('c1', useChatStore.getState().chats.c1!, '');
    const names = materials.definitions.map((tool) => tool.function.name);
    expect(names).not.toContain('offer_choices');
    expect(names).not.toContain('roll_dice');
    expect(
      screen.getByRole('button', {
        name: t('llm.prompt.enable', { name: t('llm.prompt.system') }),
      }),
    ).toBeTruthy();
    useSettingsStore.setState({ llmSystemPrompt: '', chatChoiceTool: false, chatDiceTool: false });
  });
});
