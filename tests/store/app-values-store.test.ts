import { beforeEach, describe, expect, it } from 'vitest';

import { useAppValuesStore } from '@/store/use-app-values-store';
import { useGraphStore } from '@/store/use-graph-store';

import { node as newNode } from '../helpers/workflow';

const { setValue } = useAppValuesStore.getState();
const { undo, redo } = useGraphStore.getState();
const text = () => useAppValuesStore.getState().values.get('3')?.text;

beforeEach(() => {
  useGraphStore.getState().loadWorkflow({ nodes: [], links: [] });
  useAppValuesStore.getState().clear();
});

describe('アプリ入力の値', () => {
  it('空にすると上書きを取り消す', () => {
    setValue('3', 'text', 'hello');
    expect(useAppValuesStore.getState().values.get('3')).toEqual({ text: 'hello' });

    setValue('3', 'text', '');
    expect(useAppValuesStore.getState().values.has('3')).toBe(false);
  });

  it('グラフの手として 1 手ずつ戻し、やり直せる。同じ値は手に数えない', () => {
    setValue('3', 'text', 'a');
    setValue('3', 'text', 'b');
    setValue('3', 'text', 'b');

    expect(undo()).toBe(true);
    expect(text()).toBe('a');
    expect(redo()).toBe(true);
    expect(text()).toBe('b');
    undo();
    undo();
    expect(text()).toBeUndefined();
    expect(undo()).toBe(false);

    setValue('3', 'text', 'c');
    expect(redo()).toBe(false);
  });

  it('カードの操作と 1 つの順に戻す', () => {
    useGraphStore.getState().loadWorkflow({ nodes: [newNode(1, 'A')], links: [] });
    const title = () => useGraphStore.getState().workflow?.nodes[0]?.title;
    setValue('3', 'text', 'a');
    useGraphStore.getState().setTitle(1, 'メモ');
    setValue('3', 'text', 'b');

    undo();
    expect([text(), title()]).toEqual(['a', 'メモ']);
    undo();
    expect([text(), title()]).toEqual(['a', undefined]);
    undo();
    expect(text()).toBeUndefined();
  });
});

describe('未保存の印', () => {
  it('値を変える・戻す・やり直すと印を付ける', () => {
    const dirty = (): boolean => useGraphStore.getState().dirty;

    setValue('3', 'text', 'a');
    expect(dirty()).toBe(true);

    useGraphStore.getState().markSaved('x.json', 'http://x');
    undo();
    expect(dirty()).toBe(true);

    useGraphStore.getState().markSaved('x.json', 'http://x');
    redo();
    expect(dirty()).toBe(true);
  });

  it('載せ直し（タブの切り替え・開く）では印を付けない', () => {
    useAppValuesStore.getState().restore(new Map([['3', { text: 'a' }]]));

    expect(useGraphStore.getState().dirty).toBe(false);
  });
});
