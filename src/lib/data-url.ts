export function decodeDataUrl(
  url: string,
): { readonly type: string; readonly bytes: Uint8Array<ArrayBuffer> } | null {
  const match = /^data:([^;,]*);base64,(.*)$/s.exec(url);
  if (match === null) return null;
  try {
    const binary = atob(match[2] ?? '');
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return { type: match[1] ?? '', bytes };
  } catch {
    return null;
  }
}

export function dataUrlToBlob(url: string): Blob | null {
  const decoded = decodeDataUrl(url);
  return decoded === null ? null : new Blob([decoded.bytes], { type: decoded.type });
}
