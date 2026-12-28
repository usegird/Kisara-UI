// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WidgetControl } from '@/components/comfy/flow/WidgetControl';
import type { NodeRow } from '@/graph/rows';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useGraphStore } from '@/store/use-graph-store';

import { nodeRow } from '../helpers/views';

const FIELD = { target: { kind: 'node', nodeId: 1, classType: 'A' } } as const;
const text = (multiline: boolean): NodeRow =>
  nodeRow({ ...FIELD, name: 'v', label: 'v', type: 'STRING', widgetName: 'v', multiline });
const integer: NodeRow = nodeRow({
  ...FIELD,
  name: 'v',
  label: 'v',
  type: 'INT',
  widgetName: 'v',
  multiline: false,
  number: { integer: true, step: 1, min: 1, max: 100, round: null },
});

const { setValue } = useAppValuesStore.getState();
const saved = (): unknown => useAppValuesStore.getState().values.get('1')?.v;

function Field({ row }: { readonly row: NodeRow }): React.ReactElement {
  const value = useAppValuesStore((state) => state.values.get('1')?.v) ?? '';
  return (
    <WidgetControl row={row} value={value} onCommit={(_row, next) => setValue('1', 'v', next)} />
  );
}

const press = (key: string): boolean =>
  fireEvent.keyDown(screen.getByLabelText('v'), { key, ctrlKey: true });
const type = (value: string): void => {
  fireEvent.change(screen.getByLabelText('v'), { target: { value } });
};
const shown = (): string => screen.getByLabelText<HTMLInputElement>('v').value;

beforeEach(() => {
  useAppValuesStore.getState().clear();
  useGraphStore.getState().loadWorkflow({ nodes: [], links: [] });
});

afterEach(() => {
  cleanup();
  useAppValuesStore.getState().clear();
  useGraphStore.getState().clear();
});

describe('欄の中の Ctrl+Z', () => {
  it('複数行の欄では、確定した後もブラウザに任せる', () => {
    setValue('1', 'v', 'a');
    render(<Field row={text(true)} />);
    expect(press('z')).toBe(true);
    expect(saved()).toBe('a');
  });

  it('1 行の文字の欄は、打ちかけの間だけブラウザに任せ、確定した値は 1 手戻す', () => {
    setValue('1', 'v', 'a');
    render(<Field row={text(false)} />);
    type('ab');
    expect(press('z')).toBe(true);
    expect(saved()).toBe('a');
    type('a');
    expect(press('z')).toBe(false);
    expect(saved()).toBeUndefined();
    expect(press('y')).toBe(false);
    expect(shown()).toBe('a');
  });

  it('数値の欄の打ちかけは確定してから戻し、やり直せる', () => {
    setValue('1', 'v', 5);
    render(<Field row={integer} />);
    type('8');
    expect(press('z')).toBe(false);
    expect([saved(), shown()]).toEqual([5, '5']);
    press('y');
    expect([saved(), shown()]).toEqual([8, '8']);
  });

  it('数値の欄の受け取れない打ちかけは捨てるだけで、前の手まで戻さない', () => {
    setValue('1', 'v', 5);
    render(<Field row={integer} />);
    type('999');
    press('z');
    expect([saved(), shown()]).toEqual([5, '5']);
  });
});
