import { describe, expect, it } from 'vitest';

import { cardComposition, EMPTY_CHARACTER } from '@/chat/card';
import { CONSULT_USES } from '@/chat/consult';
import { consultContextText, consultGreeting } from '@/chat/consult-text';
import { applyEdit, type EditChange, type EditContext, type EditTarget } from '@/chat/prompt-edit';
import { parseEditProposal } from '@/chat/prompt-edit-parse';

import { chat, chatMessage, sampleComposition } from '../helpers/llm';

const target = (patch: Partial<EditTarget> = {}): EditTarget => ({
  prompt: sampleComposition(),
  character: null,
  lorebooks: [],
  globals: [],
  ...patch,
});

const contextOf = (base: EditTarget, patch: Partial<EditContext> = {}): EditContext => {
  let next = 0;
  return {
    newId: () => `new-${String((next += 1))}`,
    lorebookName: 'Book',
    itemIdAt: (index) => base.prompt.items[index - 1]?.id ?? null,
    ...patch,
  };
};

const apply = (
  changes: readonly EditChange[],
  base: EditTarget = target(),
  patch: Partial<EditContext> = {},
) => applyEdit(base, { title: '', changes }, contextOf(base, patch));

const message = (index: number, content: string, head = '') =>
  ({ target: 'message', index, head, find: null, content }) as const;

const add = (dictionary: string, patch: Partial<EditChange> = {}): EditChange =>
  ({
    target: 'dictionary',
    scope: 'chat',
    dictionary,
    action: 'add',
    entry: null,
    current: '',
    keys: ['k'],
    content: 'C',
    constant: false,
    comment: '',
    enabled: true,
    ...patch,
  }) as EditChange;

describe('案の読み方', () => {
  it('コードブロックに文字で書いた呼び出し（名前({...})）は、名前と括弧の中を案として読む', () => {
    const ops = [{ action: 'add', keywords: ['a'], content: 'A' }];
    const body = JSON.stringify({ title: 'T', dictionary: 'D', operations: ops });
    const read = parseEditProposal(null, `write_dictionary(${body})`);
    expect(read?.changes[0]).toMatchObject({ target: 'dictionary', dictionary: 'D' });
  });

  it('読めない変える所は落とし、1 件も無ければ案にしない', () => {
    const read = parseEditProposal(
      'update_prompt',
      JSON.stringify({
        changes: [
          { target: 'card', field: 'unknown', content: 'x' },
          { target: 'message', content: 'no index' },
          { target: 'systemPrompt', content: 'not editable' },
          { target: 'prefill', content: 'P' },
        ],
      }),
    );
    expect(read).toEqual({ title: '', changes: [{ target: 'prefill', content: 'P' }] });
    const none = JSON.stringify({ changes: [{ target: 'nope', content: '' }] });
    expect(parseEditProposal('update_prompt', none)).toBeNull();
  });

  it('辞書の操作は、キーワードが無く常に入れるのでもない項目と、番号も今の題も無い直しを落とす', () => {
    const read = parseEditProposal(
      'write_dictionary',
      JSON.stringify({
        dictionary: ' Places ',
        operations: [
          { action: 'add', keywords: [], content: 'never matched' },
          { action: 'update', content: 'x' },
          { action: 'remove', entry: 2, current: 'Old' },
        ],
      }),
    );
    expect(read?.changes).toEqual([
      {
        target: 'dictionary',
        scope: 'chat',
        dictionary: 'Places',
        action: 'remove',
        entry: 2,
        current: 'Old',
      },
    ]);
  });
});

describe('案の当て方', () => {
  it('番号の項目の本文を直し、印の項目・無い番号・頭の文が合わない項目は飛ばす', () => {
    const { next, applied, skips } = apply([
      message(2, 'R'),
      message(5, 'x'),
      message(99, 'x'),
      message(1, 'x', 'Different head'),
    ]);
    expect(applied).toBe(1);
    expect(next.prompt.items.find((item) => item.id === 'rules')?.content).toBe('R');
    expect(skips.map((skip) => skip.reason)).toEqual(['marker', 'notFound', 'headMismatch']);
  });

  it('find があれば項目の中のその文だけを置き換え、番号が無ければ find を含む 1 項目を探す', () => {
    const prompt = sampleComposition();
    const base = target({
      prompt: {
        ...prompt,
        items: prompt.items.map((item) =>
          item.id === 'rules' ? { ...item, content: 'Be kind. Be brief.' } : item,
        ),
      },
    });
    const byIndex = {
      target: 'message',
      index: 2,
      head: 'Be kind',
      find: 'brief',
      content: 'short',
    } as const;
    expect(apply([byIndex], base).next.prompt.items[1]?.content).toBe('Be kind. Be short.');
    const byFind = {
      target: 'message',
      index: null,
      head: '',
      find: 'kind',
      content: 'calm',
    } as const;
    expect(apply([byFind], base).next.prompt.items[1]?.content).toBe('Be calm. Be brief.');
    const twice = { ...byFind, find: 'Be' };
    expect(apply([twice], base).skips.map((skip) => skip.reason)).toEqual(['findCount']);
  });

  it('頭の文は {{char}} などを置き換えた本文とも比べる', () => {
    const prompt = sampleComposition();
    const items = prompt.items.map((item) =>
      item.id === 'tone' ? { ...item, content: 'You are {{char}}.' } : item,
    );
    const base = target({ prompt: { ...prompt, items } });
    const expand = (text: string): string => text.replace('{{char}}', 'Kisara');
    expect(apply([message(1, 'N', 'You are Kisara')], base, { expand }).applied).toBe(1);
  });

  it('要らない項目を消し、会話履歴・追加辞書の印は消さない', () => {
    const remove = (index: number) =>
      ({ target: 'removeMessage', index, head: '', find: null }) as const;
    const { next, applied } = apply([remove(1), remove(5), remove(4)]);
    expect(applied).toBe(1);
    const ids = next.prompt.items.map((item) => item.id);
    expect(ids).not.toContain('tone');
    expect(ids).toContain('chatHistory');
  });

  it('個別追加辞書が無ければ作って項目を足し、名前が無ければ先頭の辞書に足して切っていれば使うにする', () => {
    const lore = add('', { keys: ['castle'] });
    const created = apply([lore]).next.lorebooks ?? [];
    expect(created.map((book) => book.name)).toEqual(['Book']);
    expect(created[0]?.entries.map((entry) => entry.keys)).toEqual([['castle']]);
    const off = created.map((book) => ({ ...book, off: true as const }));
    const appended = apply([lore], target({ lorebooks: off })).next.lorebooks ?? [];
    expect(appended).toHaveLength(1);
    expect(appended[0]?.entries).toHaveLength(2);
    expect(appended[0]?.off).toBeUndefined();
  });

  it('足す先は LLM が書いた名前の辞書。無い名前なら、その名前で 1 冊足す', () => {
    const books = [
      { id: 'b1', name: 'Card', entries: [] },
      { id: 'b2', name: 'Places', entries: [] },
    ];
    const into = apply([add('Places')], target({ lorebooks: books })).next.lorebooks ?? [];
    expect(into.map((book) => book.entries.length)).toEqual([0, 1]);
    const added = apply([add('Items')], target({ lorebooks: books })).next.lorebooks ?? [];
    expect(added.map((book) => book.name)).toEqual(['Card', 'Places', 'Items']);
  });

  it('項目を番号で直し・消す。題が合わない・無い辞書は当てない', () => {
    const entry = { ...apply([add('B', { comment: 'Old' })]).next.lorebooks?.[0]?.entries[0] };
    const books = [{ id: 'b', name: 'B', entries: [entry as never] }];
    const base = target({ lorebooks: books });
    const update = add('B', {
      action: 'update',
      entry: 1,
      current: 'Old',
      keys: undefined,
      content: 'New',
      constant: undefined,
      comment: undefined,
      enabled: undefined,
    });
    expect(apply([update], base).next.lorebooks?.[0]?.entries[0]?.content).toBe('New');
    const wrong = { ...update, current: 'Other' } as EditChange;
    const missing = { ...update, dictionary: 'None' } as EditChange;
    expect(apply([wrong, missing], base).skips.map((skip) => skip.reason)).toEqual([
      'entryMismatch',
      'noDictionary',
    ]);
    const remove = { ...update, action: 'remove' } as EditChange;
    expect(apply([remove], base).next.lorebooks?.[0]?.entries).toHaveLength(0);
  });

  it('どの名前の辞書も、案の有効のまま足し、dialog が真ならダイアログで出す（偽なら隠す）', () => {
    const step = (comment: string, enabled: boolean, dialog = true): EditChange =>
      add('Chapters', { keys: [], constant: true, comment, enabled, content: comment, dialog });
    const { next } = apply([step('One', true), step('Two', false)], target());
    const book = next.lorebooks?.[0];
    expect(book?.name).toBe('Chapters');
    expect(book?.dialog).toEqual({ place: 'right' });
    expect(book?.entries.map((entry) => entry.enabled)).toEqual([true, false]);
    const hidden = apply([step('Three', false, false)], {
      ...target(),
      lorebooks: next.lorebooks ?? [],
    }).next;
    expect(hidden.lorebooks?.[0]?.dialog).toBeUndefined();
  });

  it('新しい項目を履歴の前と後の段の最後に足す', () => {
    const { next } = apply([
      { target: 'newItem', name: 'Before', place: 'before', content: 'B' },
      { target: 'newItem', name: 'After', place: 'after', content: 'A' },
    ]);
    const ids = next.prompt.items.map((item) => item.id);
    expect(ids.indexOf('new-1')).toBe(ids.indexOf('chatHistory') - 1);
    expect(ids.at(-1)).toBe('new-2');
    expect(next.prompt.items.find((item) => item.id === 'new-2')).toMatchObject({
      name: 'After',
      content: 'A',
    });
  });

  it('同じ名前の項目があれば、足さずにその本文を替え、替えた位置を返す', () => {
    const first = apply([{ target: 'newItem', name: 'Style', place: 'before', content: 'Old' }]);
    const again = apply([{ target: 'newItem', name: ' Style ', place: 'after', content: 'New' }], {
      ...target(),
      prompt: first.next.prompt,
    });
    const styles = again.next.prompt.items.filter((item) => item.name === 'Style');
    expect(styles.map((item) => item.content)).toEqual(['New']);
    expect([first.replaced, again.replaced]).toEqual([[], [0]]);
  });

  it('カードの欄を書き、中身の入った欄の印を足して有効にする', () => {
    const { next } = apply([
      { target: 'character', field: 'description', content: 'D' },
      { target: 'character', field: 'name', content: 'Kisara' },
      { target: 'prefill', content: '{{char}}:' },
    ]);
    expect(next.character).toMatchObject({ name: 'Kisara', description: 'D' });
    expect(next.prompt.prefill).toEqual({ content: '{{char}}:', enabled: true });
    const markers = next.prompt.items.filter((item) => item.marker !== null);
    expect(markers.find((item) => item.marker === 'charDescription')?.enabled).toBe(true);
    expect(markers.find((item) => item.marker === 'charPersonality')?.enabled).toBe(true);
  });
});

describe('物語の共作の勘所', () => {
  it('{{user}} を物語の主人公として書かせ、{{user}} との対話として書かせない', () => {
    const text = consultContextText(chat([]), 'story');
    expect(text).toContain('{{user}} is the protagonist of the story');
    expect(text).toContain('never as a dialogue with {{user}}');
  });

  it('物語とロールプレイではアウトラインを dialog の辞書に書かせ、読み方を構成の項目にする案を添える', () => {
    for (const use of ['story', 'roleplay'] as const) {
      const text = consultContextText(chat([]), use);
      expect(text).toContain('set "dialog": true');
      expect(text).toContain('"Reading the outline"');
    }
    expect(consultContextText(chat([]), 'research')).not.toContain('"Reading the outline"');
  });
});

describe('相談の初期メッセージ', () => {
  it('見せる文の後ろに付加情報を畳む囲みで埋め、ツールがあれば使うよう書かせる。会話のログは渡さない', () => {
    const base = chat([chatMessage('u1', 'user', ['hi'])]);
    const greeting = consultGreeting('Hello', consultContextText(base, 'roleplay'));
    expect(greeting.startsWith(['Hello', '', '```kisara-context', ''].join('\n'))).toBe(true);
    expect(greeting).toContain('update_prompt');
    expect(greeting).toContain('If these tools are not available');
    expect(greeting).not.toContain('kisara-prompt');
    expect(greeting.split('Current composition (JSON):')[1]).not.toContain('"prefill"');
    expect(greeting).not.toContain('"hi"');
  });

  it('ツールが無ければ手で入れられる形で書かせ、始める前に /purge かフォークを促させる', () => {
    const greeting = consultGreeting('Hello', consultContextText(chat([]), 'story'));
    expect(greeting).toContain('enter by hand');
    expect(greeting).toContain('/purge');
  });

  it('付加情報を用途で絞り、調査・レポートと学習・解説ではカードの欄と個別追加辞書を渡さない', () => {
    const base = chat([], { character: { ...EMPTY_CHARACTER, description: 'D' } });
    const roleplay = consultContextText(base, 'roleplay');
    for (const use of ['research', 'learn'] as const) {
      const text = consultContextText(base, use);
      for (const word of ['"card"', 'write_dictionary', 'individualDictionaries']) {
        expect(text).not.toContain(word);
        expect(roleplay).toContain(word);
      }
    }
  });

  it('用途ごとに、その用途で効く決まりを書かせる', () => {
    const base = chat([]);
    const words: Readonly<Record<'research' | 'learn' | 'story' | 'game', readonly string[]>> = {
      research: ['source', 'confidence', 'disagree'],
      learn: ['current level', 'hint before the full answer', 'practice task'],
      story: ['concrete want', 'differ in kind', 'Never deciding'],
      game: ['success or failure', 'real', 'decision every turn'],
    };
    for (const [use, list] of Object.entries(words)) {
      const text = consultContextText(base, use as keyof typeof words);
      for (const word of list) expect(text).toContain(word);
    }
  });

  it('段を書かせるときは、段の終わりの状態を次の段の始まりにつながる形で書かせる', () => {
    const guide = {
      use: 'story' as const,
      title: '',
      visible: '',
      guide: '',
      outline: true,
    };
    const text = consultContextText(chat([]), 'story', guide);
    expect(text).toContain('leads into the beginning of the next step');
  });

  it('段は段の辞書にだけ書かせ、構成の項目と、段でない項目をその辞書に書くことを断る', () => {
    const guide = {
      use: 'story' as const,
      title: '',
      visible: '',
      guide: '',
      outline: true,
    };
    const text = consultContextText(chat([]), 'story', guide);
    expect(text).toContain('Write the outline only as dictionary entries');
    expect(text).toContain('Never put outline steps into prompt items or card fields');
    expect(text).toContain('"enabled": true only on the first step');
    expect(text).toContain('every time (premise, setting, way of writing) goes into prompt items');
    expect(text).toContain('never call them 段');
  });

  it('段は案のブロックで書かせ、文字だけの段・変更は反映できないと伝える', () => {
    const guide = {
      use: 'story' as const,
      title: '',
      visible: '',
      guide: '',
      outline: true,
    };
    const text = consultContextText(chat([]), 'story', guide);
    expect(text).toContain('An outline written only as text is not applied');
    expect(text).toContain('Changes described only in text are not applied');
    expect(text).toContain('{"action": "add", "keywords": [], "constant": true');
    expect(text).toContain('The comment is shown as the title.');
  });

  it('アウトラインから開いた相談だけ、今の構成を土台にして作り直させない', () => {
    const guide = {
      use: 'story' as const,
      title: '',
      visible: '',
      guide: 'G',
      outline: true,
    };
    expect(consultContextText(chat([]), 'story', guide)).toContain('Build on them');
    expect(consultContextText(chat([]), 'story')).not.toContain('Build on them');
  });

  it('ロールプレイでは、外見の印象・役回り・呼び方・反応と、性格の短所・場面の違う会話例を書かせる', () => {
    const base = chat([]);
    const roleplay = consultContextText(base, 'roleplay');
    for (const word of ['Appearance:', 'Role:', 'Speech:', 'Reactions:', 'flaws', 'moods']) {
      expect(roleplay).toContain(word);
      expect(consultContextText(base, 'research')).not.toContain(word);
    }
  });

  it('ロールプレイでは、返答の長さと形を書かせ、最初のメッセージと会話例をその長さにそろえさせる', () => {
    const roleplay = consultContextText(chat([]), 'roleplay');
    expect(roleplay).toContain('reply length and form');
    expect(roleplay).toContain('Keep firstMessage and dialogueExamples to that same length');
  });

  it('新しく作る相談は用途の勘所を送らず、今の値と案の書き方を送る', () => {
    const blank = consultContextText(chat([]), 'blank');
    expect(blank).not.toMatch(/^Use:/mu);
    expect(blank).toContain('Current composition (JSON):');
    expect(blank).toContain('write_dictionary');
    expect(CONSULT_USES).toEqual(['blank', 'research', 'learn', 'story', 'roleplay', 'game']);
  });

  it('中身にバッククォートの並びがあっても、それより長い囲みで埋め込む', () => {
    expect(consultGreeting('Hi', 'a ```` b')).toContain('`````kisara-context');
  });
});

describe('送る名前', () => {
  it('送る文に SillyTavern を類推させる語を出さない', () => {
    const fields = {
      ...EMPTY_CHARACTER,
      name: 'K',
      mesExample: 'ex',
      firstMes: 'hi',
      postHistoryInstructions: 'P',
    };
    const prompt = cardComposition({ ...fields, lorebook: [] });
    const lorebooks = [{ id: 'b1', name: 'B', entries: [] }];
    const sent = consultGreeting(
      '',
      consultContextText(chat([], { prompt, character: fields, lorebooks }), 'roleplay'),
    );
    const words = [/lorebook/iu, /\bmesExample\b/u, /\bfirstMes\b/u, /<START>/u, /jailbreak/iu];
    for (const word of [...words, /persona(?!lity)/iu]) expect(sent).not.toMatch(word);
    expect(sent).toContain('"filledFrom":"sessionHistory"');
  });

  it('送った名前で書かれたカードの欄を、カードの欄に戻して読む。項目には番号を添えない（送ったメッセージの番号で指す）', () => {
    const read = parseEditProposal(
      'update_prompt',
      JSON.stringify({ changes: [{ target: 'card', field: 'firstMessage', content: 'Hello' }] }),
    );
    expect(read?.changes).toEqual([{ target: 'character', field: 'firstMes', content: 'Hello' }]);
    const state = consultContextText(chat([]), 'roleplay').split('Current composition (JSON):')[1];
    expect(state).not.toContain('"index"');
  });
});

describe('予約の辞書', () => {
  const step = (dictionary: string) =>
    add(dictionary, {
      keys: ['x'],
      content: 'Step',
      constant: true,
      comment: 'One',
      enabled: false,
    });

  it('# で始まる名前の辞書は、会話に足さない', () => {
    expect(apply([step('#other')]).applied).toBe(0);
    expect(apply([step('##outline')]).applied).toBe(0);
    expect(apply([step('#memory')]).applied).toBe(0);
  });

  it('予約の辞書の名前（# で始まる）を構成の項目の名前にした案は足さない', () => {
    const { next, applied } = apply([
      { target: 'newItem', name: '##outline', place: 'before', content: 'Outline' },
      { target: 'newItem', name: 'Style', place: 'before', content: 'Plain' },
    ]);
    expect(applied).toBe(1);
    expect(next.prompt.items.map((item) => item.name)).not.toContain('##outline');
  });
});
