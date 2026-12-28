// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TourGuide } from '@/components/ui/tour-guide';
import { t } from '@/i18n';
import { useTabsStore } from '@/store/use-tabs-store';
import { useTourStore, type TourDefinition } from '@/store/use-tour-store';

import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { tourBubble as bubble } from '../helpers/tour';

const TOUR: TourDefinition = {
  id: 'sample',
  steps: [
    { target: 'name', title: 'common.save', body: 'common.ok', advanceOn: 'change' },
    { target: 'later', body: 'common.cancel', side: 'right' },
  ],
};

function Page(): React.ReactElement {
  return (
    <>
      <button type="button">opener</button>
      <input aria-label="name" data-tour="name" />
      <TourGuide />
    </>
  );
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>('button', { name });
}

function outline(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-tour-outline]');
}

async function startTour(tour: TourDefinition = TOUR): Promise<void> {
  await act(async () => {
    useTourStore.getState().start(tour);
    await Promise.resolve();
  });
}

beforeEach(() => {
  useTourStore.getState().end();
});

afterEach(() => {
  act(() => useTourStore.getState().end());
  cleanup();
});

describe('TourGuide', () => {
  it('動いていなければ何も出さない', () => {
    render(<Page />);
    expect(bubble()).toBeNull();
    expect(outline()).toBeNull();
  });

  it('指した要素に点線の枠と吹き出しを出し、段の番号と文言を並べる', async () => {
    render(<Page />);
    await startTour();
    await waitFor(() => expect(bubble()).not.toBeNull());
    expect(outline()).not.toBeNull();
    expect(bubble()?.textContent).toContain(t('tour.progress', { current: 1, total: 2 }));
    expect(bubble()?.textContent).toContain(t('common.save'));
    expect(bubble()?.textContent).toContain(t('common.ok'));
    expect(button(t('tour.back')).disabled).toBe(true);
    expect(button(t('tour.forward')).disabled).toBe(false);
    const popups = [bubble(), outline()].map((popup) => popup?.closest<HTMLElement>('.z-50'));
    expect(popups.map((popup) => popup?.style.position)).toEqual(['fixed', 'fixed']);
    expect(screen.queryByRole('button', { name: t('tour.perform') })).toBeNull();
    expect(button(t('tour.next'))).toBeTruthy();
  });

  it('> で次の段、< で前の段へ移る（最後の段の > は押せない）', async () => {
    render(<Page />);
    await startTour({
      id: 'arrows',
      steps: [
        { target: 'name', body: 'common.ok' },
        { target: 'name', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    fireEvent.click(button(t('tour.forward')));
    expect(useTourStore.getState().index).toBe(1);
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.cancel')));
    expect(button(t('tour.forward')).disabled).toBe(true);
    fireEvent.click(button(t('tour.back')));
    expect(useTourStore.getState().index).toBe(0);
  });

  it('押すと進む段の「実行」は指す要素を押し、ボタンで移った扱いで次の段へ進む', async () => {
    const onClick = vi.fn();
    render(
      <>
        <button type="button" data-tour="press" onClick={onClick}>
          press
        </button>
        <TourGuide />
      </>,
    );
    await startTour({
      id: 'press',
      steps: [
        { target: 'press', body: 'common.ok', advanceOn: 'click' },
        { target: 'press', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    await act(async () => {
      fireEvent.click(button(t('tour.perform')));
      await Promise.resolve();
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(useTourStore.getState().index).toBe(1));
    expect(useTourStore.getState().entry).toBe('button');
  });

  it('action の「実行」は手続きを待ってから進み、失敗したら段に留まる', async () => {
    const done = vi.fn(() => Promise.resolve());
    const failed = vi.fn(() => Promise.reject(new Error('no target')));
    render(<Page />);
    await startTour({
      id: 'actions',
      steps: [
        { target: 'name', body: 'common.ok', action: done },
        { target: 'name', body: 'common.cancel', action: failed },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    fireEvent.click(button(t('tour.perform')));
    await waitFor(() => expect(useTourStore.getState().index).toBe(1));
    expect(done).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.cancel')));
    await act(async () => {
      fireEvent.click(button(t('tour.perform')));
      await Promise.resolve();
    });
    expect(failed).toHaveBeenCalledTimes(1);
    expect(useTourStore.getState().index).toBe(1);
    expect(useTourStore.getState().tour).not.toBeNull();
  });

  it('指す要素が無い間は出さずに待ち、現れたら出す', async () => {
    render(<Page />);
    await startTour();
    fireEvent.click(await screen.findByRole('button', { name: t('tour.next') }));
    await waitFor(() => expect(bubble()).toBeNull());
    expect(useTourStore.getState().index).toBe(1);

    const later = document.createElement('div');
    later.dataset.tour = 'other later';
    act(() => document.body.append(later));
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.cancel')));
    expect(screen.getByRole('button', { name: t('tour.done') })).toBeTruthy();
    later.remove();
  });

  it('指した要素の上の操作で次の段へ進み、焦点は要素に残す', async () => {
    render(<Page />);
    await startTour();
    await waitFor(() => expect(bubble()).not.toBeNull());
    const input = screen.getByRole('textbox', { name: 'name' });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: 'x' } });
    expect(useTourStore.getState().index).toBe(1);
    expect(useTourStore.getState().entry).toBe('target');
    expect(document.activeElement).toBe(input);
  });

  it('段を出すときに prepare を 1 回呼び、戻るで出し直したときも呼ぶ', async () => {
    const prepare = vi.fn();
    render(<Page />);
    await startTour({
      id: 'prepared',
      steps: [
        { target: 'name', body: 'common.ok', prepare },
        { target: 'name', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    expect(prepare).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: t('tour.next') }));
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.cancel')));
    expect(prepare).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: t('tour.back') }));
    await waitFor(() => expect(prepare).toHaveBeenCalledTimes(2));
  });

  it('外を押しても続け、Esc で終える', async () => {
    render(<Page />);
    await startTour();
    await waitFor(() => expect(bubble()).not.toBeNull());
    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    fireEvent.click(document.body);
    expect(useTourStore.getState().tour).not.toBeNull();

    fireEvent.keyDown(bubble() ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(useTourStore.getState().tour).toBeNull());
  });

  it('× で終え、始める前の焦点へ戻す', async () => {
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'opener' });
    act(() => opener.focus());
    await startTour();
    fireEvent.click(await screen.findByRole('button', { name: t('tour.close') }));
    expect(useTourStore.getState().tour).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});

describe('タブへの結び付け', () => {
  const SCOPED: TourDefinition = {
    id: 'scoped',
    steps: [
      { target: 'name', body: 'common.ok', bind: 'own' },
      { target: 'name', body: 'common.cancel', scope: 'own' },
    ],
  };
  const original = useTabsStore.getState().selectTab;

  afterEach(() => {
    act(() => useTabsStore.setState({ selectTab: original }));
  });

  function ScopedPage(): React.ReactElement {
    return (
      <>
        <button type="button" data-tour="tab:own-tab">
          own tab
        </button>
        <input aria-label="name" data-tour="name" />
        <TourGuide />
      </>
    );
  }

  it('先へ進むときに選んでいるタブを結び付け、そのタブを選んでいる間だけ要素を指す', async () => {
    act(() => useTabsStore.setState({ activeId: 'own-tab' }));
    render(<ScopedPage />);
    await startTour(SCOPED);
    await waitFor(() => expect(bubble()).not.toBeNull());
    fireEvent.click(button(t('tour.next')));
    expect(useTourStore.getState().tabs).toEqual({ own: 'own-tab' });
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.cancel')));
  });

  it('ほかのタブを選ぶと結び付けたタブを指して戻るよう案内し、「実行」はタブを切り替えるだけ', async () => {
    const selectTab = vi.fn();
    act(() => useTabsStore.setState({ activeId: 'own-tab', selectTab }));
    render(<ScopedPage />);
    await startTour(SCOPED);
    await waitFor(() => expect(bubble()).not.toBeNull());
    fireEvent.click(button(t('tour.next')));
    act(() => useTabsStore.setState({ activeId: 'other-tab' }));

    await waitFor(() => expect(bubble()?.textContent).toContain(t('tour.returnToTab')));
    await act(async () => {
      fireEvent.click(button(t('tour.perform')));
      await Promise.resolve();
    });
    expect(selectTab).toHaveBeenCalledWith('own-tab');
    expect(useTourStore.getState().index).toBe(1);
  });

  it('始め直すと結び付けを忘れる', async () => {
    act(() => useTabsStore.setState({ activeId: 'own-tab' }));
    render(<ScopedPage />);
    await startTour(SCOPED);
    await waitFor(() => expect(bubble()).not.toBeNull());
    fireEvent.click(button(t('tour.next')));
    await startTour(SCOPED);
    expect(useTourStore.getState().tabs).toEqual({});
  });
});

describe('漏れ', () => {
  it('始めて終えるのを繰り返しても、吹き出しを残さない', async () => {
    const leak = leakWatch();
    render(<Page />);
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      await startTour();
      await waitFor(() => expect(bubble()).not.toBeNull());
      leak.watch(bubble() ?? {});
      leak.watch(outline() ?? {});
      await act(async () => {
        useTourStore.getState().end();
        await Promise.resolve();
      });
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});
