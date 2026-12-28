const HEAD_LENGTH = 4096;

const SVG_TAG = /<svg[\s>]/i;

export function svgDataUrl(text: string): string | null {
  const head = text.slice(0, HEAD_LENGTH);
  if (!head.trimStart().startsWith('<') || !SVG_TAG.test(head)) return null;
  return `data:image/svg+xml,${encodeURIComponent(text)}`;
}
