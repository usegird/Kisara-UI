// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Attachment } from '@/chat/types';
import { attachFiles } from '@/components/llm/workspace/attach-files';
import { ChatComposer } from '@/components/llm/workspace/ChatComposer';
import { installLlmPort } from '@/store/ports/llm-port';
import { useAttachmentSummaryStore } from '@/store/use-attachment-summary-store';
import { useChatStore } from '@/store/use-chat-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';

import { stubMissingDom } from '../helpers/dom';
import {
  chat,
  chatTurns,
  fakeLlmPort,
  profile,
  setDefaultLlm,
  type FakeLlmPort,
} from '../helpers/llm';

const CONTEXT = 4000;
const LIMIT = 3000;

let port: FakeLlmPort;

const fileOf = (tokens: number): Attachment => ({
  kind: 'text',
  name: `${String(tokens)}.txt`,
  data: '1'.repeat(tokens),
});
const textFile = (name: string, tokens: number): File => new File(['1'.repeat(tokens)], name);
const drafts = (): readonly Attachment[] => useChatStore.getState().draftAttachments.c1 ?? [];
const sendButton = (): HTMLButtonElement => screen.getByRole('button', { name: '送る' });

beforeEach(() => {
  stubMissingDom();
  port = fakeLlmPort();
  installLlmPort(port);
  useLlmProfilesStore.setState({
    profiles: [profile()],
    checks: {
      p1: { kind: 'ok', models: ['model-a'], contexts: {}, details: {}, serverContext: null },
    },
    learned: { p1: { 'model-a': CONTEXT } },
  });
  setDefaultLlm();
  useAttachmentSummaryStore.setState({ states: {} });
  useChatStore.setState({
    chats: { c1: chat(chatTurns(10)) },
    drafts: {},
    draftAttachments: {},
    attachErrors: {},
  });
});

afterEach(cleanup);

function renderWith(...attachments: Attachment[]): void {
  useChatStore.getState().addDraftAttachments('c1', attachments);
  render(<ChatComposer chatId="c1" />);
}

async function reply(content: string): Promise<void> {
  await act(async () => {
    port.emit({ kind: 'delta', content, reasoning: '' });
    port.finish();
    await Promise.resolve();
  });
}

describe('添えた物の上限', () => {
  it('収まる間は知らせを出さずに送れる', () => {
    renderWith(fileOf(100));
    expect(screen.queryByRole('status')).toBeNull();
    expect(sendButton().disabled).toBe(false);
  });

  it('古い発言を外せば収まるなら、件数と 2 つの要約を出し、送れる', () => {
    renderWith(fileOf(2950));
    expect(screen.getByRole('status').textContent).toMatch(/古いメッセージ \d+ 件が除外されます/);
    expect(screen.getByRole('button', { name: '添付ファイルを要約' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '履歴を要約' })).toBeTruthy();
    expect(sendButton().disabled).toBe(false);
  });

  it('添えた物だけで超えるなら送れず、履歴の要約は出さない', () => {
    renderWith(fileOf(2000), fileOf(2001));
    expect(screen.getByRole('status').textContent).toContain('このままでは送信できません');
    expect(screen.queryByRole('button', { name: '履歴を要約' })).toBeNull();
    expect(sendButton().disabled).toBe(true);
    useChatStore.getState().send('c1');
    expect(drafts()).toHaveLength(2);
  });

  it('添えた物は収まり、本文と合わせると超えるなら、警告だけを出して送れる', () => {
    useChatStore.getState().setDraft('c1', '1'.repeat(1500));
    renderWith(fileOf(2000));
    expect(screen.getByRole('status').textContent).toContain('エラーになる可能性');
    expect(sendButton().disabled).toBe(false);
    act(() => useChatStore.getState().send('c1'));
    expect(drafts()).toEqual([]);
  });

  it('添えた物が無くても、本文が上限を超えたら警告だけを出し、収まれば消す', () => {
    useChatStore.getState().setDraft('c1', '1'.repeat(LIMIT + 1));
    renderWith();
    expect(screen.getByRole('status').textContent).toContain('エラーになる可能性');
    expect(sendButton().disabled).toBe(false);
    act(() => useChatStore.getState().setDraft('c1', '1'.repeat(100)));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('添えられないファイルは、入力欄の上に 1 件ずつ理由を出し、次を選ぶと消す', async () => {
    renderWith();
    const binary = new File([new Uint8Array([1, 0, 2])], 'x.bin');
    await act(() => attachFiles('c1', [textFile('big.txt', CONTEXT), binary]));
    const lines = [...screen.getByRole('alert').children].map((line) => line.textContent);
    expect(lines).toEqual([
      expect.stringMatching(/^big\.txt は.*上限を超えている/),
      expect.stringMatching(/^x\.bin を読み取れません/),
    ]);
    expect(drafts()).toEqual([]);
    await act(() => attachFiles('c1', [textFile('small.txt', 1)]));
    expect(drafts()).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('英数字だけの PDF は、文字のファイルとして添えずに断る', async () => {
    renderWith();
    await act(() => attachFiles('c1', [new File(['%PDF-1.4\n1 0 obj\n'], 'a.pdf')]));
    expect(drafts()).toEqual([]);
    expect(screen.getByRole('alert').textContent).toMatch(/^a\.pdf を読み取れません/);
  });

  it('SVG は絵で見せてコードのまま持ち、絵にできなければ札を出す', async () => {
    renderWith();
    const code = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
    await act(() => attachFiles('c1', [new File([code], 'a.svg', { type: 'image/svg+xml' })]));
    expect(drafts()[0]).toMatchObject({ kind: 'text', data: code });
    const image = screen.getByRole('img', { name: 'a.svg' });
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/);
    fireEvent.error(image);
    expect(screen.queryByRole('img', { name: 'a.svg' })).toBeNull();
    expect(screen.getByText('a.svg')).toBeTruthy();
  });

  it('20 個を超えた分は読まずに、数だけを知らせる', async () => {
    renderWith();
    let read = 0;
    const files = Array.from({ length: 23 }, (_, index) => {
      const file = new File([`${String(index)} 番`], `${String(index)}.txt`);
      const bytes = file.arrayBuffer.bind(file);
      file.arrayBuffer = () => {
        read += 1;
        return bytes();
      };
      return file;
    });
    await act(() => attachFiles('c1', files));
    expect(drafts()).toHaveLength(20);
    expect(read).toBe(20);
    expect(screen.getByRole('alert').textContent).toMatch(/20 個まで.*3 個は添付していません/);
  });

  it('1 つで収まるかは、要約の指示の分を足して見る', async () => {
    await attachFiles('c1', [textFile('near.txt', LIMIT - 50)]);
    expect(drafts()).toEqual([]);
    expect(useChatStore.getState().attachErrors.c1?.[0]?.reason).toBe('over-limit');
  });

  it('添えた物を外す・送ると、添えられなかった理由も消す', () => {
    const store = useChatStore.getState();
    const errors = [{ name: 'a', reason: 'unreadable' }] as const;
    store.addDraftAttachments('c1', [fileOf(1)]);
    store.setAttachErrors('c1', errors);
    store.removeDraftAttachment('c1', 0);
    expect(useChatStore.getState().attachErrors.c1).toBeUndefined();
    store.setAttachErrors('c1', errors);
    store.setDraft('c1', 'hi');
    store.send('c1');
    expect(useChatStore.getState().attachErrors.c1).toBeUndefined();
  });
});

describe('添付ファイルの要約', () => {
  it('分けて順に渡し、できた要約をつないだ物に中身を替える', async () => {
    renderWith(fileOf(2000), fileOf(2001));
    fireEvent.click(screen.getByRole('button', { name: '添付ファイルを要約' }));
    expect(sendButton().disabled).toBe(true);
    let replies = 0;
    while (useAttachmentSummaryStore.getState().states.c1?.kind === 'running' && replies < 20) {
      replies += 1;
      await reply(`S${String(replies)}`);
    }
    expect(port.requests.length).toBe(replies);
    expect(replies).toBeGreaterThan(2);
    expect(JSON.stringify(port.requests[1]?.messages)).not.toContain('S1');
    expect(drafts()[0]?.data).toMatch(/^S1\n\nS2/);
    expect(drafts().every((item) => item.summarized === true)).toBe(true);
    expect(screen.getByText('2000.txt（要約）')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '添付ファイルを要約' })).toBeNull();
    expect(sendButton().disabled).toBe(false);
  });

  it('つないだ要約がまだ長ければ、もう一度要約する', async () => {
    renderWith(fileOf(2900));
    act(() => void useAttachmentSummaryStore.getState().summarize('c1'));
    const parts: string[] = [];
    while (useAttachmentSummaryStore.getState().states.c1?.kind === 'running' && parts.length < 9) {
      const sent = JSON.stringify(port.requests.at(-1)?.messages);
      parts.push(sent);
      await reply(sent.includes('要点') ? '短い' : '要点'.repeat(700));
    }
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.at(-1)).toContain('要点');
    expect(drafts()[0]?.data).toMatch(/^短い/);
  });

  it('止めると元の全文のまま残る', async () => {
    const before = [fileOf(2000), fileOf(2001)];
    renderWith(...before);
    act(() => void useAttachmentSummaryStore.getState().summarize('c1'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '止める' }));
      await Promise.resolve();
    });
    expect(drafts()).toEqual(before);
    expect(useAttachmentSummaryStore.getState().states.c1).toBeUndefined();
  });
});
