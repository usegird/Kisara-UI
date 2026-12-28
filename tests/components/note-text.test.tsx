// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RowHeading } from '@/components/comfy/flow/RowHeading';
import { WidgetControl } from '@/components/comfy/flow/WidgetControl';
import type { NodeRow } from '@/graph/rows';
import { buildNodeViews } from '@/graph/rows';
import { isInsertField } from '@/lib/insert-at-caret';

import { node } from '../helpers/workflow';

afterEach(cleanup);

const TEXT = '# 題\n\n(閉じない **太字** [公式](https://example.com)';

function noteRow(type: string, text = TEXT): NodeRow {
  const workflow = {
    nodes: [node(1, type, { inputs: [], outputs: [], widgets_values: [text] })],
    links: [],
  };
  return buildNodeViews(workflow, new Map(), { showUnlinkedNodes: true })[0]!.rows[0]!;
}

function draw(type: string, text?: string) {
  const onCommit = vi.fn();
  const { container } = render(<WidgetControl row={noteRow(type, text)} onCommit={onCommit} />);
  const field = screen.getByLabelText<HTMLTextAreaElement>('text');
  const view = (): Element | null => container.querySelector('[data-note-view]');
  return { container, field, view, onCommit };
}

describe('注記の本文', () => {
  it.each(['Note', 'MarkdownNote'])('%s: プロンプトを書くための物を持たない', (type) => {
    const { container, field, onCommit } = draw(type);
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: '(red hair)' } });

    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(field.hasAttribute('aria-autocomplete')).toBe(false);
    expect(field.className).not.toContain('border-edited');
    field.setSelectionRange(1, 4);
    fireEvent.keyDown(field, { key: 'ArrowUp', ctrlKey: true });
    fireEvent.keyDown(field, { key: 's', ctrlKey: true });
    expect(field.value).toBe('(red hair)');
    expect(onCommit).not.toHaveBeenCalled();
    expect(isInsertField(field)).toBe(false);
  });

  it.each(['Note', 'MarkdownNote'])('%s: 線を受けず、アプリ入力の印も出さない', (type) => {
    const row = noteRow(type);
    expect(row.linkable).toBe(false);

    const heading = (appInput: boolean): number => {
      const { container, unmount } = render(
        <RowHeading nodeId={1} row={{ ...row, appInput }} stacked onToggleAppInput={vi.fn()} />,
      );
      const count = container.querySelectorAll('button').length;
      unmount();
      return count;
    };
    expect([heading(false), heading(true)]).toEqual([0, 1]);
  });

  it('Note は書式にせず、文字のまま出す', () => {
    expect(draw('Note').view()).toBeNull();
  });
});

describe('Markdown の注記', () => {
  it('書き換えていない間は書式で出し、焦点を当てると文字に、離れると書式に戻す', async () => {
    const { field, view, onCommit } = draw('MarkdownNote');
    expect((await screen.findByRole('heading', { name: '題' })).tagName).toBe('H3');
    expect(view()?.querySelector('strong')?.textContent).toBe('太字');

    fireEvent.focus(field);
    expect(view()).toBeNull();
    fireEvent.change(field, { target: { value: '# 新しい題' } });
    fireEvent.blur(field);

    expect(onCommit).toHaveBeenCalledWith(expect.anything(), '# 新しい題');
    expect(await screen.findByRole('heading', { name: '新しい題' })).toBeTruthy();
  });

  it('本文を押すと書き換えに入り、リンクを押しても入らない', async () => {
    const { field } = draw('MarkdownNote');
    const link = await screen.findByRole('link', { name: '公式' });

    fireEvent.click(link);
    expect(document.activeElement).not.toBe(field);
    fireEvent.click(screen.getByRole('heading', { name: '題' }));
    expect(document.activeElement).toBe(field);
  });

  it('空の本文は欄のまま出す', () => {
    expect(draw('MarkdownNote', '').view()).toBeNull();
  });
});
