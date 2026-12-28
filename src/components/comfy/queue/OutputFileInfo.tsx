import { t } from '@/i18n';
import { formatMegabytes, KILOBYTE, MEGABYTE } from '@/lib/file-size';
import type { OutputFileRef } from '@/port/files';
import { heldBytesOf, outputViewUrl, useOutputImagesStore } from '@/store/use-output-images-store';

const TEMP_TYPE = 'temp';
const KILOBYTE_DIGITS = 0;

export interface OutputFileInfoProps {
  readonly file: OutputFileRef;
  readonly baseUrl: string;
  readonly producer?: string | undefined;
  readonly size: { readonly width: number; readonly height: number } | null;
}

export function OutputFileInfo({
  file,
  baseUrl,
  producer,
  size,
}: OutputFileInfoProps): React.ReactElement {
  const bytes = useOutputImagesStore((state) =>
    heldBytesOf(state.images, outputViewUrl(baseUrl, file)),
  );
  const parts = [
    producer,
    size === null
      ? undefined
      : t('queue.detail.output.pixels', {
          width: String(size.width),
          height: String(size.height),
        }),
    formatOf(file.filename),
    bytes === null ? undefined : formatBytes(bytes),
    file.type === TEMP_TYPE ? t('queue.detail.output.temp') : undefined,
  ].filter((part): part is string => part !== undefined && part.length > 0);

  return (
    <p
      className="text-muted-foreground flex min-w-0 flex-wrap gap-x-2 text-2xs"
      aria-label={t('queue.detail.output.label')}
    >
      {parts.map((part) => (
        <span key={part} className="min-w-0 truncate">
          {part}
        </span>
      ))}
    </p>
  );
}

function formatOf(filename: string): string | undefined {
  const dot = filename.lastIndexOf('.');
  return dot < 0 ? undefined : filename.slice(dot + 1).toUpperCase();
}

function formatBytes(bytes: number): string {
  if (bytes >= MEGABYTE) {
    return t('queue.detail.output.megabytes', { value: formatMegabytes(bytes) });
  }
  return t('queue.detail.output.kilobytes', {
    value: (bytes / KILOBYTE).toFixed(KILOBYTE_DIGITS),
  });
}
