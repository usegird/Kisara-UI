import { cva } from 'class-variance-authority';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { WidgetAppearance } from '@/components/comfy/flow/widget-style';
import { braceSpansOf, type BraceSpan } from '@/graph/prompt-braces';
import { unmatchedBracketsOf, type BracketMemory } from '@/graph/prompt-bracket-match';
import { commentRangesOf, toBlankedComments, type CommentRange } from '@/graph/prompt-comments';
import { cn } from '@/lib/utils';

const OVERLAY_CLASS = `pointer-events-none absolute inset-0 overflow-y-auto select-none
  whitespace-pre-wrap break-words border-transparent bg-transparent text-transparent
  [scrollbar-color:transparent_transparent]`;

const BAR_OFFSET = 7;
const BAR_PITCH = 2;
const MAX_BARS = 4;
const PIPE_GAP = 6;

const commentDim = cva('', {
  variants: { appearance: { box: 'bg-background/50', underline: 'bg-card/50' } },
});

const BAR_CLASS = 'absolute w-px bg-muted-foreground/70';

const UNMATCHED_GLYPH_CLASS = 'text-destructive';

const ZERO_WIDTH_SPACE = '​';

const NEWLINE = '\n';

interface Bar {
  readonly key: string;
  readonly left: number;
  readonly top: number;
  readonly height: number;
}

interface Range {
  readonly key: string;
  readonly depth: number;
  readonly top: number;
  readonly bottom: number;
  readonly cuts: readonly number[];
}

interface BraceBarsProps {
  readonly text: string;
  readonly fieldClassName: string;
  readonly appearance: WidgetAppearance;
}

export function BraceBars({
  text,
  fieldClassName,
  appearance,
}: BraceBarsProps): React.ReactElement {
  const overlay = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [bars, setBars] = useState<readonly Bar[]>([]);

  const measure = (): void => {
    const element = content.current;
    if (element === null) return;
    const next = barsOf(element);
    setBars((current) => (sameBars(current, next) ? current : next));
  };

  useEffect(() => {
    const element = overlay.current;
    const field = element?.previousElementSibling;
    if (element === null || !(field instanceof HTMLTextAreaElement)) return undefined;
    const follow = (): void => {
      element.scrollTop = field.scrollTop;
    };
    field.addEventListener('scroll', follow);
    return () => field.removeEventListener('scroll', follow);
  }, []);

  useEffect(() => {
    const element = content.current;
    if (element === null || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  });

  useLayoutEffect(() => {
    const element = overlay.current;
    const field = element?.previousElementSibling;
    if (element !== null && field instanceof HTMLTextAreaElement) {
      element.scrollTop = field.scrollTop;
    }
    measure();
  });

  const comments = commentRangesOf(text);
  const blanked = toBlankedComments(text, comments);
  const unmatched = useUnmatchedBrackets(blanked);
  const dim = commentDim({ appearance });
  return (
    <div ref={overlay} className={cn(fieldClassName, OVERLAY_CLASS)} aria-hidden>
      <div ref={content} className="relative">
        {piecesOf(
          text,
          marksOf(text, braceSpansOf(blanked, new Set(unmatched)), unmatched),
          comments,
          dim,
        )}
        <span data-brace-end="">{ZERO_WIDTH_SPACE}</span>
        {bars.map((bar) => (
          <span
            key={bar.key}
            className={BAR_CLASS}
            style={{ left: bar.left, top: bar.top, height: bar.height }}
          />
        ))}
      </div>
    </div>
  );
}

function useUnmatchedBrackets(text: string): readonly number[] {
  const [memory, setMemory] = useState<BracketMemory>(() => ({
    text,
    unmatched: unmatchedBracketsOf(text, null),
  }));
  if (memory.text === text) return memory.unmatched;
  const next = { text, unmatched: unmatchedBracketsOf(text, memory) };
  setMemory(next);
  return next.unmatched;
}

function piecesOf(
  text: string,
  marks: ReadonlyMap<number, React.ReactNode>,
  comments: readonly CommentRange[],
  dimClassName: string,
): React.ReactNode[] {
  const pieces: React.ReactNode[] = [];
  let from = 0;
  for (const comment of comments) {
    pieces.push(...runOf(text, marks, from, comment.start));
    pieces.push(
      <span key={`#${String(comment.start)}`} className={dimClassName}>
        {runOf(text, marks, comment.start, comment.end)}
      </span>,
    );
    from = comment.end;
  }
  pieces.push(...runOf(text, marks, from, text.length));
  return pieces;
}

function marksOf(
  text: string,
  spans: readonly BraceSpan[],
  unmatched: readonly number[],
): Map<number, React.ReactNode> {
  const marks = new Map<number, React.ReactNode>();
  for (const at of unmatched) {
    marks.set(
      at,
      <span key={at} data-bracket-unmatched="" className={UNMATCHED_GLYPH_CLASS}>
        {text[at]}
      </span>,
    );
  }
  for (const span of spans) {
    const broken = text.slice(span.open, span.close ?? text.length).includes(NEWLINE);
    marks.set(
      span.open,
      <span
        key={span.open}
        data-brace-open={span.open}
        data-brace-depth={span.depth}
        data-brace-break={broken ? '' : undefined}
        data-bracket-unmatched={span.close === null ? '' : undefined}
        className={span.close === null ? UNMATCHED_GLYPH_CLASS : undefined}
      >
        {text[span.open]}
      </span>,
    );
    for (const pipe of span.pipes) {
      marks.set(
        pipe,
        <span key={pipe} data-brace-pipe={span.open}>
          {text[pipe]}
        </span>,
      );
    }
    if (span.close === null) continue;
    marks.set(
      span.close,
      <span key={span.close} data-brace-close={span.open}>
        {text[span.close]}
      </span>,
    );
  }
  return marks;
}

function runOf(
  text: string,
  marks: ReadonlyMap<number, React.ReactNode>,
  from: number,
  to: number,
): React.ReactNode[] {
  const pieces: React.ReactNode[] = [];
  let at = from;
  const inside = [...marks.keys()].filter((key) => key >= from && key < to);
  for (const key of inside.sort((a, b) => a - b)) {
    if (key > at) pieces.push(text.slice(at, key));
    pieces.push(marks.get(key));
    at = key + 1;
  }
  if (at < to) pieces.push(text.slice(at, to));
  return pieces;
}

function barsOf(content: HTMLElement): Bar[] {
  const ranges = rangesOf(content);
  const lanes = lanesOf(ranges);
  return ranges.flatMap((range, index) => {
    const left = Math.min(lanes[index] ?? 0, MAX_BARS - 1) * BAR_PITCH - BAR_OFFSET;
    return piecesOfRange(range).map((piece, part) => ({
      key: `${range.key}:${String(part)}`,
      left,
      ...piece,
    }));
  });
}

function rangesOf(content: HTMLElement): Range[] {
  const end = content.querySelector<HTMLElement>('[data-brace-end]');
  const braceRows = new Set(
    [...content.querySelectorAll<HTMLElement>('[data-brace-open],[data-brace-close]')].map(
      (element) => element.offsetTop,
    ),
  );
  const ranges: Range[] = [];
  for (const open of content.querySelectorAll<HTMLElement>('[data-brace-open]')) {
    const key = open.dataset.braceOpen ?? '';
    const closing = content.querySelector<HTMLElement>(`[data-brace-close="${key}"]`);
    const close = closing ?? end;
    if (close === null || open.dataset.braceBreak === undefined) continue;
    const pipes = content.querySelectorAll<HTMLElement>(`[data-brace-pipe="${key}"]`);
    const cuts = [...pipes]
      .filter((pipe) => !braceRows.has(pipe.offsetTop))
      .map((pipe) => pipe.offsetTop + pipe.offsetHeight / 2);
    ranges.push({
      key,
      depth: Number(open.dataset.braceDepth ?? 0),
      top: open.offsetTop,
      bottom: close.offsetTop + close.offsetHeight,
      cuts: [...new Set(cuts)].sort((a, b) => a - b),
    });
  }
  return ranges;
}

function lanesOf(ranges: readonly Range[]): number[] {
  const lanes: number[] = [];
  ranges.forEach((range, index) => {
    const overlapping = ranges
      .slice(0, index)
      .map((other, at) => ({ other, lane: lanes[at] ?? 0 }))
      .filter(({ other }) => other.top < range.bottom && range.top < other.bottom);
    let lane = Math.max(
      0,
      ...overlapping.filter(({ other }) => other.depth < range.depth).map(({ lane: at }) => at + 1),
    );
    const used = new Set(overlapping.map(({ lane: at }) => at));
    while (used.has(lane)) lane++;
    lanes.push(lane);
  });
  return lanes;
}

function piecesOfRange(range: Range): { readonly top: number; readonly height: number }[] {
  const pieces: { top: number; height: number }[] = [];
  let top = range.top;
  for (const cut of range.cuts) {
    const gapTop = cut - PIPE_GAP / 2;
    if (gapTop <= top || cut + PIPE_GAP / 2 >= range.bottom) continue;
    pieces.push({ top, height: gapTop - top });
    top = cut + PIPE_GAP / 2;
  }
  pieces.push({ top, height: range.bottom - top });
  return pieces;
}

function sameBars(a: readonly Bar[], b: readonly Bar[]): boolean {
  return (
    a.length === b.length &&
    a.every((bar, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        bar.key === other.key &&
        bar.left === other.left &&
        bar.top === other.top &&
        bar.height === other.height
      );
    })
  );
}
