import { describe, expect, it } from 'vitest';

import { attachedImages } from '@/chat/attached-images';
import { withoutAttachmentData } from '@/chat/attachments';
import { appendTurn, rollback } from '@/chat/edit';
import { NO_SOURCES } from '@/chat/macros';
import { buildChatRequest } from '@/chat/request';
import { chatBytes } from '@/chat/size';
import { transcript } from '@/chat/summary';

import { chat, chatMessage, llm } from '../helpers/llm';

const png = 'data:image/png;base64,iVBORw0KGgo=';
const two = chat([
  chatMessage('u1', 'user', ['first'], 0, [png]),
  chatMessage('a1', 'assistant', ['A']),
  chatMessage('u2', 'user', ['second'], 0, [png]),
]);
const cleared = { ...two, messages: withoutAttachmentData(two.messages, 'u1') };

describe('添えた画像の中身', () => {
  it('次の発言を送るときも、前の画像を送る', () => {
    const next = appendTurn(two, { text: 'next', userId: 'u3', assistantId: 'a3' });
    const sent = JSON.stringify(buildChatRequest(next, llm()).messages);
    expect(sent.split(png)).toHaveLength(3);
  });

  it('指した発言までの中身だけを消し、名前は残す', () => {
    expect(cleared.messages[0]?.candidates[0]?.attachments).toEqual([
      { kind: 'image', name: 'a.png' },
    ]);
    expect(cleared.messages[2]).toBe(two.messages[2]);
  });

  it('消した画像の代わりに印を送り、入力欄へは戻さない', () => {
    const next = appendTurn(cleared, { text: 'next', userId: 'u3', assistantId: 'a3' });
    expect(buildChatRequest(next, llm()).messages[0]?.content).toBe(
      'first\n[Attached image: a.png (no longer available)]',
    );
    expect(rollback(cleared, 'u1')?.attachments).toEqual([]);
  });

  it('参照名の番号は、前の画像を消しても変わらない', () => {
    expect(attachedImages(cleared).map((image) => image.reference)).toEqual(['attached/2']);
  });

  it('会話の大きさに中身を数えず、要約の材料には名前だけを入れる', () => {
    const large = chat([chatMessage('u1', 'user', ['q'], 0, [png + 'A'.repeat(1_000_000)])]);
    expect(chatBytes(large)).toBeLessThan(10_000);
    const text = transcript(large, { ...NO_SOURCES, userName: 'Me' }, { from: 0, to: 1 });
    expect(text).toBe('Me: q\n[Attached image: a.png]');
  });
});
