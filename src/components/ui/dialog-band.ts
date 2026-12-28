import type { DialogMode } from '@/lib/dialog-rect';

export interface DialogBand {
  readonly top: number;
  readonly height: number;
  readonly left: string;
  readonly width: string;
}

export function popupSizeOf<Size extends string>(
  mode: DialogMode,
  placed: boolean,
  band: DialogBand | null | undefined,
  size: Size,
): Size | 'embedded' | 'placed' | 'band' {
  if (mode === 'embedded') return 'embedded';
  if (placed) return 'placed';
  return band === null || band === undefined ? size : 'band';
}

export function bandStyleOf(band: DialogBand | null | undefined): React.CSSProperties | undefined {
  if (band === null || band === undefined) return undefined;
  return { top: band.top, height: band.height, left: band.left, width: band.width };
}
