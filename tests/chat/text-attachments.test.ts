import { describe, expect, it } from 'vitest';

import { attachedImages } from '@/chat/attached-images';
import { draftFitOf, previewChatOf } from '@/chat/attachment-fit';
import { documentSummaryMessages, needsAnotherPass, nextPartEnd } from '@/chat/attachment-summary';
import { withoutAttachmentData } from '@/chat/attachments';
import { toConversation } from '@/chat/conversation-file';
import { appendTurn } from '@/chat/edit';
import { NO_SOURCES } from '@/chat/macros';
import { buildChatRequest } from '@/chat/request';
import {
  fitSummaryRange,
  oversizedDocument,
  summaryMessages,
  summarySourceLength,
  transcript,
} from '@/chat/summary';
import { estimateMessages, estimateText, fittingEnd } from '@/chat/tokens';
import type { Attachment, Chat } from '@/chat/types';

import { chat, chatTurns, contentText, llm } from '../helpers/llm';

const file = (data: string, patch: Partial<Attachment> = {}): Attachment => ({
  kind: 'text',
  name: 'spec.txt',
  data,
  ...patch,
});

function sentWith(attachments: readonly Attachment[], text = 'hi {{user}}'): Chat {
  return appendTurn(chat([]), { text, userId: 'u1', assistantId: 'a1', attachments });
}

const firstContent = (value: Chat): unknown => buildChatRequest(value, llm()).messages[0]?.content;

describe('文字のファイルの送る形', () => {
  it('本文の前に全文を置き、ファイルの中の変数は置き換えない', () => {
    const content = firstContent(sentWith([file('A {{user}}')]));
    expect(content).toMatch(/^<document name="spec\.txt">\nA \{\{user\}\}\n<\/document>\n\nhi /);
    expect(String(content).split('{{user}}')).toHaveLength(2);
  });

  it('要約に替えた物は要約と示し、名前の引用符は属性を壊さない', () => {
    const content = firstContent(sentWith([file('S', { name: 'a".txt', summarized: true })], ''));
    expect(content).toBe(`<document name="a'.txt" summary="true">\nS\n</document>`);
  });

  it('中身を消すと名前だけを送り、記憶の抜き出しの材料にも中身を渡さない', () => {
    const sent = sentWith([file('SECRET')], 'q');
    const range = { from: 0, to: 1 };
    const material = transcript(sent, { ...NO_SOURCES, userName: 'Me' }, range);
    expect(material).toBe('Me: q\n[Attached file: spec.txt]');
    const cleared = { ...sent, messages: withoutAttachmentData(sent.messages) };
    expect(firstContent(cleared)).toBe('q\n[Attached file: spec.txt (no longer available)]');
  });

  it('書き出すファイルに中身を書かず、要約に替えた印は書く', () => {
    const written = JSON.stringify(
      toConversation('c1', sentWith([file('SECRET', { summarized: true })])),
    );
    expect(written).not.toContain('SECRET');
    expect(written).toContain('"summarized":true');
  });

  it('画像の参照名の番号に、文字のファイルを数えない', () => {
    const png = 'data:image/png;base64,AA==';
    const sent = sentWith([file('A'), { kind: 'image', name: 'a.png', data: png }]);
    expect(attachedImages(sent)).toEqual([{ reference: 'attached/1', url: png }]);
  });
});

describe('会話履歴の要約の材料', () => {
  const range = { from: 0, to: 1 };
  const material = (value: Chat) =>
    summaryMessages(value, NO_SOURCES, range).map(contentText).join('\n');

  it('文字のファイルの中身を置き換えずに入れ、文字数にも数える', () => {
    const sent = sentWith([file('A {{user}}')], 'q');
    expect(material(sent)).toContain(
      ': <document name="spec.txt">\nA {{user}}\n</document>\n\nq\n</conversation>',
    );
    expect(summarySourceLength(sent, range)).toBe('qA {{user}}'.length);
  });

  it('画像と、中身を消したファイルは名前だけを入れる', () => {
    const image = { kind: 'image', name: 'a.png', data: 'data:image/png;base64,AA==' } as const;
    const text = material(sentWith([image, { kind: 'text', name: 'b.txt' }], 'q'));
    expect(text).toContain('q\n[Attached image: a.png]\n[Attached file: b.txt]');
    expect(text).not.toContain('base64');
  });

  it('1 件の発言だけで上限を超えるときだけ、まだ要約でないファイルを先に要約させる', () => {
    const short = file('s', { summarized: true });
    const long = file('x'.repeat(8000));
    const sent = sentWith([short, long]);
    const of = (limit: number | null, value = sent) => {
      const fit = { limit, ratio: 1 };
      return oversizedDocument(
        value,
        NO_SOURCES,
        fitSummaryRange(value, NO_SOURCES, range, fit),
        fit,
      );
    };
    expect(of(1000)).toBe(long);
    expect(of(4000)).toBeNull();
    expect(of(null)).toBeNull();
    expect(of(1000, sentWith([file('x'.repeat(8000), { summarized: true })]))).toBeNull();
  });
});

describe('上限に収まるかの判定', () => {
  const history = chat(chatTurns(10));
  const fitOf = (tokens: number, limit: number | null, text = 'q') => {
    const attachments = [file('1'.repeat(tokens))];
    const next = previewChatOf(history, text, attachments);
    const send = { chat: next, composition: next.prompt, sources: NO_SOURCES };
    return draftFitOf(send, { limit, tools: 0 }, attachments);
  };

  it('収まる・古い発言を外せば収まる・合わせると超える・添えた物だけで超える を分ける', () => {
    expect(fitOf(100, 1000).kind).toBe('fits');
    const drops = fitOf(100, 200);
    expect(drops.kind === 'drops' && drops.count > 0 && drops.count < 10).toBe(true);
    expect(fitOf(100, 200, '1'.repeat(150)).kind).toBe('over');
    expect(fitOf(300, 200).kind).toBe('blocked');
  });

  it('上限が分からなければ止めない', () => {
    expect(fitOf(300, null).kind).toBe('fits');
  });
});

describe('文字の見積もりと切り分け', () => {
  it('単語・続く大文字・字下げ・記号・改行・絵文字を、種類ごとの重みで数える', () => {
    expect(estimateText('camelCase')).toBe(2);
    expect(estimateText('ID')).toBeCloseTo(1.3);
    expect(estimateText('internationalization')).toBeCloseTo(1 + 13 * 0.2);
    expect(estimateText('a    b')).toBeCloseTo(2.7);
    expect(estimateText('{}\r\n')).toBeCloseTo(2.3);
    expect(estimateText('😀')).toBeCloseTo(1.2);
  });

  it('後ろ半分の改行で切り、2 つの符号で表す文字の途中では切らない', () => {
    expect(fittingEnd('123\n45', 0, 4)).toBe(4);
    expect(fittingEnd('1\n23456', 0, 5)).toBe(5);
    expect(fittingEnd('😀😀', 0, 1)).toBe(2);
    expect(fittingEnd('漢字', 0, 0)).toBe(1);
  });

  it('長いファイルは、どの回も上限に収まる分ずつ、漏れなく最後まで進む', () => {
    const text = '長い文章です。\n'.repeat(500);
    const document = { name: 'a.txt', text };
    const parts: string[] = [];
    for (let from = 0; from < text.length;) {
      const to = nextPartEnd(document, from, 1000);
      parts.push(text.slice(from, to));
      from = to;
    }
    expect(parts.join('')).toBe(text);
    expect(parts.length).toBeGreaterThan(3);
    const sizes = parts.map((part) =>
      estimateMessages(documentSummaryMessages({ ...document, text: part })),
    );
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1000);
  });

  it('つないだ要約は、上限の半分を超え、元より短くなったときだけもう一度要約する', () => {
    const long = '1'.repeat(600);
    const source = '1'.repeat(2000);
    expect(needsAnotherPass(long, source, 1000)).toBe(true);
    expect(needsAnotherPass(long, source, 2000)).toBe(false);
    expect(needsAnotherPass(long, source, null)).toBe(false);
    expect(needsAnotherPass(long, long, 1000)).toBe(false);
  });
});
