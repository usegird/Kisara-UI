import { ComfyRequestError, fetchModifiedAt, postForm, type RequestOptions } from '@/comfy/client';
import { uploadImageUrl, viewUrl } from '@/comfy/endpoints';
import { isNotFound } from '@/comfy/request-error';
import { parseUploadedImage } from '@/comfy/schema';
import { imageFileOfValue, imageFileValue } from '@/graph/image-options';
import type { ImageProbe, UploadedImage } from '@/port/files';

export const inputImageRef = imageFileOfValue;

export function inputImageSrc(baseUrl: string, value: string): string | null {
  const ref = inputImageRef(value);
  if (ref === null || baseUrl.length === 0) return null;
  try {
    return viewUrl(baseUrl, ref);
  } catch {
    return null;
  }
}

export function uploadedImageValue(image: UploadedImage): string {
  return imageFileValue({ filename: image.name, subfolder: image.subfolder, type: image.type });
}

async function upload(
  baseUrl: string,
  file: File,
  { type, subfolder }: { readonly type: 'input' | 'temp' | 'output'; readonly subfolder: string },
  options: RequestOptions,
): Promise<string> {
  const url = uploadImageUrl(baseUrl);
  const form = new FormData();
  form.append('image', file, file.name);
  form.append('type', type);
  if (subfolder.length > 0) form.append('subfolder', subfolder);

  const image = parseUploadedImage(await postForm(url, form, options));
  if (image === null) {
    throw new ComfyRequestError('parse', url, { reasonCode: 'upload-unexpected' });
  }
  return uploadedImageValue(image);
}

export function uploadInputImage(
  baseUrl: string,
  file: File,
  options: RequestOptions = {},
): Promise<string> {
  return upload(baseUrl, file, { type: 'input', subfolder: '' }, options);
}

export async function probeImage(
  baseUrl: string,
  value: string,
  options: RequestOptions = {},
): Promise<ImageProbe> {
  const ref = inputImageRef(value);
  if (ref === null || baseUrl.length === 0) return { kind: 'unknown' };
  try {
    const modifiedAt = await fetchModifiedAt(viewUrl(baseUrl, ref), options);
    return { kind: 'present', modifiedAt };
  } catch (error) {
    return isNotFound(error) ? { kind: 'gone' } : { kind: 'unknown' };
  }
}

export function uploadTempImage(
  baseUrl: string,
  file: File,
  subfolder: string,
  options: RequestOptions = {},
): Promise<string> {
  return upload(baseUrl, file, { type: 'temp', subfolder }, options);
}

export function uploadOutputImage(
  baseUrl: string,
  file: File,
  subfolder: string,
  options: RequestOptions = {},
): Promise<string> {
  return upload(baseUrl, file, { type: 'output', subfolder }, options);
}
