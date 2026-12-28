const ASCII_TYPE = 2;
const HEADER_BYTES = 8;
const ENTRY_BYTES = 12;

const bytesOf = (text: string): number[] => [...text].map((char) => char.charCodeAt(0));

function uint(value: number, size: number, little: boolean): number[] {
  const big = Array.from(
    { length: size },
    (_, index) => (value >>> (8 * (size - 1 - index))) & 0xff,
  );
  return little ? big.reverse() : big;
}

export function exif(texts: Readonly<Record<number, string>>, little = false): number[] {
  const entries = Object.entries(texts);
  let bodyAt = HEADER_BYTES + 2 + entries.length * ENTRY_BYTES + 4;
  const table: number[] = [];
  const bodies: number[] = [];
  for (const [tag, text] of entries) {
    const body = [...new TextEncoder().encode(text), 0];
    table.push(...uint(Number(tag), 2, little), ...uint(ASCII_TYPE, 2, little));
    table.push(...uint(body.length, 4, little), ...uint(bodyAt, 4, little));
    bodies.push(...body);
    bodyAt += body.length;
  }
  return [
    ...bytesOf(little ? 'II' : 'MM'),
    ...uint(42, 2, little),
    ...uint(HEADER_BYTES, 4, little),
    ...uint(entries.length, 2, little),
    ...table,
    ...uint(0, 4, little),
    ...bodies,
  ];
}

export function jpeg(body?: number[]): ArrayBuffer {
  const segment = (marker: number, content: number[]): number[] => [
    0xff,
    marker,
    ...uint(content.length + 2, 2, false),
    ...content,
  ];
  const app1 = body === undefined ? [] : segment(0xe1, [...bytesOf('Exif\0\0'), ...body]);
  const jfif = segment(0xe0, bytesOf('JFIF\0'));
  return Uint8Array.from([0xff, 0xd8, ...jfif, ...app1, 0xff, 0xda, 0, 2]).buffer;
}

export function webp(body?: number[]): ArrayBuffer {
  const chunk = (name: string, content: number[]): number[] => [
    ...bytesOf(name),
    ...uint(content.length, 4, true),
    ...content,
    ...(content.length % 2 === 1 ? [0] : []),
  ];
  const chunks = [...chunk('VP8 ', [1, 2, 3]), ...(body === undefined ? [] : chunk('EXIF', body))];
  return Uint8Array.from([
    ...bytesOf('RIFF'),
    ...uint(chunks.length + 4, 4, true),
    ...bytesOf('WEBP'),
    ...chunks,
  ]).buffer;
}
