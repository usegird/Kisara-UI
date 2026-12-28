// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChatWorkspace } from '@/components/llm/workspace/ChatWorkspace';
import { t } from '@/i18n';
import type { LlmKeyPort } from '@/port/llm-port';
import { installLlmKeyPort } from '@/store/ports/llm-key-port';
import { installLlmPort } from '@/store/ports/llm-port';
import { useChatStore } from '@/store/use-chat-store';
import { useChatSummaryStore } from '@/store/use-chat-summary-store';
import { useLlmConnectDialogStore } from '@/store/use-llm-connect-dialog-store';
import { useLlmKeysStore } from '@/store/use-llm-keys-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTermsStore } from '@/store/use-terms-store';

import { stubMissingDom } from '../helpers/dom';
import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import {
  chat,
  chatMessage,
  chatTurns,
  fakeKeyPort,
  fakeLlmPort,
  modelList,
  profile,
  setDefaultLlm,
  type FakeLlmPort,
} from '../helpers/llm';

let port: FakeLlmPort;

beforeEach(() => {
  stubMissingDom();
  port = fakeLlmPort();
  installLlmPort(port);
  useLlmProfilesStore.setState({ profiles: [profile()], checks: {} });
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
  setDefaultLlm();
});

const NO_KEYS: LlmKeyPort = fakeKeyPort();

function connected(): void {
  useLlmProfilesStore.setState({
    checks: { p1: { kind: 'ok', models: [], contexts: {}, details: {}, serverContext: null } },
  });
}

afterEach(() => {
  cleanup();
  useChatStore.getState().unload('c1');
  useLlmConnectDialogStore.setState({ requested: false, dismissed: false });
  useLlmKeysStore.setState({ keyed: [] });
});

describe('長い会話のログ', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('新しい 20 件から描き、上へ読みに行くと遠い側を外し、下へ戻ると最新を描き直す', () => {
    let report: ((onTop: boolean, onBottom: boolean) => void) | null = null;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        readonly #callback: IntersectionObserverCallback;
        readonly #targets: Element[] = [];
        constructor(callback: IntersectionObserverCallback) {
          this.#callback = callback;
          report = (onTop, onBottom) =>
            this.#callback(
              this.#targets.map((target, index) => ({
                target,
                isIntersecting: index === 0 ? onTop : onBottom,
              })) as unknown as IntersectionObserverEntry[],
              this as unknown as IntersectionObserver,
            );
        }
        observe(target: Element): void {
          this.#targets.push(target);
        }
        disconnect(): void {}
      },
    );
    const HEIGHT = 1000;
    let view = 0;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.getAttribute('role') === 'log') {
        return { top: view, bottom: view + HEIGHT } as DOMRect;
      }
      const at = Number(/本文 (\d+)/u.exec(this.textContent)?.[1] ?? 0);
      return { top: at * HEIGHT, bottom: (at + 1) * HEIGHT } as DOMRect;
    });
    connected();
    const messages = Array.from({ length: 240 }, (_, index) =>
      chatMessage(`m${String(index)}`, index % 2 === 0 ? 'user' : 'assistant', [
        `本文 ${String(index)}`,
      ]),
    );
    useChatStore.getState().put('c1', chat(messages));
    const { container } = render(<ChatWorkspace chatId="c1" />);
    const drawn = (): number =>
      container.querySelectorAll(
        '[aria-label="あなたのメッセージ"],[aria-label="アシスタントのメッセージ"]',
      ).length;

    expect(drawn()).toBe(20);
    for (let round = 0; round < 4; round += 1) act(() => report?.(true, false));
    expect(drawn()).toBe(100);
    expect(screen.getByText('本文 239')).toBeTruthy();

    view = 238 * HEIGHT;
    act(() => report?.(true, false));
    expect(screen.getByText('本文 239')).toBeTruthy();

    view = 120 * HEIGHT;
    act(() => report?.(true, false));
    expect(screen.queryByText('本文 239')).toBeNull();

    view = 200 * HEIGHT;
    for (let round = 0; round < 2; round += 1) act(() => report?.(false, true));
    expect(screen.getByText('本文 239')).toBeTruthy();
  });
});

describe('会話の大きさの上限', () => {
  afterEach(() => useSettingsStore.setState({ chatMaxMegabytes: 10 }));

  const big = (size: number) =>
    chat([chatMessage('u1', 'user', ['q']), chatMessage('a1', 'assistant', ['x'.repeat(size)])]);

  it('上限の 9 割を超えたら注意だけを出し、送れる', () => {
    connected();
    useSettingsStore.setState({ chatMaxMegabytes: 1 });
    useChatStore.getState().put('c1', big(Math.round(0.95 * 1024 * 1024)));
    useChatStore.getState().setDraft('c1', 'hi');
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.getByText(/1 MB を超えると、この会話では送れなくなります/u)).toBeTruthy();
    expect(screen.getByRole('button', { name: '送る' }).hasAttribute('disabled')).toBe(false);
  });

  it('上限を超えたら理由を出し、この会話では送れなくする。上限を上げれば送れる', () => {
    connected();
    useSettingsStore.setState({ chatMaxMegabytes: 1 });
    useChatStore.getState().put('c1', big(Math.round(1.1 * 1024 * 1024)));
    useChatStore.getState().setDraft('c1', 'hi');
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.getByRole('alert').textContent).toContain('上限の 1 MB を超えた');
    expect(screen.getByRole('button', { name: '送る' }).hasAttribute('disabled')).toBe(true);

    act(() => {
      useSettingsStore.setState({ chatMaxMegabytes: 2 });
    });
    expect(screen.getByRole('button', { name: '送る' }).hasAttribute('disabled')).toBe(false);
  });
});

describe('会話の画面', () => {
  it('送る前（初期メッセージを置いただけ）は始まる前の並びのまま、テンプレートの下・入力欄の上に置く。送った後は出さない', () => {
    connected();
    useChatStore.getState().put('c1', chat([chatMessage('a0', 'assistant', ['Greeting text.'])]));
    const { unmount } = render(<ChatWorkspace chatId="c1" />);
    const list = (): HTMLElement | null =>
      screen.getByText('Greeting text.').closest<HTMLElement>('.max-w-3xl');
    expect(screen.getByRole('heading', { name: t('llm.chat.hello') })).toBeTruthy();
    expect(screen.getByRole('list', { name: t('llm.choice.templates') })).toBeTruthy();
    expect(list()?.className).toContain('mt-auto');
    expect(list()?.querySelectorAll(':scope > .flex-1')).toHaveLength(0);
    expect(list()?.lastElementChild?.textContent).toContain('Greeting text.');
    unmount();
    useChatStore
      .getState()
      .put(
        'c1',
        chat([
          chatMessage('a0', 'assistant', ['Greeting text.']),
          chatMessage('u1', 'user', ['q']),
        ]),
      );
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.queryByRole('heading', { name: t('llm.chat.hello') })).toBeNull();
    expect(list()?.className).not.toContain('mt-auto');
  });

  it('選択肢で置いた初期メッセージは、送る前は操作のアイコンを出さず、右上の × で外す', () => {
    connected();
    const placed = { ...chatMessage('a0', 'assistant', ['Greeting text.']), placed: true as const };
    useChatStore.getState().put('c1', chat([placed]));
    render(<ChatWorkspace chatId="c1" />);
    const article = screen.getByText('Greeting text.').closest('article');
    const buttons = [...(article?.querySelectorAll('button') ?? [])];
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      t('llm.chat.removePlaced'),
    ]);
    fireEvent.click(buttons[0]!);
    expect(useChatStore.getState().chats.c1?.messages).toHaveLength(0);
  });

  it('送る前の初期メッセージは、カードのものも操作のアイコンを出さず、候補が 2 つ以上なら左右送りだけ出す', () => {
    connected();
    useChatStore.getState().put('c1', chat([chatMessage('a0', 'assistant', ['One.', 'Two.'])]));
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.queryByRole('button', { name: t('llm.chat.edit') })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t('llm.chat.next') }));
    expect(useChatStore.getState().chats.c1?.messages[0]?.selected).toBe(1);
  });

  it('送る前は、カードの初期メッセージの上に置いたテンプレートの発言にも × を出す', () => {
    connected();
    const placed = { ...chatMessage('t', 'assistant', ['Template.']), placed: true as const };
    useChatStore.getState().put('c1', chat([placed, chatMessage('g', 'assistant', ['Card.'])]));
    render(<ChatWorkspace chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: t('llm.chat.removePlaced') }));
    expect(useChatStore.getState().chats.c1?.messages.map((message) => message.id)).toEqual(['g']);
  });

  it('フォークのアイコンは応答にだけ出す', () => {
    connected();
    useChatStore
      .getState()
      .put('c1', chat([chatMessage('u1', 'user', ['q']), chatMessage('a1', 'assistant', ['a'])]));
    render(<ChatWorkspace chatId="c1" />);
    const forks = screen.getAllByRole('button', { name: 'フォーク' });
    expect(forks).toHaveLength(1);
    expect(forks[0]?.hasAttribute('disabled')).toBe(false);
  });

  it('接続の案内の「チャットを始める」で、設定と既定のモデルを全体に入れる', () => {
    useLlmProfilesStore.setState({ profiles: [profile({ defaultModel: 'm1' })] });
    useSettingsStore.setState({ llmProfileId: null, llmModel: '' });
    useChatStore.getState().put('c1', chat([]));
    useLlmConnectDialogStore.getState().open();
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.queryByRole('log')).toBeNull();
    expect(screen.queryByRole('button', { name: /^モデル:/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'チャットを始める' }));
    expect(useSettingsStore.getState()).toMatchObject({ llmProfileId: 'p1', llmModel: 'm1' });
    expect(screen.getByRole('log')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'モデル: m1（選ぶ）' })).toBeTruthy();
  });

  it('つないでいなければ、会話の画面はそのまま出し、接続の案内をダイアログで重ねる', () => {
    useLlmProfilesStore.setState({ profiles: [] });
    useChatStore.getState().put('c1', chat([chatMessage('u1', 'user', ['saved text'])]));
    render(<ChatWorkspace chatId="c1" />);
    const log = screen.getByRole('log', { hidden: true });
    expect(log.textContent).toContain('saved text');
    const dialog = screen.getByRole('dialog', { name: 'LLM に接続する' });
    expect(dialog.contains(screen.getByRole('button', { name: 'チャットを始める' }))).toBe(true);
    const notes = screen.getByText('セキュリティの注意').closest('details');
    expect(dialog.contains(notes)).toBe(true);
    expect(notes?.querySelectorAll('li')).toHaveLength(6);
    expect(notes?.textContent).toContain('許可する URL をこのページに制限することを推奨します');
    expect(screen.queryByRole('button', { hidden: true, name: '送る' })).toBeNull();
    const connect = screen.getByRole('button', { hidden: true, name: 'LLM に接続する' });
    expect(connect.querySelector('svg')?.getAttribute('class')).toContain('lucide-unplug');
    expect(connect.hasAttribute('disabled')).toBe(false);
  });

  it('接続の案内を閉じても会話の画面はそのまま', async () => {
    useLlmProfilesStore.setState({ profiles: [] });
    useChatStore.getState().put('c1', chat([]));
    render(<ChatWorkspace chatId="c1" />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('log')).toBeTruthy();
  });

  it('接続を押すと、同じベース URL の接続の設定を選び、無ければ作って選ぶ', () => {
    useLlmProfilesStore.setState({ profiles: [] });
    useChatStore.getState().put('c1', chat([]));
    render(<ChatWorkspace chatId="c1" />);
    const url = screen.getByRole('combobox', { name: 'ベース URL' });
    fireEvent.change(url, { target: { value: 'http://y/v1' } });
    expect(useLlmProfilesStore.getState().profiles).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '接続' }));
    expect(useLlmProfilesStore.getState().profiles.map((item) => item.baseUrl)).toEqual([
      'http://y/v1',
    ]);

    fireEvent.change(screen.getByRole('combobox', { name: 'ベース URL' }), {
      target: { value: 'http://y/v1/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /接続/ }));
    expect(useLlmProfilesStore.getState().profiles).toHaveLength(1);
  });

  it('選んでいる設定には開いたときに 1 回だけ自動でつなぎ、「接続済み」を「再接続」の右に出す', async () => {
    let calls = 0;
    installLlmPort({
      ...port,
      listModels: () => {
        calls += 1;
        return Promise.resolve({ ok: true, value: modelList(['m']) });
      },
    });
    useLlmProfilesStore.setState({ profiles: [profile({ id: 'auto-1' })] });
    useChatStore.getState().put('c1', chat([]));
    const view = render(<ChatWorkspace chatId="c1" />);
    expect(await screen.findByRole('button', { name: '再接続' })).toBeTruthy();
    const status = screen.getByText('接続済み - モデル 1 件');
    expect(status.getAttribute('role')).toBe('status');
    expect(screen.getByRole('button', { name: '再接続' }).nextElementSibling).toBe(status);

    view.unmount();
    render(<ChatWorkspace chatId="c1" />);
    expect(calls).toBe(1);
  });

  it('失敗したら「接続」に戻して原因を出し、自動では繰り返さない', async () => {
    let calls = 0;
    installLlmPort({
      ...port,
      listModels: () => {
        calls += 1;
        return Promise.resolve({ ok: false, failure: { kind: 'unreachable' } });
      },
    });
    useLlmProfilesStore.setState({ profiles: [profile({ id: 'auto-2' })] });
    useChatStore.getState().put('c1', chat([]));
    render(<ChatWorkspace chatId="c1" />);
    const alert = await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: '接続' })).toBeTruthy();
    expect(calls).toBe(1);
    const key = screen.getByRole('button', { name: 'API キーを設定' });
    const note = screen.getByText(/ローカルネットワークへのアクセス許可/);
    expect(key.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(note.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('開いた直後の自動の接続を待つ間は、接続の案内のダイアログを出さない', () => {
    installLlmPort({ ...port, listModels: () => new Promise(() => undefined) });
    useLlmProfilesStore.setState({ profiles: [profile({ id: 'auto-4' })] });
    useSettingsStore.setState({ llmProfileId: 'auto-4', llmModel: 'm' });
    useChatStore.getState().put('c1', chat([]));
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('つないでいる会話は会話の画面だけを出し、再接続で頼まれたら接続の案内のダイアログを重ねる', async () => {
    installLlmPort({
      ...port,
      listModels: () => Promise.resolve({ ok: true, value: modelList(['m']) }),
    });
    useLlmProfilesStore.setState({ profiles: [profile({ id: 'auto-3' })] });
    useSettingsStore.setState({ llmProfileId: 'auto-3', llmModel: 'm' });
    useChatStore.getState().put('c1', chat([]));
    render(<ChatWorkspace chatId="c1" />);
    expect(await screen.findByRole('textbox', { name: 'メッセージ' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useLlmConnectDialogStore.getState().open());
    expect(screen.getByRole('dialog', { name: 'LLM に接続する' })).toBeTruthy();
    expect(screen.getByRole('textbox', { hidden: true, name: 'メッセージ' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /埋め込み/ })).toBeNull();
  });

  it('一度閉じたら、つないでいない別の会話に替えても自動では出さない', async () => {
    useLlmProfilesStore.setState({ profiles: [] });
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().put('c2', chat([]));
    const view = render(<ChatWorkspace chatId="c1" />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    view.rerender(<ChatWorkspace key="c2" chatId="c2" />);
    expect(screen.queryByRole('dialog')).toBeNull();
    useChatStore.getState().unload('c2');
  });

  it('空のベース URL の欄で Tab を押すと例が入る', () => {
    useSettingsStore.setState({ llmModel: '' });
    useChatStore.getState().put('c1', chat([]));
    useLlmProfilesStore.setState({ profiles: [profile({ baseUrl: '' })] });
    render(<ChatWorkspace chatId="c1" />);
    const url = screen.getByRole('combobox', { name: 'ベース URL' });
    fireEvent.keyDown(url, { key: 'Tab' });
    expect((url as HTMLInputElement).value).toBe('http://127.0.0.1:11434/v1');
  });

  it('入力欄の下に、応答が AI の生成である知らせを会話の前から出す', () => {
    useChatStore.getState().put('c1', chat([]));
    render(<ChatWorkspace chatId="c1" />);
    expect(
      screen.getByText('応答は AI が生成します。誤りや不正確な内容が含まれることがあります。'),
    ).toBeTruthy();
  });

  it('つないでいない間は送らず、Enter と送るボタンで接続の案内を出す（閉じた後でも）', async () => {
    useChatStore.getState().put('c1', chat());
    useLlmConnectDialogStore.setState({ dismissed: true });
    render(<ChatWorkspace chatId="c1" />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(port.requests).toHaveLength(0);
    expect(screen.getByRole('dialog', { name: 'LLM に接続する' })).toBeTruthy();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const button = screen.getByTitle('先に接続の設定とモデルを選んでください');
    expect(button.hasAttribute('disabled')).toBe(false);
    fireEvent.click(button);
    expect(port.requests).toHaveLength(0);
    expect(screen.getByRole('dialog', { name: 'LLM に接続する' })).toBeTruthy();
  });

  it('つながっていてモデルを選んでいない間は、送るボタンを接続のアイコンにし、押すとモデルを選ぶ', async () => {
    useSettingsStore.setState({ llmModel: '' });
    connected();
    useChatStore.getState().put('c1', chat());
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.getByRole('button', { name: 'モデルを選択' }).className).toContain('ring-1');
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(port.requests).toHaveLength(0);
    expect(await screen.findByRole('dialog', { name: 'モデルを選ぶ' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'LLM に接続する' })).toBeNull();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByTitle('先にモデルを選んでください'));
    expect(await screen.findByRole('dialog', { name: 'モデルを選ぶ' })).toBeTruthy();
  });

  it('キーが要るのにゲートウェイに無い間は、送るボタンを鍵にし、押すと（Enter でも）入力の窓を開く', () => {
    const openEntry = vi.fn<LlmKeyPort['openEntry']>(() => 'opened');
    installLlmKeyPort({ ...NO_KEYS, openEntry });
    const base = profile().baseUrl;
    useLlmProfilesStore.setState({ profiles: [profile({ keyRequired: true })] });
    useLlmKeysStore.setState({ keyed: [] });
    connected();
    useChatStore.getState().put('c1', chat());
    render(<ChatWorkspace chatId="c1" />);
    fireEvent.click(screen.getByTitle('先に API キーを設定してください'));
    expect(openEntry).toHaveBeenCalledWith(base);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(openEntry).toHaveBeenCalledTimes(2);
    expect(port.requests).toHaveLength(0);

    act(() => useLlmKeysStore.setState({ keyed: [base] }));
    expect(screen.queryByTitle('先に API キーを設定してください')).toBeNull();
  });

  it('つながっていると確かめる前は、キーが無くても鍵でなく未接続のアイコンにし、押すと接続の案内を出す', async () => {
    const base = 'https://openrouter.ai/api/v1';
    useLlmProfilesStore.setState({ profiles: [profile({ baseUrl: base })], checks: {} });
    useLlmKeysStore.setState({ keyed: [] });
    useLlmConnectDialogStore.setState({ requested: false, dismissed: true });
    useChatStore.getState().put('c1', chat());
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.queryByTitle(t('llm.chat.setKeyFirst'))).toBeNull();
    fireEvent.click(screen.getByTitle(t('llm.chat.cannotSend')));
    expect(await screen.findByRole('dialog', { name: 'LLM に接続する' })).toBeTruthy();
    act(() =>
      useLlmProfilesStore.setState({
        checks: { p1: { kind: 'failed', failure: { kind: 'auth', status: 401 } } },
      }),
    );
    expect(screen.getByTitle(t('llm.chat.setKeyFirst'))).toBeTruthy();
  });

  it('外部の接続先で注意に合意していなければ、鍵を押すと先に注意を出し、合意したら窓を開く', () => {
    const openEntry = vi.fn<LlmKeyPort['openEntry']>(() => 'opened');
    installLlmKeyPort({ ...NO_KEYS, openEntry });
    const base = 'https://openrouter.ai/api/v1';
    useLlmProfilesStore.setState({ profiles: [profile({ baseUrl: base })] });
    useLlmKeysStore.setState({ keyed: [] });
    useTermsStore.setState({ cloud: null });
    connected();
    useChatStore.getState().put('c1', chat());
    render(<ChatWorkspace chatId="c1" />);
    fireEvent.click(screen.getByTitle('先に API キーを設定してください'));
    expect(openEntry).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '同意して接続' }));
    expect(openEntry).toHaveBeenCalledWith(base);
  });

  it('キーの要らない設定でも、キーが断られたら送るボタンを鍵にする', () => {
    useLlmProfilesStore.setState({ checks: { p1: { kind: 'failed', failure: { kind: 'auth' } } } });
    useChatStore.getState().put('c1', chat());
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.getByTitle('先に API キーを設定してください')).toBeTruthy();
  });

  it('自動で出した接続の案内は、つながっても閉じない', async () => {
    useChatStore.getState().put('c1', chat());
    useLlmProfilesStore.setState({
      checks: { p1: { kind: 'failed', failure: { kind: 'unreachable' } } },
    });
    render(<ChatWorkspace chatId="c1" />);
    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy());
    act(() => connected());
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('Enter で送り、Shift+Enter と文字の変換中の Enter では送らない', () => {
    useChatStore.getState().put('c1', chat());
    connected();
    render(<ChatWorkspace chatId="c1" />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    fireEvent.change(input, { target: { value: 'hello' } });

    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(port.requests).toHaveLength(0);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(port.requests).toHaveLength(1);
    expect(screen.getByRole('button', { name: '止める' })).toBeTruthy();
  });

  it('受け取り中の Esc で止め、文字の変換を取り消す Esc では止めない', () => {
    useChatStore.getState().put('c1', chat());
    connected();
    render(<ChatWorkspace chatId="c1" />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const stop = vi.spyOn(useChatStore.getState(), 'stop');

    fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 });
    expect(stop).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(stop).toHaveBeenCalledWith('c1');
  });

  it('候補が 2 つ以上あれば切り替えを出し、押すと選んでいる候補が替わる', () => {
    connected();
    useChatStore
      .getState()
      .put(
        'c1',
        chat([chatMessage('u1', 'user', ['hi']), chatMessage('a1', 'assistant', ['A', 'B'], 1)]),
      );
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.getByText('B')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '前の候補' }));
    expect(screen.getByText('A')).toBeTruthy();
    expect(useChatStore.getState().chats.c1?.messages[1]?.selected).toBe(0);
  });

  it('会話のタブを開いて閉じても、閉じた画面を残さない', async () => {
    connected();
    const leak = leakWatch();
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      const chatId = `leak-${String(round)}`;
      useChatStore
        .getState()
        .put(
          chatId,
          chat([chatMessage('u', 'user', ['hi']), chatMessage('a', 'assistant', ['A'])]),
        );
      const view = render(<ChatWorkspace chatId={chatId} />);
      leak.watch(screen.getByRole('log'));
      view.unmount();
      useChatStore.getState().unload(chatId);
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});

describe('入力欄のコマンド', () => {
  const hints = (): HTMLElement | null => screen.queryByRole('list', { name: 'コマンドの候補' });

  it('先頭の / の間だけ候補と解説を出し、Tab で先頭の候補を補う', () => {
    connected();
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().setDraft('c1', 'a /c');
    render(<ChatWorkspace chatId="c1" />);
    expect(hints()).toBeNull();

    act(() => useChatStore.getState().setDraft('c1', '/c'));
    const shown = hints();
    expect(shown?.textContent).toContain('/compact');
    expect(shown?.textContent).toContain('/clear');
    expect(shown?.textContent).not.toContain('/purge');

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'メッセージ' }), { key: 'Tab' });
    expect(useChatStore.getState().drafts.c1).toBe('/compact ');
    expect(hints()).toBeNull();
  });

  it('/clear は送らずに確かめ、取りやめれば文を残し、クリアすれば発言と文を消す', async () => {
    connected();
    useChatStore.getState().put('c1', chat([chatMessage('u1', 'user', ['hello'])]));
    useChatStore.getState().setDraft('c1', '/clear');
    render(<ChatWorkspace chatId="c1" />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });

    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('button', { name: 'キャンセル' }));
    expect(useChatStore.getState().drafts.c1).toBe('/clear');
    expect(useChatStore.getState().chats.c1?.messages).toHaveLength(1);

    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('button', { name: 'クリアする' }));
    await waitFor(() => expect(useChatStore.getState().chats.c1?.messages).toEqual([]));
    expect(useChatStore.getState().drafts.c1 ?? '').toBe('');
    expect(port.requests).toHaveLength(0);
    expect(screen.getByText('履歴を全て消去しました。')).toBeTruthy();
  });
});

describe('始める案', () => {
  it('最後の応答が出した案をプレースホルダーに出し、空の入力欄の Tab で /purge と一緒に入れる', () => {
    connected();
    const reply = chatMessage('a1', 'assistant', ['ready']);
    const proposed = {
      ...reply,
      candidates: reply.candidates.map((candidate) => ({
        ...candidate,
        editCalls: [
          {
            id: 's',
            name: 'start_chat',
            arguments: '{"message":"Hello there."}',
            state: 'pending' as const,
          },
        ],
      })),
    };
    useChatStore.getState().put('c1', chat([chatMessage('u1', 'user', ['hi']), proposed]));
    render(<ChatWorkspace chatId="c1" />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    expect(input.getAttribute('placeholder')).toBe('/purge\nHello there.');
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(useChatStore.getState().drafts.c1).toBe('/purge\nHello there.');
    expect(port.requests).toHaveLength(0);
  });
});

describe('コマンドの候補の矢印キー', () => {
  it('上下で選ぶ候補を移り（端で回る）、移った後の Enter で補って送らない', () => {
    connected();
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().setDraft('c1', '/');
    render(<ChatWorkspace chatId="c1" />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    const current = (): string | undefined =>
      document.querySelector('[aria-current="true"] code')?.textContent ?? undefined;
    expect(current()).toBe('/compact');
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(current()).toBe('/clear');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(current()).toBe('/purge');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(useChatStore.getState().drafts.c1).toBe('/purge');
    expect(port.requests).toHaveLength(0);
  });
});

describe('要約している間', () => {
  it('ログの末尾に「要約しています…」を出し、終われば消す', async () => {
    connected();
    useChatStore.getState().put('c1', chat(chatTurns(8)));
    render(<ChatWorkspace chatId="c1" />);
    expect(screen.queryByText('要約しています…')).toBeNull();
    let done: Promise<unknown> = Promise.resolve();
    act(() => {
      done = useChatSummaryStore.getState().summarize('c1');
    });
    expect(screen.getByText('要約しています…').getAttribute('role')).toBe('status');
    port.emit({ kind: 'delta', content: 'S', reasoning: '' });
    port.finish();
    await act(async () => {
      await done;
    });
    expect(screen.queryByText('要約しています…')).toBeNull();
  });
});

describe('コマンドの候補の Esc', () => {
  it('Esc で候補を消し、打った頭を変えるとまた出す', () => {
    connected();
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().setDraft('c1', '/c');
    render(<ChatWorkspace chatId="c1" />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    const hints = (): HTMLElement | null => screen.queryByRole('list', { name: 'コマンドの候補' });
    expect(hints()).not.toBeNull();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(hints()).toBeNull();
    act(() => useChatStore.getState().setDraft('c1', '/co'));
    expect(hints()).not.toBeNull();
  });
});

describe('存在しないコマンド', () => {
  it('送ろうとすると入力欄のすぐ上に赤字で知らせ、打ち直すと消す', () => {
    connected();
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().setDraft('c1', '/comapct');
    render(<ChatWorkspace chatId="c1" />);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'メッセージ' }), { key: 'Enter' });
    const notice = screen.getByRole('alert');
    expect(notice.textContent).toBe('/comapct は存在しないコマンドです。');
    expect(notice.className).toContain('text-destructive');
    expect(port.requests).toHaveLength(0);
    act(() => {
      useChatStore.getState().setDraft('c1', '/compact');
    });
    expect(screen.queryByText(/存在しないコマンド/u)).toBeNull();
  });
});
