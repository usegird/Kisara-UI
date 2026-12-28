import { describe, expect, it } from 'vitest';

import { sentItemsOf } from '@/chat/assemble';
import { parseCandidate } from '@/chat/candidate-parse';
import { selectedCandidate } from '@/chat/edit';
import {
  editCallResultText,
  setEditCallState,
  startReading,
  takeEditCalls,
} from '@/chat/edit-calls';
import { NO_SOURCES } from '@/chat/macros';
import { buildChatRequest } from '@/chat/request';
import { finishStream } from '@/chat/stream-receive';
import type { Candidate, Chat, ChatMessage, EditCallRecord } from '@/chat/types';

import { chat, chatMessage, contentText, llm } from '../helpers/llm';

const READ = { id: 'r1', name: 'read_dictionary', arguments: '{"dictionary":"D"}' } as const;

function reply(content: string, patch: Partial<Candidate> = {}): ChatMessage {
  const candidate: Candidate = {
    content,
    reasoning: '',
    end: { kind: 'done', reason: 'tool_calls' },
    ...patch,
  };
  return { id: 'a1', role: 'assistant', candidates: [candidate], selected: 0 };
}

const lastCandidate = (value: Chat | null): Candidate | undefined => {
  const last = value?.messages.at(-1);
  return last === undefined ? undefined : selectedCandidate(last);
};

describe('受け取った呼び出しの仕分け', () => {
  it('書き換え・読み取りの呼び出しを editCalls に移し、ワークフローの呼び出しは残す', () => {
    const received = chat([
      chatMessage('u1', 'user', ['hi']),
      reply('Sure.', {
        toolCalls: [
          { id: 'w', name: 'make_image', arguments: '{}', state: { kind: 'receiving' } },
          { id: '', name: 'read_dictionary', arguments: '{}', state: { kind: 'receiving' } },
          { ...READ, state: { kind: 'receiving' } },
        ],
      }),
    ]);
    const candidate = lastCandidate(takeEditCalls(received));
    expect(candidate?.toolCalls?.map((call) => call.name)).toEqual(['make_image']);
    expect(candidate?.editCalls?.map((call) => [call.id, call.state])).toEqual([
      ['call_1', 'unreadable'],
      ['r1', 'pending'],
    ]);
  });
});

describe('読み取りを承認した続き', () => {
  const pending: EditCallRecord = { ...READ, state: 'pending' };
  const base = chat([
    chatMessage('u1', 'user', ['hi']),
    reply('Let me check.', { editCalls: [pending] }),
  ]);

  it('承認を待つ読み取りだけ、本文を残して空行を挟んだ続きの受け取りに戻す', () => {
    const reading = lastCandidate(startReading(base, 'a1', 'r1'));
    expect(reading?.end.kind).toBe('streaming');
    expect(reading?.content).toBe('Let me check.\n\n');
    expect(reading?.editCalls?.[0]).toMatchObject({ state: 'reading', contentFrom: 13 });
    const rejected = setEditCallState(base, 'a1', 'r1', 'rejected');
    expect(rejected === null ? null : startReading(rejected, 'a1', 'r1')).toBeNull();
  });

  it('続きは、前の本文と呼び出し・結果を履歴の末尾に置き、tool_choice を付けずに送る', () => {
    const reading = startReading(base, 'a1', 'r1');
    if (reading === null) throw new Error('not started');
    const request = buildChatRequest(reading, llm(), {
      ...NO_SOURCES,
      editCallResult: () => 'Dictionary "D": (no entries)',
    });
    const roles = request.messages.map((message) => message.role);
    expect(roles.slice(-3)).toEqual(['user', 'assistant', 'tool']);
    const call = request.messages.at(-2);
    expect(call === undefined ? '' : contentText(call)).toBe('Let me check.');
    expect(request.messages.at(-1)).toMatchObject({ tool_call_id: 'r1' });
    expect(request.tool_choice).toBeUndefined();
  });

  it('受け取り終えたら読み取りを読ませたにする', () => {
    const reading = startReading(base, 'a1', 'r1');
    const done = reading === null ? null : finishStream(reading, null);
    expect(lastCandidate(done)?.editCalls?.[0]).toEqual({ ...READ, state: 'approved' });
  });
});

describe('送った番号と項目の対', () => {
  it('送る messages の番号で項目を引き、system をまとめるときは持たない', () => {
    const prompt = chat([]).prompt;
    const items = prompt.items.map((item) =>
      item.id === 'rules' ? { ...item, content: 'Rules' } : item,
    );
    const target = chat([chatMessage('u1', 'user', ['hi']), reply('')], {
      prompt: { ...prompt, items },
    });
    expect(sentItemsOf(target, NO_SOURCES, 0)).toEqual([{ index: 1, itemId: 'rules' }]);
    expect(sentItemsOf(target, { ...NO_SOURCES, squashSystem: true }, 0)).toEqual([]);
  });
});

describe('読み戻し', () => {
  it('呼び出しの列と番号の対を読み、受け取り中に残った読み取りは読ませたにする', () => {
    const read = parseCandidate({
      content: '',
      reasoning: '',
      end: { kind: 'done', reason: null },
      editCalls: [{ ...READ, state: 'reading', contentFrom: 3 }, { id: 1 }],
      sentItems: [
        { index: 2, itemId: 'rules' },
        { index: 0, itemId: 'x' },
      ],
    });
    expect(read?.editCalls).toEqual([{ ...READ, state: 'approved' }]);
    expect(read?.sentItems).toEqual([{ index: 2, itemId: 'rules' }]);
  });
});

describe('読めなかった案の結果', () => {
  const record = (name: string, args: unknown, state: EditCallRecord['state']): EditCallRecord => ({
    id: 'c',
    name,
    arguments: JSON.stringify(args),
    state,
  });

  it('どの変える所に何が足りないかを添えて返す', () => {
    const update = record(
      'update_prompt',
      { title: 'T', changes: [{ target: 'newMessage', name: 'main', field: 'assistantName' }] },
      'unreadable',
    );
    const text = editCallResultText(update, () => '');
    expect(text).toContain('changes[0] (newMessage): "content"');
    const write = record(
      'write_dictionary',
      { dictionary: 'd', operations: [{ action: 'add', constant: true }] },
      'unreadable',
    );
    expect(editCallResultText(write, () => '')).toContain('operations[0] (add): "content"');
  });

  it('一部だけ読めなければ、除いて出した旨と足りない所を返す', () => {
    const changes = [
      { target: 'prefill', content: 'P' },
      { target: 'newMessage', name: 'x' },
    ];
    const text = editCallResultText(record('update_prompt', { changes }, 'applied'), () => '');
    expect(text).toContain('without these unreadable parts');
    expect(text).toContain('changes[1] (newMessage)');
  });

  it('本文の欄が空なら書いていないものとして読み、足すときは足りない旨を返す', () => {
    const blank = record(
      'write_dictionary',
      { dictionary: 'd', operations: [{ action: 'add', constant: true, content: ' ' }] },
      'unreadable',
    );
    expect(editCallResultText(blank, () => '')).toContain('operations[0] (add): "content"');
  });
});

describe('後の送信の履歴', () => {
  const proposal = {
    id: 'u1',
    name: 'update_prompt',
    arguments: JSON.stringify({ title: 'Tone', changes: [{ target: 'prefill', content: 'P' }] }),
  };
  const broken = {
    id: 'u2',
    name: 'update_prompt',
    arguments: JSON.stringify({ title: 'Bad', changes: [{ target: 'newMessage', content: '' }] }),
  };
  const history = (calls: readonly EditCallRecord[]): ReturnType<typeof buildChatRequest> =>
    buildChatRequest(
      chat([
        chatMessage('u1', 'user', ['hi']),
        reply('Here you go.', { editCalls: calls }),
        chatMessage('u2', 'user', ['next']),
        reply(''),
      ]),
      llm(),
      NO_SOURCES,
    );

  it('読めた案は題だけの呼び出しと状態の結果で残し、読めない案は引数と足りない所を残す', () => {
    const request = history([
      { ...proposal, state: 'applied' },
      { ...broken, state: 'unreadable' },
      { ...READ, state: 'approved' },
    ]);
    const args = request.messages.flatMap((message) =>
      'tool_calls' in message ? message.tool_calls.map((item) => item.function.arguments) : [],
    );
    expect(args?.[0]).toBe('{"title":"Tone"}');
    expect(args?.[1]).toContain('"Bad"');
    const results = request.messages.filter((message) => message.role === 'tool').map(contentText);
    expect(results[0]).toMatch(/^Applied\..*\n.*shortened.*\n- prefill$/su);
    expect(results[1]).toContain('changes[0] (newMessage): "content"');
    expect(results[2]).toContain('omitted');
  });
});
