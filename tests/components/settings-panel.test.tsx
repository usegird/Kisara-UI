// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SettingsPanel } from '@/components/comfy/SettingsPanel';
import { ComfyTargetContext } from '@/hooks/comfy/use-comfy-target';
import { reloadPage } from '@/lib/reload-page';
import { useComfyConnectDialogStore } from '@/store/use-comfy-connect-dialog-store';
import { useComfyTargetsStore } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useStorageDialogStore } from '@/store/use-storage-dialog-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { separateTargetStores } from '../helpers/targets';

vi.mock('@/lib/reload-page', () => ({ reloadPage: vi.fn() }));

afterEach(() => {
  cleanup();
  separateTargetStores(false);
  useComfyTargetsStore.setState({ urls: [] });
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const TAB_URL = 'http://127.0.0.1:8189';
const OPEN_CONNECT_TITLE = '「ComfyUI に接続する」を開き、接続先を変えるかつなぎ直す';

function renderPanel(): HTMLSelectElement {
  render(<SettingsPanel />);
  return screen.getByLabelText<HTMLSelectElement>('言語');
}

function renderInTarget(url: string): void {
  render(
    <ComfyTargetContext value={url}>
      <SettingsPanel />
    </ComfyTargetContext>,
  );
}

describe('言語の選択', () => {
  it('今の言語を選んだ状態で、各言語をその言語の名前で出す', () => {
    const select = renderPanel();
    expect(select.value).toBe('ja');
    expect([...select.options].map((option) => option.text)).toEqual([
      'English',
      '日本語',
      '简体中文',
    ]);
  });

  it('選ぶと残して読み込み直す', () => {
    const select = renderPanel();

    fireEvent.change(select, { target: { value: 'zh-Hans' } });

    expect(localStorage.getItem('kisaraui.locale')).toBe('zh-Hans');
    expect(reloadPage).toHaveBeenCalledOnce();
  });
});

describe('ComfyUI バックエンドの欄', () => {
  it('見出しは Comfyバックエンド、枠線では囲まず、タブの接続先の右に状況のリンクを置く', () => {
    useSettingsStore.setState({ baseUrl: 'http://127.0.0.1:8188' });
    renderInTarget(TAB_URL);
    expect(screen.getByText('ComfyUI バックエンド').tagName).toBe('P');
    expect(screen.queryByLabelText('接続先 ComfyUI の URL')).toBeNull();
    expect(screen.queryByText('http://127.0.0.1:8188')).toBeNull();
    const url = screen.getByText(TAB_URL);
    const [link] = screen.getAllByTitle(OPEN_CONNECT_TITLE);
    expect(link?.tagName).toBe('BUTTON');
    expect(link?.previousElementSibling?.contains(url)).toBe(true);
    expect(link?.closest('.border')).toBeNull();
  });

  it('状況のリンクは「ComfyUI に接続する」のポップアップを出すよう頼む', () => {
    useComfyConnectDialogStore.setState({ requested: false });
    renderInTarget(TAB_URL);
    const [link] = screen.getAllByTitle(OPEN_CONNECT_TITLE);
    fireEvent.click(link as HTMLElement);
    expect(useComfyConnectDialogStore.getState().requested).toBe(true);
  });

  it('接続先は一覧の順に並べ、タブの接続先には印を付け、ほかはつながっているものだけ出す', () => {
    const other = 'http://127.0.0.1:8190';
    const idle = 'http://127.0.0.1:8191';
    separateTargetStores(true);
    useComfyTargetsStore.setState({ urls: [other, TAB_URL, idle] });
    useConnectionStore.of(other).setState({ status: 'connected' });
    renderInTarget(TAB_URL);
    const list = screen.getByText(TAB_URL).closest('ul') as HTMLElement;
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining(other),
      expect.stringContaining(TAB_URL),
    ]);
    expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([null, 'true']);
    expect(screen.queryByText('ほかのタブでつながっている接続先')).toBeNull();
    expect(screen.queryByText(idle)).toBeNull();
  });

  it('ほかの接続先の URL を押すと、表示しているタブの接続先をつなぎ直さずに替える', () => {
    const other = 'http://127.0.0.1:8190';
    separateTargetStores(true);
    useComfyTargetsStore.setState({ urls: [TAB_URL, other] });
    useConnectionStore.of(other).setState({ status: 'connected' });
    renderInTarget(TAB_URL);
    expect(screen.getByText(TAB_URL).tagName).toBe('SPAN');
    const button = screen.getByRole('button', { name: other });
    expect(button.title).toBe('このタブで使用するバックエンドを切り替えます');
    fireEvent.click(button);
    const { tabs, activeId } = useTabsStore.getState();
    expect(tabs.find((tab) => tab.id === activeId)?.comfyUrl).toBe(other);
    expect(useConnectionStore.of(other).getState().status).toBe('connected');
  });

  it('幅の上限は操作の部品だけにかけ、説明の文にはかけない', () => {
    renderPanel();
    expect(screen.getByLabelText('言語').className).toContain('max-w-(--control-max)');
    expect(screen.getByText(/でキー名を指定できる/).className).not.toContain('max-w');
  });
});

describe('LoRA プロンプト書式', () => {
  it('空の欄で Tab を押すと既定の書式を入れて欄に留まり、空でなければ何もしない', () => {
    useSettingsStore.setState({ loraCopyFormat: '' });
    renderPanel();
    const field = screen.getByLabelText<HTMLInputElement>('LoRA プロンプト書式');
    expect(field.placeholder).toContain('<lora:[name]:');
    expect(screen.getByText(/\[\]でキー名を指定できる/)).toBeTruthy();

    const filled = fireEvent.keyDown(field, { key: 'Tab' });
    expect(filled).toBe(false);
    expect(useSettingsStore.getState().loraCopyFormat).toBe(field.placeholder);
    expect(field.value).toBe(field.placeholder);

    expect(fireEvent.keyDown(field, { key: 'Tab' })).toBe(true);
    useSettingsStore.setState({ loraCopyFormat: '' });
    expect(fireEvent.keyDown(field, { key: 'Tab', shiftKey: true })).toBe(true);
  });
});

describe('通過したノードの線', () => {
  it('既定は切（出さない）で、入れると線を出す', () => {
    useSettingsStore.setState({ showPassedLines: false });
    renderPanel();

    const toggle = screen.getByRole('switch', { name: '通過したノードの線も表示' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(useSettingsStore.getState().showPassedLines).toBe(true);
    useSettingsStore.setState({ showPassedLines: false });
  });
});

describe('実行の記録', () => {
  it('既定は切で、スイッチで入れ切りする', () => {
    useSettingsStore.setState({ recordRunHistory: false });
    renderPanel();

    const toggle = screen.getByRole('switch', { name: 'プロンプトの履歴を残す' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(useSettingsStore.getState().recordRunHistory).toBe(true);
    useSettingsStore.setState({ recordRunHistory: false });
  });
});

describe('ブラウザデータの管理', () => {
  it('「ストレージの管理」を押すと、会話の設定と同じストレージの管理を全体から開く', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'ストレージの管理' }));
    const state = useStorageDialogStore.getState();
    expect([state.isOpen, state.start]).toEqual([true, 'overview']);
    state.close();
  });
});

describe('1 セッションに残す実行の数', () => {
  it('ブラウザ標準の数の欄で、打った数を範囲に収めて書き、離れたら空の打ちかけを戻す', () => {
    renderPanel();
    const field = screen.getByRole<HTMLInputElement>('spinbutton', {
      name: '1 セッションに残す実行の数',
    });
    expect(field.type).toBe('number');
    fireEvent.change(field, { target: { value: '250' } });
    expect(useSettingsStore.getState().runHistoryLimit).toBe(250);
    fireEvent.change(field, { target: { value: '' } });
    fireEvent.blur(field);
    expect(field.value).toBe('250');
    useSettingsStore.setState({ runHistoryLimit: 100 });
  });
});

describe('スライドショーの送りの間隔', () => {
  it('設定のタブではブラウザ標準の数の欄で、打った秒数を範囲に収めて書く', () => {
    renderPanel();
    const field = screen.getByRole<HTMLInputElement>('spinbutton', {
      name: 'スライドショーの送りの間隔（秒）',
    });
    expect(field.type).toBe('number');
    fireEvent.change(field, { target: { value: '120' } });
    expect(useSettingsStore.getState().slideshowSeconds).toBe(99);
    useSettingsStore.setState({ slideshowSeconds: 5 });
  });
});
