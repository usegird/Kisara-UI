// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChatImageLayout } from '@/components/llm/workspace/ChatImageLayout';
import { currentImageFrame } from '@/components/llm/workspace/use-image-frame';
import { t } from '@/i18n';
import { useAvatarsStore } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { chat, chatMessage, outlineBook } from '../helpers/llm';

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x');
  useAvatarsStore.setState({
    avatars: {
      a1: {
        id: 'a1',
        name: 'A',
        image: new Blob(['a1'], { type: 'image/png' }),
        hash: 'a1',
        createdAt: 0,
      },
    },
    loaded: true,
  });
  useChatStore.setState({ chats: { c1: chat([], { imageId: 'a1' }) } });
  useSettingsStore.setState({
    chatImagePlace: 'right',
    chatChoicePlace: 'right',
    chatImageFocusX: 50,
    chatImageFocusY: 0,
  });
});

afterEach(() => {
  cleanup();
});

describe('左右のアバターとログ', () => {
  it('画像のある左右の置き場では、ログの内側に列の余白を取る（スクロールバーは外枠の端）', () => {
    const { container } = render(
      <ChatImageLayout chatId="c1" log={<div role="log" />} composer={<div />} />,
    );
    const outer = container.querySelector('[style*="--chat-col-l"]');
    expect(outer?.className).toContain('--chat-pad-r');
    expect(
      screen.getByRole('log').contains(screen.getByRole('group', { name: 'プリセットの画像' })),
    ).toBe(false);
  });

  it('本文の幅は列を除いた幅と 48rem の小さい方で、真ん中から列に掛からない所まで寄せる', () => {
    const classOf = (prefix: string): string =>
      document
        .querySelector('[style*="--chat-col-l"]')
        ?.className.split(/\s+/u)
        .find((name) => name.startsWith(prefix)) ?? '';
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    expect(classOf('md:[--chat-c:')).toContain('min(48rem,100cqw_-_var(--chat-a-l)');
    expect(classOf('md:[--chat-pad-l:')).toContain('clamp(var(--chat-a-l)');
    expect(classOf('[--chat-a-l:')).toBe('[--chat-a-l:0px]');
    expect(classOf('[--chat-a-r:')).toContain('var(--chat-col-r)');
    cleanup();
    useChatStore.setState({
      chats: { c1: { ...chat([], { imageId: 'a1' }), choiceArea: 'open' } },
    });
    useSettingsStore.setState({ chatChoicePlace: 'left' });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    expect(classOf('[--chat-a-l:')).toContain('var(--chat-col-l)');
    expect(classOf('[--chat-a-r:')).toContain('var(--chat-col-r)');
  });

  it('何も置かない列は場所を取らず、選択肢の場所を出せばその側に列を作る', () => {
    const outerClass = (): string =>
      document.querySelector('[style*="--chat-col-l"]')?.className ?? '';
    useChatStore.setState({ chats: { c1: chat([]) } });
    useSettingsStore.setState({ chatImagePlace: 'left', chatChoicePlace: 'left' });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    expect(outerClass()).toContain('[--chat-a-l:0px]');
    cleanup();
    useChatStore.setState({ chats: { c1: { ...chat([]), choiceArea: 'open' } } });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    expect(outerClass()).toContain('[--chat-a-l:calc(');
    expect(outerClass()).toContain('[--chat-a-r:0px]');
    expect(screen.getByRole('separator', { name: /左右の列/u })).toBeTruthy();
  });

  it('辞書のダイアログはテンプレートと別の、辞書ごとの置き場に置き、その側に列を作る', () => {
    const outerClass = (): string =>
      document.querySelector('[style*="--chat-col-l"]')?.className ?? '';
    const book = { ...outlineBook(['One']), dialog: { place: 'left' as const } };
    useChatStore.setState({
      chats: { c1: { ...chat([]), choiceArea: 'open', lorebooks: [book] } },
    });
    useSettingsStore.setState({ chatChoicePlace: 'right' });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    expect(outerClass()).toContain('[--chat-a-l:calc(');
    expect(outerClass()).toContain('[--chat-a-r:calc(');
    expect(
      screen.getByRole('button', { name: t('llm.choice.bookMove', { name: 'Outline' }) }),
    ).toBeTruthy();
  });

  it('列の幅は左右で別の設定で、アバターの幅と別。境目の左右の矢印キーでその列だけを変える', () => {
    useChatStore.setState({ chats: { c1: { ...chat([]), choiceArea: 'open' } } });
    useSettingsStore.setState({
      chatImageWidth: 200,
      chatLeftWidth: 280,
      chatRightWidth: 320,
      chatChoicePlace: 'right',
    });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const outer = document.querySelector<HTMLElement>('[style*="--chat-col-l"]');
    expect(outer?.style.getPropertyValue('--chat-col-r')).toContain('320px');
    expect(outer?.style.getPropertyValue('--chat-col-l')).toContain('280px');
    fireEvent.keyDown(screen.getByRole('separator', { name: /左右の列/u }), { key: 'ArrowLeft' });
    expect(useSettingsStore.getState().chatRightWidth).toBeGreaterThan(320);
    expect(useSettingsStore.getState().chatLeftWidth).toBe(280);
    expect(useSettingsStore.getState().chatImageWidth).toBe(200);
    cleanup();
    useSettingsStore.setState({ chatChoicePlace: 'top', chatImagePlace: 'background' });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const top = document.querySelector<HTMLElement>('[style*="--chat-col-l"]');
    expect(top?.className).toContain('[--chat-a-r:0px]');
  });

  it('上下の置き場は場所を取る（重ねない）', () => {
    for (const place of ['top', 'aboveInput'] as const) {
      useSettingsStore.setState({ chatImagePlace: place });
      render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
      const frame = screen.getByRole('group', { name: 'プリセットの画像' });
      expect(frame.closest('.h-0')).toBeNull();
      expect(frame.closest('.absolute')).toBeNull();
      expect(frame.parentElement?.className).toContain('--chat-pad-r');
      expect(frame.parentElement?.className).toContain('--chat-pad-l');
      cleanup();
    }
  });

  it('画像が無ければ、どの置き場にも枠を置かない', () => {
    useChatStore.setState({ chats: { c1: chat([]) } });
    for (const place of ['left', 'right', 'top', 'aboveInput', 'background'] as const) {
      useSettingsStore.setState({ chatImagePlace: place });
      render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
      expect(screen.queryByRole('group', { name: 'プリセットの画像' })).toBeNull();
      cleanup();
    }
  });

  it('画像の上で回したホイールはログを送る', () => {
    render(<ChatImageLayout chatId="c1" log={<div role="log" />} composer={<div />} />);
    const log = screen.getByRole('log');
    const scrollBy = vi.fn();
    log.scrollBy = scrollBy;
    fireEvent.wheel(screen.getByRole('group', { name: 'プリセットの画像' }), { deltaY: 120 });
    expect(scrollBy).toHaveBeenCalledWith({ top: 120, left: 0 });
  });
});

describe('落とし先の枠', () => {
  it('左右の枠は両脇の余白、ほかは会話の欄に置き、幅を要素に直接持つ（クラスが効かなくても固まらない）', () => {
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const boxes = [...document.querySelectorAll('.border-dashed.rounded-lg')].map(
      (zone) => zone.parentElement,
    );
    const [left, center, right] = [...new Set(boxes)];
    expect(left?.style.flex).toContain('var(--chat-pad-l, 0px)');
    expect(right?.style.flex).toContain('var(--chat-pad-r, 0px)');
    expect(center?.style.flex).toContain('46rem');
    expect(center?.children).toHaveLength(3);
    expect(left?.firstElementChild?.className).toContain('top-column-top');
    expect(right?.firstElementChild?.className).toContain('top-column-top');
  });
});

describe('LLM の選択肢の置き場', () => {
  it('テンプレートを出していなくても、自分の置き場の列に別のダイアログで出す', () => {
    const reply = chatMessage('a1', 'assistant', ['A hall.']);
    const candidate = { ...reply.candidates[0]!, offered: { options: ['Left', 'Right'] } };
    useChatStore.setState({
      chats: {
        c1: chat([chatMessage('u1', 'user', ['hi']), { ...reply, candidates: [candidate] }]),
      },
    });
    useSettingsStore.setState({ chatOfferedPlace: 'left', chatImagePlace: 'background' });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    expect(screen.getByRole('region', { name: t('llm.choice.offered') })).toBeTruthy();
    expect(screen.queryByRole('region', { name: t('llm.choice.templates') })).toBeNull();
    const outer = document.querySelector('[style*="--chat-col-l"]');
    expect(outer?.className).toContain('--chat-pad-l');
    useSettingsStore.setState({ chatOfferedPlace: 'right', chatImagePlace: 'right' });
  });
});

describe('アバターの中央点', () => {
  it('画像に焦点を当てて矢印キーで 5% ずつ動かし、端で止める。名前に今の中央点を含める', () => {
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const image = screen.getByRole('img', { name: /中央点（横 50%・縦 0%/ });
    expect(image.tabIndex).toBe(0);

    fireEvent.keyDown(image, { key: 'ArrowRight' });
    fireEvent.keyDown(image, { key: 'ArrowUp' });
    expect(useAvatarsStore.getState().avatars.a1?.frame).toMatchObject({ focusX: 55, focusY: 0 });
    expect(useSettingsStore.getState().chatImageFocusX).toBe(50);
    expect(screen.getByRole('img', { name: /中央点（横 55%・縦 0%/ })).toBeTruthy();
  });
});

describe('画像ごとの枠', () => {
  it('画像が枠を持てばその大きさで出し、高さを変えると画像に書く（設定は変えない）', () => {
    const a1 = useAvatarsStore.getState().avatars.a1!;
    useAvatarsStore.setState({
      avatars: { a1: { ...a1, frame: { width: 280, height: 420, focusX: 50, focusY: 50 } } },
    });
    useSettingsStore.setState({ chatImageWidth: 300, chatImageHeight: 400 });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const [edge] = screen.getAllByRole('separator', { name: /280 × 420/u });
    fireEvent.keyDown(edge!, { key: 'ArrowUp' });
    expect(useAvatarsStore.getState().avatars.a1?.frame?.height).toBeGreaterThan(420);
    expect(useSettingsStore.getState().chatImageHeight).toBe(400);
  });
});

const shownFrame = () => currentImageFrame('c1');

describe('アバターの高さの境目', () => {
  it('横の境目だけを置き（枠の幅いっぱい）、上下の矢印キーで高さを変える', () => {
    useSettingsStore.setState({
      chatImagePlace: 'right',
      chatImageWidth: 300,
      chatImageHeight: 400,
    });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const edges = screen.getAllByRole('separator', { name: /300 × 400/u });
    expect(edges.map((edge) => edge.getAttribute('aria-orientation'))).toEqual(['horizontal']);
    const [heightEdge] = edges;
    expect(heightEdge?.className).toContain('inset-x-0');
    fireEvent.keyDown(heightEdge!, { key: 'ArrowLeft' });
    expect(shownFrame().width).toBe(300);
    fireEvent.keyDown(heightEdge!, { key: 'ArrowUp' });
    expect(shownFrame().height).toBeGreaterThan(400);
  });

  it('上下に置いたときは、枠の左右の辺の縦の境目で幅を変える（両側へ広がる）', () => {
    useSettingsStore.setState({ chatImagePlace: 'top', chatImageWidth: 300, chatImageHeight: 400 });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const edges = screen.getAllByRole('separator', { name: /300 × 400/u });
    const widthEdges = edges.filter((edge) => edge.getAttribute('aria-orientation') === 'vertical');
    expect(widthEdges).toHaveLength(2);
    const [left, right] = widthEdges;
    fireEvent.keyDown(right!, { key: 'ArrowRight' });
    const wider = shownFrame().width;
    expect(wider).toBeGreaterThan(300);
    fireEvent.keyDown(left!, { key: 'ArrowLeft' });
    expect(shownFrame().width).toBeGreaterThan(wider);
    fireEvent.keyDown(left!, { key: 'ArrowUp' });
    expect(shownFrame().height).toBe(400);
  });
});

describe('上下のアバターの幅の上限', () => {
  it('境目で広げても会話の欄の幅で止め、超える値を持っていれば出している幅から動かす', () => {
    useSettingsStore.setState({ chatImagePlace: 'top', chatImageWidth: 300, chatImageHeight: 400 });
    render(<ChatImageLayout chatId="c1" log={<div />} composer={<div />} />);
    const row = screen.getByRole('group', { name: 'プリセットの画像' }).parentElement;
    if (row === null) throw new Error('no row');
    Object.defineProperty(row, 'clientWidth', { value: 310 });
    const edge = (): HTMLElement => {
      const found = screen
        .getAllByRole('separator')
        .filter((item) => item.getAttribute('aria-orientation') === 'vertical')[1];
      if (found === undefined) throw new Error('no edge');
      return found;
    };
    fireEvent.keyDown(edge(), { key: 'ArrowRight' });
    expect(shownFrame().width).toBe(310);

    act(() => {
      useAvatarsStore.getState().setFrame('a1', { ...shownFrame(), width: 900 });
    });
    fireEvent.keyDown(edge(), { key: 'ArrowLeft' });
    expect(shownFrame().width).toBeLessThan(310);
  });
});
