import { describe, expect, it } from 'vitest';

import { applyEdit, editTargetOf, type EditChange, type EditTarget } from '@/chat/prompt-edit';
import { changeTextsOf, revertEdit } from '@/chat/prompt-edit-steps';

import { chat } from '../helpers/llm';

let serial = 0;
const context = {
  newId: () => `new-${String((serial += 1))}`,
  lorebookName: 'Notes',
  itemIdAt: () => 'rules',
};

const apply = (target: EditTarget, ...changes: EditChange[]) =>
  applyEdit(target, { title: 'T', changes }, context);

const entry = (action: 'add' | 'update' | 'remove', comment: string, content: string) =>
  ({
    target: 'dictionary',
    scope: 'chat',
    dictionary: 'Places',
    action,
    entry: null,
    current: comment,
    ...(action === 'remove' ? {} : { comment, content }),
  }) as const satisfies EditChange;

const message = (content: string, find: string | null = null): EditChange => ({
  target: 'message',
  index: 2,
  head: '',
  find,
  content,
});

const rulesOf = (target: EditTarget): string | undefined =>
  target.prompt.items.find((item) => item.id === 'rules')?.content;
const entriesOf = (target: EditTarget) =>
  target.lorebooks?.[0]?.entries.map((item) => `${item.comment}: ${item.content}`);

describe('元に戻す', () => {
  it('足す・直す・消すをまとめて戻すと、当てる前と同じ中身になる', () => {
    const start = apply(
      editTargetOf(chat()),
      message('Rules'),
      entry('add', 'Port', 'Old port'),
      entry('add', 'Hill', 'A hill'),
      entry('add', 'Well', 'A well'),
    ).next;
    const removed: EditChange = { target: 'removeMessage', index: 2, head: '', find: null };
    const { next, steps } = apply(
      start,
      { target: 'newItem', name: 'Tone', place: 'before', content: 'Calm' },
      { target: 'character', field: 'scenario', content: 'Rain' },
      { target: 'prefill', content: 'Well,' },
      entry('update', 'Port', 'New port'),
      entry('remove', 'Hill', ''),
      message('Changed'),
      removed,
    );
    expect(rulesOf(next)).toBeUndefined();
    expect(entriesOf(next)).toEqual(['Port: New port', 'Well: A well']);
    expect(revertEdit(next, steps)).toEqual(start);
  });

  it('足した辞書は、ほかの項目が無ければ外し、後から足した項目があれば残す', () => {
    const start = editTargetOf(chat());
    const first = apply(start, entry('add', 'Port', 'A port'));
    expect(revertEdit(first.next, first.steps).lorebooks).toBeUndefined();
    const second = apply(first.next, entry('add', 'Hill', 'A hill'));
    expect(entriesOf(revertEdit(second.next, first.steps))).toEqual(['Hill: A hill']);
  });

  it('後から別の所にした直しは残す。消えた項目は戻さない', () => {
    const first = apply(editTargetOf(chat()), message('Rules'), entry('add', 'Port', 'A port'));
    const later = apply(first.next, { target: 'prefill', content: 'Mine' }).next;
    const emptied = { ...later, lorebooks: later.lorebooks?.map((b) => ({ ...b, entries: [] })) };
    const reverted = revertEdit(emptied, first.steps);
    expect(rulesOf(reverted)).toBe('');
    expect(reverted.prompt.prefill.content).toBe('Mine');
  });
});

describe('変更前と変更後の本文', () => {
  const start = apply(
    editTargetOf(chat()),
    message('Be brief and kind.'),
    entry('add', 'Port', 'Old port'),
  ).next;
  const textsOf = (change: EditChange) => changeTextsOf(change, apply(start, change).steps[0]);

  it('全体を替えたら項目の本文、一部なら替えた文どうし、辞書は項目の本文', () => {
    expect(textsOf(message('Be long.'))).toEqual({
      before: 'Be brief and kind.',
      after: 'Be long.',
    });
    expect(textsOf(message('short', 'brief'))).toEqual({ before: 'brief', after: 'short' });
    expect(textsOf(entry('update', 'Port', 'New port'))).toEqual({
      before: 'Old port',
      after: 'New port',
    });
  });

  it('足したら変更後だけ、消したら変更前だけ、控えが無ければ案の本文だけ', () => {
    expect(textsOf(entry('add', 'Hill', 'A hill'))).toEqual({ before: null, after: 'A hill' });
    expect(textsOf(entry('remove', 'Port', ''))).toEqual({ before: 'Old port', after: null });
    expect(changeTextsOf(message('Be long.'), undefined)).toEqual({
      before: null,
      after: 'Be long.',
    });
  });
});
