const JPEG_START = '\xff\xd8';
const WEBP_TYPE = 'WEBP';
const WEBP_TYPE_OFFSET = 8;
const EXIF_PREFIX = 'Exif\0\0';

const JPEG_MARKER = 0xff;
const JPEG_APP1 = 0xe1;
const JPEG_SCAN = 0xda;
const JPEG_MARKER_BYTES = 2;
const JPEG_LENGTH_BYTES = 2;

const WEBP_NAME_BYTES = 4;
const WEBP_HEADER_BYTES = 8;
const WEBP_FIRST_CHUNK = 12;

const LITTLE_ENDIAN = 'II';
const TIFF_HEADER_BYTES = 8;
const TIFF_TABLE_OFFSET = 4;
const COUNT_BYTES = 2;
const ENTRY_BYTES = 12;
const ENTRY_TYPE = 2;
const ENTRY_LENGTH = 4;
const ENTRY_VALUE = 8;
const ASCII_TYPE = 2;
const INLINE_BYTES = 4;

const NAMED_TEXT = /^(\w+):([\s\S]*)$/;

const decoder = new TextDecoder();

export function readExifTexts(buffer: ArrayBuffer): Map<string, string> {
  const bytes = new Uint8Array(buffer);
  if (startsWith(bytes, JPEG_START, 0)) return namedTexts(jpegExif(bytes));
  if (startsWith(bytes, WEBP_TYPE, WEBP_TYPE_OFFSET)) return namedTexts(webpExif(bytes));
  return new Map();
}

function jpegExif(bytes: Uint8Array): Uint8Array | null {
  const view = viewOf(bytes);
  let offset = JPEG_START.length;

  while (offset + JPEG_MARKER_BYTES + JPEG_LENGTH_BYTES <= bytes.length) {
    if (bytes[offset] !== JPEG_MARKER) return null;
    const marker = bytes[offset + 1];
    if (marker === JPEG_MARKER) {
      offset += 1;
      continue;
    }
    if (marker === JPEG_SCAN) return null;

    const start = offset + JPEG_MARKER_BYTES;
    const end = start + view.getUint16(start);
    const body = bytes.subarray(start + JPEG_LENGTH_BYTES, end);
    if (marker === JPEG_APP1 && startsWith(body, EXIF_PREFIX, 0)) return withoutPrefix(body);
    offset = end;
  }
  return null;
}

function webpExif(bytes: Uint8Array): Uint8Array | null {
  const view = viewOf(bytes);
  let offset = WEBP_FIRST_CHUNK;

  while (offset + WEBP_HEADER_BYTES <= bytes.length) {
    const length = view.getUint32(offset + WEBP_NAME_BYTES, true);
    const start = offset + WEBP_HEADER_BYTES;
    if (startsWith(bytes, 'EXIF', offset)) {
      return withoutPrefix(bytes.subarray(start, start + length));
    }
    offset = start + length + (length % 2);
  }
  return null;
}

function namedTexts(tiff: Uint8Array | null): Map<string, string> {
  const result = new Map<string, string>();
  if (tiff === null || tiff.length < TIFF_HEADER_BYTES) return result;

  const view = viewOf(tiff);
  const little = startsWith(tiff, LITTLE_ENDIAN, 0);
  const table = view.getUint32(TIFF_TABLE_OFFSET, little);
  if (table + COUNT_BYTES > tiff.length) return result;

  const count = view.getUint16(table, little);
  for (let index = 0; index < count; index += 1) {
    const entry = table + COUNT_BYTES + index * ENTRY_BYTES;
    if (entry + ENTRY_BYTES > tiff.length) break;
    const named = NAMED_TEXT.exec(textAt(tiff, view, entry, little));
    if (named?.[1] !== undefined && named[2] !== undefined) {
      result.set(named[1].toLowerCase(), named[2]);
    }
  }
  return result;
}

function textAt(tiff: Uint8Array, view: DataView, entry: number, little: boolean): string {
  if (view.getUint16(entry + ENTRY_TYPE, little) !== ASCII_TYPE) return '';
  const length = view.getUint32(entry + ENTRY_LENGTH, little);
  const start = view.getUint32(entry + ENTRY_VALUE, little);
  if (length <= INLINE_BYTES || start + length > tiff.length) return '';
  return decoder.decode(tiff.subarray(start, start + length)).replace(/\0+$/, '');
}

function withoutPrefix(exif: Uint8Array): Uint8Array {
  return startsWith(exif, EXIF_PREFIX, 0) ? exif.subarray(EXIF_PREFIX.length) : exif;
}

function startsWith(bytes: Uint8Array, text: string, offset: number): boolean {
  return [...text].every((char, index) => bytes[offset + index] === char.charCodeAt(0));
}

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
