// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SideColumn } from '@/components/ui/side-column';
import type { SideColumnKit } from '@/components/ui/side-column-kit';
import { NARROW_SCREEN_QUERY } from '@/lib/media-query';
import { useSettingsStore } from '@/store/use-settings-store';

import { stubMediaQuery } from '../helpers/dom';

function Editor(): React.ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        編集
      </button>
      {open ? createPortal(<input aria-label="打ちかけ" />, document.body) : null}
    </>
  );
}

const kit: SideColumnKit = {
  label: '列',
  dockable: false,
  sections: [{ value: 'a', label: '中身' }],
  selected: 'a',
  onSelect: () => undefined,
  renderRailIcon: () => null,
  renderContent: () => <Editor />,
};

const draft = (): HTMLInputElement | null => screen.queryByRole('textbox', { name: '打ちかけ' });

function type(text: string): void {
  fireEvent.click(screen.getByRole('button', { name: '編集' }));
  const field = draft();
  if (field !== null) fireEvent.change(field, { target: { value: text } });
}

const openDrawer = (): void => {
  fireEvent.click(screen.getByRole('button', { name: '中身' }));
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useSettingsStore.getState().setSidePanelCollapsed(false);
});

describe('引き出しの中から開いたダイアログ', () => {
  it('中を押しても、中で Esc を押しても、引き出しごと消えない。外を押せば引っ込む', () => {
    stubMediaQuery(NARROW_SCREEN_QUERY, true);
    render(<SideColumn kit={kit} />);
    openDrawer();
    type('途中');
    const field = draft();
    expect(field).not.toBeNull();
    if (field === null) return;
    fireEvent.pointerDown(field);
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(draft()?.value).toBe('途中');

    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('region', { name: '中身' })).toBeNull();
  });

  it('引き出しの中で Esc を押すと引っ込む', () => {
    stubMediaQuery(NARROW_SCREEN_QUERY, true);
    render(<SideColumn kit={kit} />);
    openDrawer();
    fireEvent.keyDown(screen.getByRole('button', { name: '編集' }), { key: 'Escape' });
    expect(screen.queryByRole('region', { name: '中身' })).toBeNull();
  });
});

describe('画面の幅が 768px をまたいだとき', () => {
  it('狭い画面で開いたダイアログは、広げてから戻しても打ちかけのまま残る', () => {
    stubMediaQuery(NARROW_SCREEN_QUERY, true);
    const view = render(<SideColumn kit={kit} />);
    openDrawer();
    type('途中');
    stubMediaQuery(NARROW_SCREEN_QUERY, false);
    view.rerender(<SideColumn kit={{ ...kit }} />);
    expect(screen.getByRole('complementary')).toBeDefined();
    expect(draft()?.value).toBe('途中');
    stubMediaQuery(NARROW_SCREEN_QUERY, true);
    view.rerender(<SideColumn kit={{ ...kit }} />);
    expect(draft()?.value).toBe('途中');
  });

  it('広い画面で開いたダイアログは、狭めても残る。列は見せず、引き出しを閉じたら中身を外す', () => {
    stubMediaQuery(NARROW_SCREEN_QUERY, false);
    const view = render(<SideColumn kit={kit} />);
    type('途中');
    stubMediaQuery(NARROW_SCREEN_QUERY, true);
    view.rerender(<SideColumn kit={{ ...kit }} />);
    expect(draft()?.value).toBe('途中');
    expect(screen.queryByRole('region', { name: '中身' })).toBeNull();
    openDrawer();
    expect(draft()?.value).toBe('途中');
    fireEvent.pointerDown(document.body);
    expect(draft()).toBeNull();
  });
});
