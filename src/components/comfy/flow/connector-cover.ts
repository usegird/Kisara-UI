import type { LineCover } from '@/components/comfy/flow/connector-geometry';

const FAR = 1e5;

export function outsideOf(covers: readonly LineCover[]): string {
  const box = (left: number, top: number, right: number, bottom: number): string =>
    `M ${String(left)} ${String(top)} H ${String(right)} V ${String(bottom)} H ${String(left)} Z`;
  return [
    box(-FAR, -FAR, FAR, FAR),
    ...covers.map((cover) => box(cover.left, cover.top, cover.right, cover.bottom)),
  ].join(' ');
}
