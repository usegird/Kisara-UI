import { describe, expect, it } from 'vitest';

import { parseCandidate } from '@/chat/candidate-parse';
import { selectedCandidate } from '@/chat/edit';
import { startReading, takeEditCalls } from '@/chat/edit-calls';
import { EXPRESSION_TOOL_NAME, takeExpressionCalls } from '@/chat/expression-tool';
import { NO_SOURCES } from '@/chat/macros';
import { buildChatRequest } from '@/chat/request';
import { applyStreamEvents, finishStream } from '@/chat/stream-receive';
import { resumeRounds, settleRound, takeRound } from '@/chat/tool-rounds';
import type { Candidate, Chat, ChatMessage, ToolCallRecord } from '@/chat/types';
import type { ChatCompletionRequest } from '@/port/llm-port';

import { chat, chatMessage, llm } from '../helpers/llm';

const READ_ARGS = '{"dictionary":"D"}';
const FROM = 'gemini';
const SAME = { ...NO_SOURCES, profileId: FROM };

function received(name: string, args: string, signature?: string): ToolCallRecord {
  return {
    id: name,
    name,
    arguments: args,
    state: { kind: 'receiving' },
    ...(signature === undefined ? {} : { signature: { value: signature, profileId: FROM } }),
  };
}

function reply(patch: Partial<Candidate>): ChatMessage {
  const candidate: Candidate = {
    content: '',
    reasoning: '',
    end: { kind: 'done', reason: 'tool_calls' },
    ...patch,
  };
  return { id: 'a1', role: 'assistant', candidates: [candidate], selected: 0 };
}

function sentCalls(request: ChatCompletionRequest): (string | undefined)[][] {
  return request.messages.flatMap((message) =>
    'tool_calls' in message
      ? message.tool_calls.map((call) => [
          call.function.name,
          call.extra_content?.google.thought_signature,
        ])
      : [],
  );
}

function resumed(value: Chat | null): Chat {
  if (value === null) throw new Error('not resumed');
  return value;
}

describe('呼び出しの署名', () => {
  it('受け取った署名を、辞書を読ませた続きで送り返す', () => {
    const waiting = chat([
      chatMessage('u1', 'user', ['hi']),
      reply({ end: { kind: 'streaming' } }),
    ]);
    const part = { kind: 'tool-call', index: 0, name: '', id: '' } as const;
    const streamed = applyStreamEvents(
      waiting,
      [
        {
          ...part,
          id: 'r1',
          name: 'read_dictionary',
          arguments: '{"dictionary"',
          signature: 'SIG',
        },
        { ...part, arguments: ':"D"}' },
      ],
      FROM,
    );
    const settled = takeEditCalls(finishStream(streamed, null));
    const reading = resumed(startReading(settled, 'a1', 'r1'));
    expect(sentCalls(buildChatRequest(reading, llm(), SAME))).toEqual([['read_dictionary', 'SIG']]);
  });

  it('ほかの接続の設定へ送るときは、続きでも往復でも署名を付けない', () => {
    const calls = [received('read_dictionary', READ_ARGS, 'SIG')];
    const asked = chat([chatMessage('u1', 'user', ['hi']), reply({ toolCalls: calls })]);
    const reading = resumed(startReading(takeEditCalls(asked), 'a1', 'read_dictionary'));
    const settled = settleRound(takeRound(asked, true), (call) => ({ ...call, result: 'ok' }));
    for (const profileId of ['other', null, undefined]) {
      for (const value of [reading, resumed(resumeRounds(settled))]) {
        const request = buildChatRequest(value, llm(), { ...NO_SOURCES, profileId });
        expect(sentCalls(request)).toEqual([['read_dictionary', undefined]]);
      }
    }
  });

  it('LLM ペインの往復でも、往復ごとの署名を送り返す', () => {
    const calls = [received('read_nodes', '{}', 'SIG'), received('edit_nodes', '{}')];
    const taken = takeRound(
      chat([chatMessage('u1', 'user', ['hi']), reply({ toolCalls: calls })]),
      true,
    );
    const settled = settleRound(taken, (call) => ({ ...call, result: 'ok' }));
    const request = buildChatRequest(resumed(resumeRounds(settled)), llm(), SAME);
    expect(sentCalls(request)).toEqual([
      ['read_nodes', 'SIG'],
      ['edit_nodes', undefined],
    ]);
  });

  it('後ろに user の発言が続いたら、前の呼び出しの署名は送らない', () => {
    const calls = [received('read_dictionary', READ_ARGS, 'SIG')];
    const answered = takeEditCalls(
      chat([chatMessage('u1', 'user', ['hi']), reply({ toolCalls: calls })]),
    );
    const next = chat([
      ...answered.messages,
      chatMessage('u2', 'user', ['next']),
      chatMessage('a2', 'assistant', ['']),
    ]);
    expect(sentCalls(buildChatRequest(next, llm(), SAME))).toEqual([
      ['read_dictionary', undefined],
    ]);
  });

  it('署名を持つ呼び出しを、ワークフローの呼び出しより先に送る', () => {
    const calls = [received('read_dictionary', READ_ARGS, 'SIG'), received('make_image', '{}')];
    const taken = takeEditCalls(
      chat([chatMessage('u1', 'user', ['hi']), reply({ toolCalls: calls })]),
    );
    const reading = resumed(startReading(taken, 'a1', 'read_dictionary'));
    expect(sentCalls(buildChatRequest(reading, llm(), SAME))).toEqual([
      ['read_dictionary', 'SIG'],
      ['make_image', undefined],
    ]);
  });

  it('署名を持つ表情の呼び出しを外したら、残る先頭の呼び出しへ移す', () => {
    const calls = [
      received(EXPRESSION_TOOL_NAME, '{"label":"joy"}', 'SIG'),
      received('make_image', '{}'),
      received('make_image', '{}'),
    ];
    const taken = takeExpressionCalls(chat([reply({ toolCalls: calls })]), ['joy']);
    const last = taken.messages.at(-1);
    const kept = last === undefined ? [] : (selectedCandidate(last)?.toolCalls ?? []);
    expect(kept.map((call) => call.signature?.value)).toEqual(['SIG', undefined]);
  });

  it('保存した署名を読み戻し、届いた設定の無いものは捨てる', () => {
    const read = parseCandidate({
      content: '',
      toolCalls: [{ ...received('make_image', '{}'), signature: 'SIG' }],
      editCalls: [
        {
          id: 'r',
          name: 'read_dictionary',
          arguments: '{}',
          signature: { value: 'SIG', profileId: FROM },
        },
      ],
    });
    expect(read?.toolCalls?.[0]).not.toHaveProperty('signature');
    expect(read?.editCalls?.[0]?.signature).toEqual({ value: 'SIG', profileId: FROM });
  });
});
