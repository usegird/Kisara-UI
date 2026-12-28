import { hasTooManyPixels, IMAGE_FILE_MAX_BYTES, isTooLarge } from '@/lib/file-size';

export const ATTACH_MAX_EDGE = 1024;

const JPEG_QUALITY = 0.85;

const ATTACH_MAX_FILE_BYTES = IMAGE_FILE_MAX_BYTES;

export function isImageFile(file: { readonly type: string }): boolean {
  return file.type.startsWith('image/');
}

export function fitScale(width: number, height: number, maxEdge = ATTACH_MAX_EDGE): number {
  const edge = Math.max(width, height);
  return edge <= maxEdge || edge <= 0 ? 1 : maxEdge / edge;
}

function imageSizeOf(image: Blob): Promise<{ width: number; height: number } | null> {
  const url = URL.createObjectURL(image);
  return new Promise<{ width: number; height: number } | null>((resolve) => {
    const element = new Image();
    element.onload = () => resolve({ width: element.naturalWidth, height: element.naturalHeight });
    element.onerror = () => resolve(null);
    element.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

async function decodeImage(image: Blob): Promise<ImageBitmap | 'too-many-pixels' | null> {
  if (typeof createImageBitmap !== 'function') return null;
  const size = await imageSizeOf(image);
  if (size === null) return null;
  if (hasTooManyPixels(size)) return 'too-many-pixels';
  return createImageBitmap(image).catch(() => null);
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, JPEG_QUALITY));
}

export async function shrinkImage(image: Blob, maxEdge = ATTACH_MAX_EDGE): Promise<Blob | null> {
  const bitmap = await decodeImage(image);
  if (bitmap === null) return image;
  if (bitmap === 'too-many-pixels') return null;
  try {
    const scale = fitScale(bitmap.width, bitmap.height, maxEdge);
    if (scale >= 1) return image;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (context === null) return image;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return (await toBlob(canvas, 'image/webp')) ?? image;
  } finally {
    bitmap.close();
  }
}

export async function toPngImage(image: Blob): Promise<Blob | null> {
  if (image.type === 'image/png') return image;
  const bitmap = await decodeImage(image);
  if (bitmap === null || bitmap === 'too-many-pixels') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (context === null) return null;
    context.drawImage(bitmap, 0, 0);
    return await toBlob(canvas, 'image/png');
  } finally {
    bitmap.close();
  }
}

export type AttachedImage =
  { readonly kind: 'image'; readonly url: string } | { readonly kind: 'too-many-pixels' };

export async function readAttachedImage(file: File): Promise<AttachedImage | null> {
  if (isTooLarge(file, ATTACH_MAX_FILE_BYTES)) return null;
  const bitmap = await decodeImage(file);
  if (bitmap === null) return null;
  if (bitmap === 'too-many-pixels') return { kind: 'too-many-pixels' };
  try {
    const scale = fitScale(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (context === null) return null;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { kind: 'image', url: canvas.toDataURL('image/jpeg', JPEG_QUALITY) };
  } finally {
    bitmap.close();
  }
}
