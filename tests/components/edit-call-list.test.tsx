// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Candidate, EditCallRecord } from '@/chat/types';
import { DiceToolSettingsCard } from '@/components/llm/choice/DiceToolSettingsCard';
import { EditCallList } from '@/components/llm/edit-call/EditCallList';
import { PromptEditSettingsCard } from '@/components/llm/edit-call/PromptEditSettingsCard';
import { useChatStore } from '@/store/use-chat-store';
import { useDiceRollingStore } from '@/store/use-dice-rolling-store';
import { useEditCallsStore } from '@/store/use-edit-calls-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { stubMediaQuery } from '../helpers/dom';
import { chat, chatMessage } from '../helpers/llm';

const update: EditCallRecord = {
  id: 'u',
  name: 'update_prompt',
  arguments: JSON.stringify({
    title: 'Shorter',
    changes: [
      { target: 'message', index: 2, head: '', content: 'Be brief.' },
      { target: 'message', index: 9, head: '', content: 'x' },
    ],
  }),
  state: 'pending',
};

const read: EditCallRecord = {
  id: 'r',
  name: 'read_dictionary',
  arguments: '{"dictionary":"Places"}',
  state: 'pending',
};

const candidate = (calls: readonly EditCallRecord[]): Candidate => ({
  content: '',
  reasoning: '',
  end: { kind: 'done', reason: 'tool_calls' },
  editCalls: calls,
  sentItems: [{ index: 2, itemId: 'rules' }],
});

function seed(calls: readonly EditCallRecord[]): Candidate {
  const answered = candidate(calls);
  const message = { id: 'a1', role: 'assistant' as const, candidates: [answered], selected: 0 };
  useChatStore.setState({ chats: { c1: chat([chatMessage('u1', 'user', ['hi']), message]) } });
  return answered;
}

const List = ({
  value,
  last = true,
}: {
  readonly value: Candidate;
  readonly last?: boolean;
}): React.ReactElement => <EditCallList chatId="c1" messageId="a1" candidate={value} last={last} />;

function applied(calls: readonly EditCallRecord[]): Candidate {
  seed(calls);
  useEditCallsStore.getState().applyAll('c1', 'a1');
  return currentCandidate();
}

function currentCandidate(): Candidate {
  const value = useChatStore.getState().chats.c1?.messages.at(-1)?.candidates[0];
  if (value === undefined) throw new Error('候補が無い');
  return value;
}

beforeEach(() => {
  useEditCallsStore.setState({ records: {} });
});

afterEach(() => {
  cleanup();
  useChatStore.setState({ chats: {} });
  useSettingsStore.setState({
    chatPromptEditTools: false,
    chatDiceTool: false,
    chatDiceWaitSeconds: 3,
    chatDiceAnimation: false,
  });
});

describe('書き換えのカード', () => {
  it('反映した直後は変更前と変更後を出し、次を送った後は変更前を消して、元に戻すは残す', () => {
    const twice: EditCallRecord = {
      ...update,
      id: 'twice',
      arguments: JSON.stringify({
        title: 'Prefill',
        changes: [{ target: 'prefill', content: 'New start' }],
      }),
    };
    const first = { ...twice, id: 'first', arguments: twice.arguments.replace('New', 'Old') };
    const value = applied([first, twice]);
    const { rerender } = render(<List value={value} />);
    expect(screen.getAllByText('Old start')).toHaveLength(2);
    expect(screen.getByText('変更前')).toBeTruthy();
    expect(screen.getByText('変更後')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '反映する' })).toBeNull();
    rerender(<List value={value} last={false} />);
    expect(screen.queryByText('変更前')).toBeNull();
    expect(screen.getAllByText('Old start')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: '元に戻す' })).toHaveLength(2);
  });

  it('元に戻すを押すと戻した旨だけを出し、当てられない所は理由を出す', () => {
    const { rerender } = render(<List value={applied([update])} />);
    expect(screen.getByText('項目「課題の説明と決まり」')).toBeTruthy();
    expect(screen.getByText('この番号の項目が見つかりません')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '元に戻す' }));
    rerender(<List value={currentCandidate()} />);
    expect(screen.getByText('元に戻しました')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '元に戻す' })).toBeNull();
  });

  it('読めずに外した変える所があれば、その数を出す', () => {
    const partial: EditCallRecord = {
      ...update,
      arguments: JSON.stringify({
        title: 'Part',
        changes: [
          { target: 'prefill', content: 'P' },
          { target: 'newMessage', name: 'x', content: '' },
        ],
      }),
    };
    render(<List value={seed([partial])} />);
    expect(screen.getByText('読めなかった 1 か所は外しました')).toBeTruthy();
  });

  it('常時の項目を足す所は、コメントの題で見せ、トリガーワードは題にしない', () => {
    const step: EditCallRecord = {
      id: 'w',
      name: 'write_dictionary',
      arguments: JSON.stringify({
        title: 'Steps',
        dictionary: 'Chapters',
        operations: [
          { action: 'add', keywords: ['起: 約束'], constant: true, comment: '', content: 'Body' },
          { action: 'add', keywords: [], constant: true, comment: '承: 旅', content: 'Body' },
        ],
      }),
      state: 'pending',
    };
    render(<List value={seed([step])} />);
    expect(screen.queryByText(/【起: 約束】/u)).toBeNull();
    expect(screen.getByText(/【承: 旅】/u)).toBeTruthy();
  });

  it('足す案でも、同じ名前の項目があれば書き換えと出す', () => {
    const added: EditCallRecord = {
      id: 'n',
      name: 'update_prompt',
      arguments: JSON.stringify({
        title: 'Again',
        changes: [
          { target: 'newMessage', name: 'Rules', place: 'before', content: 'X' },
          { target: 'newMessage', name: 'Fresh', place: 'before', content: 'Y' },
        ],
      }),
      state: 'pending',
    };
    seed([added]);
    const current = useChatStore.getState().chats.c1;
    if (current === undefined) throw new Error('会話が無い');
    const items = current.prompt.items.map((item) =>
      item.id === 'rules' ? { ...item, name: 'Rules' } : item,
    );
    useChatStore.setState({ chats: { c1: { ...current, prompt: { ...current.prompt, items } } } });
    useEditCallsStore.getState().applyAll('c1', 'a1');
    render(<List value={currentCandidate()} />);
    expect(screen.getByText('項目「Rules」を書き換える')).toBeTruthy();
    expect(screen.getByText('新しい項目「Fresh」')).toBeTruthy();
  });

  it('始める案はカードを出さない（入力欄のプレースホルダーに出す）', () => {
    const start: EditCallRecord = {
      id: 's',
      name: 'start_chat',
      arguments: '{"message":"Hello there."}',
      state: 'pending',
    };
    render(<List value={seed([start])} />);
    expect(screen.queryByText('Hello there.')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('再読み込みの後（控えが無い）は、変更前も元に戻すも出さない', () => {
    render(<List value={seed([{ ...update, state: 'applied' }])} />);
    expect(screen.queryByText('変更前')).toBeNull();
    expect(screen.queryByRole('button', { name: '元に戻す' })).toBeNull();
  });
});

describe('読み取りのカード', () => {
  it('参照しますの文と OK だけを出し、却下は出さない', () => {
    render(<List value={seed([read])} />);
    expect(screen.getByText('辞書「Places」を参照します')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'OK' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '却下' })).toBeNull();
  });
});

describe('サイコロの行', () => {
  const dice = (patch: Partial<EditCallRecord>): EditCallRecord => ({
    id: 'd',
    name: 'roll_dice',
    arguments: '{"count":2,"sides":6,"purpose":"登攀"}',
    state: 'pending',
    ...patch,
  });

  it('位置を持たない呼び出しは列に、振った後は何の判定か・出目だけを、振る前と読めない呼び出しはその旨を 1 行で出す', () => {
    render(<List value={seed([dice({ state: 'approved', faces: [3, 5] })])} />);
    expect(screen.getByText('登攀: 2d6 → 3, 5')).toBeTruthy();
    cleanup();
    render(<List value={seed([dice({})])} />);
    expect(screen.getByText('サイコロを振ります: 2d6')).toBeTruthy();
    cleanup();
    render(<List value={seed([dice({ arguments: '{}', state: 'unreadable' })])} />);
    expect(screen.getByText('サイコロの指定を読めませんでした')).toBeTruthy();
  });

  it('振るのを待つ間は枠を忙しいにし、見た目の出目を細かく替える。動きを減らす設定では「…」', () => {
    vi.useFakeTimers();
    stubMediaQuery('(prefers-reduced-motion: reduce)', false);
    useDiceRollingStore.getState().setRolling(['d'], true);
    render(<List value={seed([dice({})])} />);
    const line = screen.getByText(/^登攀: 2d6 → \d+, \d+$/u).closest('p');
    expect(line?.getAttribute('aria-busy')).toBe('true');
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByText(/^登攀: 2d6 → \d+, \d+$/u)).toBeTruthy();
    cleanup();
    stubMediaQuery('(prefers-reduced-motion: reduce)', true);
    render(<List value={seed([dice({})])} />);
    expect(screen.getByText('登攀: 2d6 → …')).toBeTruthy();
    act(() => useDiceRollingStore.getState().setRolling(['d'], false));
    expect(screen.getByText('サイコロを振ります: 2d6')).toBeTruthy();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('機能のタブのカードで、サイコロのツールを送るか・判定時の画面効果・出目までの待ちを決める', () => {
    render(<DiceToolSettingsCard />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'サイコロ' }));
    expect(useSettingsStore.getState().chatDiceTool).toBe(true);
    const wait = screen.getByRole('spinbutton', { name: '出目までの待ち（秒）' });
    fireEvent.change(wait, { target: { value: '3.5' } });
    expect(useSettingsStore.getState().chatDiceWaitSeconds).toBe(3.5);
    fireEvent.change(wait, { target: { value: '99' } });
    expect(useSettingsStore.getState().chatDiceWaitSeconds).toBe(10);
    expect((wait as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: '判定時に画面効果を表示する' }));
    expect(useSettingsStore.getState().chatDiceAnimation).toBe(true);
    expect((wait as HTMLInputElement).disabled).toBe(false);
  });
});

describe('機能のタブのカード', () => {
  it('見出しのスイッチで書き換えのツールを送るかを決める', () => {
    render(<PromptEditSettingsCard />);
    fireEvent.click(screen.getByRole('checkbox', { name: '構成/辞書の更新' }));
    expect(useSettingsStore.getState().chatPromptEditTools).toBe(true);
  });
});
