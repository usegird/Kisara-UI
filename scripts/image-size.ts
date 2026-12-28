const PNG_MARK = 0x89504e47;
const PNG_WIDTH_AT = 16;
const PNG_HEIGHT_AT = 20;

const SOF_FIRST = 0xc0;
const SOF_LAST = 0xcf;
const NOT_SOF: readonly number[] = [0xc4, 0xc8, 0xcc];

const LENGTH_AT = 2;
const HEIGHT_AT = 5;
const WIDTH_AT = 7;

export function imageSizeOf(data: Buffer): { width: number; height: number } {
  if (data.readUInt32BE(0) === PNG_MARK) {
    return { width: data.readUInt32BE(PNG_WIDTH_AT), height: data.readUInt32BE(PNG_HEIGHT_AT) };
  }
  let at = 2;
  while (at + WIDTH_AT + 2 <= data.length) {
    const kind = data.readUInt8(at + 1);
    if (kind >= SOF_FIRST && kind <= SOF_LAST && !NOT_SOF.includes(kind)) {
      return { width: data.readUInt16BE(at + WIDTH_AT), height: data.readUInt16BE(at + HEIGHT_AT) };
    }
    at += 2 + data.readUInt16BE(at + LENGTH_AT);
  }
  throw new Error('image size not found');
}
