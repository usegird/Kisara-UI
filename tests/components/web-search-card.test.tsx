// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WebSearchSettings } from '@/components/llm/side-panel/WebSearchSettings';
import { useSettingsStore } from '@/store/use-settings-store';
import { useWebSearchStore } from '@/store/use-web-search-store';

afterEach(() => {
  cleanup();
  useSettingsStore.setState({ webSearchOn: false });
  useWebSearchStore.setState({ agreed: false });
});

beforeEach(() => {
  useSettingsStore.setState({ webSearchOn: false });
  useWebSearchStore.setState({ agreed: false });
});

const check = (): HTMLElement => screen.getByRole('checkbox', { name: 'Web 検索' });
const dialog = (): HTMLElement | null =>
  screen.queryByRole('alertdialog', { name: 'Web 検索を有効にしますか？' });

describe('Web 検索のチェック', () => {
  it('初めて有効にするときは注意を出し、取りやめたら切ったまま、承諾したら有効にする', () => {
    render(<WebSearchSettings />);
    fireEvent.click(check());
    expect(dialog()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '取りやめる' }));
    expect(useSettingsStore.getState().webSearchOn).toBe(false);
    expect(useWebSearchStore.getState().agreed).toBe(false);

    fireEvent.click(check());
    fireEvent.click(screen.getByRole('button', { name: '有効にする' }));
    expect(useSettingsStore.getState().webSearchOn).toBe(true);
    expect(useWebSearchStore.getState().agreed).toBe(true);
  });

  it('切るときと、承諾した後に有効にするときは確かめない', () => {
    useSettingsStore.setState({ webSearchOn: true });
    useWebSearchStore.setState({ agreed: true });
    render(<WebSearchSettings />);
    fireEvent.click(check());
    expect(useSettingsStore.getState().webSearchOn).toBe(false);
    fireEvent.click(check());
    expect(dialog()).toBeNull();
    expect(useSettingsStore.getState().webSearchOn).toBe(true);
  });

  it('説明は OpenRouter の Web search server tool で取得する旨', () => {
    render(<WebSearchSettings />);
    expect(
      screen.getByText('OpenRouter の Web search server tool で Web の情報を取得する。'),
    ).toBeTruthy();
  });
});
