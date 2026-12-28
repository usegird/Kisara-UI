import { describe, expect, it } from 'vitest';

import { t } from '@/i18n';
import { consultExampleOf } from '@/store/chat/consult-start';

import { chat, chatMessage } from '../helpers/llm';

const greetingOnly = (visible: string) =>
  chat([chatMessage('a1', 'assistant', [`${visible}\n\n\`\`\`kisara-context\nx\n\`\`\``])]);

describe('相談の初期投稿例', () => {
  it('初期メッセージだけの間は、見せる文に合う用途（プロット進行を含む）の例を返す', () => {
    const plot = greetingOnly(t('llm.advisor.plot.greeting'));
    const story = greetingOnly(t('llm.advisor.greeting.story'));
    expect([consultExampleOf(plot), consultExampleOf(story)]).toEqual([
      t('llm.advisor.plot.example'),
      t('llm.advisor.example.story'),
    ]);
  });

  it('送った後・相談でない初期メッセージ・会話が無いときは返さない', () => {
    const sent = chat([
      ...greetingOnly(t('llm.advisor.plot.greeting')).messages,
      chatMessage('u1', 'user', ['hi']),
    ]);
    const card = chat([chatMessage('a1', 'assistant', ['Hello there.'])]);
    expect([consultExampleOf(sent), consultExampleOf(card), consultExampleOf(undefined)]).toEqual([
      null,
      null,
      null,
    ]);
  });
});
