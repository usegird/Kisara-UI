export interface OutputFileRef {
  readonly filename: string;
  readonly subfolder: string;
  readonly type: string;
}

export interface OutputText {
  readonly nodeId: string;
  readonly texts: readonly string[];
}

export interface OutputOwner {
  readonly nodeId: string;
  readonly files: readonly OutputFileRef[];
}

export interface UploadedImage {
  readonly name: string;
  readonly subfolder: string;
  readonly type: string;
}

export type ImageProbe =
  | { readonly kind: 'present'; readonly modifiedAt: number | null }
  | { readonly kind: 'gone' }
  | { readonly kind: 'unknown' };

export interface OutputImageBody {
  readonly blob: Blob;
  readonly modifiedAt: number | null;
}
